import {privateKeys,type LocalStore} from './local-scope.js';
import {decodeProjects} from './engine.js';
import {validShopping} from './shopping.js';
import {validMaterialLibrary} from './materials.js';
import {validLibrary} from './assembly.js';
import {validOffers} from './suppliers.js';
import {readCandidates} from './catalog-candidates.js';
import {validHistory} from './price-history.js';
export const backupLimit=10*1024*1024;
type Key=typeof privateKeys[number];
type Values=Record<Key,string|null>;
export type LocalBackup={schema:'plankeo-local-backup-v1';createdAt:string;values:Values};
const bytes=(s:string)=>new TextEncoder().encode(s).length;
export function rawValues(store:LocalStore):Values{return Object.fromEntries(privateKeys.map(k=>[k,store.getItem(k)])) as Values;}
const unchanged=(a:Values,b:Values)=>privateKeys.every(k=>a[k]===b[k]);
export function validateBackup(input:unknown):LocalBackup{
 if(!input||typeof input!=='object')throw Error('Sauvegarde invalide.');
 const b=input as LocalBackup;
 if(b.schema!=='plankeo-local-backup-v1'||typeof b.createdAt!=='string'||!Number.isFinite(Date.parse(b.createdAt))||!b.values||typeof b.values!=='object'||Array.isArray(b.values)||Object.keys(b.values).length!==privateKeys.length||!privateKeys.every(k=>Object.hasOwn(b.values,k)&&(b.values[k]===null||typeof b.values[k]==='string')))throw Error('Format de sauvegarde inconnu ou incomplet.');
 if(bytes(JSON.stringify(b))>backupLimit)throw Error('Sauvegarde supérieure à 10 Mio.');
 const v=b.values,parse=(k:Key,fallback='[]'):unknown=>JSON.parse(v[k]??fallback);
 const projects=parse('woodbuilder.projects.v1');
 if(!Array.isArray(projects)||!projects.length||decodeProjects(JSON.stringify(projects)).length!==projects.length||!projects.every(p=>typeof p.id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(p.id)&&!['constructor','prototype','__proto__'].includes(p.id)))throw Error('Projets absents ou invalides.');
 const active=v['woodbuilder.active.v1'];if(active!==null&&!projects.some(p=>p.id===active))throw Error('Projet actif introuvable.');
 const shopping=parse('woodbuilder.shopping.v1');if(!Array.isArray(shopping)||shopping.length>100||!shopping.every(validShopping)||new Set(shopping.map(x=>x.projectId)).size!==shopping.length)throw Error('Paniers invalides.');
 if(!validMaterialLibrary(parse('woodbuilder.material.library.v1'))||!validLibrary(parse('woodbuilder.hardware.library.v1')))throw Error('Bibliothèques personnelles invalides.');
 if(![null,'1'].includes(v['woodbuilder.material.migrated.v1']))throw Error('Indicateur de migration invalide.');
 if(!validOffers(parse('woodbuilder.supplier.offers.v1')))throw Error('Offres personnelles invalides.');
 readCandidates({schema:'plankeo-candidates-v1',candidates:parse('woodbuilder.supplier.candidates.v1')});
 if(v['woodbuilder.supplier.price-history.v1']!==null&&!validHistory(parse('woodbuilder.supplier.price-history.v1','null')))throw Error('Historique tarifaire invalide.');
 // Reconstruct from the allowlist only; never import a token, namespace, or arbitrary key.
 return {schema:b.schema,createdAt:b.createdAt,values:Object.fromEntries(privateKeys.map(k=>[k,v[k]])) as Values};
}
export function captureBackup(store:LocalStore,createdAt=new Date().toISOString()):LocalBackup{return validateBackup({schema:'plankeo-local-backup-v1',createdAt,values:rawValues(store)});}
export function backupSummary(b:LocalBackup){const count=(k:Key)=>JSON.parse(b.values[k]??'[]').length as number;return {projects:count('woodbuilder.projects.v1'),shopping:count('woodbuilder.shopping.v1'),materials:count('woodbuilder.material.library.v1'),hardware:count('woodbuilder.hardware.library.v1'),offers:count('woodbuilder.supplier.offers.v1'),candidates:count('woodbuilder.supplier.candidates.v1')};}
export function restoreBackup(store:LocalStore,input:LocalBackup,expected:Values){
 const b=validateBackup(input),before=rawValues(store);
 if(!unchanged(before,expected))throw Error('Les données locales ont changé : rechargez le fichier et vérifiez les autres onglets.');
 const touched:Key[]=[];
 try{for(const k of privateKeys){const val=b.values[k];if(val===before[k])continue;touched.push(k);if(val===null)store.removeItem(k);else store.setItem(k,val);}if(!unchanged(rawValues(store),b.values))throw Error('Vérification après écriture impossible.');}
 catch{let ok=true;for(const k of touched.reverse())try{const v=before[k];if(v===null)store.removeItem(k);else store.setItem(k,v);}catch{ok=false;}try{ok=ok&&unchanged(rawValues(store),before);}catch{ok=false;}throw Error(ok?'Restauration annulée : les données précédentes ont été conservées.':'Restauration locale partielle possible : utilisez le fichier de secours exporté.');}
}
