export type CutSettings={kerf:number;margin:number;rotate:boolean;minOffcut:number};
export const defaultCutSettings:CutSettings={kerf:3,margin:5,rotate:true,minOffcut:100};
export function validCutSettings(v:unknown):v is CutSettings{
 if(!v||typeof v!=='object')return false;
 const s=v as CutSettings;
 return Number.isFinite(s.kerf)&&s.kerf>=0&&s.kerf<=20&&Math.abs(s.kerf*10-Math.round(s.kerf*10))<1e-8&&Number.isInteger(s.margin)&&s.margin>=0&&s.margin<=100&&typeof s.rotate==='boolean'&&Number.isInteger(s.minOffcut)&&s.minOffcut>=0&&s.minOffcut<=2000;
}
