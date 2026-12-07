import type {Part,Project} from './engine.js';
import {emptyWorkshop} from './materials.js';
import {suppliers,type Offer,type Technical} from './suppliers.js';
import {basketCSV,basketCutsCSV,comparePrices,defaultCompareOptions,type Basket,type Comparison} from './price-comparator.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const input=(id:string)=>el<HTMLInputElement>(id);
const node=(tag:string,t:string,cls?:string)=>{const n=document.createElement(tag);n.textContent=t;if(cls)n.className=cls;return n;};
const money=(n:number|null)=>n===null?'Inconnu':n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const fmt=(n:number)=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
function button(t:string,fn:()=>void){const b=node('button',t,'outline') as HTMLButtonElement;b.type='button';b.onclick=fn;return b;}
function download(text:string,name:string){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export class PriceComparatorUI {
 private project?:Project;private parts:Part[]=[];private invalid=false;private signature='';private generation=0;private result?:Comparison;
 constructor(private catalog:()=>{offers:Offer[];refs:Technical[]}){
  const select=el<HTMLSelectElement>('priceCompareMerchant');for(const s of suppliers)select.add(new Option(s.name,s.id));
  el('priceCompareForm').oninput=()=>this.invalidate();
  el('cutForm').addEventListener('input',()=>this.invalidate());
  el('priceCompareForm').onsubmit=e=>{e.preventDefault();this.calculate();};
 }
 update(project:Project,parts:Part[],invalid:boolean){const signature=JSON.stringify([project.id,project.workshop,parts.map(p=>[p.id,p.label,p.cut])]);this.project=project;this.parts=parts;this.invalid=invalid;if(signature!==this.signature){this.signature=signature;this.invalidate();}this.setInvalid(invalid);}
 setInvalid(invalid:boolean){this.invalid=invalid;el<HTMLFieldSetElement>('priceCompareFields').disabled=invalid;if(invalid)this.invalidate();}
 invalidate(){this.generation++;this.result=undefined;el('priceCompareResults').hidden=true;el('priceCompareResults').replaceChildren();el('priceCompareStatus').textContent=this.invalid?'Corrigez les dimensions du projet.':'Calculez un nouveau panier à partir du projet et des offres locales.';}
 private calculate(){if(this.invalid||!this.project)return;this.invalidate();const generation=this.generation,project=structuredClone(this.project),parts=structuredClone(this.parts),{offers,refs}=this.catalog(),options={...defaultCompareOptions(),includeStale:input('priceCompareStale').checked,requireStock:input('priceCompareStock').checked,supplierId:el<HTMLSelectElement>('priceCompareMerchant').value};
 const settings={kerf:input('cutKerf').valueAsNumber,margin:input('cutMargin').valueAsNumber,minOffcut:input('cutOffcut').valueAsNumber,rotate:input('cutRotate').checked};el('priceCompareStatus').textContent='Calcul des formats et des conditionnements…';
 setTimeout(()=>{if(generation!==this.generation)return;try{const r=comparePrices(project.workshop??emptyWorkshop(),parts,settings,offers,refs,options);if(generation!==this.generation)return;this.result=r;this.render(r);}catch(e){el('priceCompareStatus').textContent=e instanceof Error?e.message:'Comparaison impossible.';}},0);}
 private render(r:Comparison){const root=el('priceCompareResults');root.replaceChildren();root.hidden=false;
 const full=r.baskets.filter(b=>b.complete),best=full.length?Math.min(...full.map(b=>b.knownGoods)):null;
 el('priceCompareStatus').textContent=r.needs.length+' besoins · '+r.testedFormats+' formats recalculés · '+r.date+' · '+full.length+' panier(s) chiffré(s) hors livraison.';
 root.append(node('p','Offres écartées : '+r.excluded.stale+' obsolètes, '+r.excluded.unavailable+' indisponibles, '+r.excluded.unknownStock+' stock inconnu (filtre), '+r.excluded.future+' dates futures, '+r.excluded.invalid+' invalides. Seules les références techniques liées sont étudiées.','workshop-note'));
 if(!r.baskets.length){root.append(node('p','Aucun panier : ajoutez des offres associées aux matériaux et à la quincaillerie nécessaires.','workshop-note'));return;}
 for(const b of r.baskets){const card=node('article','','price-basket');const head=node('div','','price-basket-head');head.append(node('strong',b.name),node('strong',money(b.knownGoods)));card.append(head,node('p',(b.complete?'Panier chiffré hors livraison':'Sous-total connu — panier incomplet')+(b.complete&&b.knownGoods===best?' · Meilleur total marchand calculé':'')+' · '+b.lines.length+'/'+r.needs.length+' besoins couverts','workshop-note'));
 if(b.complete&&best!==null&&b.knownGoods>best)card.append(node('p','Écart avec le meilleur panier chiffré : '+money(b.knownGoods-best),'workshop-note'));
 card.append(node('p',b.supplierCount+' enseigne(s) · '+b.contexts+' contexte(s) vendeur/magasin · '+b.unknownStock+' stock(s) inconnu(s) · '+b.stale+' tarif(s) obsolète(s)','workshop-note'));
 card.append(node('p','Livraison : '+money(b.knownDelivery)+' de montants renseignés sur '+(b.lines.length-b.unknownDelivery)+' ligne(s), '+b.unknownDelivery+' inconnue(s). Somme indicative non consolidée, non incluse au classement.','workshop-note'));
 if(b.edges)card.append(node('p','Chants : '+fmt(b.edges)+' m · '+money(b.edgeCost)+' (estimation locale incluse si connue, sans conditionnement marchand).','workshop-note'));
 for(const issue of b.issues)card.append(node('p',issue,'workshop-note'));
 if(b.missing.length){const missing=node('details','');missing.append(node('summary',b.missing.length+' besoin(s) non couvert(s)'));for(const n of b.missing)missing.append(node('p',n.name+' — '+(n.note??'Aucune offre éligible ou aucun format ne permet toutes les découpes.') ,'workshop-note'));card.append(missing);}
 const list=document.createElement('details');list.open=b.complete&&b.knownGoods===best;list.append(node('summary','Détail des achats ('+b.lines.length+')'));
 for(const l of b.lines){const o=l.offer,detail=node('div','','price-buy-line');detail.append(node('strong',l.need.name),node('p',(suppliers.find(s=>s.id===o.supplierId)?.name??o.supplierId)+' · '+o.name),node('p',(l.plan?o.length+' × '+o.width+' × '+o.thickness+' mm · ':'')+fmt(l.required)+' '+l.need.unit+' nécessaires · '+l.packs+' lot(s) de '+o.pack+' = '+fmt(l.bought)+' achetés · '+money(l.cost)),node('p','Relevé '+o.observed+' · '+(o.stock==='available'?'Stock signalé disponible':'Stock inconnu')+(l.age>30?' · Obsolète':'')+(o.seller?' · '+o.seller:'')+(o.location?' · '+o.location:''),'workshop-note'));
 if(l.plan)detail.append(node('p','Rendement sur panneaux utilisés : '+fmt(l.plan.stockArea?100*l.plan.usedArea/l.plan.stockArea:0)+' % · '+fmt(l.plan.reusableArea/1e6)+' m² de chutes réutilisables · '+fmt(l.bought-l.required)+' panneau(x) entier(s) en surplus','workshop-note'));
 if(l.need.note)detail.append(node('p',l.need.note,'workshop-note'));const a=document.createElement('a');a.href=o.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Fiche produit';detail.append(a);list.append(detail);}
 card.append(list);const actions=node('div','','workshop-actions');actions.append(button('Exporter achats CSV',()=>{if(this.result===r)download(basketCSV(b),'plankeo-panier-'+b.id+'.csv');}));if(b.lines.some(l=>l.plan))actions.append(button('Exporter découpes CSV',()=>{if(this.result===r)download(basketCutsCSV(b),'plankeo-decoupes-'+b.id+'.csv');}));card.append(actions);root.append(card);}
 }
}
