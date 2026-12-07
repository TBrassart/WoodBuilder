create table public.plankeo_library (
 kind text not null check (kind in ('material','hardware')),
 id text not null check (id ~ '^[A-Za-z0-9_-]{1,100}$' and id not in ('constructor','prototype','__proto__')),
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload ?& array['id','name'] and payload->>'id'=id and jsonb_typeof(payload->'name')='string' and length(payload->>'name') between 1 and 100 and octet_length(payload::text)<=10000),
 created_at timestamptz not null default now(),
 primary key(kind,id)
);
alter table public.plankeo_library enable row level security;
revoke all on public.plankeo_library from public,anon,authenticated;
grant select on public.plankeo_library to anon,authenticated;
grant insert on public.plankeo_library to authenticated;
create policy library_public_read on public.plankeo_library for select to anon,authenticated using (true);
create policy library_admin_insert on public.plankeo_library for insert to authenticated with check (exists(select 1 from public.plankeo_members m where m.user_id=(select auth.uid()) and m.role='admin'));
insert into public.plankeo_library(kind,id,payload) values
('material','ply-18','{"id":"ply-18","name":"Contreplaqué bouleau 18 mm","kind":"Contreplaqué","color":"#d5b68b","length":2500,"width":1250,"thickness":18,"price":null,"grain":true}'::jsonb),
('material','ply-15','{"id":"ply-15","name":"Contreplaqué peuplier 15 mm","kind":"Contreplaqué","color":"#e3c9a0","length":2500,"width":1250,"thickness":15,"price":null,"grain":true}'::jsonb),
('material','ply-6','{"id":"ply-6","name":"Contreplaqué 6 mm","kind":"Contreplaqué","color":"#d5b68b","length":2500,"width":1250,"thickness":6,"price":null,"grain":true}'::jsonb),
('material','mdf-18','{"id":"mdf-18","name":"MDF brut 18 mm","kind":"MDF","color":"#ad906a","length":2500,"width":1250,"thickness":18,"price":null,"grain":false}'::jsonb),
('material','osb-18','{"id":"osb-18","name":"OSB 18 mm","kind":"OSB","color":"#bd9b64","length":2500,"width":1250,"thickness":18,"price":null,"grain":false}'::jsonb),
('material','mel-18','{"id":"mel-18","name":"Mélaminé blanc 18 mm","kind":"Mélaminé","color":"#e4e0d7","length":2500,"width":1250,"thickness":18,"price":null,"grain":false}'::jsonb),
('material','oak-18','{"id":"oak-18","name":"Chêne massif 18 mm","kind":"Bois massif","color":"#c29b6d","length":2500,"width":1250,"thickness":18,"price":null,"grain":true}'::jsonb),
('material','oak-25','{"id":"oak-25","name":"Chêne massif 25 mm","kind":"Bois massif","color":"#c29b6d","length":2500,"width":1250,"thickness":25,"price":null,"grain":true}'::jsonb),
('material','pine-25','{"id":"pine-25","name":"Pin massif 25 mm","kind":"Bois massif","color":"#e2c08d","length":2500,"width":1250,"thickness":25,"price":null,"grain":true}'::jsonb),
('material','mdf-6','{"id":"mdf-6","name":"MDF 6 mm","kind":"MDF","color":"#ad906a","length":2500,"width":1250,"thickness":6,"price":null,"grain":false}'::jsonb),
('hardware','vis-350','{"id":"vis-350","name":"Vis à bois 3,5 × 30","family":"Vis à bois","length":30,"diameter":3.5,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','vis-440','{"id":"vis-440","name":"Vis à bois 4 × 40","family":"Vis à bois","length":40,"diameter":4,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','vis-450','{"id":"vis-450","name":"Vis à bois 4 × 50","family":"Vis à bois","length":50,"diameter":4,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','vis-560','{"id":"vis-560","name":"Vis à bois 5 × 60","family":"Vis à bois","length":60,"diameter":5,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','dowel-630','{"id":"dowel-630","name":"Tourillon 6 × 30","family":"Tourillons","length":30,"diameter":6,"width":0,"material":"Bois","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','dowel-830','{"id":"dowel-830","name":"Tourillon 8 × 30","family":"Tourillons","length":30,"diameter":8,"width":0,"material":"Bois","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','dowel-840','{"id":"dowel-840","name":"Tourillon 8 × 40","family":"Tourillons","length":40,"diameter":8,"width":0,"material":"Bois","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','dowel-1040','{"id":"dowel-1040","name":"Tourillon 10 × 40","family":"Tourillons","length":40,"diameter":10,"width":0,"material":"Bois","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','confirmat-750','{"id":"confirmat-750","name":"Confirmat 7 × 50","family":"Confirmats","length":50,"diameter":7,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','insert-m6','{"id":"insert-m6","name":"Insert fileté M6 (générique)","family":"Inserts filetés","length":15,"diameter":10,"width":0,"material":"Laiton","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','bolt-m6','{"id":"bolt-m6","name":"Boulon M6 × 30","family":"Boulons","length":30,"diameter":6,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','nut-m6','{"id":"nut-m6","name":"Écrou M6","family":"Écrous","length":5,"diameter":6,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','washer-m6','{"id":"washer-m6","name":"Rondelle M6","family":"Rondelles","length":1,"diameter":6,"width":12,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','angle-40','{"id":"angle-40","name":"Équerre 40 × 40","family":"Équerres","length":40,"diameter":0,"width":40,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','pin-5','{"id":"pin-5","name":"Taquet Ø 5","family":"Taquets","length":16,"diameter":5,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','cleat-30','{"id":"cleat-30","name":"Tasseau 30 × 30, longueur 1 m","family":"Tasseaux","length":1000,"diameter":0,"width":30,"material":"Bois","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','hinge-35','{"id":"hinge-35","name":"Charnière invisible Ø 35 (générique)","family":"Charnières","length":0,"diameter":35,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','hinge-flat','{"id":"hinge-flat","name":"Charnière plate 40 mm","family":"Charnières","length":40,"diameter":0,"width":40,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','slide-350','{"id":"slide-350","name":"Glissières 350 mm (paire)","family":"Glissières","length":350,"diameter":0,"width":0,"material":"Acier","finish":"","unit":"paire","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','slide-450','{"id":"slide-450","name":"Glissières 450 mm (paire)","family":"Glissières","length":450,"diameter":0,"width":0,"material":"Acier","finish":"","unit":"paire","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','handle-128','{"id":"handle-128","name":"Poignée entraxe 128 mm","family":"Poignées","length":128,"diameter":0,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','foot-100','{"id":"foot-100","name":"Pied 100 mm","family":"Pieds","length":100,"diameter":0,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','magnet','{"id":"magnet","name":"Loqueteau magnétique","family":"Aimants","length":0,"diameter":0,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','cam-15','{"id":"cam-15","name":"Excentrique Ø 15 (générique)","family":"Excentriques","length":0,"diameter":15,"width":0,"material":"Acier","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb),
('hardware','biscuit-20','{"id":"biscuit-20","name":"Lamelle n° 20 (générique)","family":"Lamelles","length":56,"diameter":0,"width":23,"material":"Bois","finish":"","unit":"pièce","pack":1,"price":null,"reference":"","url":""}'::jsonb);
