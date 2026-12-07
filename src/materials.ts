import {validCutSettings,validCutFormats,type CutSettings,type CutFormat} from './cut-settings.js';
import type {Part,Template,Params} from './engine.js';
import {assemblyHardware,assemblyComplete,validAssembly,type Assembly} from './assembly.js';
export type Grain='length'|'width'|'none';
export type Material={id:string;name:string;kind:string;color:string;length:number;width:number;thickness:number;price:number|null;grain:boolean};
export type PartSpec={materialId?:string;grain?:Grain;edges?:[boolean,boolean,boolean,boolean]};
export type Hardware={id:string;name:string;unit:string;quantity:number;price:number|null;referenceId?:string};
export type Workshop={custom:Material[];parts:Record<string,PartSpec>;hardware:Hardware[];edgePrice:number|null;cutSettings?:CutSettings;cutFormats?:CutFormat[];assembly?:Assembly};
const stock=(id:string,name:string,kind:string,color:string,thickness:number,grain:boolean):Material=>({id,name,kind,color,length:2500,width:1250,thickness,price:null,grain});
export const presets:readonly Material[]=[stock('ply-18','Contreplaqué bouleau 18 mm','Contreplaqué','#d5b68b',18,true),stock('ply-15','Contreplaqué peuplier 15 mm','Contreplaqué','#e3c9a0',15,true),stock('ply-6','Contreplaqué 6 mm','Contreplaqué','#d5b68b',6,true),stock('mdf-18','MDF brut 18 mm','MDF','#ad906a',18,false),stock('osb-18','OSB 18 mm','OSB','#bd9b64',18,false),stock('mel-18','Mélaminé blanc 18 mm','Mélaminé','#e4e0d7',18,false),stock('oak-18','Chêne massif 18 mm','Bois massif','#c29b6d',18,true),stock('oak-25','Chêne massif 25 mm','Bois massif','#c29b6d',25,true),stock('pine-25','Pin massif 25 mm','Bois massif','#e2c08d',25,true),stock('mdf-6','MDF 6 mm','MDF','#ad906a',6,false)];
export const kinds=['Contreplaqué','MDF','OSB','Mélaminé','Bois massif','Aggloméré','Autre'] as const;
export const emptyWorkshop=():Workshop=>({custom:[],parts:{},hardware:[],edgePrice:null});
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown,max=100):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const idOK=(x:unknown):x is string=>str(x,100)&&/^[a-zA-Z0-9_-]+$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max;
const priceOK=(x:unknown):x is number|null=>x===null||(typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000000);
export function validMaterial(x:unknown):x is Material{return record(x)&&idOK(x.id)&&str(x.name)&&str(x.kind)&&typeof x.color==='string'&&/^#[a-f0-9]{6}$/i.test(x.color)&&integer(x.length,100,10000)&&integer(x.width,100,10000)&&integer(x.thickness,3,50)&&priceOK(x.price)&&typeof x.grain==='boolean';}
export function validWorkshop(x:unknown):x is Workshop{
 if(!record(x)||!Array.isArray(x.custom)||x.custom.length>100||!x.custom.every(validMaterial)||!record(x.parts)||Object.keys(x.parts).length>300||!Array.isArray(x.hardware)||x.hardware.length>100||!priceOK(x.edgePrice)||(x.cutSettings!==undefined&&!validCutSettings(x.cutSettings))||(x.cutFormats!==undefined&&!validCutFormats(x.cutFormats))||(x.assembly!==undefined&&!validAssembly(x.assembly)))return false;
 const ids=new Set(presets.map(m=>m.id)),customIds=new Set<string>();for(const m of x.custom){if(customIds.has(m.id))return false;customIds.add(m.id);ids.add(m.id);}
 for(const [id,p] of Object.entries(x.parts)){if(!idOK(id)||!record(p)||p.materialId!==undefined&&(!idOK(p.materialId)||!ids.has(p.materialId))||p.grain!==undefined&&(typeof p.grain!=='string'||!['length','width','none'].includes(p.grain))||p.edges!==undefined&&(!Array.isArray(p.edges)||p.edges.length!==4||!p.edges.every(e=>typeof e==='boolean')))return false;}
 const hwIds=new Set<string>();for(const h of x.hardware){if(!record(h)||!idOK(h.id)||hwIds.has(h.id)||!str(h.name)||!str(h.unit,30)||!integer(h.quantity,1,100000)||!priceOK(h.price)||(h.referenceId!==undefined&&!idOK(h.referenceId)))return false;hwIds.add(h.id);}
 return true;
}
let officialMaterials:Material[]=[...presets];
export function setOfficialMaterials(rows:readonly Material[]){officialMaterials=rows.map(m=>({...m}));}
export const materials=(w:Workshop):Material[]=>[...w.custom,...presets.map(m=>officialMaterials.find(x=>x.id===m.id)??m).filter(m=>!w.custom.some(x=>x.id===m.id))];
export function partSpec(w:Workshop,p:Part):PartSpec{return Object.hasOwn(w.parts,p.id)?w.parts[p.id]:{};}
export function materialFor(w:Workshop,p:Part):Material|undefined{return materials(w).find(m=>m.id===partSpec(w,p).materialId&&m.thickness===p.cut[2]);}
export function grainFor(w:Workshop,p:Part):Grain{const m=materialFor(w,p);return m&&!m.grain?'none':partSpec(w,p).grain??'length';}
export function edgeLength(p:Part,s:PartSpec):number{const e=s.edges??[];return ((Number(!!e[0])+Number(!!e[1]))*p.cut[0]+(Number(!!e[2])+Number(!!e[3]))*p.cut[1])/1000;}
export function fitsStock(p:Part,m:Material,grain:Grain):boolean{const [l,w,t]=p.cut;if(t!==m.thickness)return false;const normal=l<=m.length&&w<=m.width,rotated=w<=m.length&&l<=m.width;return grain==='length'?normal:grain==='width'?rotated:normal||rotated;}
export function assignMaterial(w:Workshop,parts:readonly Part[],id:string|undefined):number{const m=materials(w).find(x=>x.id===id);let count=0;for(const p of parts){if(id&&(!m||m.thickness!==p.cut[2]))continue;const s={...partSpec(w,p)};if(id)s.materialId=id;else delete s.materialId;w.parts[p.id]=s;count++;}return count;}
/** Remove stale references rather than silently assign a mismatched panel thickness. */
export function reconcile(w:Workshop,parts:readonly Part[]){if(w.cutFormats){const ids=new Set(materials(w).map(m=>m.id));w.cutFormats=w.cutFormats.filter(f=>ids.has(f.materialId));}const active=new Map(parts.map(p=>[p.id,p]));for(const id of Object.keys(w.parts)){const p=active.get(id);if(!p){delete w.parts[id];continue;}if(w.parts[id].materialId&&!materialFor(w,p))delete w.parts[id].materialId;}}
export function allHardware(w:Workshop,parts:readonly Part[]):Hardware[]{return [...w.hardware,...assemblyHardware(w.assembly,parts)];}
export function summarize(w:Workshop,parts:readonly Part[]){
 const groups=new Map<string,{material:Material;area:number;count:number;unfit:number}>();let unassigned=0,unassignedArea=0,edges=0;
 for(const p of parts){const area=p.cut[0]*p.cut[1]/1e6,m=materialFor(w,p);edges+=edgeLength(p,partSpec(w,p));if(!m){unassigned++;unassignedArea+=area;continue;}const row=groups.get(m.id)??{material:m,area:0,count:0,unfit:0};row.area+=area;row.count++;if(!fitsStock(p,m,grainFor(w,p)))row.unfit++;groups.set(m.id,row);}
 const rows=[...groups.values()].map(g=>{const sheetArea=g.material.length*g.material.width/1e6,minSheets=Math.ceil(g.area/sheetArea-1e-10);return {...g,minSheets,netCost:g.material.price===null?null:g.area/sheetArea*g.material.price};});
 const edgeCost=edges===0?0:w.edgePrice===null?null:edges*w.edgePrice;
 const hardware=allHardware(w,parts),assemblyValid=assemblyComplete(w.assembly,parts);
 const hardwareCost=hardware.reduce((s,h)=>s+(h.price??0)*h.quantity,0);
 const knownTotal=rows.reduce((s,r)=>s+(r.netCost??0),0)+(edgeCost??0)+hardwareCost;
 return {rows,unassigned,unassignedArea,edges,edgeCost,hardwareCost,knownTotal,assemblyValid,complete:assemblyValid&&unassigned===0&&rows.every(r=>r.netCost!==null&&r.unfit===0)&&edgeCost!==null&&hardware.every(h=>h.price!==null)};
}
export function suggestions(template:Template,p:Params,parts:readonly Part[]):Hardware[]{const out:Hardware[]=[];const add=(id:string,name:string,unit:string,quantity:number)=>{if(quantity>0)out.push({id,name,unit,quantity,price:null});};
 if(template==='cabinet'){const n=parts.filter(x=>x.id.startsWith('door-')).length;add('hinges','Charnières (quantité à valider selon porte)','pièce',2*n);add('handles','Poignées','pièce',n);}
 if(template==='dresser'){const n=p.drawers??3;add('slides','Glissières (longueur et jeu à valider)','paire',n);add('handles','Poignées','pièce',n);}
 if(template==='chest')add('hinges','Charnières de couvercle (retenue à prévoir)','pièce',2);
 const shelves=parts.filter(x=>x.label==='Tablettes intérieures').length;if(shelves)add('pins','Taquets si tablettes amovibles','pièce',4*shelves);
 return out;
}
const safe=(v:unknown)=>{let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
const line=(a:unknown[])=>a.map(safe).join(';');
export function workshopCSV(w:Workshop,parts:readonly Part[]):string{return '\ufeff'+[line(['ID','Pièce','Longueur mm','Largeur mm','Épaisseur mm','Matériau','Fil','Chant L1','Chant L2','Chant l1','Chant l2','Chants m']),...parts.map(p=>{const s=partSpec(w,p);return line([p.id,p.label,...p.cut,materialFor(w,p)?.name??'Non affecté',grainFor(w,p),...(s.edges??[false,false,false,false]).map(e=>e?'Oui':'Non'),edgeLength(p,s).toFixed(3)]);})].join('\r\n')+'\r\n';}
export function shoppingCSV(w:Workshop,parts:readonly Part[]):string{const s=summarize(w,parts);return '\ufeff'+[line(['Catégorie','Article','Quantité','Unité','Coût net connu EUR','Note']),...s.rows.map(r=>line(['Panneaux',r.material.name,r.minSheets,'panneau min.',r.netCost?.toFixed(2)??'',r.unfit?'Pièce hors format — non achetable en l’état':'Borne surfacique, hors optimisation'])),...(s.unassigned?[line(['Panneaux','Non affectés',s.unassigned,'pièce','','Matériau à définir'])]:[]),...(s.edges?[line(['Chants','Longueur nette',s.edges.toFixed(3),'m',s.edgeCost?.toFixed(2)??'','Hors marge'])]:[]),...(!s.assemblyValid?[line(['Assemblages','Jonctions à revoir','','','','Fixations non valides exclues du calcul'])]:[]),...allHardware(w,parts).map(h=>line(['Quincaillerie',h.name,h.quantity,h.unit,h.price===null?'':(h.price*h.quantity).toFixed(2),'À vérifier']))].join('\r\n')+'\r\n';}
/** Determine panel face grain axis from actual cut dimensions; ties deterministic. */
export function cutAxes(p:Part):[number,number,number]{for(const a of [0,1,2])for(const b of [0,1,2])if(a!==b){const c=3-a-b;if(Math.abs(p.size[a]-p.cut[0])<1e-6&&Math.abs(p.size[b]-p.cut[1])<1e-6&&Math.abs(p.size[c]-p.cut[2])<1e-6)return [a,b,c];}return [0,2,1];}

/** Generic library entries are independent of immutable project snapshots. */
export function validMaterialLibrary(v:unknown):v is Material[]{if(!Array.isArray(v)||v.length>500||!v.every(validMaterial))return false;const ids=new Set(presets.map(m=>m.id));for(const m of v){if(ids.has(m.id))return false;ids.add(m.id);}return true;}
export function mergeMaterialLibrary(library:readonly Material[],incoming:readonly Material[]):Material[]{const out=library.map(m=>({...m}));for(const m of incoming){if(!validMaterial(m)||out.length>=500||presets.some(p=>p.id===m.id))continue;const equivalent=out.some(x=>x.name===m.name&&x.kind===m.kind&&x.color===m.color&&x.length===m.length&&x.width===m.width&&x.thickness===m.thickness&&x.price===m.price&&x.grain===m.grain);if(equivalent)continue;let id=m.id,n=1;while(out.some(x=>x.id===id))id=m.id.slice(0,90)+'-m'+n++;out.push({...m,id});}return out;}
export function materialChoices(w:Workshop,library:readonly Material[]):Material[]{const saved=materials(w);return [...saved,...library.filter(m=>!saved.some(x=>x.id===m.id))];}
export function snapshotMaterial(w:Workshop,library:readonly Material[],id:string|undefined):boolean{if(!id||w.custom.some(m=>m.id===id))return true;const m=library.find(m=>m.id===id)??materials(w).find(m=>m.id===id);if(!m||w.custom.length>=100)return false;w.custom.push({...m});return true;}
