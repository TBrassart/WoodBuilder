import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeParts,templates} from '../dist/js/engine.js';
import {isFaceCovered} from '../dist/js/occlusion.js';
const params=(template,patch={})=>({...templates[template].defaults,...patch});
const faceXNeg={idx:[0,3,7,4],normal:[-1,0,0],light:.82,axis:0,sign:-1};
const faceXPos={idx:[1,5,6,2],normal:[1,0,0],light:.87,axis:0,sign:1};
const faceZNeg={idx:[0,1,2,3],normal:[0,0,-1],light:.76,axis:2,sign:-1};

test('bibliothèque: les chants des tablettes sont couverts par les montants',()=>{
  const parts=makeParts('shelf',params('shelf'));
  const shelf=parts.find(p=>p.id==='shelf-1');
  assert.ok(shelf);
  assert.equal(isFaceCovered(shelf,faceXNeg,parts),true);
  assert.equal(isFaceCovered(shelf,faceXPos,parts),true);
});

test('bibliothèque: la face arrière des tablettes reste visible sans fond',()=>{
  const parts=makeParts('shelf',params('shelf',{back:false}));
  const shelf=parts.find(p=>p.id==='shelf-1');
  assert.ok(shelf);
  assert.equal(isFaceCovered(shelf,faceZNeg,parts),false);
});

test('bibliothèque: la face arrière d\'une tablette est couverte avec fond',()=>{
  const parts=makeParts('shelf',params('shelf',{back:true}));
  const shelf=parts.find(p=>p.id==='shelf-1');
  assert.ok(shelf);
  assert.equal(isFaceCovered(shelf,faceZNeg,parts),true);
});

import {Viewer} from '../dist/js/viewer.js';
test('exploded view preserves shelf end faces after separation',()=>{
 globalThis.ResizeObserver=class{observe(){}};globalThis.devicePixelRatio=1;
 const W=320,H=320,ctx={setTransform(){},clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},getImageData(){return {data:new Uint8ClampedArray(W*H*4)}},putImageData(){}};
 const canvas={width:W,height:H,getContext:()=>ctx,getBoundingClientRect:()=>({width:W,height:H}),addEventListener(){}};
 const p=params('shelf'),parts=makeParts('shelf',p),viewer=new Viewer(canvas);
 viewer.set(parts,'#c29b6d',p,true,[]);viewer.view('side');
 const owner=parts.findIndex(p=>p.id==='shelf-1');
 assert.ok(viewer.buffer.owners.includes(owner),'separated shelf end must be drawn');
});
