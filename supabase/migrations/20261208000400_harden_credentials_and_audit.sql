-- Harden sensitive tables: encrypted credentials can only be written through validated RPCs.
revoke insert, update, delete on public.post_credentials from anon, authenticated;
grant select on public.post_credentials to authenticated;

-- Audit log is append-only through vetted database functions.
revoke insert, update, delete on public.activity_logs from anon, authenticated;
grant select on public.activity_logs to authenticated;

create or replace function public.save_post_credentials(target_post uuid, payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_center uuid;
  current_role text;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  select role into current_role from public.profiles where id = auth.uid() and is_active = true;
  if current_role not in ('admin','manager') then raise exception 'Accès refusé' using errcode = '42501'; end if;

  select center_id into target_center
  from public.posts
  where id = target_post and deleted_at is null;
  if target_center is null or not public.can_access_center(target_center) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;

  if jsonb_typeof(payload) <> 'object'
     or payload->>'version' <> '1'
     or payload->>'algorithm' <> 'aes-256-gcm'
     or coalesce(payload->>'iv','') = ''
     or coalesce(payload->>'tag','') = ''
     or coalesce(payload->>'ciphertext','') = '' then
    raise exception 'Payload chiffré invalide';
  end if;

  insert into public.post_credentials(post_id, encrypted_payload, encryption_version, updated_by)
  values(target_post, payload, 1, auth.uid())
  on conflict (post_id) do update
    set encrypted_payload = excluded.encrypted_payload,
        encryption_version = 1,
        updated_by = auth.uid(),
        updated_at = now();

  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), target_center, 'credentials.updated', 'post_credentials',
    target_post::text, jsonb_build_object('fields', jsonb_build_array('3CX','AnyDesk','VOX','EYBEM','CRM')));
end;
$$;

create or replace function public.record_credential_reveal(target_post uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_center uuid;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  select center_id into target_center
  from public.posts
  where id = target_post and deleted_at is null;

  if target_center is null or not public.can_access_center(target_center) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;

  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), target_center, 'credentials.revealed', 'post_credentials',
    target_post::text, jsonb_build_object('fields', jsonb_build_array('3CX','AnyDesk','VOX','EYBEM','CRM')));
end;
$$;

-- Assignment functions write their own audit entries and verify center scope.
create or replace function public.assign_post(target_post uuid, target_agent uuid)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  p public.posts%rowtype;
  a public.agents%rowtype;
  new_assignment uuid;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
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
returns void language plpgsql security definer set search_path = public
as $$
declare p public.posts%rowtype; active_assignment uuid;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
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

create or replace function public.write_post_activity(
  target_center uuid,
  target_action text,
  target_post uuid,
  target_name text
)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or target_action not in ('post.created','post.deactivated')
     or target_name is null or length(trim(target_name)) > 100
     or not public.can_access_center(target_center) then
    raise exception 'Accès refusé ou données invalides' using errcode = '42501';
  end if;

  if not exists(select 1 from public.posts where id = target_post and center_id = target_center) then
    raise exception 'Poste introuvable';
  end if;

  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), target_center, target_action, 'post', target_post::text,
    jsonb_build_object('name', trim(target_name)));
end;
$$;

grant execute on function public.save_post_credentials(uuid, jsonb) to authenticated;
grant execute on function public.record_credential_reveal(uuid) to authenticated;
grant execute on function public.assign_post(uuid, uuid) to authenticated;
grant execute on function public.release_post(uuid) to authenticated;
grant execute on function public.write_post_activity(uuid, text, uuid, text) to authenticated;
