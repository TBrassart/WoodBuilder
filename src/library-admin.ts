import {validMaterial,type Material} from './materials.js';
import {validReference,type Reference} from './assembly.js';
import {safeURL} from './suppliers.js';
export type LibraryEntry={kind:'material';id:string;payload:Material}|{kind:'hardware';id:string;payload:Reference};
export type AdminLibraryRow=LibraryEntry&{revision:number;updated_at:string};
const idOK=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
const materialFields=['id','name','kind','color','length','width','thickness','price','grain'];
const hardwareFields=['id','name','family','length','diameter','width','material','finish','unit','pack','price','reference','url'];
const exact=(x:object,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function validEntry(v:unknown):v is LibraryEntry{
 if(!v||typeof v!=='object')return false;
 const e=v as LibraryEntry;if(!idOK(e.id)||!e.payload||e.payload.id!==e.id)return false;
 return e.kind==='material'?validMaterial(e.payload)&&exact(e.payload,materialFields):e.kind==='hardware'&&validReference(e.payload)&&exact(e.payload,hardwareFields)&&(!e.payload.url||safeURL(e.payload.url)&&!e.payload.url.includes('@'));
}
export const libraryKey=(r:LibraryEntry)=>r.kind+':'+r.id;
export function decodeAdminRows(v:unknown):AdminLibraryRow[]{
 if(!Array.isArray(v)||v.length>1000||!v.every(r=>validEntry(r)&&Number.isSafeInteger((r as AdminLibraryRow).revision)&&(r as AdminLibraryRow).revision>=1&&typeof (r as AdminLibraryRow).updated_at==='string')||new Set(v.map(libraryKey)).size!==v.length)throw Error('Bibliothèque distante invalide ou trop volumineuse.');
 return v as AdminLibraryRow[];
}
export function importEntries(v:unknown,current:readonly LibraryEntry[]):LibraryEntry[]{
 const o=v as {schema?:string;entries?:unknown};if(!o||o.schema!=='plankeo-official-library-v1'||!Array.isArray(o.entries)||!o.entries.length||o.entries.length>200||!o.entries.every(validEntry))throw Error('Import invalide : 1 à 200 références au format Plankeo.');
 const ids=new Set(current.map(libraryKey)),out:LibraryEntry[]=[];
 for(const r of o.entries){const k=libraryKey(r);if(ids.has(k))throw Error('Identifiant déjà présent : '+k+'. Aucun import effectué.');ids.add(k);out.push({kind:r.kind,id:r.id,payload:r.payload} as LibraryEntry);}
 if(current.length+out.length>1000)throw Error('Limite de 1 000 références atteinte.');
 return out;
}
export function exportEntries(rows:readonly LibraryEntry[]){return {schema:'plankeo-official-library-v1',entries:rows.map(r=>({kind:r.kind,id:r.id,payload:r.payload}))};}
