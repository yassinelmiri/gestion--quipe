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
  if exists(select 1 from public.assignments where post_id = target_post and released_at is null) then
    raise exception 'Libérez le poste avant de le désactiver';
  end if;

  update public.posts set status = 'inactive', updated_at = now() where id = target_post;
  insert into public.activity_logs(actor_id, center_id, action, entity_type, entity_id, metadata)
  values(auth.uid(), target_center, 'post.deactivated', 'post', target_post::text,
    jsonb_build_object('name', target_name));
end;
$$;

revoke execute on function public.deactivate_post(uuid) from public, anon;
grant execute on function public.deactivate_post(uuid) to authenticated;
