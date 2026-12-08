import {privateStore,localScope} from './local-scope.js';
import {backupLimit,captureBackup,validateBackup,backupSummary,rawValues,restoreBackup,type LocalBackup} from './local-backup.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
function download(data:unknown,name:string){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export class LocalBackupUI{
 private pending:LocalBackup|null=null;private before:ReturnType<typeof rawValues>|null=null;private generation=0;private reading=false;
 constructor(){
 const input=el<HTMLInputElement>('localBackupFile');el('localBackupExport').onclick=()=>this.action(()=>{download(captureBackup(privateStore),'plankeo-espace-complet.json');this.status('Export local préparé. Conservez le fichier dans un emplacement privé.');});
 el('localBackupImport').onclick=()=>input.click();el('localBackupCancel').onclick=()=>{this.clear();this.status('Restauration annulée.');};
 input.onchange=async()=>{const f=input.files?.[0];input.value='';if(!f)return;this.clear();const generation=this.generation;this.reading=true;try{if(f.size>backupLimit)throw Error('Fichier trop volumineux (10 Mio maximum).');const before=rawValues(privateStore),raw=await f.text();if(generation!==this.generation)return;const b=validateBackup(JSON.parse(raw));this.pending=b;this.before=before;const n=backupSummary(b);el('localBackupPreview').hidden=false;el('localBackupDetails').textContent='Sauvegarde du '+new Date(b.createdAt).toLocaleString('fr-FR')+' : '+n.projects+' projet(s), '+n.shopping+' panier(s), '+n.materials+' matériau(x), '+n.hardware+' référence(s) de quincaillerie, '+n.offers+' offre(s) et '+n.candidates+' candidat(s).';this.status('Vérifiez que ce fichier vous appartient. La restauration remplace les données de cet espace local uniquement.');}catch(e){if(generation===this.generation)this.status(e instanceof Error?e.message:'Fichier illisible.');}finally{if(generation===this.generation)this.reading=false;}};
 el('localBackupCommit').onclick=()=>this.action(()=>{if(!this.pending||!this.before||this.reading)throw Error('Sélectionnez un fichier valide.');const destination=localScope==='guest'?'invité':'du compte ouvert';if(!confirm('Remplacer les données de l’espace '+destination+' par cette sauvegarde ? Aucun transfert Supabase.'))return;
 // A valid backup of the current scope is mandatory before overwriting it.
 const previous=captureBackup(privateStore);download(previous,'plankeo-avant-restauration.json');restoreBackup(privateStore,this.pending,this.before);this.clear();location.reload();});
 }
 private status(t:string){el('localBackupStatus').textContent=t;}
 private action(fn:()=>void){try{fn();}catch(e){this.status(e instanceof Error?e.message:'Opération impossible.');}}
 clear(){this.generation++;this.pending=null;this.before=null;this.reading=false;el('localBackupPreview').hidden=true;el('localBackupDetails').textContent='';}
}
