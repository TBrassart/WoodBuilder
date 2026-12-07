import {validOffers,type Offer} from './suppliers.js';
import {seriesKey,dayNumber,type PricePoint,type PriceSeries} from './price-history.js';
export type CatalogCache={schema:'plankeo-shared-catalog-v1';fetchedAt:string;offers:Offer[]};
export const sharedCacheKey='woodbuilder.shared-catalog.v1';
export function validCache(v:unknown):v is CatalogCache{if(!v||typeof v!=='object')return false;const x=v as CatalogCache;return x.schema==='plankeo-shared-catalog-v1'&&typeof x.fetchedAt==='string'&&Number.isFinite(Date.parse(x.fetchedAt))&&validOffers(x.offers);}
export function readCache():CatalogCache|null{try{const v:unknown=JSON.parse(localStorage.getItem(sharedCacheKey)??'null');return validCache(v)?v:null;}catch{return null;}}
export function saveCache(offers:Offer[]):CatalogCache{const cache:CatalogCache={schema:'plankeo-shared-catalog-v1',fetchedAt:new Date().toISOString(),offers};if(!validCache(cache))throw Error('Catalogue partagé invalide.');try{localStorage.setItem(sharedCacheKey,JSON.stringify(cache));}catch{/* memory remains available */}return cache;}
export function combineCatalog(local:readonly Offer[],shared:readonly Offer[]):Offer[]{const m=new Map(local.map(o=>[o.id,o]));for(const o of shared)m.set(o.id,o);return [...m.values()];}
export function sharedSeries(offer:Offer,rows:unknown):PriceSeries{
 if(!Array.isArray(rows)||rows.length>365)throw Error('Historique partagé invalide.');
 const points:PricePoint[]=[],dates=new Set<string>();
 for(const r of rows){if(!r||r.offer_id!==offer.id||typeof r.observed!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.observed)||!Number.isFinite(dayNumber(r.observed))||new Date(dayNumber(r.observed)*86400000).toISOString().slice(0,10)!==r.observed||dates.has(r.observed)||!(r.price===null||typeof r.price==='number'&&Number.isFinite(r.price)&&r.price>=0&&r.price<=1e6)||!['manual','import','scrape-reviewed'].includes(r.source))throw Error('Relevé distant invalide.');dates.add(r.observed);points.push({date:r.observed,price:r.price,source:r.source});}
 if(!points.length)throw Error('Historique distant indisponible ou offre retirée.');
 return {context:offer,points:points.sort((a,b)=>a.date.localeCompare(b.date))};
}
export function snapshotSeries(offer:Offer):PriceSeries{return {context:offer,points:[{date:offer.observed,price:offer.price,source:offer.source}]};}
export function sameSeries(a:Offer,b:Offer){return seriesKey(a)===seriesKey(b);}
