import {validMaterial,presets,type Material} from './materials.js';
import {validReference,hardwarePresets,type Reference} from './assembly.js';
import {configuration} from './catalog-cloud.js';
export type OfficialLibrary={materials:Material[];hardware:Reference[]};
export type LibraryRow={kind:'material'|'hardware';id:string;payload:unknown};
const cacheKey='woodbuilder.official-library.v1';
export function decodeLibrary(rows:unknown):OfficialLibrary{
 if(!Array.isArray(rows)||rows.length>1000)throw Error('Catalogue officiel invalide.');
 const materials:Material[]=[],hardware:Reference[]=[],seen=new Set<string>();
 for(const r of rows){if(!r||!['material','hardware'].includes(r.kind)||typeof r.id!=='string'||seen.has(r.kind+':'+r.id)||r.payload?.id!==r.id)throw Error('Référence officielle invalide.');seen.add(r.kind+':'+r.id);if(r.kind==='material'&&validMaterial(r.payload))materials.push({...r.payload});else if(r.kind==='hardware'&&validReference(r.payload)&&(!r.payload.url||/^https:\/\//i.test(r.payload.url)))hardware.push({...r.payload});else throw Error('Caractéristiques officielles invalides.');}
 // Legacy IDs are immutable; existing project snapshots can always resolve them.
 for(const p of presets){const m=materials.find(x=>x.id===p.id);if(!m||Object.keys(p).some(k=>m[k as keyof Material]!==p[k as keyof Material]))throw Error('Référence historique modifiée ou absente.');}
 for(const p of hardwarePresets){const h=hardware.find(x=>x.id===p.id);if(!h||Object.keys(p).some(k=>h[k as keyof Reference]!==p[k as keyof Reference]))throw Error('Quincaillerie historique modifiée ou absente.');}
 return {materials,hardware};
}
export function cachedLibrary():OfficialLibrary|null{try{return decodeLibrary(JSON.parse(localStorage.getItem(cacheKey)??'null'));}catch{return null;}}
export async function fetchOfficialLibrary():Promise<OfficialLibrary>{
 const c=await configuration();if(!c)throw Error('Backend non configuré.');
 const response=await fetch(c.url+'/rest/v1/plankeo_library?select=kind,id,payload&order=kind,id&limit=1000',{headers:{apikey:c.key},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Catalogue officiel indisponible.');
 const rows:unknown=await response.json(),library=decodeLibrary(rows);try{localStorage.setItem(cacheKey,JSON.stringify(rows));}catch{}return library;
}
