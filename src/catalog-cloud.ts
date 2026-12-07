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
export class Cloud {
 private token='';private expires=0;
 constructor(readonly config:Config){if(!validConfig(config))throw Error('Configuration Supabase publique invalide.');}
 get authenticated(){return !!this.token&&Date.now()<this.expires;}
 private async request(path:string,method='GET',body?:unknown,admin=false,prefer?:string):Promise<unknown>{
  if(admin&&!this.authenticated)throw Error('Session expirée : reconnectez-vous.');
  const headers:Record<string,string>={apikey:this.config.key,'Content-Type':'application/json'};
  if(admin)headers.Authorization='Bearer '+this.token;
  if(prefer)headers.Prefer=prefer;
  const r=await fetch(this.config.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000),cache:'no-store'});
  if(!r.ok)throw Error('Supabase : '+r.status+' — opération refusée ou indisponible.');
  const t=await r.text();return t?JSON.parse(t):null;
 }
 async login(email:string,password:string){
  this.clear();
  const data=await this.request('/auth/v1/token?grant_type=password','POST',{email,password}) as {access_token?:string;expires_in?:number};
  if(typeof data?.access_token!=='string'||!Number.isFinite(data.expires_in)||data.expires_in!<=0)throw Error('Session invalide.');
  this.token=data.access_token;this.expires=Date.now()+data.expires_in!*1000;
  try{const rows=await this.request('/rest/v1/plankeo_members?select=role','GET',undefined,true) as {role:string}[];if(!Array.isArray(rows)||!rows.some(r=>r.role==='admin'))throw Error('Compte non autorisé à administrer Plankeo.');}catch(e){this.clear();throw e;}
 }
 clear(){this.token='';this.expires=0;}
 async logout(){try{if(this.authenticated)await this.request('/auth/v1/logout','POST',{},true);}finally{this.clear();}}
 async sources(){return await this.request('/rest/v1/plankeo_sources?select=*&order=created_at.desc&limit=500','GET',undefined,true) as Source[];}
 async saveSource(s:Source){if(!validSource(s))throw Error('Source invalide ou autorisation manquante.');const {id,...body}=s;await this.request('/rest/v1/plankeo_sources'+(id?'?id=eq.'+encodeURIComponent(id):''),id?'PATCH':'POST',body,true,'return=minimal');}
 async deleteSource(id:string){await this.request('/rest/v1/plankeo_sources?id=eq.'+encodeURIComponent(id),'DELETE',undefined,true,'return=minimal');}
 async runs(){return await this.request('/rest/v1/plankeo_runs?select=id,created_at,mode&order=created_at.desc&limit=100','GET',undefined,true) as {id:string;created_at:string;mode:string}[];}
 async run(id:string){const rows=await this.request('/rest/v1/plankeo_runs?id=eq.'+encodeURIComponent(id)+'&select=result','GET',undefined,true) as {result:unknown}[];if(rows.length!==1)throw Error('Session absente.');return sessionResult(rows[0].result);}
 async importRun(x:unknown){await this.request('/rest/v1/plankeo_runs','POST',{mode:'import',result:sessionResult(x)},true,'return=minimal');}
 async offers(admin=false):Promise<CloudOffer[]>{const result:CloudOffer[]=[];for(let start=0;start<2000;start+=500){const rows=await this.request('/rest/v1/plankeo_offers?select=id,payload,published,updated_at&order=id&limit=500&offset='+start+(admin?'':'&published=eq.true'),'GET',undefined,admin) as CloudOffer[];if(!Array.isArray(rows)||rows.some(o=>!validOffer(o.payload)||o.id!==o.payload.id||typeof o.published!=='boolean'||(!admin&&!o.published)))throw Error('Catalogue distant invalide.');result.push(...rows);if(rows.length<500)return result;}return result;}
 async publish(o:Offer){if(!validOffer(o))throw Error('Offre invalide.');await this.request('/rest/v1/plankeo_offers?on_conflict=id','POST',{id:o.id,payload:o,published:true,updated_at:new Date().toISOString()},true,'resolution=merge-duplicates,return=minimal');}
 async withdraw(id:string){await this.request('/rest/v1/plankeo_offers?id=eq.'+encodeURIComponent(id),'PATCH',{published:false,updated_at:new Date().toISOString()},true,'return=minimal');}
}
