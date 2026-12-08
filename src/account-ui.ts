import {localScope,scopeMatches,hasLocalAccount,copyGuestToAccount,selectScope} from './local-scope.js';
import {readWorkspace} from './workspace-sync.js';
import {LocalBackupUI} from './local-backup-ui.js';
import {WorkspaceUI} from './workspace-ui.js';
import {Cloud,configuration} from './catalog-cloud.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const inp=(id:string)=>el<HTMLInputElement>(id);
export class AccountUI{
 private cloud:Cloud|null=null;private busy=false;private workspace:WorkspaceUI;private backups:LocalBackupUI;
 constructor(){
 this.backups=new LocalBackupUI();
 this.workspace=new WorkspaceUI(()=>this.cloud,f=>void this.run(f));
 const dialog=el<HTMLDialogElement>('accountDialog');
 el('accountOpen').onclick=()=>{this.render();if(!dialog.open)dialog.showModal();};
 el('accountClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>this.backups.clear());
 el('accountLogin').onsubmit=e=>{e.preventDefault();const password=inp('accountPassword').value;inp('accountPassword').value='';void this.run(async()=>{if(!this.cloud){const config=await configuration();if(!config)throw Error('Backend indisponible.');this.cloud=new Cloud(config);}const a=await this.cloud.loginAccount(inp('accountEmail').value.trim(),password);if(a.role==='collector'){await this.cloud.logout();throw Error('Compte collecteur réservé au traitement distant.');}if(!scopeMatches(localScope,a.id)){if(!confirm('Ouvrir l’espace local de ce compte ? Plankeo sera rechargé ; reconnectez-vous ensuite. Les données de l’espace actuel seront conservées.')){await this.cloud.logout();return;}if(localScope==='guest'&&!hasLocalAccount(localStorage,a.id)&&confirm('Copier les projets, achats et bibliothèques de l’espace invité dans ce nouveau compte local ? Ne choisissez Oui que si ces données vous appartiennent. L’espace invité sera conservé.')){readWorkspace(localStorage);copyGuestToAccount(localStorage,a.id);}this.cloud.clear();selectScope(sessionStorage,a.id);location.reload();return;}this.render();await this.loadProfile();this.status('Connecté. Vous pouvez comparer et synchroniser votre espace privé manuellement.');});};
 el('accountProfile').onsubmit=e=>{e.preventDefault();void this.run(async()=>{if(!this.cloud?.account)throw Error('Reconnectez-vous.');await this.cloud.saveProfile(inp('accountName').value);await this.loadProfile();this.status('Profil privé enregistré.');});};
 el('accountLogout').onclick=()=>void this.run(async()=>{try{await this.cloud?.logout();}finally{this.cloud?.clear();selectScope(sessionStorage,'guest');location.reload();}});
 el('accountGuest').onclick=()=>void this.run(async()=>{if(!confirm('Revenir à l’espace invité ? Les données du compte local restent enregistrées sur cet appareil.'))return;try{await this.cloud?.logout();}finally{this.cloud?.clear();selectScope(sessionStorage,'guest');location.reload();}});
 el('accountRefresh').onclick=()=>void this.run(()=>this.loadProfile());
 window.addEventListener('pagehide',()=>{this.cloud?.clear();});
 window.addEventListener('pageshow',()=>{if(!scopeMatches(localScope,sessionStorage.getItem('plankeo.local-scope.v1')??'')&&!(localScope==='guest'&&!sessionStorage.getItem('plankeo.local-scope.v1'))){location.reload();return;}this.render();});
 window.setInterval(()=>{if(!this.cloud?.account&&!el('accountPanel').hidden){this.render();this.status('Session expirée : reconnectez-vous.');}},10000);
 this.render();
 }
 private status(t:string){el('accountStatus').textContent=t;}
 private async run(f:()=>Promise<void>){if(this.busy)return;this.busy=true;el('accountDialog').setAttribute('aria-busy','true');try{await f();}catch(e){this.status(e instanceof Error?e.message:'Opération impossible.');if(!this.cloud?.account)this.render();}finally{this.busy=false;el('accountDialog').setAttribute('aria-busy','false');}}
 private render(){const a=this.cloud?.account;el('accountLocalScope').textContent=localScope==='guest'?'Espace invité local':'Espace de compte local · accessible hors connexion';el('accountGuest').hidden=localScope==='guest';el('accountLogin').hidden=!!a;el('accountPanel').hidden=!a;el('accountOpen').textContent=a?'Mon compte · connecté':'Mon compte';el('accountRole').textContent=a?(a.role==='admin'?'Administrateur':a.role==='collector'?'Collecteur':'Utilisateur'):'';el('accountIdentity').textContent=a?.email??'';el('accountAdminLink').hidden=a?.role!=='admin';el('workspacePanel').hidden=!a||a.role==='collector';if(!a){this.workspace.clear();inp('accountName').value='';inp('accountPassword').value='';}}
 private async loadProfile(){if(!this.cloud?.account)throw Error('Connexion requise.');const p=await this.cloud.profile();inp('accountName').value=p?.display_name??'';}
}
