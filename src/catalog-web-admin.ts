import {Cloud,configuration,validConfig,validSource,merchants,sessionResult,type Source,type Config} from './catalog-cloud.js';
import {validOffers,type Offer} from './suppliers.js';
import {mergeCandidates,readCandidates} from './catalog-candidates.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const inp=(id:string)=>el<HTMLInputElement>(id);
const val=(id:string)=>inp(id).value.trim();
const node=(tag:string,t:string,cls?:string)=>{const a=document.createElement(tag);a.textContent=t;if(cls)a.className=cls;return a;};
const button=(t:string,f:()=>void)=>{const b=node('button',t,'outline') as HTMLButtonElement;b.type='button';b.onclick=f;return b;};
let cloud:Cloud|null=null,editing:string|undefined,busy=false;
const status=(t:string)=>el('adminStatus').textContent=t;
const money=(n:number|null)=>n===null?'Prix inconnu':n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
function lock(){cloud?.clear();el('adminContent').hidden=true;el('adminLogin').hidden=false;el('adminLogout').hidden=true;for(const id of ['adminSources','adminRuns','adminRunDetails','adminLocalOffers','adminCloudOffers'])el(id).replaceChildren();}
async function guard(fn:()=>Promise<void>){if(busy)return;busy=true;el('adminPage').setAttribute('aria-busy','true');try{await fn();}catch(e){status(e instanceof Error?e.message:'Opération impossible.');if(!cloud?.authenticated)lock();}finally{busy=false;el('adminPage').setAttribute('aria-busy','false');}}
function run(fn:()=>Promise<void>){void guard(fn);}
function clearSource(){editing=undefined;inp('adminURL').value='';inp('adminPermission').value='';inp('adminEnabled').checked=false;el('adminSourceSave').textContent='Ajouter la fiche';}
function config(c:Config){if(!validConfig(c))throw Error('Utilisez une URL de projet Supabase et une clé sb_publishable_ uniquement.');cloud=new Cloud(c);inp('adminProjectURL').value=c.url;inp('adminPublicKey').value=c.key;el('adminLoginFields').hidden=false;status('Configuration prête. Connectez-vous avec un compte administrateur autorisé.');}
async function refresh(){
 if(!cloud?.authenticated)throw Error('Connexion requise.');
 const [sources,runs,offers]=await Promise.all([cloud.sources(),cloud.runs(),cloud.offers(true)]);
 if(!cloud.authenticated)return;
 const list=el('adminSources');list.replaceChildren();for(const s of sources){const card=node('article','','admin-card');card.append(node('strong',s.supplier_id),node('p',s.url),node('p',s.enabled?'Active — autorisation déclarée':'Désactivée'),node('p',s.permission||'Autorisation non renseignée','workshop-note'),button('Modifier',()=>{editing=s.id;inp('adminMerchant').value=s.supplier_id;inp('adminURL').value=s.url;inp('adminPermission').value=s.permission;inp('adminEnabled').checked=s.enabled;el('adminSourceSave').textContent='Enregistrer';el('adminSourceForm').scrollIntoView();}),button('Supprimer',()=>{if(s.id&&confirm('Supprimer cette fiche ?'))run(async()=>{await cloud!.deleteSource(s.id!);clearSource();await refresh();});}));list.append(card);}
 const sessions=el('adminRuns');sessions.replaceChildren();for(const r of runs)sessions.append(button(new Date(r.created_at).toLocaleString('fr-FR')+' · '+r.mode,()=>run(async()=>{const data=await cloud!.run(r.id),details=el('adminRunDetails');details.replaceChildren(node('h3',data.candidates.length+' candidats · '+data.errors.length+' erreurs'));for(const c of data.candidates)details.append(node('p',c.name+' · '+money(c.price)));for(const e of data.errors)details.append(node('p','Erreur : '+e.url+' — '+e.error,'workshop-note'));details.append(button('Transférer vers la file de revue locale',()=>{try{const key='woodbuilder.supplier.candidates.v1',old=readCandidates({schema:'plankeo-candidates-v1',candidates:JSON.parse(localStorage.getItem(key)??'[]')});localStorage.setItem(key,JSON.stringify(mergeCandidates(old,data.candidates)));status('Candidats transférés. Ouvrez Bibliothèques > Enseignes & offres pour les vérifier.');}catch(e){status(e instanceof Error?e.message:'Transfert impossible.');}}));})));
 const published=el('adminCloudOffers');published.replaceChildren();for(const o of offers){const c=node('article','','admin-card');c.append(node('strong',o.payload.name),node('p',money(o.payload.price)+' · '+(o.published?'Publiée':'Retirée')),button('Retirer de la publication',()=>{if(confirm('Retirer cette offre du catalogue partagé ?'))run(async()=>{await cloud!.withdraw(o.id);await refresh();});}));published.append(c);}
 const local=el('adminLocalOffers');local.replaceChildren();let all:unknown;try{all=JSON.parse(localStorage.getItem('woodbuilder.supplier.offers.v1')??'[]');}catch{all=[];}const rows=validOffers(all)?all:[];for(const o of rows){const c=node('article','','admin-card');c.append(node('strong',o.name),node('p',o.technical.name+' · '+money(o.price)+' · '+o.observed),button('Publier cette offre',()=>{if(confirm('Publier cette offre et toutes ses informations (y compris les notes) pour tous les utilisateurs ? Vérifiez vos droits de réutilisation et les données.'))run(async()=>{await cloud!.publish(o);await refresh();status('Offre publiée.');});}));local.append(c);}
 el('adminStats').textContent=sources.length+' fiches · '+sources.filter(s=>s.enabled).length+' actives · '+runs.length+' sessions récentes · '+offers.filter(o=>o.published).length+' offres publiées';
 status('Données chargées. Collecte et publication restent des opérations distinctes.');
}
for(const m of merchants)el<HTMLSelectElement>('adminMerchant').add(new Option(m,m));
el('adminConfigForm').addEventListener('submit',e=>{e.preventDefault();try{config({url:val('adminProjectURL').replace(/\/$/,''),key:val('adminPublicKey')});}catch(e){status((e as Error).message);}});
el('adminLoginForm').addEventListener('submit',e=>{e.preventDefault();run(async()=>{if(!cloud)throw Error('Configurez Supabase.');const password=inp('adminPassword').value;inp('adminPassword').value='';await cloud.login(val('adminEmail'),password);el('adminLogin').hidden=true;el('adminContent').hidden=false;el('adminLogout').hidden=false;await refresh();});});
el('adminLogout').onclick=()=>run(async()=>{try{await cloud?.logout();}finally{lock();status('Déconnecté.');}});
el('adminRefresh').onclick=()=>run(refresh);
el('adminSourceClear').onclick=clearSource;
el('adminSourceForm').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const s:Source={id:editing,supplier_id:val('adminMerchant'),url:val('adminURL'),permission:val('adminPermission'),enabled:inp('adminEnabled').checked};if(!validSource(s))throw Error('Domaine exact, HTTPS et autorisation requise si active.');await cloud!.saveSource(s);clearSource();await refresh();});});
el('adminImport').onclick=()=>inp('adminFile').click();
inp('adminFile').onchange=()=>{const f=inp('adminFile').files?.[0];inp('adminFile').value='';if(!f)return;run(async()=>{if(f.size>4e6)throw Error('Fichier trop volumineux.');await cloud!.importRun(sessionResult(JSON.parse(await f.text())));await refresh();});};
window.addEventListener('pagehide',()=>cloud?.clear());
window.setInterval(()=>{if(!el('adminContent').hidden&&!cloud?.authenticated){lock();status('Session expirée. Reconnectez-vous.');}},15000);
void configuration().then(c=>{if(c)config(c);else status('Backend Plankeo non configuré. Renseignez la configuration publique après création du projet dédié.');});
