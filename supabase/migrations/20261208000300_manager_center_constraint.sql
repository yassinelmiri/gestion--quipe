-- Enforce one manager per center at profile level as well as center ownership.
create unique index if not exists profiles_one_manager_per_center
  on public.profiles(center_id)
  where role = 'manager' and center_id is not null;
