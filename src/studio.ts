import {columnsOf,shelfBottoms,validate,type Params,type Template,type Part,type Vec} from './engine.js';
export const rotateYaw=(yaw:number,dx:number)=>yaw-dx*.009;
export function moveShelf(template:Template,p:Params,id:string,height:number):Params|null{
 let bay=0,index=-1;const m=/^bay-(\d+)-shelf-(\d+)$/.exec(id),single=/^shelf-(\d+)$/.exec(id);
 if(m){bay=Number(m[1]);index=Number(m[2]);}else if(single&&columnsOf(p)===1)index=Number(single[1])-1;
 if(bay>=columnsOf(p)||index<0||!Number.isFinite(height))return null;
 const positions:(number[]|null)[]=Array.from({length:columnsOf(p)},(_,i)=>i===bay?shelfBottoms(p,i).map(Math.round):p.positions?.[i]??null);
 const heights=positions[bay]!;
 if(index>=heights.length)return null;
 const y=Math.round(height),previous=index===0?p.thickness:heights[index-1]+p.thickness,next=index===heights.length-1?p.height-p.thickness:heights[index+1];
 heights[index]=Math.min(next-p.thickness-40,Math.max(previous+40,y));
 const result={...p,positions};return validate(template,result).length?null:result;
}
export function posePart(p:Part,opened:boolean):{point:(v:Vec)=>Vec;normal:(v:Vec)=>Vec}{
 const identity=(v:Vec):Vec=>v;
 if(!opened)return {point:identity,normal:identity};
 if(!p.id.startsWith('door-'))return {point:identity,normal:identity};
 const sign=Number(p.id.split('-')[1])%2===0?1:-1;
 const pivotX=p.center[0]-sign*p.size[0]/2,pivotZ=p.center[2]+p.size[2]/2;
 const angle=-sign*Math.PI*.48,c=Math.cos(angle),s=Math.sin(angle);
 return {point:v=>{const x=v[0]-pivotX,z=v[2]-pivotZ;return [pivotX+c*x+s*z,v[1],pivotZ-s*x+c*z];},normal:v=>[c*v[0]+s*v[2],v[1],-s*v[0]+c*v[2]]};
}
