-- Apply once to a dedicated Plankeo project using the SQL editor.
-- Membership is provisioned only by the project owner. No client can grant roles.
begin;
create table public.plankeo_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check (role in ('admin','collector'))
);
create table public.plankeo_sources (
 id uuid primary key default gen_random_uuid(),
 supplier_id text not null check (supplier_id in ('castorama','brico-depot','leroy-merlin','manomano')),
 url text not null unique check (length(url) between 10 and 1000),
 permission text not null default '' check (length(permission)<=500),
 enabled boolean not null default false,
 created_at timestamptz not null default now(),
 check (not enabled or length(trim(permission))>0),
 check (case supplier_id
 when 'castorama' then url ~ '^https://(www\.)?castorama\.fr(/|$)'
 when 'brico-depot' then url ~ '^https://(www\.)?bricodepot\.fr(/|$)'
 when 'leroy-merlin' then url ~ '^https://(www\.)?leroymerlin\.fr(/|$)'
 when 'manomano' then url ~ '^https://(www\.)?manomano\.fr(/|$)' end)
);
create table public.plankeo_runs (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 created_by uuid not null default auth.uid() references auth.users(id),
 mode text not null check (mode in ('import','live')),
 result jsonb not null check (jsonb_typeof(result)='object' and octet_length(result::text)<=4000000
 and (result ?& array['schema','candidates','errors']) and result->>'schema'='plankeo-candidates-v1' and jsonb_typeof(result->'candidates')='array'
 and jsonb_typeof(result->'errors')='array'
 and jsonb_array_length(result->'candidates')<=500 and jsonb_array_length(result->'errors')<=500)
);
create table public.plankeo_offers (
 id text primary key check (length(id) between 1 and 100),
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=16000
 and (payload ?& array['id','technical']) and payload->>'id'=id and jsonb_typeof(payload->'technical')='object'),
 published boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.plankeo_members enable row level security;
alter table public.plankeo_sources enable row level security;
alter table public.plankeo_runs enable row level security;
alter table public.plankeo_offers enable row level security;
revoke all on public.plankeo_members,public.plankeo_sources,public.plankeo_runs,public.plankeo_offers from public,anon,authenticated;
grant select on public.plankeo_members to authenticated;
grant select,insert,update,delete on public.plankeo_sources to authenticated;
grant select,insert on public.plankeo_runs to authenticated;
grant select,insert,update,delete on public.plankeo_offers to authenticated;
grant select on public.plankeo_offers to anon;
create policy membership_self on public.plankeo_members for select to authenticated using (user_id=(select auth.uid()));
create policy sources_admin on public.plankeo_sources for all to authenticated
 using (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'))
 with check (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy sources_collector on public.plankeo_sources for select to authenticated
 using (enabled and exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='collector'));
create policy runs_admin_read on public.plankeo_runs for select to authenticated
 using (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy runs_admin_insert on public.plankeo_runs for insert to authenticated
 with check (mode='import' and created_by=(select auth.uid()) and exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy runs_collector_insert on public.plankeo_runs for insert to authenticated
 with check (mode='live' and created_by=(select auth.uid()) and exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='collector'));
create policy offers_public_read on public.plankeo_offers for select to anon,authenticated using (published);
create policy offers_admin on public.plankeo_offers for all to authenticated
 using (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'))
 with check (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
commit;
