-- Gestion Équipe: schema initial, RLS et journal d'activité.
-- Les secrets professionnels sont stockés uniquement sous forme de payload chiffré AES-256-GCM.
create extension if not exists pgcrypto;

create table if not exists public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  description text,
  status text not null default 'active' check (status in ('active','inactive')),
  manager_user_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'member' check (role in ('admin','manager','member')),
  center_id uuid references public.centers(id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manager_requires_center check (role <> 'manager' or center_id is not null)
);

alter table public.centers
  add constraint centers_manager_user_fk
  foreign key (manager_user_id) references public.profiles(id) on delete set null;

create unique index if not exists centers_one_manager_per_center
  on public.centers(manager_user_id) where manager_user_id is not null;

create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete restrict,
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  email text,
  phone text,
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  center_id uuid not null references public.centers(id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 100),
  status text not null default 'available' check (status in ('available','occupied','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique(center_id, name)
);

create table if not exists public.post_credentials (
  post_id uuid primary key references public.posts(id) on delete restrict,
  encrypted_payload jsonb not null,
  encryption_version smallint not null default 1 check (encryption_version = 1),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete restrict,
  agent_id uuid not null references public.agents(id) on delete restrict,
  assigned_by uuid references public.profiles(id) on delete set null,
  assigned_at timestamptz not null default now(),
  released_by uuid references public.profiles(id) on delete set null,
  released_at timestamptz,
  check (released_at is null or released_at >= assigned_at)
);

create unique index if not exists assignments_one_active_per_post
  on public.assignments(post_id) where released_at is null;
create unique index if not exists assignments_one_active_per_agent
  on public.assignments(agent_id) where released_at is null;

create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  center_id uuid references public.centers(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists agents_center_active_idx on public.agents(center_id) where deleted_at is null;
create index if not exists posts_center_active_idx on public.posts(center_id) where deleted_at is null;
create index if not exists activity_logs_center_created_idx on public.activity_logs(center_id, created_at desc);

-- Helpers SECURITY DEFINER pour éviter les récursions RLS.
create or replace function public.current_app_role()
returns text language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true
$$;

create or replace function public.current_center_id()
returns uuid language sql stable security definer set search_path = public
as $$
  select center_id from public.profiles where id = auth.uid() and is_active = true
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce(public.current_app_role() = 'admin', false)
$$;

create or replace function public.can_access_center(target_center uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.is_admin() or (
    public.current_app_role() = 'manager'
    and public.current_center_id() = target_center
  )
$$;

alter table public.centers enable row level security;
alter table public.profiles enable row level security;
alter table public.agents enable row level security;
alter table public.posts enable row level security;
alter table public.post_credentials enable row level security;
alter table public.assignments enable row level security;
alter table public.activity_logs enable row level security;

-- Profiles: chaque utilisateur lit son profil; Admin gère tous les profils.
drop policy if exists profiles_read_self_or_admin on public.profiles;
create policy profiles_read_self_or_admin on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_manage on public.profiles;
create policy profiles_admin_manage on public.profiles for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Centres: Admin global; Manager lecture de son propre centre.
drop policy if exists centers_read_scope on public.centers;
create policy centers_read_scope on public.centers for select to authenticated
using (public.is_admin() or id = public.current_center_id());
drop policy if exists centers_admin_manage on public.centers;
create policy centers_admin_manage on public.centers for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Agents et postes: Admin global, Manager sur son centre.
drop policy if exists agents_scope_all on public.agents;
create policy agents_scope_all on public.agents for all to authenticated
using (public.can_access_center(center_id))
with check (public.can_access_center(center_id));
drop policy if exists posts_scope_all on public.posts;
create policy posts_scope_all on public.posts for all to authenticated
using (public.can_access_center(center_id))
with check (public.can_access_center(center_id));

-- Seul le backend serveur déchiffre encrypted_payload; même lu via l'API,
-- le contenu reste chiffré sans CREDENTIALS_ENCRYPTION_KEY.
drop policy if exists credentials_scope_all on public.post_credentials;
create policy credentials_scope_all on public.post_credentials for all to authenticated
using (exists (
  select 1 from public.posts p
  where p.id = post_credentials.post_id
    and public.can_access_center(p.center_id)
))
with check (exists (
  select 1 from public.posts p
  where p.id = post_credentials.post_id
    and public.can_access_center(p.center_id)
));

drop policy if exists assignments_scope_all on public.assignments;
create policy assignments_scope_all on public.assignments for all to authenticated
using (exists (
  select 1 from public.posts p
  where p.id = assignments.post_id
    and public.can_access_center(p.center_id)
))
with check (
  exists (
    select 1 from public.posts p
    join public.agents a on a.id = assignments.agent_id
    where p.id = assignments.post_id
      and p.center_id = a.center_id
      and public.can_access_center(p.center_id)
  )
);

drop policy if exists activity_logs_read_scope on public.activity_logs;
create policy activity_logs_read_scope on public.activity_logs for select to authenticated
using (center_id is null and public.is_admin() or public.can_access_center(center_id));
drop policy if exists activity_logs_insert_actor_scope on public.activity_logs;
create policy activity_logs_insert_actor_scope on public.activity_logs for insert to authenticated
with check (
  actor_id = auth.uid()
  and (center_id is null and public.is_admin() or public.can_access_center(center_id))
);
-- Aucun UPDATE/DELETE policy: journal immuable pour les utilisateurs authentifiés.

grant usage on schema public to authenticated;
grant select, insert, update on public.centers, public.profiles, public.agents, public.posts,
  public.post_credentials, public.assignments to authenticated;
grant select, insert on public.activity_logs to authenticated;
grant usage, select on sequence public.activity_logs_id_seq to authenticated;

-- Affectation/libération atomique et journalisée, sans laisser le statut diverger.
create or replace function public.assign_post(target_post uuid, target_agent uuid)
returns uuid language plpgsql security invoker set search_path = public
as $$
declare
  p public.posts%rowtype;
  a public.agents%rowtype;
  new_assignment uuid;
begin
  select * into p from public.posts where id = target_post and deleted_at is null for update;
  if not found or not public.can_access_center(p.center_id) then
    raise exception 'Poste introuvable ou accès refusé' using errcode = '42501';
  end if;
  if p.status = 'inactive' then raise exception 'Un poste inactif ne peut pas être affecté'; end if;
  select * into a from public.agents where id = target_agent and deleted_at is null and status = 'active';
  if not found or a.center_id <> p.center_id then
    raise exception 'Agent introuvable, inactif ou appartenant à un autre centre';
  end if;
  if exists(select 1 from public.assignments where post_id = target_post and released_at is null)
     or exists(select 1 from public.assignments where agent_id = target_agent and released_at is null) then
    raise exception 'Le poste ou l’agent possède déjà une affectation active';
  end if;
  insert into public.assignments(post_id, agent_id, assigned_by)
  values(target_post, target_agent, auth.uid()) returning id into new_assignment;
  update public.posts set status = 'occupied', updated_at = now() where id = target_post;
  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), p.center_id, 'post.assigned', 'assignment', new_assignment::text,
    jsonb_build_object('post_id', target_post, 'agent_id', target_agent));
  return new_assignment;
end;
$$;

create or replace function public.release_post(target_post uuid)
returns void language plpgsql security invoker set search_path = public
as $$
declare p public.posts%rowtype; active_assignment uuid;
begin
  select * into p from public.posts where id = target_post and deleted_at is null for update;
  if not found or not public.can_access_center(p.center_id) then
    raise exception 'Poste introuvable ou accès refusé' using errcode = '42501';
  end if;
  update public.assignments set released_at = now(), released_by = auth.uid()
    where post_id = target_post and released_at is null returning id into active_assignment;
  if active_assignment is null then raise exception 'Aucune affectation active pour ce poste'; end if;
  update public.posts set status = 'available', updated_at = now() where id = target_post and status <> 'inactive';
  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), p.center_id, 'post.released', 'assignment', active_assignment::text,
    jsonb_build_object('post_id', target_post));
end;
$$;

grant execute on function public.assign_post(uuid, uuid) to authenticated;
grant execute on function public.release_post(uuid) to authenticated;
