-- Restrict workflow tables to validated transactional RPCs.
revoke insert, update, delete on public.posts from anon, authenticated;
grant select on public.posts to authenticated;

revoke insert, update, delete on public.assignments from anon, authenticated;
grant select on public.assignments to authenticated;

revoke execute on function public.write_post_activity(uuid, text, uuid, text) from authenticated;
