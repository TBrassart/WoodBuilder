export type Template = 'shelf' | 'desk' | 'bench';
export type Finish = 'oak' | 'walnut' | 'white' | 'black';
export type Params = {width:number;height:number;depth:number;thickness:number;shelves:number;finish:Finish;back:boolean};
export type Project = {id:string;name:string;template:Template;params:Params;updated:number};
export type Vec = [number,number,number];
export type Part = {id:string;label:string;center:Vec;size:Vec;cut:[number,number,number];grain:'length'|'none'};
export const templates:Record<Template,{label:string;description:string;defaults:Params}> = {
 shelf:{label:'Bibliothèque',description:'Montants pleine hauteur, tablettes entre montants.',defaults:{width:800,height:1200,depth:350,thickness:18,shelves:3,finish:'oak',back:false}},
 desk:{label:'Bureau',description:'Plateau sur deux joues, traverse arrière sous plateau.',defaults:{width:1200,height:750,depth:600,thickness:25,shelves:0,finish:'oak',back:false}},
 bench:{label:'Banc',description:'Assise sur deux joues, traverse centrale sous assise.',defaults:{width:1000,height:450,depth:350,thickness:25,shelves:0,finish:'oak',back:false}}
};
export const finishes:Record<Finish,{label:string;color:string}>={oak:{label:'Chêne',color:'#c29b6d'},walnut:{label:'Noyer',color:'#896248'},white:{label:'Blanc',color:'#e4e0d7'},black:{label:'Anthracite',color:'#494f50'}};
export function validate(template:Template,p:Params):string[]{
 const errors:string[]=[];
 for(const [key,label,min,max] of [['width','Largeur',200,3000],['height','Hauteur',200,2600],['depth','Profondeur',120,1200],['thickness','Épaisseur',10,50]] as const){const v=p[key];if(!Number.isInteger(v)||v<min||v>max)errors.push(`${label} : entier entre ${min} et ${max} mm.`);}
 if(!Number.isInteger(p.shelves)||p.shelves<0||p.shelves>12)errors.push('Nombre de tablettes : entier entre 0 et 12.');
 if(!Object.hasOwn(finishes,p.finish))errors.push('Finition inconnue.');
 if(p.width-2*p.thickness<100)errors.push('Largeur intérieure insuffisante.');
 if(template==='shelf'&&(p.height-(p.shelves+2)*p.thickness)/(p.shelves+1)<40)errors.push('Prévoir au moins 40 mm de vide entre les tablettes.');
 if(template!=='shelf'&&p.height-p.thickness<150)errors.push('Hauteur sous plateau insuffisante.');
 return errors;
}
export function makeParts(template:Template,p:Params):Part[]{
 const errors=validate(template,p);if(errors.length)throw new Error(errors.join(' '));
 const {width:w,height:h,depth:d,thickness:t}=p, a:Part[]=[];
 const add=(id:string,label:string,center:Vec,size:Vec,cut:[number,number,number])=>a.push({id,label,center,size,cut,grain:'length'});
 if(template==='shelf'){
  add('left','Montants latéraux',[-(w-t)/2,h/2,0],[t,h,d],[h,d,t]);
  add('right','Montants latéraux',[(w-t)/2,h/2,0],[t,h,d],[h,d,t]);
  const inner=w-2*t, gap=(h-(p.shelves+2)*t)/(p.shelves+1);
  for(let i=0;i<p.shelves+2;i++){const edge=i===0||i===p.shelves+1;add(`shelf-${i}`,edge?'Dessus / dessous':'Tablettes intérieures',[0,t/2+i*(t+gap),0],[inner,t,d],[inner,d,t]);}
  if(p.back){const b=6;add('back','Fond rapporté (6 mm)',[0,h/2,-(d+b)/2],[w,h,b],[h,w,b]);}
 }else{
  const leg=h-t, inner=w-2*t, brace=Math.min(120,Math.floor(leg/3));
  add('top',template==='desk'?'Plateau':'Assise',[0,h-t/2,0],[w,t,d],[w,d,t]);
  add('left','Joues latérales',[-(w-t)/2,leg/2,0],[t,leg,d],[leg,d,t]);
  add('right','Joues latérales',[(w-t)/2,leg/2,0],[t,leg,d],[leg,d,t]);
  add('brace','Traverse',[0,leg-brace/2,template==='desk'?-(d-t)/2:0],[inner,brace,t],[inner,brace,t]);
 }
 return a;
}
export type CutRow={label:string;length:number;width:number;thickness:number;quantity:number;ids:string[]};
export function cutList(parts:Part[]):CutRow[]{const m=new Map<string,CutRow>();for(const p of parts){const [length,width,thickness]=p.cut,key=JSON.stringify([p.label,length,width,thickness]);const row=m.get(key);if(row){row.quantity++;row.ids.push(p.id);}else m.set(key,{label:p.label,length,width,thickness,quantity:1,ids:[p.id]});}return [...m.values()];}
export function surface(parts:Part[]):number{return parts.reduce((s,p)=>s+p.cut[0]*p.cut[1],0)/1e6;}
export function csv(parts:Part[]):string{return '\ufeffPièce;Quantité;Longueur (mm);Largeur (mm);Épaisseur (mm)\r\n'+cutList(parts).map(r=>[r.label,r.quantity,r.length,r.width,r.thickness].join(';')).join('\r\n')+'\r\n';}
export function warnings(template:Template,p:Params):string[]{const a=['Dimensions nominales : sans jeu, chants, trait de scie ni quincaillerie. Vérifier la stabilité, les charges et les assemblages avant fabrication.'];if(p.width-2*p.thickness>800)a.push('Grande portée : vérifier la flèche et prévoir un renfort ou un montant intermédiaire.');if(template==='shelf'&&p.height>p.depth*3)a.push('Meuble haut : vérifier le risque de basculement et prévoir un ancrage adapté.');if(template==='shelf'&&p.back)a.push('Le fond rapporté ajoute 6 mm à la profondeur extérieure.');if(template==='bench')a.push('Banc : la résistance à la charge d’une personne n’est pas calculée.');return a;}
export function newProject(template:Template,id=crypto.randomUUID(),now=Date.now()):Project{return {id,name:templates[template].label,template,params:{...templates[template].defaults},updated:now};}
export function decodeProjects(raw:string|null):Project[]{try{const data:unknown=JSON.parse(raw??'[]');if(!Array.isArray(data))return [];const seen=new Set<string>();return data.filter((x):x is Project=>{if(!x||typeof x.id!=='string'||seen.has(x.id)||typeof x.name!=='string'||!x.name.trim()||typeof x.updated!=='number'||!Number.isFinite(x.updated)||!Object.hasOwn(templates,x.template)||!x.params||typeof x.params.back!=='boolean'||validate(x.template,x.params).length)return false;seen.add(x.id);return true;});}catch{return [];}}
