import type {Source} from './catalog-cloud.js';
export function discoveryRows(x:unknown,known:readonly Source[],validate:(s:Source)=>boolean):Source[]{
 const v=x as {schema?:string;sources?:unknown};
 if(!v||v.schema!=='plankeo-source-discovery-v1'||!Array.isArray(v.sources)||!v.sources.length||v.sources.length>100)throw Error('Découverte invalide : 1 à 100 pistes.');
 const seen=new Set(known.map(s=>s.url)),out:Source[]=[];
 for(const raw of v.sources){if(!raw||typeof raw.url!=='string'||typeof raw.supplier_id!=='string'||raw.enabled!==false||raw.permission!==''||raw.id!==undefined)throw Error('Toute piste doit être désactivée et sans autorisation héritée.');
 const row:Source={supplier_id:raw.supplier_id,url:raw.url,enabled:false,permission:''};
 if(!validate(row))throw Error('Domaine ou URL invalide.');
 if(seen.has(row.url))continue;seen.add(row.url);out.push(row);}
 if(known.length+out.length>500)throw Error('Limite de 500 sources.');
 return out;
}
