import {safeURL,suppliers,type Offer} from './suppliers.js';
export type Candidate={id:string;supplierId:string;url:string;name:string;sku:string;ean:string;seller:string;observed:string;price:number|null;stock:Offer['stock'];notes:string};
const hosts:Record<string,string[]>={'castorama':['castorama.fr','www.castorama.fr'],'brico-depot':['bricodepot.fr','www.bricodepot.fr'],'leroy-merlin':['leroymerlin.fr','www.leroymerlin.fr'],'manomano':['manomano.fr','www.manomano.fr']};
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v:unknown,n:number,empty=false):v is string=>typeof v==='string'&&v.length<=n&&(empty||v.trim().length>0);
export function validCandidate(v:unknown):v is Candidate{
 if(!rec(v)||!str(v.id,100)||!str(v.supplierId,100)||!suppliers.some(s=>s.id===v.supplierId)||!safeURL(v.url)||!str(v.name,240)||!str(v.sku,100,true)||!str(v.ean,14,true)||!(v.ean===''||/^(?:\d{8}|\d{12,14})$/.test(v.ean))||!str(v.seller,160,true)||!str(v.observed,10)||!/^\d{4}-\d{2}-\d{2}$/.test(v.observed)||!str(v.notes,1000,true)||!['unknown','available','unavailable'].includes(String(v.stock))||!(v.price===null||typeof v.price==='number'&&Number.isFinite(v.price)&&v.price>=0&&v.price<=1e6))return false;
 const d=new Date(v.observed+'T00:00:00Z'),u=new URL(v.url);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v.observed&&(hosts[v.supplierId]??[]).includes(u.hostname)&&(!u.port||u.port==='443')&&!u.hash;
}
export function readCandidates(v:unknown):Candidate[]{if(!rec(v)||v.schema!=='plankeo-candidates-v1'||!Array.isArray(v.candidates)||v.candidates.length>500||!v.candidates.every(validCandidate)||new Set(v.candidates.map(c=>c.id)).size!==v.candidates.length)throw Error('Fichier de collecte invalide (500 candidats maximum).');return v.candidates;}
