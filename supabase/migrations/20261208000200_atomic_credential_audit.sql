-- Atomic credential audit operations. Called only by authenticated server routes.
create or replace function public.save_post_credentials(target_post uuid, payload jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  target_center uuid;
begin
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
security invoker
set search_path = public
as $$
declare
  target_center uuid;
begin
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

grant execute on function public.save_post_credentials(uuid, jsonb) to authenticated;
grant execute on function public.record_credential_reveal(uuid) to authenticated;
