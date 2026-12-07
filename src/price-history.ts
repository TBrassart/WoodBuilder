import {validOffer,type Offer} from './suppliers.js';
export type PricePoint={date:string;price:number|null;source:Offer['source']};
export type PriceSeries={context:Offer;points:PricePoint[]};
export type PriceHistory={schema:'plankeo-price-history-v1';series:PriceSeries[]};
export const historyKey='woodbuilder.supplier.price-history.v1';
export const emptyHistory=():PriceHistory=>({schema:'plankeo-price-history-v1',series:[]});
const maxSeries=3000,maxPoints=12000,maxPerSeries=365,maxBytes=3_000_000;
const dayMs=86400000;
export function dayNumber(d:string){return Date.parse(d+'T00:00:00Z')/dayMs;}
export function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
const dateOK=(d:unknown):d is string=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(dayNumber(d))&&new Date(dayNumber(d)*dayMs).toISOString().slice(0,10)===d;
export function seriesKey(o:Offer):string{return JSON.stringify([o.id,o.supplierId,o.sku,o.ean,o.url,o.seller,o.location,o.technical.id,o.technical.kind,o.technical.description,o.technical.unit,o.technical.thickness??null,o.pack,o.length,o.width,o.thickness]);}
function validPoint(p:unknown):p is PricePoint{if(!p||typeof p!=='object')return false;const x=p as PricePoint;return dateOK(x.date)&&(x.price===null||typeof x.price==='number'&&Number.isFinite(x.price)&&x.price>=0&&x.price<=1e6)&&['manual','import','scrape-reviewed'].includes(x.source);}
export function validHistory(v:unknown):v is PriceHistory{
 if(!v||typeof v!=='object')return false;const h=v as PriceHistory;
 if(h.schema!=='plankeo-price-history-v1'||!Array.isArray(h.series)||h.series.length>maxSeries)return false;
 const seen=new Set<string>();let total=0;
 for(const s of h.series){if(!s||!validOffer(s.context)||!Array.isArray(s.points)||!s.points.length||s.points.length>maxPerSeries||!s.points.every(validPoint))return false;
 const k=seriesKey(s.context);if(seen.has(k)||s.points.some((p,i)=>i>0&&p.date<=s.points[i-1].date))return false;seen.add(k);total+=s.points.length;if(total>maxPoints)return false;}
 return true;
}
function checked(h:PriceHistory){if(!validHistory(h)||JSON.stringify(h).length>maxBytes)throw Error('Historique trop volumineux (3 000 séries, 12 000 relevés, 365 dates par série, 3 Mo de texte). Exportez avant de retirer des séries.');return h;}
export function recordPrices(h:PriceHistory,offers:readonly Offer[],mode:'seed'|'review'='seed'):PriceHistory{
 const map=new Map(h.series.map(s=>[seriesKey(s.context),s]));
 for(const o of offers){if(!validOffer(o))throw Error('Offre invalide.');const k=seriesKey(o),old=map.get(k),p:PricePoint={date:o.observed,price:o.price,source:o.source},points=old?[...old.points]:[],i=points.findIndex(x=>x.date===p.date);
 if(i<0)points.push(p);else if((mode==='review'&&p.price!==null)||(points[i].price===null&&p.price!==null))points[i]=p;
 points.sort((a,b)=>a.date.localeCompare(b.date));map.set(k,{context:old?.context??structuredClone(o),points});
 }
 return checked({schema:'plankeo-price-history-v1',series:[...map.values()]});
}
export function mergeHistory(a:PriceHistory,b:PriceHistory):PriceHistory{
 if(!validHistory(a)||!validHistory(b))throw Error('Historique invalide.');
 const map=new Map(a.series.map(s=>[seriesKey(s.context),s]));
 for(const s of b.series){const k=seriesKey(s.context),old=map.get(k);if(!old){map.set(k,s);continue;}const points=new Map(old.points.map(p=>[p.date,p]));
 for(const p of s.points){const x=points.get(p.date);if(x&&x.price!==null&&p.price!==null&&x.price!==p.price)throw Error('Deux prix différents pour une même série et date : '+p.date+'. Import annulé.');if(!x||x.price===null&&p.price!==null)points.set(p.date,p);}
 map.set(k,{context:old.context,points:[...points.values()].sort((a,b)=>a.date.localeCompare(b.date))});}
 return checked({schema:'plankeo-price-history-v1',series:[...map.values()]});
}
export function activeSeries(h:PriceHistory,o:Offer){return h.series.find(s=>seriesKey(s.context)===seriesKey(o));}
export function priceStats(points:readonly PricePoint[]){
 const ordered=[...points].sort((a,b)=>a.date.localeCompare(b.date)),known=ordered.filter((p):p is PricePoint&{price:number}=>p.price!==null),last=known.at(-1),previous=known.at(-2),delta=last&&previous?last.price-previous.price:null;
 return {count:ordered.length,knownCount:known.length,last,previous,latest:ordered.at(-1),delta,percent:delta!==null&&previous&&previous.price>0?delta/previous.price*100:null,min:known.length?Math.min(...known.map(p=>p.price)):null,max:known.length?Math.max(...known.map(p=>p.price)):null,mean:known.length?known.reduce((n,p)=>n+p.price,0)/known.length:null};
}
export function freshness(points:readonly PricePoint[],date=today(),days=30){const s=priceStats(points);if(!s.last)return {state:'unknown' as const,age:null};const age=dayNumber(date)-dayNumber(s.last.date);return {state:age<0?'future' as const:age>days?'stale' as const:'recent' as const,age};}
export function inPeriod(points:readonly PricePoint[],days:number,date=today()){return days===0?[...points]:points.filter(p=>dayNumber(p.date)>=dayNumber(date)-days&&p.date<=date);}
export function reviewedOffer(old:Offer|undefined,next:Offer):{offer:Offer;retained:boolean}{
 // Do not change any current fields or date on missing or older observation of the same sale context.
 if(old&&seriesKey(old)===seriesKey(next)&&(next.observed<old.observed||next.price===null&&old.price!==null))return {offer:old,retained:true};
 return {offer:next,retained:false};
}
export function historyCSV(s:PriceSeries){const quote=(v:unknown)=>{let x=String(v??'');if(/^\s*[=+\-@]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"';};return '\uFEFF'+[['Date','Enseigne','Produit','Prix TTC lot EUR','Quantité lot','Prix unité EUR','Source'],...s.points.map(p=>[p.date,s.context.supplierId,s.context.name,p.price,s.context.pack,p.price===null?'':p.price/s.context.pack,p.source])].map(r=>r.map(quote).join(';')).join('\r\n');}
