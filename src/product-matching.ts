import type {Technical} from './suppliers.js';
export type Match={technical:Technical;score:number;reasons:string[];missing:string[]};
export type Dimensions={length:number;width:number;thickness:number};
export function normalize(s:string){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/×/g,'x').replace(/(\d),(\d)/g,'$1.$2').replace(/\s+/g,' ').trim();}
const materialFamilies:Record<string,RegExp>={'ply':/\b(?:contre[\s-]?plaque|multiplex|plywood)\b/,'mdf':/\b(?:mdf|medium)\b/,'osb':/\bosb(?:\d|\b)/,'mel':/\b(?:melamine|melaminé)\b/,'solid':/\b(?:massif|lamelle[\s-]colle)\b/,'particle':/\b(?:agglomere|particules)\b/};
const hardwareFamilies:Record<string,RegExp>={'screw':/\bvis(?:serie)?\b/,'dowel':/\b(?:tourillons?|chevilles? en bois)\b/,'confirmat':/\bconfirmats?\b/,'insert':/\binserts?\b/,'bolt':/\bboulons?\b/,'nut':/\becrous?\b/,'washer':/\brondelles?\b/,'angle':/\bequerres?\b/,'pin':/\btaquets?\b/,'cleat':/\btasseaux?\b/,'hinge':/\bcharnieres?\b/,'slide':/\b(?:glissieres?|coulisses?)\b/,'handle':/\bpoignees?\b/,'foot':/\bpieds?\b/,'magnet':/\b(?:aimants?|loqueteaux?|magnetique)\b/,'cam':/\bexcentriques?\b/,'biscuit':/\blamelles?\b/};
const species:Record<string,RegExp>={'bouleau':/\bbouleau\b/,'peuplier':/\bpeuplier\b/,'chene':/\bchene\b/,'pin':/\bpin\b/,'hetre':/\bhetre\b/,'sapin':/\bsapin\b/,'epicea':/\bepicea\b/,'okoume':/\bokoume\b/,'noyer':/\bnoyer\b/,'acacia':/\bacacia\b/};
const colors:Record<string,RegExp>={'blanc':/\bblanc(?:he)?\b/,'noir':/\bnoir(?:e)?\b/,'gris':/\bgris(?:e)?\b/,'anthracite':/\banthracite\b/};
const hits=(s:string,r:Record<string,RegExp>)=>Object.entries(r).filter(([,p])=>p.test(s)).map(([k])=>k);
const unique=(xs:string[])=>xs.length===1?xs[0]:undefined;
const equal=(a:number,b:number)=>Math.abs(a-b)<.001;
const mm=(v:string,u:string)=>Number(v)*({mm:1,cm:10,m:1000}[u]??1);
function values(s:string){return [...s.matchAll(/(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/g)].map(m=>mm(m[1],m[2]));}
function pairs(s:string):number[][]{return [...s.matchAll(/(?:^|[^\d.])(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*x\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?(?![\d.])/g)].map(m=>[mm(m[1],m[2]??m[4]??'mm'),mm(m[3],m[4]??m[2]??'mm')]);}
export function panelDimensions(title:string):Dimensions|null{
 const s=normalize(title),triples=[...s.matchAll(/(?:^|[^\d.])(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*x\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*x\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/g)];
 if(triples.length===1){const m=triples[0],d=[mm(m[1],m[2]??m[6]),mm(m[3],m[4]??m[6]),mm(m[5],m[6])].sort((a,b)=>a-b);if(d[0]>0&&d[0]<=100&&d[1]>=d[0]*2&&d[2]<=10000)return {length:d[2],width:d[1],thickness:d[0]};}
 const explicit=[...s.matchAll(/\b(?:epaisseur|ep\.?)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/g)];
 const p=pairs(s);
 if(explicit.length===1&&p.length===1&&/\d\s*(?:mm|cm|m)\b/.test(s)){const t=mm(explicit[0][1],explicit[0][2]),[w,l]=[...p[0]].sort((a,b)=>a-b);if(t>0&&t<=100&&w>=t*2&&l<=10000)return {length:l,width:w,thickness:t};}
 return null;
}
function panelThickness(s:string):number|undefined{
 const d=panelDimensions(s);if(d)return d.thickness;
 const explicit=[...s.matchAll(/\b(?:epaisseur|ep\.?)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/g)];
 if(explicit.length===1)return mm(explicit[0][1],explicit[0][2]);
 const v=values(s);if(v.length===1&&!/\bx\s*\d/.test(s)&&v[0]>0&&v[0]<=100)return v[0];
 return undefined;
}
function materialType(s:string){const f=hits(s,materialFamilies); // melamine on particleboard describes the finish rather than a conflicting bare core
 if(f.includes('mel')&&f.includes('particle'))return f.filter(x=>x!=='particle');
 return f;
}
function hardwareType(s:string){const f=hits(s,hardwareFamilies);return f.includes('confirmat')?f.filter(x=>x!=='screw'):f;}
function materialMatch(title:string,t:Technical):Match|null{
 const source=materialType(title),target=materialType(normalize(t.name+' '+t.description));
 if(source.length!==1||target.length!==1||source[0]!==target[0])return null;
 const reasons=['Famille de matériau : '+source[0]],missing:string[]=[];
 let score=45;
 const th=panelThickness(title);if(th!==undefined){if(t.thickness===undefined||!equal(th,t.thickness))return null;score+=30;reasons.push('Épaisseur '+th+' mm');}else missing.push('Épaisseur à vérifier');
 const a=hits(title,species),b=hits(normalize(t.name),species);
 if(a.length>1||b.length>1||a.length&&b.length&&a[0]!==b[0])return null;
 if(b.length&&a.length&&a[0]===b[0]){score+=20;reasons.push('Essence : '+a[0]);}else if(b.length||a.length||source[0]==='ply'||source[0]==='solid'){missing.push('Essence / composition à vérifier');}else score+=10;
 const ca=hits(title,colors),cb=hits(normalize(t.name),colors);if(ca.length&&cb.length&&!ca.some(c=>cb.includes(c)))return null;
 if(cb.length){if(ca.length&&ca.some(c=>cb.includes(c))){score+=5;reasons.push('Coloris concordant');}else missing.push('Coloris à vérifier');}
 const d=panelDimensions(title);if(d){score+=5;reasons.push('Format lu dans le titre');}else missing.push('Format commercial à relever');
 missing.push('Qualité, finition, usage et unité de vente à confirmer');
 return {technical:t,score:Math.min(100,score),reasons,missing};
}
function hardwareMatch(title:string,t:Technical):Match|null{
 const fields=t.description.split(' · '),family=unique(hardwareType(normalize(fields[0]??'')))??unique(hardwareType(normalize(t.name))),fs=hardwareType(title);
 if(!family||fs.length!==1||fs[0]!==family)return null;
 // Avoid generic wood-screw suggestions for metal/concrete/drywall products.
 if(family==='screw'&&/\b(?:placo|platre|beton|metaux|metal|autoforeuse|tole|machine)\b/.test(title))return null;
 const length=Number(fields[1]),diam=Number(fields[2]),width=Number(fields[3]);
 let score=45;const reasons=['Famille de quincaillerie concordante'],missing:string[]=[];
 const pair=pairs(title),v=values(title);
 const explicitDiameter=[...title.matchAll(/(?:ø|diametre)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m)?/g)].map(m=>mm(m[1],m[2]??'mm'));
 const explicitMetric=[...title.matchAll(/\bm\s*(\d+(?:\.\d+)?)\b/g)].map(m=>Number(m[1]));
 if(['screw','dowel','confirmat','bolt'].includes(family)&&diam>0&&length>0){
  if(pair.length===1){if(!equal(pair[0][0],diam)||!equal(pair[0][1],length))return null;score+=40;reasons.push('Ø '+diam+' × '+length+' mm');}
  else {if(explicitDiameter.length===1){if(!equal(explicitDiameter[0],diam))return null;score+=15;reasons.push('Diamètre concordant');}else missing.push('Diamètre à vérifier');missing.push('Longueur à vérifier');}
 }else if(['slide','handle','foot'].includes(family)&&length>0){
  if(v.length===1){if(!equal(v[0],length))return null;score+=35;reasons.push((family==='handle'?'Entraxe / longueur indiqué : ':'Longueur indiquée : ')+length+' mm');}else missing.push('Longueur / entraxe à vérifier');
 }else if(['hinge','pin','cam','nut','washer','insert'].includes(family)&&diam>0){
  const wanted=family==='insert'?Number(normalize(t.name).match(/\bm(\d+)/)?.[1]??NaN):diam;
  const given=explicitMetric.length===1?explicitMetric[0]:explicitDiameter.length===1?explicitDiameter[0]:undefined;
  if(given!==undefined){if(!Number.isFinite(wanted)||!equal(given,wanted))return null;score+=30;reasons.push('Diamètre / filetage indiqué : '+given+' mm');}else missing.push('Diamètre / filetage à vérifier');
 }else if(family==='angle'&&length>0&&width>0&&pair.length===1){
  if(!equal(pair[0][0],length)||!equal(pair[0][1],width))return null;score+=35;reasons.push('Dimensions concordantes');
 }else missing.push('Dimensions et variante à vérifier');
 if(family==='hinge'){
  const name=normalize(t.name);
  if(/\binvisible\b/.test(name)&&/\bplate\b/.test(title)||/\bplate\b/.test(name)&&/\binvisible\b/.test(title))return null;
  if(/\binvisible\b/.test(name)&&/\binvisible\b/.test(title)||/\bplate\b/.test(name)&&/\bplate\b/.test(title)){score+=10;reasons.push('Type de charnière concordant');}
 }
 if(family==='screw'&&/\bbois\b/.test(title)){score+=10;reasons.push('Usage bois indiqué');}
 missing.push('Matière, finition, résistance et conditionnement à confirmer');
 return {technical:t,score:Math.min(100,score),reasons,missing};
}
export function matchProduct(name:string,refs:readonly Technical[]):Match[]{
 const title=normalize(name);if(!title||title.length>1000)return [];
 const results:Match[]=[];
 for(const t of refs){const m=t.kind==='material'?materialMatch(title,t):hardwareMatch(title,t);if(m)results.push(m);}
 return results.sort((a,b)=>b.score-a.score||a.technical.id.localeCompare(b.technical.id));
}
export function matchLevel(matches:readonly Match[]):'strong'|'review'|'none'{if(!matches.length)return 'none';return matches[0].score>=85&&(!matches[1]||matches[0].score-matches[1].score>=15)?'strong':'review';}
