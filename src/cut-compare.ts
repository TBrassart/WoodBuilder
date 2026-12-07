import type {Part} from './engine.js';
import {materialFor,grainFor,type Workshop,type Material} from './materials.js';
import {optimizeGroup,type GroupPlan,type Piece} from './cut-optimizer.js';
import {validCutFormats,type CutFormat,type CutSettings} from './cut-settings.js';
export type FormatResult={id:string;format:Pick<Material,'length'|'width'|'price'>;plan:GroupPlan;complete:boolean;loss:number|null;waste:number|null;total:number|null};
/** Compare alternative formats independently for the same material, never mix thickness or technical specifications. */
export function compareFormats(w:Workshop,parts:readonly Part[],materialId:string,settings:CutSettings,formats:readonly CutFormat[]):FormatResult[]{
 if(!validCutFormats(formats))throw Error('Formats de comparaison invalides.');
 const pieces:Piece[]=[];let material:Material|undefined;
 for(const p of parts){const m=materialFor(w,p);if(m?.id!==materialId)continue;material=m;pieces.push({id:p.id,label:p.label,length:p.cut[0],width:p.cut[1],grain:grainFor(w,p)});}
 if(!material)return [];
 const base=material;const candidates=[{id:'',length:base.length,width:base.width,price:base.price},...formats.filter(f=>f.materialId===materialId)];
 return candidates.map(c=>{const format={length:c.length,width:c.width,price:c.price},plan=optimizeGroup({...base,...format},pieces,settings),complete=plan.unplaced.length===0;return {id:c.id,format,plan,complete,loss:complete&&plan.stockArea?100*(plan.stockArea-plan.usedArea)/plan.stockArea:null,waste:complete&&plan.stockArea?100*(plan.stockArea-plan.usedArea-plan.reusableArea)/plan.stockArea:null,total:complete?plan.cost:null};});
}
