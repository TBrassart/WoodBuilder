create table public.plankeo_workspaces (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 1 check(revision>=1),
 updated_at timestamptz not null default now(),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=5000000 and payload ?& array['schema','projects','shopping','materials','hardware'] and payload->>'schema'='plankeo-workspace-v1' and jsonb_typeof(payload->'projects')='array' and jsonb_typeof(payload->'shopping')='array' and jsonb_typeof(payload->'materials')='array' and jsonb_typeof(payload->'hardware')='array' and jsonb_array_length(payload->'projects') between 1 and 100 and jsonb_array_length(payload->'shopping')<=100 and jsonb_array_length(payload->'materials')<=500 and jsonb_array_length(payload->'hardware')<=200)
);
alter table public.plankeo_workspaces enable row level security;
revoke all on public.plankeo_workspaces from public,anon,authenticated;
grant select on public.plankeo_workspaces to authenticated;
grant insert(payload) on public.plankeo_workspaces to authenticated;
grant update(payload) on public.plankeo_workspaces to authenticated;
create policy workspace_owner_read on public.plankeo_workspaces for select to authenticated using (user_id=(select auth.uid()) and not exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='collector'));
create policy workspace_owner_insert on public.plankeo_workspaces for insert to authenticated with check (user_id=(select auth.uid()) and not exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='collector'));
create policy workspace_owner_update on public.plankeo_workspaces for update to authenticated using (user_id=(select auth.uid()) and not exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='collector')) with check (user_id=(select auth.uid()) and not exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='collector'));
create function public.plankeo_workspace_revision() returns trigger language plpgsql security invoker set search_path='' as $$begin new.revision=old.revision+1;new.updated_at=now();return new;end;$$;
revoke all on function public.plankeo_workspace_revision() from public,anon,authenticated;
create trigger plankeo_workspace_revision before update on public.plankeo_workspaces for each row execute function public.plankeo_workspace_revision();
