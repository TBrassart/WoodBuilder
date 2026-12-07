// Separate local namespaces. This is not encryption or an authorization boundary.
export type LocalStore=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const scopeKey='plankeo.local-scope.v1';
export const privateKeys=['woodbuilder.projects.v1','woodbuilder.active.v1','woodbuilder.shopping.v1','woodbuilder.material.library.v1','woodbuilder.material.migrated.v1','woodbuilder.hardware.library.v1','woodbuilder.supplier.offers.v1','woodbuilder.supplier.candidates.v1','woodbuilder.supplier.price-history.v1'] as const;
export function isAccountScope(v:unknown):v is string{return typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);}
export function readScope(store:LocalStore):string{try{const x=store.getItem(scopeKey);return isAccountScope(x)?x.toLowerCase():'guest';}catch{return 'guest';}}
export function scopedStore(store:LocalStore,scope:string):LocalStore{
 if(scope!=='guest'&&!isAccountScope(scope))throw Error('Espace local invalide.');
 const key=(k:string)=>scope==='guest'?k:'plankeo.account.'+scope.toLowerCase()+'.'+k;
 return {getItem:k=>store.getItem(key(k)),setItem:(k,v)=>store.setItem(key(k),v),removeItem:k=>store.removeItem(key(k))};
}
export function hasLocalAccount(store:LocalStore,id:string){const target=scopedStore(store,id);return privateKeys.some(k=>target.getItem(k)!==null);}
export function copyGuestToAccount(store:LocalStore,id:string){if(!isAccountScope(id)||hasLocalAccount(store,id))throw Error('Cet espace existe déjà : aucune copie effectuée.');const target=scopedStore(store,id),copied:string[]=[];try{for(const k of privateKeys){const v=store.getItem(k);if(v!==null){target.setItem(k,v);copied.push(k);}}}catch{for(const k of copied)try{target.removeItem(k);}catch{}throw Error('Copie locale impossible : les données invité restent intactes.');}}
export function selectScope(store:LocalStore,id:string){if(id!=='guest'&&!isAccountScope(id))throw Error('Espace local invalide.');if(id==='guest')store.removeItem(scopeKey);else store.setItem(scopeKey,id.toLowerCase());if(readScope(store)!==id.toLowerCase())throw Error('Changement d’espace impossible.');}
export function scopeMatches(scope:string,owner:string){return isAccountScope(scope)&&isAccountScope(owner)&&scope.toLowerCase()===owner.toLowerCase();}
export const localScope=typeof sessionStorage==='undefined'?'guest':readScope(sessionStorage);
export const privateStore:LocalStore={getItem:k=>scopedStore(localStorage,localScope).getItem(k),setItem:(k,v)=>scopedStore(localStorage,localScope).setItem(k,v),removeItem:k=>scopedStore(localStorage,localScope).removeItem(k)};
