create function public.plankeo_valid_library(kind text, p jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare k text; v numeric; lim integer;
begin
 if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'id') is distinct from 'string' or jsonb_typeof(p->'name') is distinct from 'string' or length(trim(p->>'name'))<1 or length(p->>'name')>100 then return false; end if;
 if not (p ? 'price') or jsonb_typeof(p->'price') not in ('number','null') then return false; end if;
 if jsonb_typeof(p->'price')='number' and ((p->>'price')::numeric<0 or (p->>'price')::numeric>1000000) then return false; end if;
 if kind='material' then
 if not (p ?& array['kind','color','length','width','thickness','grain']) or (p - array['id','name','kind','color','length','width','thickness','price','grain']) <> '{}'::jsonb then return false; end if;
 if jsonb_typeof(p->'kind') is distinct from 'string' or length(trim(p->>'kind'))<1 or length(p->>'kind')>100 or jsonb_typeof(p->'color') is distinct from 'string' or (p->>'color') !~ '^#[A-Fa-f0-9]{6}$' or jsonb_typeof(p->'grain') is distinct from 'boolean' then return false; end if;
 foreach k in array array['length','width','thickness'] loop
 if jsonb_typeof(p->k) is distinct from 'number' then return false; end if;
 v=(p->>k)::numeric;
 if trunc(v)<>v or (k='thickness' and (v<3 or v>50)) or (k<>'thickness' and (v<100 or v>10000)) then return false; end if;
 end loop;
 elsif kind='hardware' then
 if not (p ?& array['family','length','diameter','width','material','finish','unit','pack','reference','url']) or (p - array['id','name','family','length','diameter','width','material','finish','unit','pack','price','reference','url']) <> '{}'::jsonb then return false; end if;
 if jsonb_typeof(p->'family') is distinct from 'string' or (p->>'family') not in ('Vis à bois','Tourillons','Confirmats','Inserts filetés','Boulons','Écrous','Rondelles','Équerres','Taquets','Tasseaux','Charnières','Glissières','Poignées','Pieds','Aimants','Excentriques','Lamelles','Autre') then return false; end if;
 foreach k in array array['material','finish','unit','reference','url'] loop
 lim=100;
 if k='url' then lim=500; elsif k='unit' then lim=30; end if;
 if jsonb_typeof(p->k) is distinct from 'string' or length(p->>k)>lim then return false; end if;
 end loop;
 if length(trim(p->>'unit'))<1 or ((p->>'url')<>'' and (p->>'url') !~ '^https://[^[:space:]@]+$') then return false; end if;
 foreach k in array array['length','diameter','width','pack'] loop
 if jsonb_typeof(p->k) is distinct from 'number' then return false; end if;
 v=(p->>k)::numeric;
 if v<0 or (k='pack' and (v<1 or v>100000 or trunc(v)<>v)) or (k='diameter' and v>1000) or (k in ('length','width') and v>10000) then return false; end if;
 end loop;
 else return false;
 end if;
 return true;
exception when others then return false;
end; $$;
revoke all on function public.plankeo_valid_library(text,jsonb) from public,anon,authenticated;
grant execute on function public.plankeo_valid_library(text,jsonb) to authenticated;
alter table public.plankeo_library add constraint plankeo_library_payload_valid check (public.plankeo_valid_library(kind,payload));
alter table public.plankeo_library add column revision bigint not null default 1 check (revision>=1);
alter table public.plankeo_library add column updated_at timestamptz not null default now();
create function public.plankeo_library_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 new.revision=old.revision+1; new.updated_at=now(); return new;
end; $$;
revoke all on function public.plankeo_library_revision() from public,anon,authenticated;
create trigger library_revision before update on public.plankeo_library for each row execute function public.plankeo_library_revision();
revoke insert on public.plankeo_library from authenticated;
grant insert(kind,id,payload) on public.plankeo_library to authenticated;
