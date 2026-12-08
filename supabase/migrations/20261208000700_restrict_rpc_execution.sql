-- SECURITY DEFINER routines must never inherit PostgreSQL's default PUBLIC EXECUTE grant.
revoke execute on function public.current_app_role() from public, anon;
revoke execute on function public.current_center_id() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.can_access_center(uuid) from public, anon;
revoke execute on function public.assign_post(uuid, uuid) from public, anon;
revoke execute on function public.release_post(uuid) from public, anon;
revoke execute on function public.save_post_credentials(uuid, jsonb) from public, anon;
revoke execute on function public.record_credential_reveal(uuid) from public, anon;
revoke execute on function public.create_post(uuid, text) from public, anon;
revoke execute on function public.deactivate_post(uuid) from public, anon;
revoke execute on function public.write_post_activity(uuid, text, uuid, text) from public, anon, authenticated;

grant execute on function public.current_app_role() to authenticated;
grant execute on function public.current_center_id() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_access_center(uuid) to authenticated;
grant execute on function public.assign_post(uuid, uuid) to authenticated;
grant execute on function public.release_post(uuid) to authenticated;
grant execute on function public.save_post_credentials(uuid, jsonb) to authenticated;
grant execute on function public.record_credential_reveal(uuid) to authenticated;
grant execute on function public.create_post(uuid, text) to authenticated;
grant execute on function public.deactivate_post(uuid) to authenticated;
