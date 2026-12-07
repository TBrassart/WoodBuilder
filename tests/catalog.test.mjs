import {test} from 'node:test';
import assert from 'node:assert/strict';
import {templates,makeParts,validate,bounds,bayWidths,parsePositions,formatPositions,decodeProjects,newProject,hasShelves} from '../dist/js/engine.js';
const p=(t,patch={})=>({...templates[t].defaults,...patch});
const overlaps=(a,b)=>a.center.every((v,i)=>Math.min(v+a.size[i]/2,b.center[i]+b.size[i]/2)-Math.max(v-a.size[i]/2,b.center[i]-b.size[i]/2)>1e-6);
test('catalogue 12 modèles : géométrie nominale, identifiants uniques, panneaux sans interpénétration',()=>{
 assert.equal(Object.keys(templates).length,12);
 for(const t of Object.keys(templates)){
  const params=p(t),parts=makeParts(t,params),b=bounds(parts);
  assert.equal(b.width,params.width,t);assert.equal(b.height,params.height,t);
  assert.equal(b.depth,params.depth+(params.back?params.backThickness:0)+(['cabinet','dresser'].includes(t)?params.thickness:0),t);
  assert.equal(new Set(parts.map(x=>x.id)).size,parts.length,t);
  for(const a of parts){assert.ok(a.cut.every(Number.isInteger),t);for(const b of parts){if(a!==b)assert.ok(!overlaps(a,b),`${t}: ${a.id} overlaps ${b.id}`);}}
 }
});
test('compartiments : largeur restante distribuée sans coupe fractionnaire',()=>{const params=p('shelf',{width:801,columns:3,shelves:2});assert.deepEqual(bayWidths(params),[243,243,243]);const uneven=p('shelf',{width:803,columns:3});assert.deepEqual(bayWidths(uneven),[244,244,243]);assert.equal(makeParts('shelf',params).filter(x=>x.id.startsWith('divider-')).length,2);});
test('hauteurs personnalisées indépendantes, automatique et vide explicite',()=>{const params=p('shelf',{columns:3,positions:parsePositions('250,500;;-')});assert.equal(formatPositions(params),'250,500;;-');const parts=makeParts('shelf',params);assert.equal(parts.filter(x=>x.id.startsWith('bay-0-shelf')).length,2);assert.equal(parts.filter(x=>x.id.startsWith('bay-1-shelf')).length,3);assert.equal(parts.filter(x=>x.id.startsWith('bay-2-shelf')).length,0);assert.equal(parts.find(x=>x.id==='bay-0-shelf-0').center[1]-params.thickness/2,250);});
test('positions invalides et colonnes trop étroites rejetées',()=>{for(const patch of [{columns:7},{columns:6,width:400},{positions:[[500,300]]},{positions:[[20]]},{positions:[[1190]]},{positions:parsePositions('abc')},{positions:[[200],[300]]},{positions:[[200.5]]}])assert.ok(validate('shelf',p('shelf',patch)).length,JSON.stringify(patch));});
test('fond configurable et portes inclus dans la profondeur hors tout',()=>{const params=p('cabinet',{back:true,backThickness:12});const parts=makeParts('cabinet',params);assert.equal(bounds(parts).depth,params.depth+12+params.thickness);assert.equal(parts.find(x=>x.id==='back').cut[2],12);assert.equal(parts.filter(x=>x.id.startsWith('door-')).length,params.columns);});
test('commode : nombre de tiroirs configurable et panneaux distincts',()=>{const params=p('dresser',{drawers:4});const parts=makeParts('dresser',params);assert.equal(parts.filter(x=>/^drawer-\d+-front$/.test(x.id)).length,4);assert.equal(parts.filter(x=>/^drawer-\d+-bottom$/.test(x.id)).length,4);assert.ok(validate('dresser',p('dresser',{drawers:8,height:300})).length);});
test('ancien projet sans champs v0.2 : rendu conservé et stockage lisible',()=>{const old=newProject('shelf','legacy',123);delete old.params.columns;delete old.params.backThickness;assert.equal(decodeProjects(JSON.stringify([old])).length,1);assert.equal(makeParts('shelf',old.params).length,7);assert.equal(bounds(makeParts('shelf',old.params)).depth,350);});
test('JSON : tous les nouveaux projets sont sérialisables et validés',()=>{const items=Object.keys(templates).map(t=>newProject(t,t,123));assert.deepEqual(decodeProjects(JSON.stringify(items)),items);});
import {readFileSync,existsSync} from 'node:fs';
test('publication : les modules sont versionnés, incluant toutes leurs dépendances',()=>{const v=JSON.parse(readFileSync('package.json','utf8')).version;const html=readFileSync('dist/index.html','utf8');assert.ok(html.includes(`js-v${v}/app.js`));for(const file of ['app','engine','viewer','depth','occlusion'])assert.ok(existsSync(`dist/js-v${v}/${file}.js`));});
