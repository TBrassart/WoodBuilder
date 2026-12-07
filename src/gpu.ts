import type {RGB,Vertex} from './depth.js';
export type Quad={vertices:Vertex[];owner:number;color:RGB;edge:RGB;edgeWidth:number;grain:boolean;grainAxis?:'u'|'v'};
/** Nearest visible face, independent of painter order, in framebuffer pixels. */
export function pickQuad(quads:readonly Quad[],x:number,y:number):number{
 let depth=-Infinity,owner=-1;
 for(const q of quads){for(const [a,b,c] of [[q.vertices[0],q.vertices[1],q.vertices[2]],[q.vertices[0],q.vertices[2],q.vertices[3]]]){
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],det=ux*vy-uy*vx;if(Math.abs(det)<1e-8)continue;
  const dx=x-a[0],dy=y-a[1],u=(dx*vy-dy*vx)/det,v=(ux*dy-uy*dx)/det;
  if(u<0||v<0||u+v>1)continue;const z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);if(z>depth){depth=z;owner=q.owner;}
 }}return owner;
}
const VS=`attribute vec3 aPosition;attribute vec2 aUV;attribute vec3 aColor;attribute vec3 aEdge;attribute vec3 aStyle;varying vec2 vUV;varying vec3 vColor;varying vec3 vEdge;varying vec3 vStyle;void main(){gl_Position=vec4(aPosition,1.0);vUV=aUV;vColor=aColor;vEdge=aEdge;vStyle=aStyle;}`;
const FS=`precision mediump float;varying vec2 vUV;varying vec3 vColor;varying vec3 vEdge;varying vec3 vStyle;void main(){vec2 g=vStyle.z<0.0?vUV.yx:vUV;float grain=sin(g.y*145.0+sin(g.x*13.0)*1.8+sin(g.y*31.0)*2.0)*0.035+sin(g.y*390.0+g.x*2.0)*0.018;vec3 base=vColor*(1.0+grain*abs(vStyle.z));vec2 d=min(vUV,1.0-vUV)*vStyle.xy;float border=1.0-smoothstep(0.0,1.1,min(d.x,d.y));gl_FragColor=vec4(mix(base,vEdge,border),1.0);}`;
export class GPU{
 readonly canvas=document.createElement('canvas');private gl:WebGLRenderingContext;private program:WebGLProgram;private buffer:WebGLBuffer;
 constructor(){const gl=this.canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL indisponible');this.gl=gl;
 const shader=(type:number,src:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Shader');return s;};
 const p=gl.createProgram()!;gl.attachShader(p,shader(gl.VERTEX_SHADER,VS));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('WebGL link');this.program=p;this.buffer=gl.createBuffer()!;}
 render(width:number,height:number,quads:readonly Quad[]):HTMLCanvasElement{
 const gl=this.gl;if(gl.isContextLost())throw Error('WebGL context lost');if(this.canvas.width!==width)this.canvas.width=width;if(this.canvas.height!==height)this.canvas.height=height;
 gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
 let span=1;for(const q of quads)for(const v of q.vertices)span=Math.max(span,Math.abs(v[2])*1.01);
 const data:number[]=[];for(const q of quads){const v=q.vertices,uv=[[0,0],[1,0],[1,1],[0,1]],w=Math.max(1,Math.hypot(v[1][0]-v[0][0],v[1][1]-v[0][1])),h=Math.max(1,Math.hypot(v[3][0]-v[0][0],v[3][1]-v[0][1]));for(const i of [0,1,2,0,2,3]){data.push(v[i][0]/width*2-1,1-v[i][1]/height*2,-v[i][2]/span*.98,...uv[i],...q.color.map(c=>c/255),...q.edge.map(c=>c/255),w,h,q.grain?(q.grainAxis==='v'?-1:1):0);}}
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);let offset=0;for(const [name,n] of [['aPosition',3],['aUV',2],['aColor',3],['aEdge',3],['aStyle',3]] as const){const loc=gl.getAttribLocation(this.program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,14*4,offset*4);offset+=n;}gl.drawArrays(gl.TRIANGLES,0,data.length/14);return this.canvas;
 }
}
