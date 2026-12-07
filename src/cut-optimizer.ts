import type {Part} from './engine.js';
import {materialFor,grainFor,summarize,allHardware,type Material,type Workshop,type Grain} from './materials.js';
import {validCutSettings,type CutSettings} from './cut-settings.js';
export type Rect={x:number;y:number;w:number;h:number};
export type Piece={id:string;label:string;length:number;width:number;grain:Grain};
export type Placement=Rect&{piece:Piece;rotated:boolean};
export type SawCut=Rect&{axis:'x'|'y'};
export type Sheet={placements:Placement[];free:Rect[];cuts:SawCut[]};
export type GroupPlan={material:Material;sheets:Sheet[];unplaced:Piece[];usedArea:number;stockArea:number;offcutArea:number;reusableArea:number;kerfArea:number;marginArea:number;cost:number|null;lowerBound:number};
export type Plan={settings:CutSettings;groups:GroupPlan[];unassigned:Part[];sheets:number;placed:number;unplaced:number;usedArea:number;stockArea:number;reusableArea:number;knownPanelCost:number;knownTotal:number;complete:boolean;costComplete:boolean};
// Integer tenths of a millimetre internally: exact geometry even with a 3.2 mm kerf.
const T=10, area=(r:Rect)=>r.w*r.h;
const toMM=(r:Rect):Rect=>({x:r.x/T,y:r.y/T,w:r.w/T,h:r.h/T});
function orientations(p:Piece,s:CutSettings){const a={w:p.length*T,h:p.width*T,rotated:false},b={w:p.width*T,h:p.length*T,rotated:true};if(p.grain==='width')return [b];if(p.grain==='length'||!s.rotate||a.w===a.h)return [a];return [a,b];}
// Rotation toggle applies to freely orientable parts; width grain is an explicit mandatory orientation.
function split(r:Rect,w:number,h:number,k:number,vertical:boolean){
 const dx=r.w-w,dy=r.h-h;if(dx<0||dy<0||(dx>0&&dx<k)||(dy>0&&dy<k))return null;
 const free:Rect[]=[],cuts:SawCut[]=[];
 const add=(x:number,y:number,w:number,h:number)=>{if(w>0&&h>0)free.push({x,y,w,h});};
 if(vertical){
  if(dx>0){cuts.push({axis:'x',x:r.x+w,y:r.y,w:k,h:r.h});add(r.x+w+k,r.y,dx-k,r.h);}
  if(dy>0){cuts.push({axis:'y',x:r.x,y:r.y+h,w,h:k});add(r.x,r.y+h+k,w,dy-k);}
 }else{
  if(dy>0){cuts.push({axis:'y',x:r.x,y:r.y+h,w:r.w,h:k});add(r.x,r.y+h+k,r.w,dy-k);}
  if(dx>0){cuts.push({axis:'x',x:r.x+w,y:r.y,w:k,h});add(r.x+w+k,r.y,dx-k,h);}
 }
 return {free,cuts};
}
function attempt(pieces:Piece[],m:Material,s:CutSettings,order:number,metric:number,splitMode:number){
 const k=Math.round(s.kerf*T),margin=s.margin*T,root={x:margin,y:margin,w:m.length*T-2*margin,h:m.width*T-2*margin};
 const score=(p:Piece)=>order===0?p.length*p.width:order===1?Math.max(p.length,p.width):order===2?p.length:p.width;
 const sorted=[...pieces].sort((a,b)=>score(b)-score(a)||b.length*b.width-a.length*a.width||a.id.localeCompare(b.id));
 const sheets:Sheet[]=[],unplaced:Piece[]=[];
 for(const p of sorted){
  type Candidate={sheet:Sheet;index:number;placement:Placement;free:Rect[];cuts:SawCut[];score:number[]};
  let best:Candidate|undefined;
  const consider=(sheet:Sheet)=>{for(const [index,r] of sheet.free.entries())for(const o of orientations(p,s))for(const vertical of [true,false]){
   if(splitMode===1&&!vertical||splitMode===2&&vertical)continue;
   const sp=split(r,o.w,o.h,k,vertical);if(!sp)continue;
   const waste=area(r)-o.w*o.h,short=Math.min(r.w-o.w,r.h-o.h),largest=Math.max(0,...sp.free.map(area));
   const values=metric===0?[waste,short,-largest,sp.cuts.length]:metric===1?[short,waste,-largest,sp.cuts.length]:metric===2?[r.x,r.y,-largest,waste,sp.cuts.length]:[r.y,r.x,-largest,waste,sp.cuts.length];
   if(!best||values.some((v,i)=>v<best!.score[i]&&values.slice(0,i).every((x,j)=>x===best!.score[j])))best={sheet,index,placement:{x:r.x,y:r.y,w:o.w,h:o.h,piece:p,rotated:o.rotated},...sp,score:values};
  }};
  for(const sheet of sheets)consider(sheet);
  if(!best&&root.w>0&&root.h>0){const fresh:Sheet={placements:[],free:[{...root}],cuts:[]};consider(fresh);if(best)sheets.push(fresh);}
  if(!best){unplaced.push(p);continue;}
  const c:Candidate=best;c.sheet.free.splice(c.index,1,...c.free);c.sheet.placements.push(c.placement);c.sheet.cuts.push(...c.cuts);
 }
 return {sheets,unplaced};
}
export function optimizeGroup(m:Material,pieces:readonly Piece[],s:CutSettings):GroupPlan{
 if(!validCutSettings(s))throw Error('Paramètres de découpe invalides.');
 if(!Number.isInteger(m.length)||!Number.isInteger(m.width)||m.length<=0||m.width<=0||pieces.some(p=>!Number.isInteger(p.length)||!Number.isInteger(p.width)||p.length<=0||p.width<=0))throw Error('Dimensions de découpe invalides.');
 // Each trial is deterministic and physically guillotine-cuttable. No claim of global optimum.
 let best:ReturnType<typeof attempt>|undefined;
 const reusable=(sh:Sheet)=>sh.free.filter(r=>Math.min(r.w,r.h)>=s.minOffcut*T);
 const rank=(a:ReturnType<typeof attempt>)=>[a.unplaced.length,a.sheets.length,
  a.sheets.reduce((sum,sh)=>sum+Math.max(0,...sh.placements.map(p=>p.x+p.w-s.margin*T))*Math.max(0,...sh.placements.map(p=>p.y+p.h-s.margin*T)),0),
  -a.sheets.reduce((sum,sh)=>sum+Math.max(0,...reusable(sh).map(area)),0),
  -a.sheets.reduce((sum,sh)=>sum+reusable(sh).reduce((n,r)=>n+area(r),0),0),
  -a.sheets.reduce((sum,sh)=>sum+Math.max(0,...sh.free.map(area)),0),
  a.sheets.reduce((sum,sh)=>sum+sh.cuts.length,0)];
 for(let order=0;order<4;order++)for(let metric=0;metric<4;metric++)for(let splitMode=0;splitMode<3;splitMode++){const candidate=attempt([...pieces],m,s,order,metric,splitMode),a=rank(candidate),b=best?rank(best):[];if(!best||a.some((v,i)=>v<b[i]&&a.slice(0,i).every((x,j)=>x===b[j])))best=candidate;}
 const raw=best!;
 const sheets=raw.sheets.map(sh=>({placements:sh.placements.map(p=>({...toMM(p),piece:p.piece,rotated:p.rotated})),free:sh.free.map(toMM),cuts:sh.cuts.map(c=>({...toMM(c),axis:c.axis}))}));
 const sum=(f:(sh:Sheet)=>number)=>sheets.reduce((n,sh)=>n+f(sh),0),usedArea=sum(sh=>sh.placements.reduce((n,r)=>n+area(r),0)),stockArea=sheets.length*m.length*m.width,offcutArea=sum(sh=>sh.free.reduce((n,r)=>n+area(r),0)),reusableArea=sum(sh=>sh.free.filter(r=>Math.min(r.w,r.h)>=s.minOffcut).reduce((n,r)=>n+area(r),0)),kerfArea=sum(sh=>sh.cuts.reduce((n,r)=>n+area(r),0)),usable=Math.max(0,m.length-2*s.margin)*Math.max(0,m.width-2*s.margin);
 return {material:m,sheets,unplaced:raw.unplaced,usedArea,stockArea,offcutArea,reusableArea,kerfArea,marginArea:stockArea-sheets.length*usable,cost:m.price===null?null:m.price*sheets.length,lowerBound:usable?Math.ceil(pieces.reduce((n,p)=>n+p.length*p.width,0)/usable):0};
}
export function optimize(w:Workshop,parts:readonly Part[],s:CutSettings,formats:ReadonlyMap<string,Pick<Material,'length'|'width'|'price'>>=new Map()):Plan{
 if(!validCutSettings(s))throw Error('Paramètres de découpe invalides.');
 const grouped=new Map<string,{material:Material;pieces:Piece[]}>(),unassigned:Part[]=[];
 for(const p of parts){const m=materialFor(w,p);if(!m){unassigned.push(p);continue;}let group=grouped.get(m.id);if(!group){group={material:{...m,...formats.get(m.id)},pieces:[]};grouped.set(m.id,group);}group.pieces.push({id:p.id,label:p.label,length:p.cut[0],width:p.cut[1],grain:grainFor(w,p)});}
 const groups=[...grouped.values()].map(g=>optimizeGroup(g.material,g.pieces,s));const sum=(f:(g:GroupPlan)=>number)=>groups.reduce((n,g)=>n+f(g),0),unplaced=sum(g=>g.unplaced.length),knownPanelCost=sum(g=>g.cost??0),summary=summarize(w,parts),complete=unassigned.length===0&&unplaced===0;
 return {settings:{...s},groups,unassigned,sheets:sum(g=>g.sheets.length),placed:parts.length-unassigned.length-unplaced,unplaced,usedArea:sum(g=>g.usedArea),stockArea:sum(g=>g.stockArea),reusableArea:sum(g=>g.reusableArea),knownPanelCost,knownTotal:knownPanelCost+(summary.edgeCost??0)+summary.hardwareCost,complete,costComplete:complete&&groups.every(g=>g.cost!==null)&&summary.edgeCost!==null&&summary.assemblyValid&&allHardware(w,parts).every(h=>h.price!==null)};
}
const line=(values:unknown[])=>values.map(v=>{let s=String(v??'');if(/^\s*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}).join(';');
export function planCSV(plan:Plan){const rows:unknown[][]=[['Matériau','Panneau','Type','ID / ordre','Libellé','X mm','Y mm','Longueur X mm','Largeur Y mm','Rotation','Fil','Prix panneau EUR','Note']];for(const g of plan.groups){g.sheets.forEach((sh,i)=>{const label=i+1;rows.push([g.material.name,label,'Panneau','','',0,0,g.material.length,g.material.width,'','',g.material.price,'Marge '+plan.settings.margin+' mm']);for(const p of sh.placements)rows.push([g.material.name,label,'Pièce',p.piece.id,p.piece.label,p.x,p.y,p.w,p.h,p.rotated?'90°':'0°',p.piece.grain,'','']);sh.cuts.forEach((c,j)=>rows.push([g.material.name,label,'Coupe',j+1,c.axis,c.x,c.y,c.w,c.h,'','','','Trait '+plan.settings.kerf+' mm']));for(const r of sh.free)rows.push([g.material.name,label,'Chute','','',r.x,r.y,r.w,r.h,'','','',Math.min(r.w,r.h)>=plan.settings.minOffcut?'Réutilisable':'Petite chute']);});for(const p of g.unplaced)rows.push([g.material.name,'','Non placée',p.id,p.label,'','',p.length,p.width,'',p.grain,'','Format / marge / trait / fil']);}for(const p of plan.unassigned)rows.push(['','','Non affectée',p.id,p.label,'','',p.cut[0],p.cut[1],'','','','Attribuer un matériau']);return '\ufeff'+rows.map(line).join('\r\n')+'\r\n';}
export function purchaseCSV(plan:Plan,w:Workshop,parts:readonly Part[]){const s=summarize(w,parts),rows:unknown[][]=[['Catégorie','Article','Quantité','Unité','Coût connu EUR','Note']];for(const g of plan.groups)rows.push(['Panneaux',`${g.material.name} — ${g.material.length} × ${g.material.width} × ${g.material.thickness} mm`,g.sheets.length,'panneau',g.cost?.toFixed(2),g.unplaced.length?`${g.unplaced.length} pièce(s) non placée(s)`:'Plan calculé']);if(plan.unassigned.length)rows.push(['Panneaux','Non affectés',plan.unassigned.length,'pièce','','Incomplet']);if(s.edges)rows.push(['Chants','Longueur nette',s.edges.toFixed(3),'m',s.edgeCost?.toFixed(2),'Hors marge']);if(!s.assemblyValid)rows.push(['Assemblages','Jonctions à revoir','','','','Fixations non valides exclues du calcul']);for(const h of allHardware(w,parts))rows.push(['Quincaillerie',h.name,h.quantity,h.unit,h.price===null?'':(h.price*h.quantity).toFixed(2),'À vérifier']);rows.push(['Total connu','','','EUR',plan.knownTotal.toFixed(2),plan.costComplete?'Prix renseignés ; hors frais et marges complémentaires':'Estimation partielle']);return '\ufeff'+rows.map(line).join('\r\n')+'\r\n';}


/** Mixed commercial stock, each format tied to an offer and paid in whole packs.
 * Reuses exactly the guillotine split and orientation primitives of optimizeGroup. */
export type MixedStock={id:string;length:number;width:number;pack:number;price:number};
export type MixedGroup={stock:MixedStock;plan:GroupPlan;packs:number;bought:number;cost:number};
export type MixedResult={groups:MixedGroup[];cost:number;paidArea:number;usedArea:number;complete:boolean;trials:number};
type MixedSheet={stock:MixedStock;sheet:Sheet};
const less=(a:number[],b:number[])=>a.some((v,i)=>v<b[i]&&a.slice(0,i).every((x,j)=>x===b[j]));
function mixedAttempt(pieces:readonly Piece[],stocks:readonly MixedStock[],s:CutSettings,order:number,metric:number,splitMode:number){
 const k=Math.round(s.kerf*T),margin=s.margin*T,placed:MixedSheet[]=[],counts=new Map<string,number>();
 const score=(p:Piece)=>order===0?p.length*p.width:order===1?Math.max(p.length,p.width):order===2?p.length:p.width;
 const sorted=[...pieces].sort((a,b)=>score(b)-score(a)||b.length*b.width-a.length*a.width||a.id.localeCompare(b.id));
 for(const p of sorted){
  type Choice={entry:MixedSheet;index:number;fresh:boolean;placement:Placement;free:Rect[];cuts:SawCut[];score:number[]};
  let best:Choice|undefined;
  const consider=(entry:MixedSheet,fresh:boolean)=>{
   const st=entry.stock,count=counts.get(st.id)??0,increment=fresh?(Math.ceil((count+1)/st.pack)-Math.ceil(count/st.pack))*st.price:0;
   for(const [index,r] of entry.sheet.free.entries())for(const o of orientations(p,s))for(const vertical of [true,false]){
    if(splitMode===1&&!vertical||splitMode===2&&vertical)continue;
    const sp=split(r,o.w,o.h,k,vertical);if(!sp)continue;
    const waste=area(r)-o.w*o.h,short=Math.min(r.w-o.w,r.h-o.h),largest=Math.max(0,...sp.free.map(area)),paidArea=fresh&&count%st.pack===0?st.length*st.width*st.pack:0;
    const scores=metric===0?[increment,Number(fresh),waste,short,-largest]:metric===1?[Number(fresh),increment,short,waste,-largest]:metric===2?[increment,paidArea,waste,-largest]:[Number(fresh),increment/Math.max(1,st.length*st.width),waste,short,-largest];
    if(!best||less(scores,best.score))best={entry,index,fresh,placement:{x:r.x,y:r.y,w:o.w,h:o.h,piece:p,rotated:o.rotated},...sp,score:scores};
   }
  };
  for(const entry of placed)consider(entry,false);
  for(const stock of stocks){const root={x:margin,y:margin,w:stock.length*T-2*margin,h:stock.width*T-2*margin};if(root.w>0&&root.h>0)consider({stock,sheet:{placements:[],free:[root],cuts:[]}},true);}
  if(!best)return null;
  const c:Choice=best;if(c.fresh){placed.push(c.entry);counts.set(c.entry.stock.id,(counts.get(c.entry.stock.id)??0)+1);}
  c.entry.sheet.free.splice(c.index,1,...c.free);c.entry.sheet.placements.push(c.placement);c.entry.sheet.cuts.push(...c.cuts);
 }
 const cost=[...counts].reduce((n,[id,count])=>{const st=stocks.find(x=>x.id===id)!;return n+Math.round(Math.ceil(count/st.pack)*st.price*100);},0);
 const paidArea=[...counts].reduce((n,[id,count])=>{const st=stocks.find(x=>x.id===id)!;return n+Math.ceil(count/st.pack)*st.pack*st.length*st.width;},0);
 return {placed,rank:[cost,paidArea,placed.length,placed.reduce((n,x)=>n+x.sheet.cuts.length,0)]};
}
export function optimizeMixedGroup(m:Material,pieces:readonly Piece[],stocks:readonly MixedStock[],s:CutSettings):MixedResult|null{
 if(!validCutSettings(s)||stocks.length>24||pieces.length>120||new Set(stocks.map(x=>x.id)).size!==stocks.length||new Set(pieces.map(p=>p.id)).size!==pieces.length)throw Error('Paramètres ou limites de découpe mixte invalides.');
 if(stocks.some(x=>!x.id||!Number.isInteger(x.length)||!Number.isInteger(x.width)||x.length<1||x.width<1||x.length>10000||x.width>10000||!Number.isInteger(x.pack)||x.pack<1||x.pack>100000||!Number.isFinite(x.price)||x.price<0||x.price>1e6)||pieces.some(p=>!Number.isInteger(p.length)||!Number.isInteger(p.width)||p.length<1||p.width<1))throw Error('Formats mixtes invalides.');
 if(!stocks.length||!pieces.length)return null;
 const ordered=[...stocks].sort((a,b)=>a.id.localeCompare(b.id));let best:NonNullable<ReturnType<typeof mixedAttempt>>|undefined;
 let trials=0;
 for(let order=0;order<4;order++)for(let metric=0;metric<4;metric++)for(let splitMode=0;splitMode<3;splitMode++){trials++;const r=mixedAttempt(pieces,ordered,s,order,metric,splitMode);if(r&&(!best||less(r.rank,best.rank)))best=r;}
 if(!best)return null;
 const groups:MixedGroup[]=[];
 for(const stock of ordered){const raw=best.placed.filter(x=>x.stock.id===stock.id);if(!raw.length)continue;
 const sheets=raw.map(({sheet:sh})=>({placements:sh.placements.map(p=>({...toMM(p),piece:p.piece,rotated:p.rotated})),free:sh.free.map(toMM),cuts:sh.cuts.map(c=>({...toMM(c),axis:c.axis}))}));
 const sum=(f:(sh:Sheet)=>number)=>sheets.reduce((n,sh)=>n+f(sh),0),usedArea=sum(sh=>sh.placements.reduce((n,r)=>n+area(r),0)),stockArea=sheets.length*stock.length*stock.width,usable=Math.max(0,stock.length-2*s.margin)*Math.max(0,stock.width-2*s.margin),packs=Math.ceil(sheets.length/stock.pack),cost=Math.round(packs*stock.price*100)/100;
 const plan:GroupPlan={material:{...m,length:stock.length,width:stock.width,price:null},sheets,unplaced:[],usedArea,stockArea,offcutArea:sum(sh=>sh.free.reduce((n,r)=>n+area(r),0)),reusableArea:sum(sh=>sh.free.filter(r=>Math.min(r.w,r.h)>=s.minOffcut).reduce((n,r)=>n+area(r),0)),kerfArea:sum(sh=>sh.cuts.reduce((n,r)=>n+area(r),0)),marginArea:stockArea-sheets.length*usable,cost,lowerBound:usable?Math.ceil(usedArea/usable):0};
 groups.push({stock,plan,packs,bought:packs*stock.pack,cost});
 }
 return {groups,cost:best.rank[0]/100,paidArea:best.rank[1],usedArea:groups.reduce((n,g)=>n+g.plan.usedArea,0),complete:true,trials};
}
