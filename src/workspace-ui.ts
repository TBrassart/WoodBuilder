import type {Cloud} from './catalog-cloud.js';
import {canonical,readWorkspace,mergeWorkspaces,writeWorkspace,type ConflictChoice,type Workspace,type WorkspaceRow} from './workspace-sync.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const summary=(w:Workspace)=>w.projects.length+' projet(s), '+w.shopping.length+' panier(s), '+w.materials.length+' matériau(x), '+w.hardware.length+' référence(s) personnelle(s)';
function exportBackup(w:Workspace){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(w,null,2)],{type:'application/json'}));a.href=url;a.download='plankeo-espace-local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export class WorkspaceUI{
 private remote:WorkspaceRow|null=null;private local:Workspace|null=null;private ready=false;
 constructor(private client:()=>Cloud|null,private run:(fn:()=>Promise<void>)=>void){
 el('workspaceCompare').onclick=()=>this.run(()=>this.compare());
 el('workspaceExport').onclick=()=>this.run(async()=>exportBackup(readWorkspace(localStorage)));
 el('workspaceUpload').onclick=()=>this.run(()=>this.transfer('upload'));
 el('workspaceDownload').onclick=()=>this.run(()=>this.transfer('download'));
 el('workspaceChoice').onchange=()=>this.render();
 this.clear();
 }
 private cloud(){const c=this.client();if(!c?.account||c.account.role==='collector')throw Error('Compte utilisateur requis.');return c;}
 clear(){this.remote=null;this.local=null;this.ready=false;el('workspaceDetails').textContent='Comparez d’abord les versions locale et distante.';el('workspaceConflicts').replaceChildren();el<HTMLSelectElement>('workspaceChoice').value='abort';this.render();}
 private async compare(){this.clear();const c=this.cloud(),owner=c.account!.id,local=readWorkspace(localStorage),remote=await c.workspace();if(c.account?.id!==owner)throw Error('Compte modifié.');if(canonical(readWorkspace(localStorage))!==canonical(local))throw Error('Données locales modifiées : recommencez.');this.local=local;this.remote=remote;this.ready=true;this.render();}
 private result(){if(!this.local)throw Error('Comparez les versions.');const choice=el<HTMLSelectElement>('workspaceChoice').value as ConflictChoice;return this.remote?mergeWorkspaces(this.local,this.remote.payload,choice):{payload:this.local,conflicts:[],blocked:false};}
 private render(){el<HTMLButtonElement>('workspaceUpload').disabled=!this.ready;el<HTMLButtonElement>('workspaceDownload').disabled=!this.ready||!this.remote;if(!this.ready||!this.local)return;const r=this.result();el('workspaceDetails').textContent='Local : '+summary(this.local)+' · Distant : '+(this.remote?'révision '+this.remote.revision+' du '+new Date(this.remote.updated_at).toLocaleString('fr-FR')+' — '+summary(this.remote.payload):'aucune sauvegarde')+' · Fusion : '+summary(r.payload);const list=el('workspaceConflicts');list.replaceChildren();for(const name of r.conflicts){const p=document.createElement('p');p.textContent=name;list.append(p);}if(!r.conflicts.length)list.textContent='Aucun conflit de contenu.';el<HTMLButtonElement>('workspaceUpload').disabled=r.blocked;el<HTMLButtonElement>('workspaceDownload').disabled=r.blocked||!this.remote;}
 private async transfer(direction:'upload'|'download'){if(!this.ready||!this.local)throw Error('Comparez les versions.');const c=this.cloud(),owner=c.account!.id,local=this.local,remote=this.remote,r=this.result();if(r.blocked)throw Error('Choisissez explicitement une version pour les conflits.');if(canonical(readWorkspace(localStorage))!==canonical(local))throw Error('Données locales modifiées : comparez de nouveau.');
 if(direction==='upload'){if(!confirm('Envoyer la fusion de vos données locales et distantes vers CE compte ? Les données de cet appareil ne sont pas modifiées. Les conflits suivent le choix affiché.'))return;await c.saveWorkspace(r.payload,remote?.revision??null);this.clear();await this.compare();el('workspaceDetails').append(' — Sauvegarde distante enregistrée.');}
 else{if(!remote)throw Error('Aucune sauvegarde distante.');const latest=await c.workspace();if(c.account?.id!==owner||!latest||latest.revision!==remote.revision||canonical(latest.payload)!==canonical(remote.payload))throw Error('Sauvegarde distante modifiée : comparez de nouveau.');if(!confirm('Récupérer la fusion sur cet appareil ? Une copie JSON de la version locale sera proposée avant remplacement. Plankeo sera rechargé ; reconnectez-vous ensuite.'))return;exportBackup(local);writeWorkspace(localStorage,r.payload,local);location.reload();}
 }
}
