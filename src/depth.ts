/** Orthographic depth rasterizer. All coordinates are in backing-store pixels;
 * larger z values are nearer to the camera. No DOM dependency. */
export type Vertex = readonly [number, number, number];
export type RGB = readonly [number, number, number];
export class DepthBuffer {
 readonly depth: Float64Array;
 readonly owners: Int32Array;
 constructor(readonly width:number, readonly height:number, readonly rgba:Uint8ClampedArray) {
  this.depth = new Float64Array(width*height).fill(-Infinity);
  this.owners = new Int32Array(width*height).fill(-1);
 }
 /** A convex planar quad, in perimeter order. The polygon and its outline
  * are evaluated together, so no outline can bleed through a nearer panel. */
 quad(vertices:readonly Vertex[], owner:number, color:RGB, edge:RGB, edgeWidth:number) {
  const [a,b,c]=vertices;
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1];
  const det=ux*vy-uy*vx;
  if(Math.abs(det)<1e-8)return;
  const dzdx=((b[2]-a[2])*vy-(c[2]-a[2])*uy)/det;
  const dzdy=(ux*(c[2]-a[2])-vx*(b[2]-a[2]))/det;
  const sign=Math.sign(det);
  const edges=vertices.map((p,i)=>{const q=vertices[(i+1)%vertices.length],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);const ex=-dy*sign/len,ey=dx*sign/len;return [ex,ey,-ex*p[0]-ey*p[1]];});
  const x0=Math.max(0,Math.floor(Math.min(...vertices.map(p=>p[0]))));
  const x1=Math.min(this.width-1,Math.ceil(Math.max(...vertices.map(p=>p[0]))));
  const y0=Math.max(0,Math.floor(Math.min(...vertices.map(p=>p[1]))));
  const y1=Math.min(this.height-1,Math.ceil(Math.max(...vertices.map(p=>p[1]))));
  const [e0,e1,e2,e3]=edges;
  for(let y=y0;y<=y1;y++){
   const py=y+.5;
   const f0=e0[1]*py+e0[2],f1=e1[1]*py+e1[2],f2=e2[1]*py+e2[2],f3=e3[1]*py+e3[2];
   const base=a[2]+dzdy*(py-a[1])-dzdx*a[0];
   for(let x=x0;x<=x1;x++){
    const px=x+.5;
    const distance=Math.min(e0[0]*px+f0,e1[0]*px+f1,e2[0]*px+f2,e3[0]*px+f3);
    if(distance < -1e-7)continue;
    const i=y*this.width+x,z=base+dzdx*px;
    if(z<=this.depth[i])continue;
    this.depth[i]=z;this.owners[i]=owner;
    const k=i*4,alpha=Math.max(0,Math.min(1,edgeWidth+.5-distance));
    this.rgba[k]=color[0]+(edge[0]-color[0])*alpha;
    this.rgba[k+1]=color[1]+(edge[1]-color[1])*alpha;
    this.rgba[k+2]=color[2]+(edge[2]-color[2])*alpha;
    this.rgba[k+3]=255;
   }
  }
 }
 pick(x:number,y:number):number {
  x=Math.floor(x);y=Math.floor(y);
  return x>=0&&y>=0&&x<this.width&&y<this.height?this.owners[y*this.width+x]:-1;
 }
}
