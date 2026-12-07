
create index if not exists plankeo_collection_jobs_requester_idx on public.plankeo_collection_jobs(requested_by);
create index if not exists plankeo_collection_jobs_worker_idx on public.plankeo_collection_jobs(worker_id);
create index if not exists plankeo_runs_creator_idx on public.plankeo_runs(created_by);
-- Consolidate equivalent SELECT/INSERT policies, retaining exact authorization.
drop policy offers_admin on public.plankeo_offers;
drop policy offers_public_read on public.plankeo_offers;
create policy offers_read_anon on public.plankeo_offers for select to anon using(published);
create policy offers_read_authenticated on public.plankeo_offers for select to authenticated using(published or exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy offers_insert_admin on public.plankeo_offers for insert to authenticated with check(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy offers_update_admin on public.plankeo_offers for update to authenticated using(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin')) with check(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
drop policy price_public_read on public.plankeo_price_history;
drop policy price_admin_read on public.plankeo_price_history;
create policy price_read_anon on public.plankeo_price_history for select to anon using(exists(select 1 from public.plankeo_offers o where o.id=offer_id and o.published and public.plankeo_offer_context(o.payload)=context_key));
create policy price_read_authenticated on public.plankeo_price_history for select to authenticated using(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin') or exists(select 1 from public.plankeo_offers o where o.id=offer_id and o.published and public.plankeo_offer_context(o.payload)=context_key));
drop policy runs_admin_insert on public.plankeo_runs;
drop policy runs_collector_insert on public.plankeo_runs;
create policy runs_insert_by_role on public.plankeo_runs for insert to authenticated with check(created_by=(select auth.uid()) and exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and ((m.role='admin' and mode='import') or (m.role='collector' and mode='live'))));
drop policy sources_admin on public.plankeo_sources;
drop policy sources_collector on public.plankeo_sources;
create policy sources_read_by_role on public.plankeo_sources for select to authenticated using(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and (m.role='admin' or (m.role='collector' and enabled))));
create policy sources_insert_admin on public.plankeo_sources for insert to authenticated with check(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy sources_update_admin on public.plankeo_sources for update to authenticated using(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin')) with check(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
create policy sources_delete_admin on public.plankeo_sources for delete to authenticated using(exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
-- Block anonymous Auth sessions from private data even if sign-in configuration changes.
create policy workspace_real_account on public.plankeo_workspaces as restrictive for all to authenticated using(coalesce((select auth.jwt()->>'is_anonymous'),'false')='false') with check(coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy profile_real_account on public.plankeo_profiles as restrictive for all to authenticated using(coalesce((select auth.jwt()->>'is_anonymous'),'false')='false') with check(coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
-- Reject malformed identifiers and malformed private document rows, not just array sizes.
create function public.plankeo_valid_workspace_shape(p jsonb) returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare k text; ident text; item jsonb; seen text[]; v text;
begin
 if jsonb_typeof(p) is distinct from 'object' or (p-array['schema','projects','shopping','materials','hardware'])<>'{}'::jsonb then return false;end if;
 foreach k in array array['projects','shopping','materials','hardware'] loop
 if jsonb_typeof(p->k) is distinct from 'array' then return false;end if;
 ident=case when k='shopping' then 'projectId' else 'id' end;seen=array[]::text[];
 for item in select value from jsonb_array_elements(p->k) loop
 if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->ident) is distinct from 'string' then return false;end if;
 v=item->>ident;
 if v !~ '^[A-Za-z0-9_-]{1,100}$' or v in ('constructor','prototype','__proto__') or v=any(seen) then return false;end if;seen=array_append(seen,v);
 if k='projects' and (jsonb_typeof(item->'name') is distinct from 'string' or length(trim(item->>'name')) not between 1 and 80 or jsonb_typeof(item->'params') is distinct from 'object' or jsonb_typeof(item->'template') is distinct from 'string' or jsonb_typeof(item->'updated') is distinct from 'number') then return false;end if;
 if k='shopping' and (item->>'schema' is distinct from 'plankeo-shopping-v1' or jsonb_typeof(item->'lines') is distinct from 'array' or jsonb_typeof(item->'signature') is distinct from 'string') then return false;end if;
 if k='materials' and not public.plankeo_valid_library('material',item) then return false;end if;
 if k='hardware' and not public.plankeo_valid_library('hardware',item) then return false;end if;
 end loop;
 end loop;
 return true;
exception when others then return false;
end;$$;
revoke all on function public.plankeo_valid_workspace_shape(jsonb) from public,anon,authenticated;
grant execute on function public.plankeo_valid_workspace_shape(jsonb) to authenticated;
alter table public.plankeo_workspaces add constraint plankeo_workspace_shape_valid check(public.plankeo_valid_workspace_shape(payload));
