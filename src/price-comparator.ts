import type {Part} from './engine.js';
import {grainFor,materialFor,summarize,type Material,type Workshop} from './materials.js';
import {assemblyStatus,type Reference} from './assembly.js';
import {optimizeGroup,optimizeMixedGroup,type MixedStock,type GroupPlan,type Piece} from './cut-optimizer.js';
import {validCutSettings,type CutSettings} from './cut-settings.js';
import {isLinked,suppliers,validOffer,type Offer,type Technical} from './suppliers.js';
import {dayNumber,today} from './price-history.js';
export type CompareOptions={includeStale:boolean;requireStock:boolean;supplierId:string;date:string;mixFormats?:boolean};
export type Need={id:string;name:string;kind:'material'|'hardware';technical?:Technical;quantity:number;unit:string;pieces?:Piece[];material?:Material;note?:string};
export type BuyLine={need:Need;offer:Offer;required:number;packs:number;bought:number;cost:number|null;age:number;plan?:GroupPlan};
export type Basket={id:string;name:string;lines:BuyLine[];missing:Need[];unknownPrices:number;knownGoods:number;complete:boolean;knownDelivery:number;unknownDelivery:number;unknownStock:number;stale:number;edgeCost:number|null;edges:number;issues:string[];supplierCount:number;contexts:number;mixedNeeds:number;baselineGoods:number|null;baselineComplete:boolean;mixedSkipped:number};
export type Comparison={baskets:Basket[];needs:Need[];excluded:{stale:number;unavailable:number;unknownStock:number;future:number;invalid:number};testedFormats:number;date:string;settings:CutSettings;options:CompareOptions};
export const defaultCompareOptions=():CompareOptions=>({includeStale:false,requireStock:false,supplierId:'',date:today(),mixFormats:true});
export function materialTechnical(m:Material):Technical{return {id:m.id,name:m.name,kind:'material',description:m.kind+' · '+m.thickness+' mm · '+m.name+' · fil '+(m.grain?'orienté':'libre'),thickness:m.thickness,unit:'panneau'};}
export function hardwareTechnical(r:Reference):Technical{return {id:r.id,name:r.name,kind:'hardware',description:[r.family,r.length,r.diameter,r.width,r.material,r.finish].join(' · '),unit:r.unit};}
const technicalKey=(t:Technical)=>JSON.stringify([t.kind,t.id,t.description,t.unit,t.thickness??null]);
function buildNeeds(w:Workshop,parts:readonly Part[],refs:readonly Technical[]):Need[]{
 const map=new Map<string,Need>();
 const add=(n:Need)=>{const old=map.get(n.id);if(old){old.quantity+=n.quantity;if(n.pieces)old.pieces!.push(...n.pieces);if(n.note)old.note=n.note;}else map.set(n.id,n);};
 for(const p of parts){const m=materialFor(w,p);if(!m){add({id:'unassigned:'+p.id,name:p.label,kind:'material',quantity:1,unit:'pièce',note:'Matériau non affecté'});continue;}const t=materialTechnical(m);add({id:technicalKey(t),name:m.name,kind:'material',technical:t,quantity:1,unit:'panneau',material:m,pieces:[{id:p.id,label:p.label,length:p.cut[0],width:p.cut[1],grain:grainFor(w,p)}]});}
 // The assembly carries immutable reference snapshots. Manual hardware from legacy
 // projects does not: match only an identical current reference name/id/unit.
 for(const h of w.hardware){const t=refs.find(r=>r.kind==='hardware'&&r.id===h.referenceId&&r.name===h.name&&r.unit===h.unit);
 add({id:t?technicalKey(t):'manual:'+h.id,name:h.name,kind:'hardware',technical:t,quantity:h.quantity,unit:h.unit,note:t?'Article manuel : vérifiez la version et les caractéristiques de la référence.':'Associez une référence de quincaillerie générale à ce besoin.'});}
 for(const a of assemblyStatus(w.assembly,parts)){if(a.result.errors.length)continue;const t=hardwareTechnical(a.config.ref);add({id:technicalKey(t),name:t.name,kind:'hardware',technical:t,quantity:a.config.count,unit:t.unit});}
 return [...map.values()];
}
const cents=(n:number)=>Math.round(n*100)/100;
function lineRank(a:BuyLine,b:BuyLine){return Number(a.cost===null)-Number(b.cost===null)||(a.cost??0)-(b.cost??0)||Number(a.offer.stock!=='available')-Number(b.offer.stock!=='available')||Number(a.age>30)-Number(b.age>30)||a.age-b.age||a.bought-a.required-(b.bought-b.required)||(a.plan?.stockArea??0)-(b.plan?.stockArea??0)||a.offer.id.localeCompare(b.offer.id);}
function basketRank(a:Basket,b:Basket){return Number(b.complete)-Number(a.complete)||(a.complete&&b.complete?a.knownGoods-b.knownGoods:a.missing.length-b.missing.length||a.unknownPrices-b.unknownPrices)||a.unknownStock-b.unknownStock||a.stale-b.stale||a.id.localeCompare(b.id);}
export function comparePrices(w:Workshop,parts:readonly Part[],settings:CutSettings,offers:readonly Offer[],refs:readonly Technical[],options:CompareOptions=defaultCompareOptions()):Comparison{
 if(!validCutSettings(settings))throw Error('Réglages de coupe invalides.');
 if(!Number.isFinite(dayNumber(options.date))||options.supplierId&&!suppliers.some(s=>s.id===options.supplierId))throw Error('Paramètres de comparaison invalides.');
 const needs=buildNeeds(w,parts,refs),summary=summarize(w,parts),issues:string[]=[];
 if(!parts.length)issues.push('Aucune pièce dans le projet.');
 if(!summary.assemblyValid)issues.push('Des jonctions enregistrées sont invalides : fixations exclues.');
 if(summary.edges>0&&summary.edgeCost===null)issues.push('Prix des chants non renseigné dans le projet.');
 const excluded={stale:0,unavailable:0,unknownStock:0,future:0,invalid:0};
 const eligible:Offer[]=[],ids=new Set<string>();
 for(const o of offers){if(!validOffer(o)){excluded.invalid++;continue;}if(options.supplierId&&o.supplierId!==options.supplierId)continue;if(!needs.some(n=>n.technical&&isLinked(o,n.technical)))continue;ids.add(o.supplierId);const age=dayNumber(options.date)-dayNumber(o.observed);
 if(age<0){excluded.future++;continue;}if(o.stock==='unavailable'){excluded.unavailable++;continue;}if(options.requireStock&&o.stock==='unknown'){excluded.unknownStock++;continue;}if(!options.includeStale&&age>30){excluded.stale++;continue;}eligible.push(o);}
 const plans=new Map<string,GroupPlan>();const choices=new Map<string,BuyLine[]>();
 // Bound expensive guillotine trials, never silently truncate the candidate set.
 const formatKeys=new Set<string>();
 for(const n of needs)if(n.material&&n.technical)for(const o of eligible)if(isLinked(o,n.technical)&&Number.isInteger(o.length)&&Number.isInteger(o.width))formatKeys.add(JSON.stringify([n.id,o.length,o.width]));
 if(formatKeys.size>60)throw Error('Plus de 60 formats compatibles à recalculer. Filtrez par enseigne ou réduisez le catalogue.');
 for(const n of needs){const lines:BuyLine[]=[];choices.set(n.id,lines);if(!n.technical)continue;
 for(const o of eligible){if(!isLinked(o,n.technical))continue;let required=n.quantity,plan:GroupPlan|undefined;
 if(n.material&&n.pieces){if(o.length===null||o.width===null||!Number.isInteger(o.length)||!Number.isInteger(o.width)||o.thickness!==n.material.thickness)continue;
 const k=JSON.stringify([n.id,o.length,o.width]);plan=plans.get(k);
 if(!plan){plan=optimizeGroup({...n.material,length:o.length,width:o.width,price:null},n.pieces,settings);plans.set(k,plan);}
 if(plan.unplaced.length)continue;required=plan.sheets.length;}
 const packs=Math.ceil(required/o.pack);lines.push({need:n,offer:o,required,packs,bought:packs*o.pack,cost:o.price===null?null:cents(packs*o.price),age:dayNumber(options.date)-dayNumber(o.observed),plan});}
 lines.sort(lineRank);}
 function make(id:string,name:string):Basket{const lines:BuyLine[]=[],missing:Need[]=[];let mixedNeeds=0,mixedSkipped=0,baselineGoods=summary.edgeCost??0,baselineComplete=!!needs.length&&!issues.length;for(const need of needs){const best=choices.get(need.id)?.find(l=>id==='multi'||l.offer.supplierId===id);if(!best||best.cost===null)baselineComplete=false;else baselineGoods+=best.cost;
 let selected:BuyLine[]|undefined=best?[best]:undefined;
 if(options.mixFormats!==false&&need.material&&need.pieces&&need.technical){const candidates=eligible.filter(o=>(id==='multi'||o.supplierId===id)&&isLinked(o,need.technical!)&&o.price!==null&&Number.isInteger(o.length)&&Number.isInteger(o.width));
 // Bound mixed search by material and merchant; baseline remains available.
 const formats=new Set(candidates.map(o=>o.length+'x'+o.width));
 if(formats.size>1){if(candidates.length>24||need.pieces.length>120)mixedSkipped++;else{const stocks:MixedStock[]=candidates.map(o=>({id:o.id,length:o.length!,width:o.width!,pack:o.pack,price:o.price!}));const mixed=optimizeMixedGroup(need.material,need.pieces,stocks,settings);
 const bestArea=best?.plan?best.bought*best.plan.material.length*best.plan.material.width:Infinity;
 if(mixed&&(!best||best.cost===null||mixed.cost<best.cost-1e-8||Math.abs(mixed.cost-best.cost)<1e-8&&mixed.paidArea<bestArea)){selected=mixed.groups.map(g=>{const offer=candidates.find(o=>o.id===g.stock.id)!;return {need,offer,required:g.plan.sheets.length,packs:g.packs,bought:g.bought,cost:g.cost,age:dayNumber(options.date)-dayNumber(offer.observed),plan:g.plan};});if(new Set(selected.map(l=>l.offer.length+'x'+l.offer.width)).size>1)mixedNeeds++;}
 }}}
 if(selected)lines.push(...selected);else missing.push(need);}
 const unknownPrices=lines.filter(l=>l.cost===null).length,knownGoods=cents(lines.reduce((sum,l)=>sum+(l.cost??0),0)+(summary.edgeCost??0));
 const unknownDelivery=lines.filter(l=>l.offer.delivery===null).length,knownDelivery=cents(lines.reduce((sum,l)=>sum+(l.offer.delivery??0),0));
 return {id,name,lines,missing,unknownPrices,knownGoods,complete:!!needs.length&&!missing.length&&!unknownPrices&&!issues.length,knownDelivery,unknownDelivery,unknownStock:lines.filter(l=>l.offer.stock==='unknown').length,stale:lines.filter(l=>l.age>30).length,edgeCost:summary.edgeCost,edges:summary.edges,issues:[...issues],supplierCount:new Set(lines.map(l=>l.offer.supplierId)).size,contexts:new Set(lines.map(l=>JSON.stringify([l.offer.supplierId,l.offer.seller,l.offer.location]))).size,mixedNeeds,baselineGoods:baselineComplete?cents(baselineGoods):null,baselineComplete,mixedSkipped};}
 const baskets=[...ids].map(id=>make(id,suppliers.find(s=>s.id===id)!.name)).sort(basketRank);
 if(!options.supplierId&&ids.size>1)baskets.push(make('multi','Panier multi-enseignes'));
 return {baskets,needs,excluded,testedFormats:plans.size,date:options.date,settings:{...settings},options:{...options}};
}
const quote=(v:unknown)=>{let x=String(v??'');if(/^\s*[=+\-@]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"';};
const csv=(rows:unknown[][])=>'\ufeff'+rows.map(r=>r.map(quote).join(';')).join('\r\n')+'\r\n';
export function basketCSV(b:Basket){const rows:unknown[][]=[['Type','Besoin','Enseigne','Produit','Vendeur','Magasin','Format mm','Quantité nécessaire','Lots à acheter','Quantité achetée','Unité','Prix TTC lot EUR','Total marchand TTC EUR','Livraison affichée non consolidée EUR','Date du relevé','Stock relevé','URL','Note']];for(const l of b.lines){const o=l.offer;rows.push([l.need.kind,l.need.name,o.supplierId,o.name,o.seller,o.location,l.plan?o.length+' × '+o.width+' × '+o.thickness:'',l.required,l.packs,l.bought,l.need.unit,o.price,l.cost,o.delivery,o.observed,o.stock,o.url,l.need.note??'']);}
 for(const n of b.missing)rows.push(['Manquant',n.name,'','','','','',n.kind==='material'&&n.pieces?n.pieces.length:n.quantity,'','',n.kind==='material'&&n.pieces?'pièce à découper':n.unit,'','','','','','',n.note??'Aucune offre compatible et éligible']);
 if(b.edges)rows.push(['Chants','Estimation locale','','','','','',b.edges,'','','m','',b.edgeCost,'','','','','Hors catalogue marchand']);
 rows.push(['TOTAL',b.complete?'Panier chiffré hors livraison':'Sous-total partiel','','','','','','','','','','',b.knownGoods,'','','','',b.issues.join(' ; ')]);
 return csv(rows);}
export function basketCutsCSV(b:Basket){const rows:unknown[][]=[['Matériau','Offre','Format mm','Panneau','Type','ID / ordre','Pièce / axe','X mm','Y mm','L mm','l mm','Rotation','Fil']];
 for(const l of b.lines){if(!l.plan)continue;const g=l.plan,format=g.material.length+' × '+g.material.width+' × '+g.material.thickness;g.sheets.forEach((s,i)=>{const prefix=[l.need.name,l.offer.name+' ['+l.offer.id+']',format,i+1];rows.push([...prefix,'Panneau','','',0,0,g.material.length,g.material.width]);for(const p of s.placements)rows.push([...prefix,'Pièce',p.piece.id,p.piece.label,p.x,p.y,p.w,p.h,p.rotated?'90°':'0°',p.piece.grain]);s.cuts.forEach((c,j)=>rows.push([...prefix,'Coupe',j+1,c.axis,c.x,c.y,c.w,c.h]));for(const r of s.free)rows.push([...prefix,'Chute','','',r.x,r.y,r.w,r.h]);});}
 for(const n of b.missing)if(n.kind==='material')rows.push([n.name,'','','','Non couvert','','','','','','','','']);return csv(rows);}
