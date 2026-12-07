import {privateStore} from './local-scope.js';
import type {Project,Part} from './engine.js';
import type {Basket,Comparison} from './price-comparator.js';
import type {Offer} from './suppliers.js';
import {suppliers} from './suppliers.js';
import {createShopping,validShopping,validFees,shoppingSignature,sameShoppingSignature,totals,lineCost,merchantLink,priceDrops,shoppingCSV,type Shopping,type ShopFees} from './shopping.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const inp=(id:string)=>el<HTMLInputElement>(id);
const node=(tag:string,t:string,cls?:string)=>{const a=document.createElement(tag);a.textContent=t;if(cls)a.className=cls;return a;};
const money=(n:number|null)=>n===null?'Non renseigné':n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const key='woodbuilder.shopping.v1';
const optional=(i:HTMLInputElement)=>i.value===''?null:i.valueAsNumber;
function download(text:string,name:string,type:string){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export class ShoppingUI{
 private data:Shopping[]=[];private project?:Project;private parts:Part[]=[];private invalid=false;private loadFailed=false;
 constructor(private offers:()=>Offer[],private changed:()=>void){
 try{const x:unknown=JSON.parse(privateStore.getItem(key)??'[]');if(!Array.isArray(x)||x.length>100||!x.every(validShopping)||new Set(x.map(s=>s.projectId)).size!==x.length)throw Error('Sauvegarde invalide.');this.data=x;}catch{this.loadFailed=true;this.status('Stockage achats illisible : aucune donnée écrasée.');}
 el('shopFees').onsubmit=e=>{e.preventDefault();const s=this.current();if(!s)return;const fees:ShopFees={mode:inp('shopMode').value as ShopFees['mode'],km:inp('shopKm').valueAsNumber,rate:inp('shopRate').valueAsNumber,delivery:optional(inp('shopDelivery')),consumables:inp('shopConsumables').valueAsNumber,actual:optional(inp('shopActualFees'))},target=optional(inp('shopTarget'));if(!validFees(fees)||target!==null&&(!Number.isFinite(target)||target<0||target>1e9)){this.status('Montants invalides.');return;}this.change({...s,fees,target});};
 el('shopExport').onclick=()=>{const s=this.current();if(s)download(JSON.stringify(s,null,2),'plankeo-achats.json','application/json');};
 el('shopCSV').onclick=()=>{const s=this.current();if(s)download(shoppingCSV(s),'plankeo-achats.csv','text/csv;charset=utf-8');};
 el('shopImport').onclick=()=>inp('shopFile').click();
 inp('shopFile').onchange=async()=>{const f=inp('shopFile').files?.[0];inp('shopFile').value='';if(!f||!this.project)return;try{if(f.size>4e6)throw Error('Fichier trop volumineux.');const x:unknown=JSON.parse(await f.text());if(!validShopping(x)||x.projectId!==this.project.id)throw Error('Ce panier ne correspond pas au projet actuel.');if(this.current()&&!confirm('Remplacer le panier et son suivi des dépenses ?'))return;this.commit(x);}catch(e){this.status((e as Error).message);}};
 el('shopRemove').onclick=()=>{if(this.current()&&confirm('Supprimer le panier et ses dépenses enregistrées ? Exportez-le si nécessaire.'))try{this.save(this.data.filter(x=>x.projectId!==this.project?.id));this.render();}catch(e){this.status((e as Error).message);}};
 }
 private status(t:string){el('shopStatus').textContent=t;}
 private save(rows:Shopping[]){if(this.loadFailed)throw Error('Stockage achats illisible : exportez ou réparez avant modification.');if(rows.length>100||JSON.stringify(rows).length>3e6||!rows.every(validShopping))throw Error('Limite de stockage des achats atteinte ou panier invalide.');privateStore.setItem(key,JSON.stringify(rows));this.data=rows;this.changed();}
 private commit(s:Shopping){this.save([...this.data.filter(x=>x.projectId!==s.projectId),s]);this.render();this.status('Panier enregistré sur cet appareil.');}
 private change(s:Shopping){try{this.commit(s);}catch(e){this.status((e as Error).message);this.render();}}
 current(){return this.data.find(s=>s.projectId===this.project?.id);}
 reportSelection(){const s=this.current();return s&&!this.invalid&&this.project&&sameShoppingSignature(s.signature,shoppingSignature(this.project,this.parts))?structuredClone(s):undefined;}
 update(p:Project,parts:Part[],invalid:boolean){this.project=p;this.parts=parts;this.invalid=invalid;this.render();}
 select(b:Basket,r:Comparison){if(!this.project||this.invalid)return;try{if(!b.complete&&!confirm('Ce panier est incomplet. Le conserver malgré les besoins ou prix manquants ?'))return;if(this.current()&&!confirm('Remplacer le panier et le suivi de ses dépenses ? Exportez l’ancien panier si nécessaire.'))return;this.commit(createShopping(this.project,this.parts,b,r));el('shoppingStudio').scrollIntoView({block:'start',behavior:'smooth'});}catch(e){this.status((e as Error).message);}}
 render(){const s=this.current();el('shopContent').hidden=!s;el('shopEmpty').hidden=!!s;const check=inp('reportShopping');check.disabled=!this.reportSelection();if(check.disabled)check.checked=false;if(!s)return;
 const t=totals(s),stale=!sameShoppingSignature(s.signature,shoppingSignature(this.project!,this.parts));
 el('shopContext').textContent=s.basketName+' · '+s.date+' · '+t.checked+'/'+s.lines.length+' lignes achetées'+(stale?' · PROJET MODIFIÉ : panier historique, recalculez avant fabrication.':'')+(s.complete?'':' · PANIER INCOMPLET');
 el('shopEstimate').textContent=money(t.estimate)+(t.complete?' estimés':' connus — partiel');el('shopSpent').textContent=money(t.actual)+' saisis';el('shopBudgetNote').textContent='Marchandises et chants : '+money(t.goods)+' · déplacement : '+money(t.travel)+' · livraison : '+money(t.delivery)+' · '+t.actualMissing+' achat(s) cochés sans montant réel. Les frais réels (chants, transport, consommables) sont à saisir séparément.'+(t.targetDelta===null?'':' · Écart budget cible / estimation : '+money(t.targetDelta));
 for(const [id,v] of [['shopMode',s.fees.mode],['shopKm',s.fees.km],['shopRate',s.fees.rate],['shopDelivery',s.fees.delivery],['shopConsumables',s.fees.consumables],['shopActualFees',s.fees.actual],['shopTarget',s.target]])inp(String(id)).value=String(v??'');
 const drops=priceDrops(s,this.offers());el('shopAlerts').replaceChildren();for(const d of drops)el('shopAlerts').append(node('p','Baisse repérée : '+d.offer.name+' · '+money(d.saving)+' sur les lots prévus · relevé '+d.offer.observed+' (recalculez pour actualiser).','workshop-note'));
 const root=el('shopLines');root.replaceChildren();const groups=new Map<string,ShopGroup>();type ShopGroup={name:string;indexes:number[]};s.lines.forEach((l,i)=>{const o=l.offer,k=JSON.stringify([o.supplierId,o.seller,o.location]),old=groups.get(k);if(old)old.indexes.push(i);else groups.set(k,{name:(suppliers.find(x=>x.id===o.supplierId)?.name??o.supplierId)+(o.seller?' · '+o.seller:'')+(o.location?' · '+o.location:''),indexes:[i]});});
 for(const g of groups.values()){const box=node('article','','price-basket');box.append(node('strong',g.name));for(const i of g.indexes){const l=s.lines[i],line=node('div','','shop-line'),label=node('label','','shop-check'),cb=document.createElement('input');cb.type='checkbox';cb.checked=l.purchased;cb.onchange=()=>{const current=this.current();if(current)this.change({...current,lines:current.lines.map((x,j)=>j===i?{...x,purchased:cb.checked}:x)});};label.append(cb,node('span',l.offer.name));line.append(label,node('p',l.packs+' lot(s) · '+l.bought+' '+l.offer.technical.unit+' · '+money(lineCost(l))+' · '+l.offer.observed,'workshop-note'));if(l.offer.length!==null)line.append(node('p',l.offer.length+' × '+l.offer.width+' × '+l.offer.thickness+' mm','workshop-note'));
 const actual=node('label','Dépense réelle de la ligne (€)'),field=document.createElement('input');field.type='number';field.min='0';field.max='1000000000';field.step='.01';field.value=String(l.actual??'');field.onchange=()=>{const v=optional(field),current=this.current();if(current&&field.checkValidity())this.change({...current,lines:current.lines.map((x,j)=>j===i?{...x,actual:v}:x)});else this.render();};actual.append(field);line.append(actual);
 const dest=merchantLink(l.offer),a=document.createElement('a');a.href=dest.url;a.target='_blank';a.rel=dest.affiliate?'sponsored noopener noreferrer':'noopener noreferrer';a.textContent=dest.affiliate?'Voir le produit (lien affilié)':'Voir le produit';line.append(a);if(dest.affiliate)line.append(node('p','Plankeo peut recevoir une commission sur cet achat.','workshop-note'));box.append(line);}root.append(box);}
 for(const x of [...s.missing,...s.issues])root.append(node('p','À résoudre : '+x,'workshop-note'));if(!drops.length)el('shopAlerts').append(node('p','Aucune baisse récente détectée sur les articles non achetés. Pas de surveillance en arrière-plan.','workshop-note'));
 }
}
