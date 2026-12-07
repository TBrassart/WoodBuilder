import {decodeProjects,type Project} from './engine.js';
import {validShopping,type Shopping} from './shopping.js';
import {validMaterialLibrary,type Material} from './materials.js';
import {validEntry} from './library-admin.js';
import {validLibrary,type Reference} from './assembly.js';
export type Workspace={schema:'plankeo-workspace-v1';projects:Project[];shopping:Shopping[];materials:Material[];hardware:Reference[]};
export type WorkspaceRow={user_id:string;revision:number;updated_at:string;payload:Workspace};
export type ConflictChoice='abort'|'local'|'remote';
export const workspaceKeys={projects:'woodbuilder.projects.v1',shopping:'woodbuilder.shopping.v1',materials:'woodbuilder.material.library.v1',hardware:'woodbuilder.hardware.library.v1'} as const;
export type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const keys=Object.keys(workspaceKeys) as (keyof typeof workspaceKeys)[];
const idOK=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
export function canonical(v:unknown):string{if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object'){const o=v as Record<string,unknown>;return '{'+Object.keys(o).sort().filter(k=>o[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';}return JSON.stringify(v)??'null';}
export function validWorkspace(x:unknown):x is Workspace{try{if(!x||typeof x!=='object')return false;const w=x as Workspace;if(w.schema!=='plankeo-workspace-v1'||!Array.isArray(w.projects)||w.projects.length<1||w.projects.length>100||decodeProjects(JSON.stringify(w.projects)).length!==w.projects.length||!w.projects.every(p=>idOK(p.id)&&p.name.length<=80)||!Array.isArray(w.shopping)||w.shopping.length>100||!w.shopping.every(s=>validShopping(s)&&idOK(s.projectId))||new Set(w.shopping.map(s=>s.projectId)).size!==w.shopping.length||!validMaterialLibrary(w.materials)||!validLibrary(w.hardware)||!w.materials.every(m=>validEntry({kind:'material',id:m.id,payload:m}))||!w.hardware.every(r=>validEntry({kind:'hardware',id:r.id,payload:r})))return false;return new TextEncoder().encode(JSON.stringify(w)).length<=4_000_000;}catch{return false;}}
export function decodeWorkspaceRow(x:unknown,owner:string):WorkspaceRow{const r=x as WorkspaceRow;if(!r||r.user_id!==owner||!Number.isSafeInteger(r.revision)||r.revision<1||!Number.isFinite(Date.parse(r.updated_at))||!validWorkspace(r.payload))throw Error('Sauvegarde distante invalide ou incompatible.');return r;}
export function readWorkspace(store:Store):Workspace{const data:Record<string,unknown>={schema:'plankeo-workspace-v1'};for(const k of keys)data[k]=JSON.parse(store.getItem(workspaceKeys[k])??'[]');if(!validWorkspace(data))throw Error('Données locales invalides ou trop volumineuses : exportez vos sauvegardes avant correction.');return data;}
export function mergeWorkspaces(local:Workspace,remote:Workspace,choice:ConflictChoice='abort',individual:ReadonlyMap<string,ConflictChoice>=new Map()){
 if(!validWorkspace(local)||!validWorkspace(remote))throw Error('Espace invalide.');
 const conflicts:string[]=[],details:{key:string;label:string;choice:ConflictChoice}[]=[];
 function merge<T>(kind:string,a:T[],b:T[],id:(x:T)=>string,label:(x:T)=>string):T[]{const m=new Map(a.map(x=>[id(x),x]));for(const x of b){const previous=m.get(id(x));if(previous!==undefined&&canonical(previous)!==canonical(x)){const key=kind+':'+id(x),selected=individual.get(key)??choice;conflicts.push(label(previous));details.push({key,label:label(previous),choice:selected});if(selected==='remote')m.set(id(x),x);}else if(previous===undefined)m.set(id(x),x);}return [...m.values()];}
 // Treat project and basket as one unit: never combine purchases with a divergent version of the project.
 type Bundle={id:string;project?:Project;shopping?:Shopping};
 const bundles=(w:Workspace)=>{const m=new Map<string,Bundle>();for(const p of w.projects)m.set(p.id,{id:p.id,project:p});for(const s of w.shopping){const b=m.get(s.projectId)??{id:s.projectId};b.shopping=s;m.set(b.id,b);}return [...m.values()];};
 const merged=merge('project',bundles(local),bundles(remote),b=>b.id,b=>'Projet / achats : '+(b.project?.name??b.id));
 const payload:Workspace={schema:'plankeo-workspace-v1',projects:merged.flatMap(b=>b.project?[b.project]:[]),shopping:merged.flatMap(b=>b.shopping?[b.shopping]:[]),materials:merge('material',local.materials,remote.materials,m=>m.id,m=>'Matériau : '+m.name),hardware:merge('hardware',local.hardware,remote.hardware,r=>r.id,r=>'Quincaillerie : '+r.name)};
 if(!validWorkspace(payload))throw Error('Fusion au-delà des limites ou données incompatibles.');
 return {payload,conflicts,details,blocked:details.some(d=>d.choice==='abort')};
}
export function writeWorkspace(store:Store,next:Workspace,expected:Workspace){if(!validWorkspace(next)||canonical(readWorkspace(store))!==canonical(expected))throw Error('Les données locales ont changé : relancez la comparaison.');const before=keys.map(k=>[workspaceKeys[k],store.getItem(workspaceKeys[k])] as const);try{for(const k of keys)store.setItem(workspaceKeys[k],JSON.stringify(next[k]));}catch{let ok=true;for(const [k,v] of before)try{if(v===null)store.removeItem(k);else store.setItem(k,v);}catch{ok=false;}throw Error(ok?'Stockage plein : restauration locale annulée.':'Échec du stockage et restauration partielle possible : utilisez la sauvegarde JSON exportée avant de réessayer.');}}
