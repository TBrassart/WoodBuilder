import {privateStore} from './local-scope.js';
import {activeSeries,dayNumber,freshness,historyCSV,historyKey,inPeriod,mergeHistory,emptyHistory,priceStats,recordPrices,seriesKey,today,validHistory,type PriceHistory,type PriceSeries} from './price-history.js';
import {suppliers,type Offer} from './suppliers.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const node=(tag:string,t:string,cls?:string)=>{const a=document.createElement(tag);a.textContent=t;if(cls)a.className=cls;return a;};
const eur=(n:number|null)=>n===null?'—':n.toLocaleString('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const n=(v:number)=>v.toLocaleString('fr-FR',{maximumFractionDigits:2});
const signed=(v:number)=>v>0?'+'+n(v):n(v);
function download(text:string,name:string,type:string){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export class PriceHistoryUI {
 private h:PriceHistory=emptyHistory();private shared:PriceSeries|null=null;private selected='';private loadFailed=false;
 constructor(private onChange:()=>void,private onStatus:(message:string)=>void){
  try{const raw=privateStore.getItem(historyKey);if(raw){const x:unknown=JSON.parse(raw);if(!validHistory(x))throw Error('Historique invalide.');this.h=x;}}catch{this.loadFailed=true;this.onStatus('Historique illisible ou stockage indisponible : données non écrasées.');}
  el('historyOpen').onclick=()=>this.open();el('historyClose').onclick=()=>el<HTMLDialogElement>('historyDialog').close();
  el('historySeries').onchange=()=>{this.selected=el<HTMLSelectElement>('historySeries').value;this.render();};
  el('historyPeriod').onchange=()=>this.render();
  el('historyExport').onclick=()=>download(JSON.stringify(this.h,null,2),'plankeo-historique-prix.json','application/json');
  el('historyCSV').onclick=()=>{const s=this.current();if(s)download(historyCSV(s),'plankeo-releves.csv','text/csv;charset=utf-8');};
  el('historyImport').onclick=()=>el<HTMLInputElement>('historyFile').click();
  el<HTMLInputElement>('historyFile').onchange=async()=>{const i=el<HTMLInputElement>('historyFile'),f=i.files?.[0];i.value='';if(!f)return;try{if(f.size>8e6)throw Error('Fichier trop volumineux.');const v:unknown=JSON.parse(await f.text());if(!validHistory(v))throw Error('Historique invalide.');this.commit(mergeHistory(this.h,v));this.onChange();this.open();}catch(e){this.onStatus(e instanceof Error?e.message:'Import impossible.');}};
  el('historyRemove').onclick=()=>{if(!this.current()||!confirm('Supprimer cette série de relevés ? Exportez-la avant si nécessaire. L’offre commerciale reste inchangée.'))return;try{this.commit({...this.h,series:this.h.series.filter(s=>seriesKey(s.context)!==this.selected)});this.selected='';this.onChange();this.populate();}catch(e){this.onStatus((e as Error).message);}};
 }
 private commit(h:PriceHistory){if(this.loadFailed)throw Error('Historique local illisible : sauvegardez ou réparez le stockage avant modification.');privateStore.setItem(historyKey,JSON.stringify(h));this.h=h;}
 record(offers:readonly Offer[],review=false){const next=recordPrices(this.h,offers,review?'review':'seed');if(JSON.stringify(next)!==JSON.stringify(this.h))this.commit(next);}
 summary(o:Offer,shared=false){const s=shared?undefined:activeSeries(this.h,o);const points=s?.points??[{date:o.observed,price:o.price,source:o.source}];return {stats:priceStats(points),fresh:freshness(points),series:s};}
 overview(offers:readonly Offer[]){let stale=0,unknown=0,drops=0;for(const o of offers){const x=this.summary(o);if(x.fresh.state==='stale'||x.fresh.state==='future')stale++;if(x.fresh.state==='unknown')unknown++;if(x.stats.delta!==null&&x.stats.delta<0)drops++;}el('historyOverview').textContent=this.h.series.length+' séries · '+this.h.series.reduce((a,s)=>a+s.points.length,0)+' relevés · '+stale+' prix à revérifier · '+unknown+' inconnus · '+drops+' baisses au dernier relevé connu';}
 open(o?:Offer){this.shared=null;this.setSharedMode(false);if(o)this.selected=seriesKey(o);this.populate();const dialog=el<HTMLDialogElement>('historyDialog');if(!dialog.open)dialog.showModal();}
 openShared(s:PriceSeries,label:string){this.shared=s;this.setSharedMode(true,label);this.populate();const dialog=el<HTMLDialogElement>('historyDialog');if(!dialog.open)dialog.showModal();}
 private setSharedMode(shared:boolean,label=''){for(const id of ['historyExport','historyImport','historyRemove'])el(id).hidden=shared;el('historyMode').textContent=shared?label:'Historique personnel local';}
 private current(){return this.shared??this.h.series.find(s=>seriesKey(s.context)===this.selected);}
 private populate(){const select=el<HTMLSelectElement>('historySeries');select.replaceChildren();for(const s of this.shared?[this.shared]:this.h.series){const o=s.context;select.add(new Option((suppliers.find(x=>x.id===o.supplierId)?.name??o.supplierId)+' · '+o.name+' · lot '+o.pack+(o.location?' · '+o.location:'')+(o.seller?' · '+o.seller:'')+(o.length?' · '+o.length+' × '+o.width+' mm':''),seriesKey(o)));}if(this.shared||!this.current())this.selected=select.options[0]?.value??'';select.value=this.selected;this.render();}
 private render(){const s=this.current(),body=el('historyBody');body.hidden=!s;el('historyEmpty').hidden=!!s;el<HTMLButtonElement>('historyCSV').disabled=!s;el<HTMLButtonElement>('historyRemove').disabled=!s||!!this.shared;if(!s)return;
 const points=inPeriod(s.points,Number(el<HTMLSelectElement>('historyPeriod').value),today()),stats=priceStats(points),all=priceStats(s.points),fresh=freshness(s.points);
 el('historyContext').textContent=s.context.technical.name+' · '+s.context.pack+' '+s.context.technical.unit+' / lot · TTC hors livraison';
 el('historyLatest').textContent=all.last?eur(all.last.price)+' · '+all.last.date:'Aucun prix connu';
 el('historyFresh').textContent=(fresh.state==='stale'?'Tarif obsolète (> 30 jours).':fresh.state==='future'?'Date future : à vérifier.':fresh.state==='recent'?'Dernier prix connu : '+fresh.age+' jour(s).':'Prix inconnu.')+(all.latest?.price===null?' Dernier relevé sans prix ('+all.latest.date+').':'');
 el('historyMetrics').replaceChildren();for(const [label,v] of [['Minimum',eur(stats.min)],['Maximum',eur(stats.max)],['Moyenne des relevés',eur(stats.mean)],['Dernière variation',stats.delta===null?'—':signed(stats.delta)+' €'+(stats.percent===null?'':' ('+signed(stats.percent)+' %)')]]){const box=node('div','');box.append(node('small',label),node('strong',v));el('historyMetrics').append(box);}
 this.chart(points);const table=el('historyRows');table.replaceChildren();for(const p of [...points].reverse()){const row=node('div','','history-row');row.append(node('span',p.date),node('strong',p.price===null?'Non renseigné':eur(p.price)),node('span',p.price===null?'—':eur(p.price/s.context.pack)),node('small',p.source==='scrape-reviewed'?'Collecte revue':p.source==='manual'?'Manuel':'Import'));table.append(row);}el('historyPeriodCount').textContent=stats.count+' relevé(s), dont '+stats.knownCount+' prix connus dans la période.';
 }
 private chart(points:PriceSeries['points']){
 const parent=el('historyChart');parent.replaceChildren();const known=points.filter((p):p is typeof p&{price:number}=>p.price!==null);if(!known.length){parent.append(node('p','Aucun prix connu sur cette période.','workshop-note'));return;}
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 360 184');svg.setAttribute('role','img');svg.setAttribute('aria-label','Évolution des prix connus, en euros par lot');
 const add=(tag:string,attrs:Record<string,string|number>,txt?:string)=>{const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));if(txt!==undefined)x.textContent=txt;svg.append(x);};
 const min=Math.min(...known.map(p=>p.price)),max=Math.max(...known.map(p=>p.price)),pad=Math.max((max-min)*.12,.01,max===min?max*.05:0),lo=Math.max(0,min-pad),hi=max+pad,first=dayNumber(points[0].date),last=dayNumber(points.at(-1)!.date),x=(date:string)=>last===first?203:52+300*(dayNumber(date)-first)/(last-first),y=(p:number)=>144-125*(p-lo)/(hi-lo);
 for(let i=0;i<4;i++){const value=lo+(hi-lo)*i/3,yy=y(value);add('line',{x1:52,y1:yy,x2:352,y2:yy,stroke:'currentColor','stroke-opacity':.15});add('text',{x:47,y:yy+3,'text-anchor':'end',fill:'currentColor','font-size':9},n(value)+' €');}
 // Unknown observations break the line, never imply a zero value.
 let previous:typeof known[number]|undefined;
 for(const p of points){if(p.price===null){previous=undefined;continue;}const current=p as typeof known[number];if(previous)add('line',{x1:x(previous.date),y1:y(previous.price),x2:x(current.date),y2:y(current.price),stroke:'#408460','stroke-width':2});add('circle',{cx:x(current.date),cy:y(current.price),r:3,fill:'#408460'});previous=current;}
 add('text',{x:52,y:163,fill:'currentColor','font-size':9},points[0].date);if(first!==last)add('text',{x:352,y:163,fill:'currentColor','font-size':9,'text-anchor':'end'},points.at(-1)!.date);parent.append(svg);
 }
}
