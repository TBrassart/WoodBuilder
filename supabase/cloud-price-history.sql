-- Validated public offer payloads and transactionally captured observations.
create function public.plankeo_valid_offer(p jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare k text; v numeric; t jsonb; lim integer; d date;
begin
 if jsonb_typeof(p) is distinct from 'object' or not(p ?& array['id','supplierId','technical','name','sku','ean','url','seller','location','observed','price','pack','length','width','thickness','stock','delivery','source','notes']) or (p-array['id','supplierId','technical','name','sku','ean','url','seller','location','observed','price','pack','length','width','thickness','stock','delivery','source','notes'])<>'{}'::jsonb then return false; end if;
 foreach k in array array['id','supplierId','name','sku','ean','url','seller','location','observed','stock','source','notes'] loop
 lim=100;
 if k='name' then lim=240; elsif k in ('seller','location') then lim=160; elsif k in ('url','notes') then lim=1000; elsif k='ean' then lim=14; elsif k='observed' then lim=10; end if;
 if jsonb_typeof(p->k) is distinct from 'string' or length(p->>k)>lim then return false; end if;
 end loop;
 if length(trim(p->>'id'))<1 or length(trim(p->>'name'))<1 or (p->>'url') !~ '^https://[^[:space:]@]+$' or ((p->>'ean')<>'' and (p->>'ean') !~ '^([0-9]{8}|[0-9]{12,14})$') then return false; end if;
 if (p->>'supplierId') not in ('manomano','leroy-merlin','castorama','brico-depot','bricomarche','brico-cash','bricorama','bricoman','weldom','mr-bricolage','entrepot','dispano','pointp','sobrico','bricozor','foussier','legallais','hafele','maxoutil','amazon','ebay') or (p->>'source') not in ('manual','import','scrape-reviewed') or (p->>'stock') not in ('unknown','available','unavailable') then return false; end if;
 if (p->>'observed') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false; end if;
 d=(p->>'observed')::date;
 if to_char(d,'YYYY-MM-DD')<>p->>'observed' then return false; end if;
 foreach k in array array['price','delivery'] loop
 if jsonb_typeof(p->k) not in ('number','null') then return false; end if;
 if jsonb_typeof(p->k)='number' and ((p->>k)::numeric<0 or (p->>k)::numeric>1000000) then return false; end if;
 end loop;
 if jsonb_typeof(p->'pack') is distinct from 'number' then return false; end if;
 v=(p->>'pack')::numeric; if v<1 or v>100000 or trunc(v)<>v then return false; end if;
 t=p->'technical';
 if jsonb_typeof(t) is distinct from 'object' or not(t ?& array['id','name','kind','description','unit']) or (t-array['id','name','kind','description','unit','thickness'])<>'{}'::jsonb then return false; end if;
 foreach k in array array['id','name','kind','description','unit'] loop
 lim=100;if k='name' then lim=160;elsif k='description' then lim=300;elsif k='unit' then lim=30;end if;
 if jsonb_typeof(t->k) is distinct from 'string' or length(t->>k)>lim or (k<>'description' and length(trim(t->>k))<1) then return false;end if;
 end loop;
 if t->>'kind'='material' then
 if jsonb_typeof(t->'thickness') is distinct from 'number' or (t->>'thickness')::numeric<1 or (t->>'thickness')::numeric>1000 or p->'thickness' is distinct from t->'thickness' then return false;end if;
 foreach k in array array['length','width'] loop
 if jsonb_typeof(p->k) is distinct from 'number' or (p->>k)::numeric<1 or (p->>k)::numeric>10000 then return false;end if;
 end loop;
 elsif t->>'kind'='hardware' then
 if t ? 'thickness' or p->'length'<>'null'::jsonb or p->'width'<>'null'::jsonb or p->'thickness'<>'null'::jsonb then return false;end if;
 else return false;end if;
 return true;
exception when others then return false;
end; $$;
revoke all on function public.plankeo_valid_offer(jsonb) from public,anon,authenticated;
grant execute on function public.plankeo_valid_offer(jsonb) to authenticated;
alter table public.plankeo_offers add constraint plankeo_offer_valid check(public.plankeo_valid_offer(payload));
create function public.plankeo_offer_context(p jsonb) returns text
language sql immutable security invoker set search_path='' as $$
select encode(sha256(convert_to(jsonb_build_array(p->'id',p->'supplierId',p->'sku',p->'ean',p->'url',p->'seller',p->'location',p->'technical'->'id',p->'technical'->'kind',p->'technical'->'description',p->'technical'->'unit',p->'technical'->'thickness',p->'pack',p->'length',p->'width',p->'thickness')::text,'UTF8')),'hex');
$$;
revoke all on function public.plankeo_offer_context(jsonb) from public,anon,authenticated;
grant execute on function public.plankeo_offer_context(jsonb) to anon,authenticated;
create table public.plankeo_price_history (
 offer_id text not null references public.plankeo_offers(id) deferrable initially deferred,
 context_key text not null check(length(context_key)=64),
 observed date not null,
 price numeric check(price between 0 and 1000000),
 source text not null check(source in ('manual','import','scrape-reviewed')),
 primary key(offer_id,context_key,observed)
);
alter table public.plankeo_price_history enable row level security;
revoke all on public.plankeo_price_history from public,anon,authenticated;
grant select on public.plankeo_price_history to anon,authenticated;
grant insert,update on public.plankeo_price_history to authenticated;
create policy price_public_read on public.plankeo_price_history for select to anon,authenticated using (
 exists(select 1 from public.plankeo_offers o where o.id=offer_id and o.published and public.plankeo_offer_context(o.payload)=context_key)
);
create policy price_admin_read on public.plankeo_price_history for select to authenticated using (
 exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin')
);
create policy price_admin_insert on public.plankeo_price_history for insert to authenticated with check (
 exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin')
);
create policy price_admin_update on public.plankeo_price_history for update to authenticated using (
 exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin')
) with check (
 exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin')
);
-- History retained on withdrawal, not exposed to the public.
revoke delete on public.plankeo_offers from authenticated;
create function public.plankeo_capture_price() returns trigger
language plpgsql security invoker set search_path='' as $$
declare incoming jsonb; same_context boolean;
begin
 new.updated_at=clock_timestamp();
 if not new.published then return new; end if;
 incoming=new.payload;
 if not public.plankeo_valid_offer(incoming) then raise exception 'Invalid offer'; end if;
 insert into public.plankeo_price_history(offer_id,context_key,observed,price,source)
 values(new.id,public.plankeo_offer_context(incoming),(incoming->>'observed')::date,(incoming->>'price')::numeric,incoming->>'source')
 on conflict(offer_id,context_key,observed) do update set price=excluded.price,source=excluded.source
 where excluded.price is not null or plankeo_price_history.price is null;
 if tg_op='UPDATE' then
 same_context=public.plankeo_offer_context(old.payload)=public.plankeo_offer_context(incoming);
 if same_context and (incoming->>'observed')::date<(old.payload->>'observed')::date then
 new.payload=old.payload;
 elsif same_context and incoming->'price'='null'::jsonb and old.payload->'price'<>'null'::jsonb then
 -- preserve last known price and price date; honor newly signaled unavailability.
 new.payload=old.payload;
 if incoming->>'stock'='unavailable' then new.payload=jsonb_set(new.payload,'{stock}','"unavailable"'::jsonb);end if;
 end if;
 end if;
 return new;
end; $$;
revoke all on function public.plankeo_capture_price() from public,anon,authenticated;
create trigger capture_price before insert or update on public.plankeo_offers for each row execute function public.plankeo_capture_price();
insert into public.plankeo_price_history(offer_id,context_key,observed,price,source)
select id,public.plankeo_offer_context(payload),(payload->>'observed')::date,(payload->>'price')::numeric,payload->>'source' from public.plankeo_offers where published;
