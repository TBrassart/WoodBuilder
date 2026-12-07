import {validWorkshop,type Workshop} from './materials.js';
export type Template = 'shelf'|'desk'|'bench'|'tv'|'coffee'|'nightstand'|'shoe'|'workbench'|'modular'|'cabinet'|'dresser'|'chest';
export type Finish = 'oak' | 'walnut' | 'white' | 'black';
export type Params = {width:number;height:number;depth:number;thickness:number;shelves:number;finish:Finish;back:boolean;columns?:number;backThickness?:number;positions?: (number[]|null)[];drawers?:number};
export type Project = {id:string;name:string;template:Template;params:Params;updated:number;workshop?:Workshop};
export type Vec = [number,number,number];
export type Part = {id:string;label:string;center:Vec;size:Vec;cut:[number,number,number];grain:'length'|'none'};
const defaults=(width:number,height:number,depth:number,thickness:number,shelves=0,columns=1,back=false):Params=>({width,height,depth,thickness,shelves,finish:'oak',back,columns,backThickness:6});
export const templates:Record<Template,{label:string;description:string;defaults:Params}> = {
 shelf:{label:'Bibliothèque',description:'Montants pleine hauteur, tablettes entre montants.',defaults:defaults(800,1200,350,18,3)},
 desk:{label:'Bureau',description:'Plateau sur deux joues, traverse arrière sous plateau.',defaults:defaults(1200,750,600,25)},
 bench:{label:'Banc',description:'Assise sur deux joues, traverse centrale sous assise.',defaults:defaults(1000,450,350,25)},
 tv:{label:'Meuble TV',description:'Caisson bas avec compartiments ouverts.',defaults:defaults(1400,450,400,18,1,2)},
 coffee:{label:'Table basse',description:'Plateau et deux joues, avec traverse de liaison.',defaults:defaults(1000,420,550,25)},
 nightstand:{label:'Table de chevet',description:'Caisson compact avec tablette réglable.',defaults:defaults(450,500,350,18,1,1,true)},
 shoe:{label:'Meuble à chaussures',description:'Rangement ouvert à tablettes horizontales.',defaults:defaults(800,900,320,18,3)},
 workbench:{label:'Établi',description:'Plateau de travail et joues avec tablette basse.',defaults:defaults(1500,900,650,25)},
 modular:{label:'Étagère modulaire',description:'Compartiments indépendants avec séparations verticales.',defaults:defaults(900,900,350,18,2,2)},
 cabinet:{label:'Placard',description:'Caisson et portes rapportées fixes, sans quincaillerie.',defaults:defaults(900,1600,450,18,3,2,true)},
 dresser:{label:'Commode',description:'Caisson et tiroirs nominaux, sans glissières calculées.',defaults:{...defaults(800,900,450,18,0,1,true),drawers:3}},
 chest:{label:'Coffre',description:'Caisse à couvercle rapporté, sans charnières.',defaults:defaults(800,450,400,18)}
};
export const hasShelves=(t:Template)=>['shelf','tv','nightstand','shoe','modular','cabinet'].includes(t);
export const hasBack=(t:Template)=>hasShelves(t)||t==='dresser';
export const columnsOf=(p:Params)=>p.columns??1;
export const backOf=(p:Params)=>p.backThickness??6;
export function bayWidths(p:Params):number[]{const n=columnsOf(p),inside=p.width-(n+1)*p.thickness,base=Math.floor(inside/n),extra=inside-base*n;return Array.from({length:n},(_,i)=>base+(i<extra?1:0));}
export function shelfBottoms(p:Params,bay:number):number[]{const custom=p.positions?.[bay];if(custom!=null)return [...custom];const gap=(p.height-(p.shelves+2)*p.thickness)/(p.shelves+1);return Array.from({length:p.shelves},(_,i)=>(i+1)*(p.thickness+gap));}
export function parsePositions(text:string):(number[]|null)[]{return text.split(';').map(s=>{s=s.trim();if(!s)return null;if(s==='-')return [];return s.split(',').map(v=>v.trim()===''?NaN:Number(v.trim()));});}
export function formatPositions(p:Params):string{return (p.positions??[]).map(v=>v===null?'':v.length?v.join(','):'-').join(';');}
export const finishes:Record<Finish,{label:string;color:string}>={oak:{label:'Chêne',color:'#c29b6d'},walnut:{label:'Noyer',color:'#896248'},white:{label:'Blanc',color:'#e4e0d7'},black:{label:'Anthracite',color:'#494f50'}};
export function validate(template:Template,p:Params):string[]{
 const errors:string[]=[];
 for(const [key,label,min,max] of [['width','Largeur',200,3000],['height','Hauteur',200,2600],['depth','Profondeur',120,1200],['thickness','Épaisseur',10,50]] as const){const v=p[key];if(!Number.isInteger(v)||v<min||v>max)errors.push(`${label} : entier entre ${min} et ${max} mm.`);}
 if(!Number.isInteger(p.shelves)||p.shelves<0||p.shelves>12)errors.push('Nombre de tablettes : entier entre 0 et 12.');
 if(!Object.hasOwn(finishes,p.finish))errors.push('Finition inconnue.');
 if(typeof p.back!=='boolean')errors.push('Fond invalide.');
 if(p.width-2*p.thickness<100)errors.push('Largeur intérieure insuffisante.');
 if(hasBack(template)&&(!Number.isInteger(backOf(p))||backOf(p)<3||backOf(p)>25))errors.push('Fond : épaisseur entre 3 et 25 mm.');
 if(hasShelves(template)){
  const n=columnsOf(p);if(!Number.isInteger(n)||n<1||n>6)errors.push('Colonnes : entier entre 1 et 6.');
  else if(bayWidths(p).some(w=>w<100))errors.push('Chaque compartiment doit mesurer au moins 100 mm de large.');
  const positions=p.positions;if(positions!==undefined&&(!Array.isArray(positions)||positions.length>n||positions.some(v=>v!==null&&(!Array.isArray(v)||v.length>12||v.some(x=>!Number.isInteger(x))))))errors.push('Positions : jusqu’à 12 hauteurs entières par colonne.');
  else if(Number.isInteger(n)&&n>=1&&n<=6&&Number.isInteger(p.shelves)&&p.shelves>=0&&p.shelves<=12){for(let bay=0;bay<n;bay++){const heights=shelfBottoms(p,bay);let prev=p.thickness;for(const y of heights){if(y-prev<40-1e-8){errors.push(`Colonne ${bay+1} : laisser 40 mm de vide entre les panneaux (hauteurs croissantes).`);break;}prev=y+p.thickness;}if(p.height-p.thickness-prev<40-1e-8)errors.push(`Colonne ${bay+1} : laisser 40 mm sous le dessus.`);}}
 }else if(template==='dresser'){
  const count=p.drawers??3;if(!Number.isInteger(count)||count<1||count>8)errors.push('Tiroirs : entier entre 1 et 8.');
  else if(Math.floor((p.height-2*p.thickness-(count+1)*3)/count)<2*p.thickness+40||p.width-4*p.thickness-30<40||p.depth-2*p.thickness-20<40)errors.push('Dimensions insuffisantes pour les caisses de tiroirs nominales.');
 }else if(p.height-p.thickness<150)errors.push('Hauteur sous plateau insuffisante.');
 return errors;
}
export function makeParts(template:Template,p:Params):Part[]{
 const errors=validate(template,p);if(errors.length)throw new Error(errors.join(' '));
 const {width:w,height:h,depth:d,thickness:t}=p, a:Part[]=[];
 const add=(id:string,label:string,center:Vec,size:Vec,cut:[number,number,number])=>a.push({id,label,center,size,cut,grain:'length'});
 const sides=(height:number)=>{add('left','Montants latéraux',[-(w-t)/2,height/2,0],[t,height,d],[height,d,t]);add('right','Montants latéraux',[(w-t)/2,height/2,0],[t,height,d],[height,d,t]);};
 const horizontal=(id:string,label:string,x:number,y:number,width:number,depth=d,z=0)=>add(id,label,[x,y,z],[width,t,depth],[width,depth,t]);
 const back=()=>{if(p.back){const b=backOf(p);add('back',`Fond rapporté (${b} mm)`,[0,h/2,-(d+b)/2],[w,h,b],[h,w,b]);}};
 const inner=w-2*t;
 if(hasShelves(template)){
  sides(h);horizontal('shelf-0','Dessus / dessous',0,t/2,inner);
  const widths=bayWidths(p);let x=-w/2+t;
  for(const [i,bw] of widths.entries()){
   const center=x+bw/2;for(const [j,y] of shelfBottoms(p,i).entries())horizontal(widths.length===1?`shelf-${j+1}`:`bay-${i}-shelf-${j}`,'Tablettes intérieures',center,y+t/2,bw);
   if(template==='cabinet'){const gap=3,doorW=bw+t-2*gap;add(`door-${i}`,'Portes rapportées',[center,h/2,(d+t)/2],[doorW,h-2*gap,t],[h-2*gap,doorW,t]);}
   x+=bw;if(i<widths.length-1){add(`divider-${i}`,'Séparations verticales',[x+t/2,h/2,0],[t,h-2*t,d],[h-2*t,d,t]);x+=t;}
  }
  horizontal(widths.length===1?`shelf-${shelfBottoms(p,0).length+1}`:'top','Dessus / dessous',0,h-t/2,inner);back();
 }else if(template==='chest'){
  sides(h-t);horizontal('bottom','Dessous',0,t/2,inner);for(const [id,sign] of [['front',1],['rear',-1]] as const)add(id,'Façades de caisse',[0,h/2,(d-t)/2*sign],[inner,h-2*t,t],[inner,h-2*t,t]);horizontal('top','Couvercle',0,h-t/2,w);
 }else if(template==='dresser'){
  sides(h);horizontal('bottom','Dessus / dessous',0,t/2,inner);horizontal('top','Dessus / dessous',0,h-t/2,inner);
  const n=p.drawers??3,gap=3,available=h-2*t-(n+1)*gap,base=Math.floor(available/n),extra=available-base*n;let y=t+gap;const boxW=inner-26,boxD=d-15;
  for(let i=0;i<n;i++){const faceH=base+(i<extra?1:0),cy=y+faceH/2,boxH=faceH-15,boxY=y+boxH/2,boxZ=-d/2+5+boxD/2;
   add(`drawer-${i}-front`,'Façades de tiroirs',[0,cy,d/2+t/2],[inner-6,faceH,t],[inner-6,faceH,t]);
   for(const sign of [-1,1])add(`drawer-${i}-side-${sign}`,'Joues de tiroirs',[sign*(boxW-t)/2,boxY,boxZ],[t,boxH,boxD],[boxD,boxH,t]);
   for(const sign of [-1,1])add(`drawer-${i}-end-${sign}`,'Traverses de tiroirs',[0,boxY,boxZ+sign*(boxD-t)/2],[boxW-2*t,boxH,t],[boxW-2*t,boxH,t]);
   horizontal(`drawer-${i}-bottom`,'Fonds de tiroirs',0,y+t/2,boxW-2*t,boxD-2*t,boxZ);y+=faceH+gap;
  }back();
 }else{
  const leg=h-t,brace=Math.min(120,Math.floor(leg/3));
  horizontal('top',template==='bench'?'Assise':'Plateau',0,h-t/2,w);
  add('left','Joues latérales',[-(w-t)/2,leg/2,0],[t,leg,d],[leg,d,t]);
  add('right','Joues latérales',[(w-t)/2,leg/2,0],[t,leg,d],[leg,d,t]);
  add('brace','Traverse',[0,leg-brace/2,template==='desk'||template==='workbench'?-(d-t)/2:0],[inner,brace,t],[inner,brace,t]);
  if(template==='workbench')horizontal('lower','Tablette basse',0,Math.floor(leg/4),inner);
 }
 return a;
}
export function bounds(parts:readonly Part[]){const min:Vec=[Infinity,Infinity,Infinity],max:Vec=[-Infinity,-Infinity,-Infinity];for(const p of parts)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p.center[i]-p.size[i]/2);max[i]=Math.max(max[i],p.center[i]+p.size[i]/2);}return {min,max,width:max[0]-min[0],height:max[1]-min[1],depth:max[2]-min[2]};}
export type CutRow={label:string;length:number;width:number;thickness:number;quantity:number;ids:string[]};
export function cutList(parts:Part[]):CutRow[]{const m=new Map<string,CutRow>();for(const p of parts){const [length,width,thickness]=p.cut,key=JSON.stringify([p.label,length,width,thickness]);const row=m.get(key);if(row){row.quantity++;row.ids.push(p.id);}else m.set(key,{label:p.label,length,width,thickness,quantity:1,ids:[p.id]});}return [...m.values()];}
export function surface(parts:Part[]):number{return parts.reduce((s,p)=>s+p.cut[0]*p.cut[1],0)/1e6;}
export function csv(parts:Part[]):string{return '\ufeffPièce;Quantité;Longueur (mm);Largeur (mm);Épaisseur (mm)\r\n'+cutList(parts).map(r=>[r.label,r.quantity,r.length,r.width,r.thickness].join(';')).join('\r\n')+'\r\n';}
export function warnings(template:Template,p:Params):string[]{const a=['Dimensions nominales : sans jeu, chants, trait de scie ni quincaillerie. Vérifier la stabilité, les charges et les assemblages avant fabrication.'];if((hasShelves(template)?Math.max(...bayWidths(p)):p.width-2*p.thickness)>800)a.push('Grande portée : vérifier la flèche et prévoir un renfort ou un montant intermédiaire.');if(hasBack(template)&&p.height>p.depth*3)a.push('Meuble haut : vérifier le risque de basculement et prévoir un ancrage adapté.');if(hasBack(template)&&p.back)a.push(`Le fond rapporté ajoute ${backOf(p)} mm à la profondeur extérieure.`);if(template==='bench'||template==='workbench')a.push('La résistance à la charge n’est pas calculée.');if(template==='cabinet')a.push('Portes nominales : charnières, jeux et sens d’ouverture à vérifier.');if(template==='dresser')a.push('Tiroirs nominaux : adapter les jeux, les fonds et les dimensions aux glissières choisies.');if(template==='chest')a.push('Couvercle : prévoir charnières, retenue et protection contre le pincement.');return a;}
export function newProject(template:Template,id=crypto.randomUUID(),now=Date.now()):Project{return {id,name:templates[template].label,template,params:{...templates[template].defaults},updated:now};}
export function decodeProjects(raw:string|null):Project[]{try{const data:unknown=JSON.parse(raw??'[]');if(!Array.isArray(data))return [];const seen=new Set<string>();return data.filter((x):x is Project=>{if(!x||typeof x.id!=='string'||seen.has(x.id)||typeof x.name!=='string'||!x.name.trim()||typeof x.updated!=='number'||!Number.isFinite(x.updated)||!Object.hasOwn(templates,x.template)||!x.params||typeof x.params.back!=='boolean'||validate(x.template,x.params).length||(x.workshop!==undefined&&!validWorkshop(x.workshop)))return false;seen.add(x.id);return true;});}catch{return [];}}
