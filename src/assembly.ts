import type {Part,Vec} from './engine.js';
import type {Hardware} from './materials.js';
export const families=['Vis à bois','Tourillons','Confirmats','Inserts filetés','Boulons','Écrous','Rondelles','Équerres','Taquets','Tasseaux','Charnières','Glissières','Poignées','Pieds','Aimants','Excentriques','Lamelles','Autre'] as const;
export type Family=typeof families[number];
export type Reference={id:string;name:string;family:Family;length:number;diameter:number;width:number;material:string;finish:string;unit:string;pack:number;price:number|null;reference:string;url:string};
const ref=(id:string,name:string,family:Family,length:number,diameter:number,width:number,material='Acier',unit='pièce'):Reference=>({id,name,family,length,diameter,width,material,finish:'',unit,pack:1,price:null,reference:'',url:''});
export const hardwarePresets:readonly Reference[]=[
 ref('vis-350','Vis à bois 3,5 × 30','Vis à bois',30,3.5,0),ref('vis-440','Vis à bois 4 × 40','Vis à bois',40,4,0),ref('vis-450','Vis à bois 4 × 50','Vis à bois',50,4,0),ref('vis-560','Vis à bois 5 × 60','Vis à bois',60,5,0),
 ref('dowel-630','Tourillon 6 × 30','Tourillons',30,6,0,'Bois'),ref('dowel-830','Tourillon 8 × 30','Tourillons',30,8,0,'Bois'),ref('dowel-840','Tourillon 8 × 40','Tourillons',40,8,0,'Bois'),ref('dowel-1040','Tourillon 10 × 40','Tourillons',40,10,0,'Bois'),
 ref('confirmat-750','Confirmat 7 × 50','Confirmats',50,7,0),ref('insert-m6','Insert fileté M6 (générique)','Inserts filetés',15,10,0,'Laiton'),ref('bolt-m6','Boulon M6 × 30','Boulons',30,6,0),ref('nut-m6','Écrou M6','Écrous',5,6,0),ref('washer-m6','Rondelle M6','Rondelles',1,6,12),
 ref('angle-40','Équerre 40 × 40','Équerres',40,0,40),ref('pin-5','Taquet Ø 5','Taquets',16,5,0),ref('cleat-30','Tasseau 30 × 30, longueur 1 m','Tasseaux',1000,0,30,'Bois'),ref('hinge-35','Charnière invisible Ø 35 (générique)','Charnières',0,35,0),ref('hinge-flat','Charnière plate 40 mm','Charnières',40,0,40),ref('slide-350','Glissières 350 mm (paire)','Glissières',350,0,0,'Acier','paire'),ref('slide-450','Glissières 450 mm (paire)','Glissières',450,0,0,'Acier','paire'),ref('handle-128','Poignée entraxe 128 mm','Poignées',128,0,0),ref('foot-100','Pied 100 mm','Pieds',100,0,0),ref('magnet','Loqueteau magnétique','Aimants',0,0,0),ref('cam-15','Excentrique Ø 15 (générique)','Excentriques',0,15,0),ref('biscuit-20','Lamelle n° 20 (générique)','Lamelles',56,0,23,'Bois')];
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v:unknown,max:number,empty=false):v is string=>typeof v==='string'&&v.length<=max&&(empty||v.trim().length>0);
const num=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const int=(v:unknown,min:number,max:number):v is number=>num(v,min,max)&&Number.isInteger(v);
export function validReference(v:unknown):v is Reference{return record(v)&&str(v.id,100)&&/^[a-zA-Z0-9_-]+$/.test(v.id)&&str(v.name,100)&&families.includes(v.family as Family)&&num(v.length,0,10000)&&num(v.diameter,0,1000)&&num(v.width,0,10000)&&str(v.material,100,true)&&str(v.finish,100,true)&&str(v.unit,30)&&int(v.pack,1,100000)&&(v.price===null||num(v.price,0,1000000))&&str(v.reference,100,true)&&str(v.url,500,true)&&(v.url===''||/^https?:\/\/[^\s]+$/i.test(v.url));}
export function validLibrary(v:unknown):v is Reference[]{if(!Array.isArray(v)||v.length>200||!v.every(validReference))return false;const ids=new Set(hardwarePresets.map(r=>r.id));for(const r of v){if(ids.has(r.id))return false;ids.add(r.id);}return true;}
export type Joint={id:string;a:Part;b:Part;axis:number;sign:1|-1;min:Vec;max:Vec;kind:'face-edge'|'face-face'|'edge-edge';face?:Part;edge?:Part;direction?:1|-1;longAxis:number;shortAxis:number};
export type JointConfig={jointId:string;labels:[string,string];ref:Reference;count:number;offset:number};
export type Assembly={joints:JointConfig[]};
export function validAssembly(v:unknown):v is Assembly{if(!record(v)||!Array.isArray(v.joints)||v.joints.length>300)return false;const seen=new Set<string>();for(const j of v.joints){if(!record(j)||!str(j.jointId,250)||seen.has(j.jointId)||!Array.isArray(j.labels)||j.labels.length!==2||!j.labels.every(x=>str(x,100))||!validReference(j.ref)||!int(j.count,1,20)||!num(j.offset,0,10000))return false;seen.add(j.jointId);}return true;}
const EPS=1e-6;
const low=(p:Part,i:number)=>p.center[i]-p.size[i]/2,high=(p:Part,i:number)=>p.center[i]+p.size[i]/2;
function thickAxis(p:Part){for(const i of [0,1,2])for(const j of [0,1,2])if(i!==j){const k=3-i-j;if(Math.abs(p.size[i]-p.cut[0])<EPS&&Math.abs(p.size[j]-p.cut[1])<EPS&&Math.abs(p.size[k]-p.cut[2])<EPS)return k;}return -1;}
export function detectJoints(parts:readonly Part[]):Joint[]{const out:Joint[]=[];const sorted=[...parts].sort((a,b)=>a.id.localeCompare(b.id));for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){const a=sorted[i],b=sorted[j];for(const axis of [0,1,2]){const sign=Math.abs(high(a,axis)-low(b,axis))<EPS?1:Math.abs(low(a,axis)-high(b,axis))<EPS?-1:0;if(!sign)continue;const min=[0,1,2].map(k=>Math.max(low(a,k),low(b,k))) as Vec,max=[0,1,2].map(k=>Math.min(high(a,k),high(b,k))) as Vec;const other=[0,1,2].filter(k=>k!==axis);if(other.some(k=>max[k]-min[k]<=EPS))continue;min[axis]=max[axis]=sign===1?high(a,axis):low(a,axis);const fa=thickAxis(a)===axis,fb=thickAxis(b)===axis;const kind=fa&&fb?'face-face':fa||fb?'face-edge':'edge-edge';other.sort((x,y)=>(max[y]-min[y])-(max[x]-min[x])||x-y);out.push({id:`${a.id}|${b.id}|${axis}`,a,b,axis,sign,min,max,kind,face:kind==='face-edge'?(fa?a:b):undefined,edge:kind==='face-edge'?(fa?b:a):undefined,direction:kind==='face-edge'?(fa?sign:-sign) as 1|-1:undefined,longAxis:other[0],shortAxis:other[1]});}}return out;}
export const automaticFamilies:readonly Family[]=['Vis à bois','Tourillons','Confirmats'];
export type Marker={start:Vec;end:Vec;point:Vec;diameter:number;family:Family;collision?:boolean};
export type Hole={partId:string;partLabel:string;point:Vec;local:Vec;axis:number;direction:1|-1;depth:number;diameter:number|null;kind:string};
export type JointResult={errors:string[];markers:Marker[];holes:Hole[]};
export function planJoint(j:Joint,c:JointConfig):JointResult{const errors:string[]=[],markers:Marker[]=[],holes:Hole[]=[];const fail=(msg:string)=>{errors.push(msg);return {errors,markers,holes};};if(!validAssembly({joints:[c]})||c.jointId!==j.id)return fail('Configuration invalide.');if(c.labels[0]!==j.a.label||c.labels[1]!==j.b.label)return fail('Identité des panneaux modifiée : reconfigurer la jonction.');if(j.kind!=='face-edge'||!j.face||!j.edge||!j.direction)return fail('La pose automatique est limitée aux jonctions face-chant.');const r=c.ref;if(!automaticFamilies.includes(r.family)||r.diameter<=0||r.length<=0||r.unit!=='pièce')return fail('Choisir une vis, un confirmat ou un tourillon vendu à la pièce, avec diamètre et longueur.');const span=j.max[j.longAxis]-j.min[j.longAxis],narrow=j.max[j.shortAxis]-j.min[j.shortAxis],d=r.diameter,th=j.face.size[j.axis],into=j.edge.size[j.axis],dowel=r.family==='Tourillons';if(narrow<d+2)return fail('Recouvrement trop étroit pour ce diamètre (marge géométrique de 1 mm).');if(c.count>1&&(c.offset<d/2+1||span-2*c.offset<(c.count-1)*(d+2)))return fail('Entraxe ou retrait insuffisant pour ces fixations.');if(c.count===1&&span<d+2)return fail('Longueur de jonction insuffisante.');if(dowel?(r.length/2>=th-EPS||r.length/2>=into-EPS):(r.length<=th||r.length-th>=into-EPS))return fail('Longueur incompatible : profondeur insuffisante ou risque de traverser le panneau.');const axis=j.axis,dir=j.direction;const shift=(p:Vec,t:number)=>{const q=[...p] as Vec;q[axis]+=t*dir;return q;};const addHole=(p:Part,point:Vec,direction:1|-1,depth:number,diameter:number|null,kind:string)=>holes.push({partId:p.id,partLabel:p.label,point,local:point.map((v,k)=>v-low(p,k)) as Vec,axis,direction,depth,diameter,kind});for(let i=0;i<c.count;i++){const point=j.min.map((v,k)=>(v+j.max[k])/2) as Vec;point[j.longAxis]=j.min[j.longAxis]+(c.count===1?span/2:c.offset+i*(span-2*c.offset)/(c.count-1));const start=shift(point,dowel?-r.length/2:-th),end=shift(point,dowel?r.length/2:r.length-th);markers.push({start,end,point,diameter:d,family:r.family});if(dowel){addHole(j.face,point,-dir as 1|-1,r.length/2,d,'Logement tourillon nominal');addHole(j.edge,point,dir,r.length/2,d,'Logement tourillon nominal');}else{addHole(j.face,start,dir,th,null,'Passage / fraisage à définir');addHole(j.edge,point,dir,r.length-th,null,'Avant-trou à définir');}}return {errors,markers,holes};}
export function assemblyStatus(a:Assembly|undefined,parts:readonly Part[],joints?:Joint[]){if(!a?.joints.length)return [];const map=new Map((joints??detectJoints(parts)).map(j=>[j.id,j]));const states=(a?.joints??[]).map(c=>{const joint=map.get(c.jointId);return {config:c,joint,result:joint?planJoint(joint,c):{errors:['Jonction disparue : reconfigurer ou retirer.'],markers:[],holes:[]} as JointResult};});
 const conflicts=new Set<number>();const items=states.flatMap((s,i)=>s.result.markers.map(m=>({m,i})));items.sort((a,b)=>Math.min(a.m.start[0],a.m.end[0])-a.m.diameter/2-(Math.min(b.m.start[0],b.m.end[0])-b.m.diameter/2));
 for(let x=0;x<items.length;x++){const a=items[x],max=Math.max(a.m.start[0],a.m.end[0])+a.m.diameter/2;for(let y=x+1;y<items.length;y++){const b=items[y];if(Math.min(b.m.start[0],b.m.end[0])-b.m.diameter/2>max)break;if(a.i!==b.i&&markersCollide(a.m,b.m)){a.m.collision=b.m.collision=true;conflicts.add(a.i);conflicts.add(b.i);}}}for(const i of conflicts)states[i].result.errors.push('Collision potentielle avec une fixation d’une autre jonction. Modifier le retrait, le nombre ou la référence.');return states;}
export function assemblyHardware(a:Assembly|undefined,parts:readonly Part[]):Hardware[]{if(!a?.joints.length)return [];const out=new Map<string,Hardware>();for(const s of assemblyStatus(a,parts)){if(s.result.errors.length)continue;const r=s.config.ref,key=JSON.stringify([r.id,r.name,r.unit,r.price,r.length,r.diameter,r.width]);const row=out.get(key);if(row)row.quantity+=s.config.count;else out.set(key,{id:'assembly-'+out.size,name:r.name+' (assemblage)',unit:r.unit,quantity:s.config.count,price:r.price,referenceId:r.id});}return [...out.values()];}
export function assemblyComplete(a:Assembly|undefined,parts:readonly Part[]){return !a?.joints.length||assemblyStatus(a,parts).every(s=>!s.result.errors.length);}
const csvCell=(v:unknown)=>{let s=String(v??'');if(/^\s*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
const mm=(v:number)=>Math.round(v*1000)/1000;
export function drillingCSV(a:Assembly|undefined,parts:readonly Part[]){const rows:unknown[][]=[['Jonction','Pièce ID','Pièce','Type','X local mm','Y local mm','Z local mm','Axe','Sens','Profondeur nominale mm','Diamètre nominal mm','Note']];for(const s of assemblyStatus(a,parts)){if(s.result.errors.length){rows.push([s.config.jointId,'','','Non valide','','','','','','',''+s.result.errors.join(' ')]);continue;}for(const h of s.result.holes)rows.push([s.config.jointId,h.partId,h.partLabel,h.kind,...h.local.map(mm),['X','Y','Z'][h.axis],h.direction,mm(h.depth),h.diameter??'','Origine : coin min. XYZ du panneau, repère meuble ; vérifier fabricant, jeux et perçage.']);}return '\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')+'\r\n';}


/** Axis-aligned nominal fixation segments, conservative capsule envelope (mm). */
export function markersCollide(a:Marker,b:Marker):boolean{
 let d2=0;for(let i=0;i<3;i++){const alo=Math.min(a.start[i],a.end[i]),ahi=Math.max(a.start[i],a.end[i]),blo=Math.min(b.start[i],b.end[i]),bhi=Math.max(b.start[i],b.end[i]);const gap=Math.max(0,alo-bhi,blo-ahi);d2+=gap*gap;}
 return d2<=((a.diameter+b.diameter)/2)**2+1e-8;
}
export function planAgainst(j:Joint,c:JointConfig,a:Assembly|undefined,parts:readonly Part[]):JointResult{
 const p=planJoint(j,c);if(p.errors.length)return p;
 const others=assemblyStatus({joints:(a?.joints??[]).filter(x=>x.jointId!==j.id)},parts).flatMap(s=>s.result.markers);
 for(const m of p.markers)if(others.some(n=>markersCollide(m,n))){m.collision=true;}
 if(p.markers.some(m=>m.collision))p.errors.push('Collision potentielle avec une fixation déjà enregistrée. Décaler les fixations ou changer de référence.');
 return p;
}
export function proposeAll(a:Assembly|undefined,parts:readonly Part[]){
 const existing=a?.joints??[],joints=detectJoints(parts),ids=new Set(existing.map(c=>c.jointId)),occupied=assemblyStatus(a,parts,joints).flatMap(s=>s.result.markers);
 const refs=['vis-440','vis-350','vis-450','vis-560','dowel-630','dowel-830'].map(id=>hardwarePresets.find(r=>r.id===id)!);
 const additions:JointConfig[]=[],unresolved:string[]=[];
 for(const j of joints){if(ids.has(j.id))continue;if(j.kind!=='face-edge'||existing.length+additions.length>=300){unresolved.push(j.id);continue;}
  const span=j.max[j.longAxis]-j.min[j.longAxis];let found=false;
  search:for(const count of [2,1])for(const offset of [...new Set([20,25,30,35,40,50,60,10,15].map(o=>Math.min(o,span/4)))])for(const ref of refs){
   const c:JointConfig={jointId:j.id,labels:[j.a.label,j.b.label],ref,count,offset};const p=planJoint(j,c);
   if(p.errors.length||p.markers.some(m=>occupied.some(n=>markersCollide(m,n))))continue;
   additions.push(c);occupied.push(...p.markers);found=true;break search;
  }
  if(!found)unresolved.push(j.id);
 }
 return {additions,unresolved};
}
/** Proposals are never persisted or counted as purchases before explicit validation. */
export function fixationPreview(a:Assembly|undefined,parts:readonly Part[]){
 const states=assemblyStatus(a,parts);
 if(states.length)return {markers:states.flatMap(s=>s.result.markers),provisional:false,invalid:states.filter(s=>s.result.errors.length>0).length};
 const p=proposeAll(a,parts);
 return {markers:assemblyStatus({joints:p.additions},parts).flatMap(s=>s.result.markers),provisional:true,invalid:0};
}
