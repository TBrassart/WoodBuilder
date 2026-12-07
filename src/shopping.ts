import type {Part,Project} from './engine.js';
import type {Basket,Comparison} from './price-comparator.js';
import {validOffer,safeURL,type Offer} from './suppliers.js';
import {seriesKey,dayNumber,today} from './price-history.js';
import {validCutSettings,type CutSettings} from './cut-settings.js';
import {optimizeGroup,type GroupPlan} from './cut-optimizer.js';
import {emptyWorkshop,materialFor,grainFor} from './materials.js';
export type ShopLine={offer:Offer;required:number;packs:number;bought:number;label:string;pieceIds:string[];purchased:boolean;actual:number|null};
export type ShopFees={mode:'pickup'|'delivery'|'mixed';km:number;rate:number;delivery:number|null;consumables:number;actual:number|null};
export type Shopping={schema:'plankeo-shopping-v1';projectId:string;signature:string;basketName:string;date:string;settings:CutSettings;complete:boolean;missing:string[];issues:string[];edges:number;edgeCost:number|null;lines:ShopLine[];fees:ShopFees;target:number|null};
export const defaultFees=():ShopFees=>({mode:'pickup',km:0,rate:.3,delivery:null,consumables:0,actual:null});
const num=(v:unknown,max=1e9):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
const nullable=(v:unknown)=>v===null||num(v);
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const round=(v:number)=>Math.round(v*100)/100;
function ordered(v:unknown):unknown{if(Array.isArray(v))return v.map(ordered);if(v&&typeof v==='object'){const x=v as Record<string,unknown>;return Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])]));}return v;}
export function sameShoppingSignature(a:string,b:string){try{return JSON.stringify(ordered(JSON.parse(a)))===JSON.stringify(ordered(JSON.parse(b)));}catch{return false;}}
export function shoppingSignature(p:Project,parts:readonly Part[]){return JSON.stringify([p.id,p.template,p.params,p.workshop??null,parts.map(x=>[x.id,x.cut,x.grain])]);}
export function lineCost(l:ShopLine){return l.offer.price===null?null:round(l.packs*l.offer.price);}
export function validFees(f:ShopFees):boolean{return !!f&&['pickup','delivery','mixed'].includes(f.mode)&&num(f.km,100000)&&num(f.rate,100)&&nullable(f.delivery)&&num(f.consumables)&&nullable(f.actual);}
export function validShopping(v:unknown):v is Shopping{
 if(!v||typeof v!=='object')return false;const x=v as Shopping;
 if(x.schema!=='plankeo-shopping-v1'||!str(x.projectId,100)||!x.projectId||!str(x.signature,2000000)||!str(x.basketName,160)||!str(x.date,10)||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(dayNumber(x.date))||!validCutSettings(x.settings)||typeof x.complete!=='boolean'||!Array.isArray(x.missing)||x.missing.length>1000||!x.missing.every(t=>str(t,500))||!Array.isArray(x.issues)||x.issues.length>100||!x.issues.every(t=>str(t,1000))||!num(x.edges)||!nullable(x.edgeCost)||!validFees(x.fees)||!nullable(x.target)||!Array.isArray(x.lines)||x.lines.length>1000)return false;
 const ids=new Set<string>(),pieces=new Set<string>();
 for(const l of x.lines){if(!l||!validOffer(l.offer)||ids.has(l.offer.id)||!str(l.label,240)||!num(l.required,1e8)||l.required<=0||!Number.isInteger(l.packs)||l.packs!==Math.ceil(l.required/l.offer.pack)||l.bought!==l.packs*l.offer.pack||typeof l.purchased!=='boolean'||!nullable(l.actual)||!Array.isArray(l.pieceIds)||l.pieceIds.length>1000||!l.pieceIds.every(p=>str(p,250)&&!!p))return false;
 if(l.offer.technical.kind==='material'?!l.pieceIds.length||!Number.isInteger(l.required):l.pieceIds.length!==0)return false;ids.add(l.offer.id);
 for(const p of l.pieceIds){if(pieces.has(p))return false;pieces.add(p);}}
 return !x.complete||!!x.lines.length&&!x.missing.length&&!x.issues.length&&x.lines.every(l=>l.offer.price!==null)&&(!x.edges||x.edgeCost!==null);
}
export function createShopping(p:Project,parts:readonly Part[],b:Basket,r:Comparison):Shopping{
 const x:Shopping={schema:'plankeo-shopping-v1',projectId:p.id,signature:shoppingSignature(p,parts),basketName:b.name,date:r.date,settings:{...r.settings},complete:b.complete,missing:b.missing.map(n=>n.name+' — '+(n.note??'Offre compatible manquante')),issues:[...b.issues],edges:b.edges,edgeCost:b.edgeCost,lines:b.lines.map(l=>({offer:structuredClone(l.offer),required:l.required,packs:l.packs,bought:l.bought,label:l.need.name,pieceIds:l.plan?.sheets.flatMap(s=>s.placements.map(p=>p.piece.id))??[],purchased:false,actual:null})),fees:defaultFees(),target:null};
 if(!validShopping(x))throw Error('Panier invalide ou trop volumineux.');return x;
}
export function totals(s:Shopping){
 const goods=round(s.lines.reduce((a,l)=>a+(lineCost(l)??0),0)+(s.edgeCost??0));
 const travel=s.fees.mode==='delivery'?0:round(s.fees.km*s.fees.rate),delivery=s.fees.mode==='pickup'?0:s.fees.delivery;
 const estimate=round(goods+travel+(delivery??0)+s.fees.consumables);
 const actual=round(s.lines.reduce((a,l)=>a+(l.actual??0),0)+(s.fees.actual??0));
 return {goods,travel,delivery,estimate,actual,complete:s.complete&&delivery!==null,checked:s.lines.filter(l=>l.purchased).length,actualMissing:s.lines.filter(l=>l.purchased&&l.actual===null).length,remaining:s.lines.filter(l=>!l.purchased).length,targetDelta:s.target===null?null:round(s.target-estimate)};
}
export function priceDrops(s:Shopping,offers:readonly Offer[],date=today()){
 const current=new Map(offers.filter(validOffer).map(o=>[seriesKey(o),o]));
 return s.lines.flatMap(l=>{if(l.purchased)return [];const o=current.get(seriesKey(l.offer));if(!o||o.price===null||l.offer.price===null||o.price>=l.offer.price||o.observed<=l.offer.observed||o.stock==='unavailable'||dayNumber(date)-dayNumber(o.observed)<0||dayNumber(date)-dayNumber(o.observed)>30)return [];return [{line:l,offer:o,saving:round((l.offer.price-o.price)*l.packs)}];});
}
// Only an explicit, approved mapping maintained by the publisher can activate a link.
// No tracking query is inferred and no credentials are stored in the browser.
export type AffiliateRule={supplierId:string;productURL:string;destination:string;approved:boolean};
export const affiliateRules:readonly AffiliateRule[]=[];
export function merchantLink(o:Offer,rules:readonly AffiliateRule[]=affiliateRules){
 const r=rules.find(r=>r.approved===true&&r.supplierId===o.supplierId&&r.productURL===o.url&&safeURL(r.destination));
 return r?{url:r.destination,affiliate:true}:{url:o.url,affiliate:false};
}
export function shoppingPlans(s:Shopping,p:Project,parts:readonly Part[]):GroupPlan[]{
 if(!sameShoppingSignature(s.signature,shoppingSignature(p,parts))||s.projectId!==p.id)throw Error('Projet modifié : sélectionnez de nouveau un panier.');
 const used=new Set<string>(),w=p.workshop??emptyWorkshop(),out:GroupPlan[]=[];
 for(const l of s.lines){if(l.offer.technical.kind!=='material')continue;const ps=l.pieceIds.map(id=>parts.find(p=>p.id===id));if(ps.some(x=>!x))throw Error('Pièce du panier absente.');
 const material=materialFor(w,ps[0]!);if(!material||ps.some(x=>materialFor(w,x!)?.id!==material.id)||material.id!==l.offer.technical.id||material.thickness!==l.offer.thickness)throw Error('Matériau du panier incompatible.');
 const group=optimizeGroup({...material,length:l.offer.length!,width:l.offer.width!,price:null},ps.map(x=>({id:x!.id,label:x!.label,length:x!.cut[0],width:x!.cut[1],grain:grainFor(w,x!)})),s.settings);
 if(group.unplaced.length||group.sheets.length>l.required)throw Error('Le recalcul des découpes dépasse les panneaux prévus : recalculez le panier.');
 for(const id of l.pieceIds){if(used.has(id))throw Error('Pièce dupliquée.');used.add(id);}out.push({...group,cost:lineCost(l)});
 }
 if(s.complete&&used.size!==parts.length)throw Error('Couverture du panier incomplète.');return out;
}
const q=(v:unknown)=>{let x=String(v??'');if(/^\s*[=+\-@]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"';};
export function shoppingCSV(s:Shopping){const t=totals(s),rows:unknown[][]=[['Enseigne','Produit','Vendeur','Magasin','Format mm','Lots','Quantité achetée','Prix prévu EUR','Acheté','Dépense réelle EUR','Date prix','URL'],...s.lines.map(l=>[l.offer.supplierId,l.offer.name,l.offer.seller,l.offer.location,l.offer.length===null?'':l.offer.length+' × '+l.offer.width+' × '+l.offer.thickness,l.packs,l.bought,lineCost(l),l.purchased?'Oui':'Non',l.actual,l.offer.observed,l.offer.url]),['Chants','','','','','','',s.edgeCost],['Déplacements','','','','','','',t.travel],['Livraison','','','','','','',t.delivery],['Consommables','','','','','','',s.fees.consumables],['Frais réels (hors lignes)','','','','','','','','',s.fees.actual],['TOTAL '+(t.complete?'estimé':'partiel'),'','','','','','',t.estimate,'',t.actual],...s.missing.map(x=>['Manquant',x]),...s.issues.map(x=>['À vérifier',x])];return '\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n');}
