import {privateStore,localScope,scopeMatches} from './local-scope.js';
import type {Cloud} from './catalog-cloud.js';
import {canonical,readWorkspace,mergeWorkspaces,writeWorkspace,type ConflictChoice,type Workspace,type WorkspaceRow} from './workspace-sync.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const summary=(w:Workspace)=>w.projects.length+' projet(s), '+w.shopping.length+' panier(s), '+w.materials.length+' matériau(x), '+w.hardware.length+' référence(s) personnelle(s)';
function exportBackup(w:Workspace){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(w,null,2)],{type:'application/json'}));a.href=url;a.download='plankeo-espace-local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export class WorkspaceUI{
 private remote:WorkspaceRow|null=null;private local:Workspace|null=null;private ready=false;private individual=new Map<string,ConflictChoice>();
 constructor(private client:()=>Cloud|null,private run:(fn:()=>Promise<void>)=>void){
 el('workspaceCompare').onclick=()=>this.run(()=>this.compare());
 el('workspaceExport').onclick=()=>this.run(async()=>exportBackup(readWorkspace(privateStore)));
 el('workspaceUpload').onclick=()=>this.run(()=>this.transfer('upload'));
 el('workspaceDownload').onclick=()=>this.run(()=>this.transfer('download'));
 el('workspaceChoice').onchange=()=>{this.individual.clear();this.render();};
 this.clear();
 }
 private cloud(){const c=this.client();if(!c?.account||c.account.role==='collector'||!scopeMatches(localScope,c.account.id))throw Error('Connectez-vous au compte correspondant à cet espace local.');return c;}
 clear(){this.remote=null;this.local=null;this.ready=false;this.individual.clear();el('workspaceDetails').textContent='Comparez d’abord les versions locale et distante.';el('workspaceConflicts').replaceChildren();el<HTMLSelectElement>('workspaceChoice').value='abort';this.render();}
 private async compare(){this.clear();const c=this.cloud(),owner=c.account!.id,local=readWorkspace(privateStore),remote=await c.workspace();if(c.account?.id!==owner)throw Error('Compte modifié.');if(canonical(readWorkspace(privateStore))!==canonical(local))throw Error('Données locales modifiées : recommencez.');this.local=local;this.remote=remote;this.ready=true;this.render();}
 private result(){if(!this.local)throw Error('Comparez les versions.');const choice=el<HTMLSelectElement>('workspaceChoice').value as ConflictChoice;return this.remote?mergeWorkspaces(this.local,this.remote.payload,choice,this.individual):{payload:this.local,conflicts:[],details:[],blocked:false};}
 private render(){el<HTMLButtonElement>('workspaceUpload').disabled=!this.ready;el<HTMLButtonElement>('workspaceDownload').disabled=!this.ready||!this.remote;if(!this.ready||!this.local)return;const r=this.result();el('workspaceDetails').textContent='Local : '+summary(this.local)+' · Distant : '+(this.remote?'révision '+this.remote.revision+' du '+new Date(this.remote.updated_at).toLocaleString('fr-FR')+' — '+summary(this.remote.payload):'aucune sauvegarde')+' · Fusion : '+summary(r.payload);const list=el('workspaceConflicts');list.replaceChildren();for(const d of r.details){const label=document.createElement('label'),select=document.createElement('select');label.textContent=d.label;select.add(new Option('À arbitrer','abort'));select.add(new Option('Conserver local','local'));select.add(new Option('Conserver distant','remote'));select.value=d.choice;select.onchange=()=>{this.individual.set(d.key,select.value as ConflictChoice);this.render();};label.append(select);list.append(label);}if(!r.conflicts.length)list.textContent='Aucun conflit de contenu.';el<HTMLButtonElement>('workspaceUpload').disabled=r.blocked;el<HTMLButtonElement>('workspaceDownload').disabled=r.blocked||!this.remote;}
 private async transfer(direction:'upload'|'download'){if(!this.ready||!this.local)throw Error('Comparez les versions.');const c=this.cloud(),owner=c.account!.id,local=this.local,remote=this.remote,r=this.result();if(r.blocked)throw Error('Choisissez explicitement une version pour les conflits.');if(canonical(readWorkspace(privateStore))!==canonical(local))throw Error('Données locales modifiées : comparez de nouveau.');
 if(direction==='upload'){if(!confirm('Envoyer la fusion de vos données locales et distantes vers CE compte ? Les données de cet appareil ne sont pas modifiées. Les conflits suivent les choix affichés.'))return;await c.saveWorkspace(r.payload,remote?.revision??null);this.clear();await this.compare();el('workspaceDetails').append(' — Sauvegarde distante enregistrée.');}
 else{if(!remote)throw Error('Aucune sauvegarde distante.');const latest=await c.workspace();if(c.account?.id!==owner||!latest||latest.revision!==remote.revision||canonical(latest.payload)!==canonical(remote.payload))throw Error('Sauvegarde distante modifiée : comparez de nouveau.');if(!confirm('Récupérer la fusion sur cet appareil ? Une copie JSON de la version locale sera proposée avant remplacement. Plankeo sera rechargé ; reconnectez-vous ensuite.'))return;exportBackup(local);writeWorkspace(privateStore,r.payload,local);location.reload();}
 }
}
