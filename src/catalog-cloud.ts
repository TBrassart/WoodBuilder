import {decodeJobs,type CollectionJob} from './collection-jobs.js';
import {decodeWorkspaceRow,validWorkspace,type Workspace,type WorkspaceRow} from './workspace-sync.js';
import {discoveryRows} from './source-discovery.js';
import {sharedSeries,sameSeries} from './shared-catalog.js';
import type {PriceSeries} from './price-history.js';
import {validEntry,decodeAdminRows,importEntries,type LibraryEntry,type AdminLibraryRow} from './library-admin.js';
import {validOffer,type Offer} from './suppliers.js';
import {readCandidates,type Candidate} from './catalog-candidates.js';
export type Config={url:string;key:string};
export type Source={id?:string;supplier_id:string;url:string;permission:string;enabled:boolean};
export type SessionResult={schema:'plankeo-candidates-v1';candidates:Candidate[];errors:{url:string;error:string}[]};
export type CloudOffer={id:string;payload:Offer;published:boolean;updated_at:string};
const hosts:Record<string,string[]>={'castorama':['castorama.fr','www.castorama.fr'],'brico-depot':['bricodepot.fr','www.bricodepot.fr'],'leroy-merlin':['leroymerlin.fr','www.leroymerlin.fr'],'manomano':['manomano.fr','www.manomano.fr']};
export const merchants=Object.keys(hosts);
export function validConfig(c:Config):boolean{return /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(c.url)&&/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(c.key);}
export function validSource(s:Source):boolean{try{const u=new URL(s.url);return s.url.length<=1000&&u.protocol==='https:'&&hosts[s.supplier_id]?.includes(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.hash&&s.permission.length<=500&&(!s.enabled||!!s.permission.trim());}catch{return false;}}
export function sessionResult(x:unknown):SessionResult{const candidates=readCandidates(x);const errors=(x as {errors?:unknown}).errors;if(!Array.isArray(errors)||errors.length>500||!errors.every(e=>e&&typeof e.url==='string'&&e.url.length<=1000&&typeof e.error==='string'&&e.error.length<=1000))throw Error('Journal de collecte invalide.');return {schema:'plankeo-candidates-v1',candidates,errors:errors.map(e=>({url:e.url,error:e.error}))};}
export async function configuration():Promise<Config|null>{try{const r=await fetch('catalog-config.json',{cache:'no-store'});if(!r.ok)return null;const c=await r.json();return c&&validConfig(c)?c:null;}catch{return null;}}
export type Account={id:string;email:string;role:'user'|'admin'|'collector'};
export type Profile={user_id:string;display_name:string;updated_at:string};
export class Cloud {
 private token='';private expires=0;private identity:Account|null=null;private generation=0;
 get account(){return this.authenticated&&this.identity?{...this.identity}:null;}
 constructor(readonly config:Config){if(!validConfig(config))throw Error('Configuration Supabase publique invalide.');}
 get authenticated(){return !!this.token&&Date.now()<this.expires;}
 private async request(path:string,method='GET',body?:unknown,admin=false,prefer?:string):Promise<unknown>{
  if(admin&&!this.authenticated)throw Error('Session expirée : reconnectez-vous.');
  const generation=this.generation;const headers:Record<string,string>={apikey:this.config.key,'Content-Type':'application/json'};
  if(admin)headers.Authorization='Bearer '+this.token;
  if(prefer)headers.Prefer=prefer;
  const r=await fetch(this.config.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000),cache:'no-store'});
  if(admin&&generation!==this.generation)throw Error('Session terminée.');if(admin&&r.status===401)this.clear();if(!r.ok)throw Error('Supabase : '+r.status+' — opération refusée ou indisponible.');
  const t=await r.text();return t?JSON.parse(t):null;
 }
 async loginAccount(email:string,password:string):Promise<Account>{
  this.clear();const generation=this.generation;
  const data=await this.request('/auth/v1/token?grant_type=password','POST',{email,password}) as {access_token?:string;expires_in?:number};
  if(generation!==this.generation)throw Error('Connexion annulée.');
  if(typeof data?.access_token!=='string'||!Number.isFinite(data.expires_in)||data.expires_in!<=0)throw Error('Session invalide.');
  this.token=data.access_token;this.expires=Date.now()+Math.min(data.expires_in!,3600)*1000;
  try{const user=await this.request('/auth/v1/user','GET',undefined,true) as {id?:string;email?:string};if(typeof user?.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)||typeof user.email!=='string')throw Error('Identité invalide.');const rows=await this.request('/rest/v1/plankeo_members?select=role','GET',undefined,true) as {role:string}[];if(!Array.isArray(rows)||rows.length>1||rows.some(r=>!['admin','collector'].includes(r.role)))throw Error('Rôle invalide.');this.identity={id:user.id,email:user.email,role:rows[0]?.role==='admin'?'admin':rows[0]?.role==='collector'?'collector':'user'};return {...this.identity};}catch(e){this.clear();throw e;}
 }
 async login(email:string,password:string){const a=await this.loginAccount(email,password);if(a.role!=='admin'){try{await this.logout();}catch{}throw Error('Compte non autorisé à administrer Plankeo.');}}
 async profile():Promise<Profile|null>{const a=this.account;if(!a)throw Error('Connexion requise.');const rows=await this.request('/rest/v1/plankeo_profiles?select=user_id,display_name,updated_at&user_id=eq.'+encodeURIComponent(a.id),'GET',undefined,true) as Profile[];if(!Array.isArray(rows)||rows.length>1||rows.some(r=>r.user_id!==a.id||typeof r.display_name!=='string'||r.display_name.length>80))throw Error('Profil invalide.');return rows[0]??null;}
 async saveProfile(name:string){const a=this.account;if(!a)throw Error('Connexion requise.');if(typeof name!=='string'||name.length>80)throw Error('Nom trop long.');await this.request('/rest/v1/plankeo_profiles?on_conflict=user_id','POST',{user_id:a.id,display_name:name.trim(),updated_at:new Date().toISOString()},true,'resolution=merge-duplicates,return=minimal');}
 clear(){this.generation++;this.token='';this.expires=0;this.identity=null;}
 async logout(){try{if(this.authenticated)await this.request('/auth/v1/logout','POST',{},true);}finally{this.clear();}}
 private assertAdmin(){if(this.account?.role!=='admin')throw Error('Compte administrateur requis.');}
 async library():Promise<AdminLibraryRow[]>{this.assertAdmin();const rows:unknown[]=[];for(let start=0;start<=1000;start+=200){const page=await this.request('/rest/v1/plankeo_library?select=kind,id,payload,revision,updated_at&order=kind,id&limit=200&offset='+start,'GET',undefined,true) as unknown[];if(!Array.isArray(page))throw Error('Bibliothèque invalide.');rows.push(...page);if(page.length<200)return decodeAdminRows(rows);}throw Error('Limite de 1 000 références dépassée.');}
 async createLibrary(entries:readonly LibraryEntry[]){this.assertAdmin();const current=await this.library(),rows=importEntries({schema:'plankeo-official-library-v1',entries},current);await this.request('/rest/v1/plankeo_library','POST',rows,true,'return=minimal');}
 async updateLibrary(entry:LibraryEntry,revision:number){this.assertAdmin();if(!validEntry(entry)||!Number.isSafeInteger(revision)||revision<1)throw Error('Référence invalide.');const rows=decodeAdminRows(await this.request('/rest/v1/plankeo_library?kind=eq.'+entry.kind+'&id=eq.'+encodeURIComponent(entry.id)+'&revision=eq.'+revision+'&select=kind,id,payload,revision,updated_at','PATCH',{payload:entry.payload},true,'return=representation'));if(rows.length!==1||rows[0].revision!==revision+1)throw Error('Référence modifiée entre-temps ou opération refusée. Rechargez la bibliothèque.');return rows[0];}
 async collectionJobs():Promise<CollectionJob[]>{this.assertAdmin();return decodeJobs(await this.request('/rest/v1/plankeo_collection_jobs?select=id,status,created_at,started_at,finished_at,candidates,errors&order=created_at.desc&limit=50','GET',undefined,true));}
 async requestCollection(){this.assertAdmin();const rows=decodeJobs(await this.request('/rest/v1/plankeo_collection_jobs?select=id,status,created_at,started_at,finished_at,candidates,errors','POST',{status:'pending'},true,'return=representation'));if(rows.length!==1||rows[0].status!=='pending')throw Error('Demande non confirmée.');return rows[0];}
 async cancelCollection(id:string){this.assertAdmin();const rows=decodeJobs(await this.request('/rest/v1/plankeo_collection_jobs?id=eq.'+encodeURIComponent(id)+'&status=in.(pending,running)&select=id,status,created_at,started_at,finished_at,candidates,errors','PATCH',{status:'cancelled'},true,'return=representation'));if(rows.length!==1||rows[0].status!=='cancelled')throw Error('Annulation non confirmée.');}
 private workspaceOwner(){const a=this.account;if(!a||a.role==='collector')throw Error('Compte utilisateur requis.');return a.id;}
 async workspace():Promise<WorkspaceRow|null>{const id=this.workspaceOwner(),rows=await this.request('/rest/v1/plankeo_workspaces?select=user_id,revision,updated_at,payload&user_id=eq.'+encodeURIComponent(id),'GET',undefined,true);if(!Array.isArray(rows)||rows.length>1)throw Error('Espace privé invalide.');return rows.length?decodeWorkspaceRow(rows[0],id):null;}
 async saveWorkspace(payload:Workspace,expected:number|null){const id=this.workspaceOwner();if(!validWorkspace(payload)||expected!==null&&(!Number.isSafeInteger(expected)||expected<1))throw Error('Sauvegarde invalide.');const path='/rest/v1/plankeo_workspaces?select=user_id,revision,updated_at,payload'+(expected===null?'':'&user_id=eq.'+encodeURIComponent(id)+'&revision=eq.'+expected);const rows=await this.request(path,expected===null?'POST':'PATCH',{payload},true,'return=representation');if(!Array.isArray(rows)||rows.length!==1)throw Error('Conflit de révision : rechargez la sauvegarde distante.');const row=decodeWorkspaceRow(rows[0],id);if(row.revision!==(expected===null?1:expected+1))throw Error('Révision non confirmée.');return row;}
 async sources(){return await this.request('/rest/v1/plankeo_sources?select=*&order=created_at.desc&limit=500','GET',undefined,true) as Source[];}
 async importDiscovery(x:unknown){this.assertAdmin();const rows=discoveryRows(x,await this.sources(),validSource);if(!rows.length)return 0;await this.request('/rest/v1/plankeo_sources','POST',rows,true,'return=minimal');return rows.length;}
 async saveSource(s:Source){if(!validSource(s))throw Error('Source invalide ou autorisation manquante.');const {id,...body}=s;await this.request('/rest/v1/plankeo_sources'+(id?'?id=eq.'+encodeURIComponent(id):''),id?'PATCH':'POST',body,true,'return=minimal');}
 async deleteSource(id:string){await this.request('/rest/v1/plankeo_sources?id=eq.'+encodeURIComponent(id),'DELETE',undefined,true,'return=minimal');}
 async runs(){return await this.request('/rest/v1/plankeo_runs?select=id,created_at,mode&order=created_at.desc&limit=100','GET',undefined,true) as {id:string;created_at:string;mode:string}[];}
 async run(id:string){const rows=await this.request('/rest/v1/plankeo_runs?id=eq.'+encodeURIComponent(id)+'&select=result','GET',undefined,true) as {result:unknown}[];if(rows.length!==1)throw Error('Session absente.');return sessionResult(rows[0].result);}
 async importRun(x:unknown){await this.request('/rest/v1/plankeo_runs','POST',{mode:'import',result:sessionResult(x)},true,'return=minimal');}
 async offers(admin=false):Promise<CloudOffer[]>{const result:CloudOffer[]=[];for(let start=0;start<=2000;start+=500){const rows=await this.request('/rest/v1/plankeo_offers?select=id,payload,published,updated_at&order=id&limit=500&offset='+start+(admin?'':'&published=eq.true'),'GET',undefined,admin) as CloudOffer[];if(!Array.isArray(rows)||rows.some(o=>!validOffer(o.payload)||o.id!==o.payload.id||typeof o.published!=='boolean'||(!admin&&!o.published)))throw Error('Catalogue distant invalide.');result.push(...rows);if(result.length>2000||new Set(result.map(o=>o.id)).size!==result.length)throw Error('Catalogue distant trop volumineux ou incohérent.');if(rows.length<500)return result;}throw Error('Catalogue distant trop volumineux.');}
 async priceHistory(o:Offer):Promise<PriceSeries>{
 // Check the current public context before and after the read, so a changed format
 // cannot cause unrelated observations to be attached to a cached offer.
 const path='/rest/v1/plankeo_offers?select=id,payload,published,updated_at&id=eq.'+encodeURIComponent(o.id)+'&published=eq.true';
 const get=async()=>{const rows=await this.request(path) as CloudOffer[];if(!Array.isArray(rows)||rows.length!==1||!validOffer(rows[0].payload)||!sameSeries(o,rows[0].payload)||rows[0].published!==true)throw Error('Offre modifiée ou retirée : actualisez le catalogue.');return rows[0];};
 const before=await get(),rows=await this.request('/rest/v1/plankeo_price_history?select=offer_id,observed,price,source&offer_id=eq.'+encodeURIComponent(o.id)+'&order=observed.desc&limit=365');const after=await get();if(before.updated_at!==after.updated_at)throw Error('Offre actualisée pendant la lecture. Réessayez.');return sharedSeries(after.payload,rows);
 }
 async publish(o:Offer,expected?:string){if(!validOffer(o))throw Error('Offre invalide.');this.assertAdmin();if(expected!==undefined){await this.patchOffer(o.id,{payload:o,published:true},expected);return;}const rows=await this.request('/rest/v1/plankeo_offers?select=id','POST',{id:o.id,payload:o,published:true},true,'return=representation') as {id:string}[];if(!Array.isArray(rows)||rows.length!==1||rows[0].id!==o.id)throw Error('Publication non confirmée.');}
 private async patchOffer(id:string,body:unknown,expected:string){this.assertAdmin();if(!expected||!Number.isFinite(Date.parse(expected)))throw Error('Révision de l’offre invalide.');const rows=await this.request('/rest/v1/plankeo_offers?id=eq.'+encodeURIComponent(id)+'&updated_at=eq.'+encodeURIComponent(expected)+'&select=id','PATCH',body,true,'return=representation') as {id:string}[];if(!Array.isArray(rows)||rows.length!==1||rows[0].id!==id)throw Error('Offre modifiée entre-temps ou opération refusée. Rechargez.');}
 async withdraw(id:string,expected:string){await this.patchOffer(id,{published:false},expected);}
 async reviseOffer(o:Offer,expected:string){if(!validOffer(o))throw Error('Relevé invalide.');await this.patchOffer(o.id,{payload:o},expected);}

}
