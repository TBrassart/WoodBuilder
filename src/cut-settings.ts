export type CutSettings={kerf:number;margin:number;rotate:boolean;minOffcut:number};
export const defaultCutSettings:CutSettings={kerf:3,margin:5,rotate:true,minOffcut:100};
export function validCutSettings(v:unknown):v is CutSettings{
 if(!v||typeof v!=='object')return false;
 const s=v as CutSettings;
 return Number.isFinite(s.kerf)&&s.kerf>=0&&s.kerf<=20&&Math.abs(s.kerf*10-Math.round(s.kerf*10))<1e-8&&Number.isInteger(s.margin)&&s.margin>=0&&s.margin<=100&&typeof s.rotate==='boolean'&&Number.isInteger(s.minOffcut)&&s.minOffcut>=0&&s.minOffcut<=2000;
}

/** Alternative commercial formats of the same technical material. Prices are per whole sheet. */
export type CutFormat={id:string;materialId:string;length:number;width:number;price:number|null};
export function validCutFormats(v:unknown):v is CutFormat[]{
 if(!Array.isArray(v)||v.length>30)return false;
 const ids=new Set<string>();return v.every(x=>{if(!x||typeof x!=='object'||typeof x.id!=='string'||!x.id||x.id.length>100||ids.has(x.id)||typeof x.materialId!=='string'||!x.materialId||x.materialId.length>100||!Number.isInteger(x.length)||x.length<100||x.length>10000||!Number.isInteger(x.width)||x.width<100||x.width>10000||!(x.price===null||typeof x.price==='number'&&Number.isFinite(x.price)&&x.price>=0&&x.price<=1000000))return false;ids.add(x.id);return true;});
}
