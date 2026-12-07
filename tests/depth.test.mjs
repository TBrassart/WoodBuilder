import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DepthBuffer} from '../dist/js/depth.js';
const red=[200,0,0],blue=[0,0,200],black=[0,0,0];
const make=()=>new DepthBuffer(32,32,new Uint8ClampedArray(32*32*4));
const square=(z,x=2,y=2,w=20,h=20)=>[[x,y,z(x,y)],[x+w,y,z(x+w,y)],[x+w,y+h,z(x+w,y+h)],[x,y+h,z(x,y+h)]];
const color=(b,x,y)=>Array.from(b.rgba.slice((y*b.width+x)*4,(y*b.width+x)*4+4));
test('nearer face occludes farther face irrespective of drawing order',()=>{for(const reverse of [false,true]){const b=make();const faces=[[square(()=>1),1,red],[square(()=>2),2,blue]];if(reverse)faces.reverse();for(const [f,id,c] of faces)b.quad(f,id,c,black,0);assert.equal(b.pick(10,10),2);assert.deepEqual(color(b,10,10),[0,0,200,255]);}});
test('crossing planes resolve depth per pixel, not average face depth',()=>{for(const reverse of [false,true]){const b=make(),faces=[[square(x=>x),1,red],[square(x=>24-x),2,blue]];if(reverse)faces.reverse();for(const [f,id,c] of faces)b.quad(f,id,c,black,0);assert.equal(b.pick(5,10),2);assert.equal(b.pick(18,10),1);assert.equal(b.depth[10*32+18],18.5);}});
test('hidden panel edge cannot bleed through nearer panel',()=>{const b=make();b.quad(square(()=>2),2,blue,black,0);b.quad(square(()=>1,9,9,6,6),1,red,black,3);assert.deepEqual(color(b,9,10),[0,0,200,255]);assert.equal(b.pick(9,10),2);});
test('reverse polygon winding renders same visible pixels',()=>{const a=make(),b=make(),f=square((x,y)=>x+y);a.quad(f,1,red,black,.7);b.quad([...f].reverse(),1,red,black,.7);assert.deepEqual(a.owners,b.owners);assert.deepEqual(a.rgba,b.rgba);});
test('background remains untouched, clipped polygons and picking bounds',()=>{const b=make();b.rgba.fill(77);b.quad(square(()=>1,-5,-5,15,15),3,red,black,0);assert.equal(b.pick(0,0),3);assert.equal(b.pick(25,25),-1);assert.deepEqual(color(b,25,25),[77,77,77,77]);assert.equal(b.pick(-1,5),-1);assert.equal(b.pick(32,0),-1);});
test('edge-on degenerate faces do not introduce invalid depth',()=>{const b=make();b.quad([[1,1,0],[1,1,3],[1,9,3],[1,9,0]],1,red,black,1);assert.ok(b.owners.every(v=>v===-1));});

import {Viewer} from '../dist/js/viewer.js';
import {makeParts,templates} from '../dist/js/engine.js';
test('actual bookshelf with and without back: visible owners agree with ray-box intersections at several angles',()=>{
 globalThis.ResizeObserver=class{observe(){}};globalThis.devicePixelRatio=1;
 const W=200,H=220,ctx={setTransform(){},clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},getImageData(){return {data:new Uint8ClampedArray(W*H*4)}},putImageData(){}};
 const canvas={width:W,height:H,getContext:()=>ctx,getBoundingClientRect:()=>({width:W,height:H}),addEventListener(){}};
 const viewer=new Viewer(canvas);
 for(const back of [false,true]){
  const p={...templates.shelf.defaults,back},parts=makeParts('shelf',p),d=p.depth+(back?6:0);
  viewer.set(parts,'#c29b6d',{width:p.width,height:p.height,depth:d},false,[]);
  for(const [yaw,pitch] of [[0,0],[.58,.36],[1.2,.7],[2.5,-.1],[4.2,.3],[5.8,1.1]]){
   viewer.yaw=yaw;viewer.pitch=pitch;viewer.draw();
   const right=[Math.cos(yaw),0,-Math.sin(yaw)],up=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)],dir=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
   const s=Math.min(W*.8,H*.82)/Math.hypot(p.width,p.height,d);
   for(let y=10;y<H;y+=5)for(let x=10;x<W;x+=5){
    const origin=right.map((r,i)=>r*(x+.5-W/2)/s+up[i]*(H/2-y-.5)/s+(i===1?p.height/2:0));
    const hits=[];for(const [id,part] of parts.entries()){
     let lo=-Infinity,hi=Infinity;for(let i=0;i<3;i++){const a=part.center[i]-part.size[i]/2-origin[i],b=part.center[i]+part.size[i]/2-origin[i];if(Math.abs(dir[i])<1e-10){if(a>0||b<0){lo=1;hi=0;break;}}else{lo=Math.max(lo,Math.min(a/dir[i],b/dir[i]));hi=Math.min(hi,Math.max(a/dir[i],b/dir[i]));}}
     if(hi>=lo)hits.push({id,z:hi+origin.reduce((v,o,i)=>v+o*dir[i],0)});
    }
    hits.sort((a,b)=>b.z-a.z);const index=y*W+x,actual=viewer.buffer.owners[index];
    if(!hits.length)assert.equal(actual,-1);else{assert.ok(hits.some(h=>h.id===actual&&Math.abs(h.z-hits[0].z)<1e-6),`owner ${actual} at ${x},${y}; expected ${hits[0].id}`);assert.ok(Math.abs(viewer.buffer.depth[index]-hits[0].z)<1e-6);}
   }
  }
 }
});
