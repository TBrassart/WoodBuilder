create table public.plankeo_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '' check (char_length(display_name)<=80),
 updated_at timestamptz not null default now()
);
alter table public.plankeo_profiles enable row level security;
revoke all on public.plankeo_profiles from public,anon,authenticated;
grant select,insert,update on public.plankeo_profiles to authenticated;
create policy profile_self_read on public.plankeo_profiles for select to authenticated using (user_id=(select auth.uid()));
create policy profile_self_insert on public.plankeo_profiles for insert to authenticated with check (user_id=(select auth.uid()));
create policy profile_self_update on public.plankeo_profiles for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
-- Alpha only: edit payload, never change the identity or delete existing rows.
grant update (payload) on public.plankeo_library to authenticated;
create policy library_admin_update on public.plankeo_library for update to authenticated
 using (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'))
 with check (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
