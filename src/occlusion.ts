import type {Part,Vec} from './engine.js';
export type Axis = 0|1|2;
export type FaceDef = {idx:number[];normal:Vec;light:number;axis:Axis;sign:-1|1};
const EPS=1e-6;
const min=(p:Part,axis:Axis)=>p.center[axis]-p.size[axis]/2;
const max=(p:Part,axis:Axis)=>p.center[axis]+p.size[axis]/2;
const overlapsCover=(coverMin:number,coverMax:number,faceMin:number,faceMax:number)=>coverMin<=faceMin+EPS&&coverMax>=faceMax-EPS;
/** Returns true when the whole outer face of `part` is directly covered by another box.
 * This culls internal/flush faces such as shelf ends hidden by side panels. */
export function isFaceCovered(part:Part,face:FaceDef,parts:readonly Part[]):boolean{
  const axis=face.axis;
  const others=([0,1,2] as Axis[]).filter(a=>a!==axis) as [Axis,Axis];
  const plane=face.sign>0?max(part,axis):min(part,axis);
  const faceMin1=min(part,others[0]),faceMax1=max(part,others[0]);
  const faceMin2=min(part,others[1]),faceMax2=max(part,others[1]);
  for(const other of parts){
    if(other===part) continue;
    const touches=face.sign>0?Math.abs(min(other,axis)-plane)<=EPS && max(other,axis)>plane+EPS
                              :Math.abs(max(other,axis)-plane)<=EPS && min(other,axis)<plane-EPS;
    if(!touches) continue;
    if(overlapsCover(min(other,others[0]),max(other,others[0]),faceMin1,faceMax1)
      && overlapsCover(min(other,others[1]),max(other,others[1]),faceMin2,faceMax2)) return true;
  }
  return false;
}
