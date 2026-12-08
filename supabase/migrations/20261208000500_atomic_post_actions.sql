-- Atomic post creation/deactivation with immutable audit entries.
create or replace function public.create_post(target_center uuid, target_name text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare new_post uuid;
begin
  if auth.uid() is null or not public.can_access_center(target_center) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  if target_name is null or length(trim(target_name)) not between 1 and 100 then
    raise exception 'Nom du poste invalide';
  end if;

  insert into public.posts(center_id, name, status)
  values(target_center, trim(target_name), 'available')
  returning id into new_post;

  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), target_center, 'post.created', 'post', new_post::text,
    jsonb_build_object('name', trim(target_name)));
  return new_post;
end;
$$;

create or replace function public.deactivate_post(target_post uuid)
returns void language plpgsql security definer set search_path = public
as $$
declare target_center uuid; target_name text;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  select center_id, name into target_center, target_name
  from public.posts where id = target_post and deleted_at is null for update;
  if target_center is null or not public.can_access_center(target_center) then
    raise exception 'Poste introuvable ou accès refusé' using errcode = '42501';
  end if;

  update public.posts set status = 'inactive', updated_at = now() where id = target_post;
  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), target_center, 'post.deactivated', 'post', target_post::text,
    jsonb_build_object('name', target_name));
end;
$$;

grant execute on function public.create_post(uuid, text) to authenticated;
grant execute on function public.deactivate_post(uuid) to authenticated;
