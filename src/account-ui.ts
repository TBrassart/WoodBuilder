import {WorkspaceUI} from './workspace-ui.js';
import {Cloud,configuration} from './catalog-cloud.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const inp=(id:string)=>el<HTMLInputElement>(id);
export class AccountUI{
 private cloud:Cloud|null=null;private busy=false;private workspace:WorkspaceUI;
 constructor(){
 this.workspace=new WorkspaceUI(()=>this.cloud,f=>void this.run(f));
 const dialog=el<HTMLDialogElement>('accountDialog');
 el('accountOpen').onclick=()=>{this.render();if(!dialog.open)dialog.showModal();};
 el('accountClose').onclick=()=>dialog.close();
 el('accountLogin').onsubmit=e=>{e.preventDefault();const password=inp('accountPassword').value;inp('accountPassword').value='';void this.run(async()=>{if(!this.cloud){const config=await configuration();if(!config)throw Error('Backend indisponible.');this.cloud=new Cloud(config);}await this.cloud.loginAccount(inp('accountEmail').value.trim(),password);this.render();await this.loadProfile();this.status('Connecté. Vous pouvez comparer et synchroniser votre espace privé manuellement.');});};
 el('accountProfile').onsubmit=e=>{e.preventDefault();void this.run(async()=>{if(!this.cloud?.account)throw Error('Reconnectez-vous.');await this.cloud.saveProfile(inp('accountName').value);await this.loadProfile();this.status('Profil privé enregistré.');});};
 el('accountLogout').onclick=()=>void this.run(async()=>{try{await this.cloud?.logout();}finally{this.render();this.status('Déconnecté.');}});
 el('accountRefresh').onclick=()=>void this.run(()=>this.loadProfile());
 window.addEventListener('pagehide',()=>{this.cloud?.clear();});
 window.addEventListener('pageshow',()=>this.render());
 window.setInterval(()=>{if(!this.cloud?.account&&!el('accountPanel').hidden){this.render();this.status('Session expirée : reconnectez-vous.');}},10000);
 this.render();
 }
 private status(t:string){el('accountStatus').textContent=t;}
 private async run(f:()=>Promise<void>){if(this.busy)return;this.busy=true;el('accountDialog').setAttribute('aria-busy','true');try{await f();}catch(e){this.status(e instanceof Error?e.message:'Opération impossible.');if(!this.cloud?.account)this.render();}finally{this.busy=false;el('accountDialog').setAttribute('aria-busy','false');}}
 private render(){const a=this.cloud?.account;el('accountLogin').hidden=!!a;el('accountPanel').hidden=!a;el('accountOpen').textContent=a?'Mon compte · connecté':'Mon compte';el('accountRole').textContent=a?(a.role==='admin'?'Administrateur':a.role==='collector'?'Collecteur':'Utilisateur'):'';el('accountIdentity').textContent=a?.email??'';el('accountAdminLink').hidden=a?.role!=='admin';el('workspacePanel').hidden=!a||a.role==='collector';if(!a){this.workspace.clear();inp('accountName').value='';inp('accountPassword').value='';}}
 private async loadProfile(){if(!this.cloud?.account)throw Error('Connexion requise.');const p=await this.cloud.profile();inp('accountName').value=p?.display_name??'';}
}
