import {readCandidates,type Candidate} from './catalog-candidates.js';
const header=['supplierId','url','name','sku','ean','seller','observed','price','stock','notes'];
// Strict CSV, semicolon separator, UTF-8 BOM, escaped quotes and multiline cells.
export function parseFeedCSV(raw:string):string[][]{
 if(raw.length>4_000_000)throw Error('Fichier trop volumineux.');
 const s=raw.replace(/^\uFEFF/,''),rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
 const cell=()=>{row.push(field);field='';closed=false;if(row.length>header.length)throw Error('Trop de colonnes.');};
 const line=()=>{cell();if(row.some(v=>v!==''))rows.push(row);row=[];if(rows.length>501)throw Error('500 candidats maximum par import.');};
 for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
 if(c===';'){cell();continue;}if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;line();continue;}
 if(closed)throw Error('Caractère après guillemet fermant.');
 if(c==='"'){if(field)throw Error('Guillemet CSV invalide.');quoted=true;}else field+=c;
 }if(quoted)throw Error('Champ CSV non fermé.');if(row.length||field||closed)line();return rows;
}
async function candidateId(supplier:string,url:string){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(supplier+'|'+url));return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('').slice(0,32);}
export async function feedSession(raw:string,permission:string){
 if(!permission.trim()||permission.length>500)throw Error('Référence de l’autorisation requise.');
 const [head,...rows]=parseFeedCSV(raw);if(!head||head.join(';')!==header.join(';')||!rows.length)throw Error('En-tête CSV attendu : '+header.join(';'));
 const candidates:Candidate[]=[];
 for(const r of rows){if(r.length!==header.length)throw Error('Nombre de colonnes invalide.');const [supplierId,url,name,sku,ean,seller,observed,priceText,stock,notes]=r.map(v=>v.trim());if(priceText&&!/^\d+(?:[.,]\d{1,4})?$/.test(priceText))throw Error('Prix EUR invalide.');
 if(observed>new Date().toISOString().slice(0,10))throw Error('Date de relevé future.');
 candidates.push({id:await candidateId(supplierId,url),supplierId,url,name,sku,ean,seller,observed,price:priceText===''?null:Number(priceText.replace(',','.')),stock:stock as Candidate['stock'],notes:('Import de flux autorisé — vérifier conditionnement et prix TTC. '+notes).slice(0,1000)});}
 const v={schema:'plankeo-candidates-v1',candidates,errors:[]};readCandidates(v);return v;
}
export const feedHeader=header.join(';');
