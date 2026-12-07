import type {Cloud} from './catalog-cloud.js';
import {families,type Reference} from './assembly.js';
import {kinds,type Material} from './materials.js';
import {validEntry,importEntries,exportEntries,type LibraryEntry,type AdminLibraryRow} from './library-admin.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const inp=(id:string)=>el<HTMLInputElement>(id);
const val=(id:string)=>inp(id).value.trim();
const node=(tag:string,t:string,cls?:string)=>{const a=document.createElement(tag);a.textContent=t;if(cls)a.className=cls;return a;};
const button=(t:string,f:()=>void)=>{const b=node('button',t,'outline') as HTMLButtonElement;b.type='button';b.onclick=f;return b;};
const money=(n:number|null)=>n===null?'Prix de référence non renseigné':n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
export class LibraryAdminUI{
 private rows:AdminLibraryRow[]=[];private editing:AdminLibraryRow|null=null;private pending:LibraryEntry[]=[];private loaded=false;
 constructor(private client:()=>Cloud|null,private run:(fn:()=>Promise<void>)=>void){
 for(const f of families)el<HTMLSelectElement>('libFamily').add(new Option(f,f));
 for(const k of kinds)el<HTMLDataListElement>('libKinds').append(new Option(k,k));
 el('libSearch').oninput=()=>this.render();el('libFilter').onchange=()=>this.render();
 el('libNewMaterial').onclick=()=>this.edit('material');el('libNewHardware').onclick=()=>this.edit('hardware');el('libReload').onclick=()=>this.run(()=>this.refresh());
 el('libCancel').onclick=()=>this.clearEditor();
 el('libForm').onsubmit=e=>{e.preventDefault();this.run(async()=>{if(!this.loaded)throw Error('Chargez les références avant enregistrement.');const kind=val('libType') as LibraryEntry['kind'],id=val('libId'),price=inp('libPrice').value===''?null:inp('libPrice').valueAsNumber,base={id,name:val('libName'),length:inp('libLength').valueAsNumber,width:inp('libWidth').valueAsNumber,price};const row:LibraryEntry=kind==='material'?{kind,id,payload:{...base,kind:val('libMaterialKind'),color:val('libColor'),thickness:inp('libThickness').valueAsNumber,grain:inp('libGrain').checked}}:{kind:'hardware',id,payload:{...base,family:val('libFamily') as Reference['family'],diameter:inp('libDiameter').valueAsNumber,material:val('libMaterial'),finish:val('libFinish'),unit:val('libUnit'),pack:inp('libPack').valueAsNumber,reference:val('libReference'),url:val('libURL')}};
 if(!validEntry(row))throw Error('Référence invalide : vérifiez toutes les caractéristiques.');const c=this.authorized();
 if(this.editing){if(row.kind!==this.editing.kind||row.id!==this.editing.id)throw Error('Identité non modifiable.');if(!confirm('Modifier cette référence officielle pour tous les utilisateurs ? Les anciens projets sans copie peuvent être affectés.'))return;await c.updateLibrary(row,this.editing.revision);}else{if(!confirm('Publier cette nouvelle référence officielle ?'))return;await c.createLibrary([row]);}
 this.clearEditor();await this.refresh();this.status('Référence officielle enregistrée.');});};
 el('libExport').onclick=()=>{if(!this.loaded)return;const url=URL.createObjectURL(new Blob([JSON.stringify(exportEntries(this.rows),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='plankeo-bibliotheque-officielle.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 el('libImport').onclick=()=>inp('libFile').click();
 inp('libFile').onchange=()=>{const f=inp('libFile').files?.[0];inp('libFile').value='';if(!f)return;this.run(async()=>{this.clearImport();if(!this.loaded)throw Error('Chargez les références.');if(f.size>2e6)throw Error('Fichier trop volumineux.');this.pending=importEntries(JSON.parse(await f.text()),this.rows);el('libImportPreview').hidden=false;el('libImportCount').textContent=this.pending.length+' nouvelles références, dont '+this.pending.filter(r=>r.kind==='material').length+' matériaux. Aucun écrasement.';const list=el('libImportRows');for(const r of this.pending)list.append(node('p',r.id+' — '+r.payload.name,'workshop-note'));});};
 el('libImportCancel').onclick=()=>this.clearImport();
 el('libImportCommit').onclick=()=>this.run(async()=>{if(!this.pending.length)return;if(!confirm('Publier les '+this.pending.length+' références officielles prévisualisées ?'))return;await this.authorized().createLibrary(this.pending);this.clearImport();await this.refresh();this.status('Import effectué.');});
 }
 private authorized(){const c=this.client();if(c?.account?.role!=='admin')throw Error('Compte administrateur requis.');return c;}
 private status(t:string){el('libStatus').textContent=t;}
 clear(){this.rows=[];this.loaded=false;this.clearEditor();this.clearImport();this.render();}
 async refresh(){this.rows=await this.authorized().library();this.loaded=true;this.clearImport();this.render();this.status('Bibliothèque officielle chargée.');}
 private clearImport(){this.pending=[];el('libImportPreview').hidden=true;el('libImportRows').replaceChildren();}
 private clearEditor(){this.editing=null;el('libForm').hidden=true;el<HTMLFormElement>('libForm').reset();}
 private edit(kind:LibraryEntry['kind'],row?:AdminLibraryRow,duplicate=false){if(!this.loaded)return;this.editing=row&&!duplicate?row:null;el('libForm').hidden=false;inp('libType').value=kind;inp('libId').readOnly=!!this.editing;inp('libId').value=this.editing?.id??(row?'':crypto.randomUUID());el('libEditorTitle').textContent=this.editing?'Modifier — révision '+this.editing.revision:duplicate?'Dupliquer avec un nouvel identifiant':'Nouvelle référence';
 const p=row?.payload;const set=(id:string,v:unknown)=>inp(id).value=String(v??'');set('libName',p?.name??'');set('libLength',p?.length??(kind==='material'?2500:0));set('libWidth',p?.width??(kind==='material'?1250:0));set('libPrice',p?.price??'');const material=kind==='material'?(p as Material|undefined):undefined,hardware=kind==='hardware'?(p as Reference|undefined):undefined;set('libMaterialKind',material?.kind??'Contreplaqué');set('libColor',material?.color??'#d5b68b');set('libThickness',material?.thickness??18);inp('libGrain').checked=material?.grain??true;set('libFamily',hardware?.family??families[0]);set('libDiameter',hardware?.diameter??0);set('libMaterial',hardware?.material??'');set('libFinish',hardware?.finish??'');set('libUnit',hardware?.unit??'pièce');set('libPack',hardware?.pack??1);set('libReference',hardware?.reference??'');set('libURL',hardware?.url??'');
 for(const [id,active] of [['libMaterialFields',kind==='material'],['libHardwareFields',kind==='hardware']] as const){const f=el<HTMLFieldSetElement>(id);f.hidden=!active;f.disabled=!active;}
 el('libForm').scrollIntoView({block:'start'});}
 private render(){const root=el('libRows');root.replaceChildren();const q=val('libSearch').toLocaleLowerCase('fr'),filter=val('libFilter'),rows=this.rows.filter(r=>(!filter||r.kind===filter)&&[r.id,r.payload.name,r.kind==='material'?r.payload.kind:r.payload.family].join(' ').toLocaleLowerCase('fr').includes(q));el('libCount').textContent=this.rows.filter(r=>r.kind==='material').length+' matériaux · '+this.rows.filter(r=>r.kind==='hardware').length+' références de quincaillerie · '+rows.length+' résultat(s)';
 for(const r of rows){const p=r.payload,card=node('article','','admin-card');card.append(node('strong',p.name),node('p',r.kind==='material'?r.payload.kind+' · '+r.payload.length+' × '+r.payload.width+' × '+r.payload.thickness+' mm':r.payload.family+' · '+r.payload.length+' mm L · Ø '+r.payload.diameter+' mm · '+r.payload.unit),node('p',money(p.price)),node('p',r.id+' · révision '+r.revision,'workshop-note'),button('Modifier',()=>this.edit(r.kind,r)),button('Dupliquer',()=>this.edit(r.kind,r,true)));root.append(card);}
 if(!rows.length)root.append(node('p','Aucune référence affichée.','workshop-note'));for(const id of ['libNewMaterial','libNewHardware','libImport','libExport'])el<HTMLButtonElement>(id).disabled=!this.loaded;
 }
}
