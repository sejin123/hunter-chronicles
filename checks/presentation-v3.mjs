import assert from 'node:assert/strict';
import {Renderer} from '../dist/renderer.js';
import {GameAudio} from '../dist/audio.js';

// Record canvas commands so a collapsed or accidentally shared hunter trace is detectable.
const operations=[];
const ctx=new Proxy({},{
  get:(_,name)=>(...args)=>operations.push([name,...args]),
  set:(_,name,value)=>{operations.push([name,value]);return true;},
});
const renderer=Object.assign(Object.create(Renderer.prototype),{
  ctx, damage:[], bursts:[], lastImpulse:-2, shakeThrough:0, stillThrough:0, showNumbers:true,
  showParticles:true, quality:1,
});
const trace={x:100,y:95,angle:.6,shape:'strip',length:116,width:24};
const signatures=new Set();
for(const hunter of ['jinwoo','haein','yoonho','jongin']){
  operations.length=0;
  renderer.drawWeaponTrace(trace,hunter,.25,false);
  assert(operations.some(op=>op[0]==='clip'),hunter+' stays inside the collision shape');
  signatures.add(JSON.stringify(operations.filter(op=>['arc','lineTo','quadraticCurveTo','moveTo'].includes(op[0]))));
}
assert.equal(signatures.size,4,'attack silhouettes are distinct without color');
const snapshot=()=>({shake:renderer.shakeThrough,still:renderer.stillThrough,marks:renderer.damage.length});
const baseline=snapshot();
renderer.onBattleEvent({type:'ultimate',x:100,y:100,time:1,hunter:'haein'});
renderer.onBattleEvent({type:'hit',x:150,y:100,time:1,damage:0});
assert.deepEqual(snapshot(),baseline,'casting and misses cannot trigger a hit');
const hit={type:'hit',x:121,y:83,hunter:'haein',damage:13,id:8,time:2};
renderer.onBattleEvent({...hit,source:'dot'});
renderer.onBattleEvent({...hit,source:'dot',time:2.1,damage:6});
assert.deepEqual([renderer.damage.length,renderer.damage[0].value,renderer.damage[0].count],[1,19,2]);
assert.equal(renderer.shakeThrough,0,'repeated damage never shakes the arena');
renderer.onBattleEvent({...hit,source:'manual',key:'r',finale:true,heavy:true,time:3});
assert(renderer.shakeThrough>3 && renderer.stillThrough>3);
assert(renderer.bursts.some(b=>b.x===121 && b.y===83),'spark is anchored to the impact');
renderer.onBattleEvent({type:'guarded',id:9,x:111,y:40,time:3.1,damage:0});
assert(renderer.damage.at(-1).guard);
operations.length=0;
renderer.drawTelegraph({...trace,remaining:.14,duration:1},true,true);
assert(operations.some(op=>op[0]==='stroke'),'reduced motion keeps final danger contours');
assert(!operations.some(op=>op[0]==='fill'),'upper contour does not conceal the character');

let rasterCount=0;
globalThis.document={
  hidden:false,
  createElement(){
    rasterCount++;
    return {getContext:()=>({drawImage(){}})};
  },
};
renderer.crowded=true;renderer.viewport={scale:1,dpr:1};renderer.unitRasters=new WeakMap();
const enemyArt={naturalHeight:512,naturalWidth:512};
for(let i=0;i<140;i++)renderer.sprite(enemyArt,i*2,90,48,false,Infinity,true);
assert.equal(rasterCount,1,'140 identical enemy sprites share a single scaled raster');
renderer.viewport.dpr=2;
renderer.sprite(enemyArt,60,90,48,false,Infinity,true);
assert.equal(rasterCount,2,'DPR change selects a matching higher resolution');
const audio=new GameAudio();
audio.context={currentTime:1,state:'running'};
const notes=[];
audio.tone=(output,voices,...args)=>notes.push(['tone',...args]);
audio.noise=(output,voices,...args)=>notes.push(['noise',...args]);
const materials=new Set();
for(const hunter of ['jinwoo','haein','yoonho','jongin']){
  notes.length=0; audio.context.currentTime+=1;
  audio.play({...hit,hunter,source:'manual'});
  materials.add(notes[0][1]);
}
assert.equal(materials.size,4,'each hunter has a separate impact timbre/register');
const before=notes.length;
audio.play({...hit,source:'manual'});
assert.equal(notes.length,before,'a simultaneous crowd hit cannot stack the same sound');
audio.context.currentTime+=1;
audio.play({...hit,source:'shadow',critical:true});
assert.equal(notes.length,before+1,'army hits use one quiet layer');
const shadow=notes.at(-1);
audio.context.currentTime+=1;
audio.play({...hit,source:'manual',key:'r',finale:true});
assert(notes.at(-1)[5]>shadow[5],'final hit has a stronger envelope');
console.log('PASS: four distinct clipped strike paths, confirmed impact, quiet damage aggregation, guard, danger outline, 140-sprite raster reuse and sound priorities.');
