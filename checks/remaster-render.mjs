import assert from 'node:assert/strict';
import { AdventureRun } from '../dist/adventure-run.js';
import { drawRemasteredImpact, isRemasteredImpact } from '../dist/impact-remaster.js';
import { Renderer } from '../dist/renderer.js';
import { battleProfile, createSave } from '../dist/progression.js';
import { describeSkill } from '../dist/skills.js';
import { drawTechniqueInk } from '../dist/technique-ink.js';

// This is a command recorder. It tests the real game and Renderer.draw, but never
// decodes, rasterizes or visually judges images. No browser or network is needed.
const identity = [1, 0, 0, 1, 0, 0];
function multiply([a,b,c,d,e,f], [x,y,z,w,h,k]) {
  return [a*x+c*y,b*x+d*y,a*z+c*w,b*z+d*w,a*h+c*k+e,b*h+d*k+f];
}

function recordingCanvas() {
  const ops = [], stack = [];
  let state = {m:identity, dash:[], globalAlpha:1, strokeStyle:'#000000', fillStyle:'#000000'};
  const record = (op, args=[]) => {
    assert(args.every(v => typeof v !== 'number' || Number.isFinite(v)), op + ' has finite arguments');
    ops.push({op, args, m:state.m, stroke:state.strokeStyle, alpha:state.globalAlpha});
  };
  const compose = m => { state.m = multiply(state.m,m); };
  const methods = {
    save() { stack.push({...state}); },
    restore() { assert(stack.length,'unbalanced restore'); state=stack.pop(); },
    translate(x,y) { compose([1,0,0,1,x,y]); },
    rotate(a) { compose([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]); },
    scale(x,y) { compose([x,0,0,y,0,0]); },
    transform(...m) { compose(m); },
    setTransform(...m) { state.m=m; },
    setLineDash(dash) { state.dash=[...dash]; },
    createRadialGradient() { return {addColorStop(){}}; },
    createLinearGradient() { return {addColorStop(){}}; },
    drawImage(img,...args) { record('drawImage',[img.src || 'local-canvas',...args]); },
  };
  for (const name of ['beginPath','rect','clip','moveTo','lineTo','arc','ellipse',
    'quadraticCurveTo','bezierCurveTo','closePath','fill','stroke','fillText','strokeText','fillRect','strokeRect'])
    methods[name]=(...args)=>record(name,args);
  const ctx = new Proxy(methods,{
    get(obj,key) { return Object.hasOwn(obj,key) ? obj[key] : state[key]; },
    set(_,key,value) { state[key]=value; return true; },
  });
  return {width:960,height:540,clientWidth:960,clientHeight:540, getContext:()=>ctx,
    ops, ctx, snapshot:()=>({...state, depth:stack.length})};
}

globalThis.document = {createElement:recordingCanvas};
globalThis.window = {devicePixelRatio:1};
// Keep fallback rendering covered even when the browser normally has the atlas.
globalThis.Image = class {
  get complete() { return !this.src?.includes('/atlasfx/'); }
  naturalWidth=704;
  naturalHeight=704;
};

const signatures = {jinwoo_q4:'jinwoo', haein_e2:'haein', yoonho_q3:'yoonho', jongin_r1:'jongin'};
const actors = Object.values(signatures);
const surface = recordingCanvas();
const renderer = new Renderer(surface);
renderer.quality=1;
const art = o => o.op==='drawImage' && o.args[0].includes('/remaster/');
const artPath = hunter => './art/remaster/'+hunter+'.webp';
function pointOnImage(call,nx,ny) {
  const [,x,y,w,h] = call.args, [a,b,c,d,e,f]=call.m;
  return [a*(x+w*nx)+c*(y+h*ny)+e,b*(x+w*nx)+d*(y+h*ny)+f];
}
function nearby(actual,expected) {
  assert(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<.01,
    'registered world position '+JSON.stringify({actual,expected}));
}
function sample(fx,p,options={}) {
  renderer.showParticles=options.particles!==false;
  renderer.quality=options.quality??1;
  surface.ops.length=0;
  const before=surface.snapshot();
  const handled=drawRemasteredImpact(renderer,fx,p,options.reduced);
  assert.deepEqual(surface.snapshot(),before,'local canvas state after '+fx.skillId);
  return {handled,ops:[...surface.ops],images:surface.ops.filter(art)};
}
const x=153, y=178, radius=81;
const fx=(skillId,more={})=>({skillId,x,y,angle:0,r:radius,length:160,...more});

for (const angle of [0,Math.PI,Math.PI/2,-Math.PI/2]) {
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const hitX=x+dx*69,hitY=y+dy*69;
  const sweep=sample(fx('jinwoo_q4',{angle,targetX:0,targetY:0,hitX,hitY,hitRadius:20}),.42);
  assert.equal(sweep.images.length,1);
  nearby(pointOnImage(sweep.images[0],.858,.352),[hitX,hitY-24.4]);
  const counter=sample(fx('haein_e2',{angle,counter:true}),.42);
  nearby(pointOnImage(counter.images[0],.232,.674),[x+dx*14,y-21+dy*14]);
  const ground=sample(fx('yoonho_q3',{angle}),.42);
  nearby(pointOnImage(ground.images[0],.104,.725),[x-dx*radius*.63,y-dy*radius*.63]);
}
const missed=sample(fx('haein_e2',{windup:true}),.3);
assert.equal(missed.handled,false);
assert.equal(missed.ops.length,0,'stance does not paint a successful parry');
const meteor=fx('jongin_r1');
const indicator=sample({...meteor,windup:true},.15);
assert.equal(indicator.images.length,0);
assert(indicator.ops.some(o=>o.op==='ellipse'&&o.args[2]===radius&&o.args[3]===radius));
const descending=sample({...meteor,windup:true},.60);
const contact=sample(meteor,.1);
assert(pointOnImage(descending.images[0],.252,.795)[1]<y-5,'meteor approaches from above the ground');
assert(descending.ops.some(o=>o.op==='clip'),'airborne rock excludes the painted ground ring');
nearby(pointOnImage(contact.images[0],.252,.795),[x,y]);
const echo=sample({...meteor,echo:true},.3);
assert.equal(echo.images.length,0);
assert(!echo.ops.some(o=>o.op==='ellipse'),'secondary damage produces no second blast wave');
assert(echo.ops.some(o=>o.op==='stroke'),'secondary damage leaves a local ember');
assert.equal(sample({...meteor,windup:true},.6,{reduced:true}).images.length,0,'no airborne motion in reduced mode');
for (const [skillId,hero] of Object.entries(signatures)) {
  const effect=fx(skillId,{counter:true,hitX:x+55,hitY:y});
  const peak=sample(effect,.31), low=sample(effect,.31,{quality:0}), reduced=sample(effect,.31,{reduced:true});
  assert.equal(peak.images[0].args[0],artPath(hero));
  assert.equal(low.images.length,1);
  assert(reduced.images[0].alpha<peak.images[0].alpha);
  const off=sample(effect,.31,{particles:false});
  assert.equal(off.images.length,0);
  assert(off.ops.some(o=>o.op==='stroke'),'essential footprint remains when particles are off');
  assert.equal(sample(effect,1).ops.length,0,'expired effect');
}

let motifs=0;
const derivedPaths=new Set();
for (const hunter of actors) for (const slot of ['q','w','e','r']) for (let n=1;n<=5;n++) {
  const id=hunter+'_'+slot+n;
  if(Object.hasOwn(signatures,id))continue;
  const skill=describeSkill(id,1,false,{hunter,jobChange:true,cleared:13});
  assert(skill,id+' in active game catalogue');
  const effect={...fx(id),type:'skill',source:'manual',slot,pattern:skill.pattern,
    shape:skill.shape,angle:.55,arc:1.8,r:skill.radius,length:skill.length,width:skill.width,duration:1,remaining:.64};
  const run={hunter,player:{x:x-24,y:y-12,attackAngle:.55},jobChanged:true};
  function recordInk(p,reduced=false,low=false) {
    surface.ops.length=0;
    const before=surface.snapshot();
    assert(drawTechniqueInk(surface.ctx,effect,run,p,reduced,low),id+' uses its own motif');
    assert.deepEqual(surface.snapshot(),before);
    assert(surface.ops.some(o=>o.op==='stroke'||o.op==='fill'),id+' paints a path');
    return surface.ops.map(o=>[o.op,o.args,o.m,o.stroke]);
  }
  const rich=recordInk(.36);
  derivedPaths.add(JSON.stringify(rich));
  assert.deepEqual(recordInk(.22,true),recordInk(.68,true),id+' reduced geometry is stationary');
  assert(recordInk(.36,false,true).length<=rich.length,id+' bounded low-detail path count');
  surface.ops.length=0;
  const before=surface.snapshot();
  renderer.showParticles=true;
  renderer.drawEffect(effect,run,false);
  assert.deepEqual(surface.snapshot(),before);
  assert(surface.ops.some(o=>o.op==='clip'),id+' real renderer clips its motif to collision shape');
  assert(!surface.ops.some(o=>o.op==='drawImage'),id+' does not load generic manual skill textures');
  motifs++;
}
assert.equal(motifs,76);
assert.equal(derivedPaths.size,76,'post-promotion techniques produce distinct rich command streams');

const warning={shape:'circle',x:440,y:270,r:41,duration:1,remaining:.55};
function renderBattle(run,options={}) {
  const saved=run.telegraphs;
  run.telegraphs=[warning];
  surface.ops.length=0;
  renderer.draw(run,options);
  run.telegraphs=saved;
  assert.equal(surface.snapshot().depth,0,'balanced frame');
  return [...surface.ops];
}
function fixture(id) {
  const hunter=signatures[id],profile=createSave().profiles[hunter],slot=id.split('_')[1][0];
  Object.assign(profile,{level:85,cleared:13,jobChange:hunter==='jinwoo'});
  profile.skillLevels[id]=5;
  profile.loadout[slot]=id;
  profile.loadout.auto=[];
  const run=new AdventureRun({hunter,chapter:2,seed:47,profile:battleProfile(profile)});
  run.enemies.length=0; run.spawnClock=Infinity;
  const {player}=run;
  Object.assign(player,{x:400,y:280,autoTimer:1000});
  const enemy=run.spawnEnemy('knight',{x:350,y:316});
  Object.assign(enemy,{x:350,y:316,hp:100000,maxHp:100000,speed:0,rootUntil:1000,cooldown:1000});
  assert.equal(run.slotInfo(slot).id,id);
  assert(run.action(slot));
  return {run,enemy};
}
const gameFrames={};
for (const [id,hunter] of Object.entries(signatures)) {
  const {run,enemy}=fixture(id);
  if(id==='haein_e2') {
    assert(!renderBattle(run).some(art),'the real stance has no illustrated strike');
    run.hurtPlayer(20,enemy);
  }
  let rendered=false,preparation=false,impact=false,extra=false;
  for(let f=0;f<68;f++) {
    const live=run.effects.filter(e=>e.skillId===id&&e.remaining>0&&isRemasteredImpact(e));
    if(live.length) {
      const frame=renderBattle(run);
      const index=frame.findIndex(o=>art(o)&&o.args[0]===artPath(hunter));
      if(index>=0) {
        const actor=frame.findIndex(o=>o.op==='drawImage'&&o.args[0].includes('/hunters/'));
        const outline=frame.findLastIndex(o=>o.op==='stroke'&&['#ff7e91','#ffd1aa'].includes(o.stroke));
        assert(actor>=0&&actor<index&&index<outline,id+' real ordering: actors, illustration, danger outline');
        assert(!frame.slice(outline+1).some(o=>['drawImage','fill','stroke','fillRect','fillText'].includes(o.op)));
        const effect=live.find(e=>!e.echo);
        if(effect && id==='yoonho_q3') {
          const {scale, dpr, x:vx, y:vy}=renderer.viewport;
          const a=Math.atan2(enemy.y-run.player.y,enemy.x-run.player.x);
          const rootX=effect.x-Math.cos(a)*effect.r*.63;
          const rootY=effect.y-Math.sin(a)*effect.r*.63;
          nearby(pointOnImage(frame[index],.104,.725),[(rootX*scale+vx)*dpr,(rootY*scale+vy)*dpr]);
        }
        if(effect && id==='jongin_r1')assert(frame[index].m[0]<0,'westward targeted meteor mirrors its tail');
        rendered=true;
      }
      preparation ||= live.some(e=>e.windup);
      impact ||= live.some(e=>!e.windup&&!e.echo);
      extra ||= live.some(e=>e.echo);
    }
    run.step(1/60);
  }
  assert(rendered&&impact,id+' illustrated from an equipped skill in a running battle');
  if(id==='jongin_r1')assert(preparation&&extra,'rank five meteor emits a warning, first impact and subsequent heat');
  if(id==='jongin_r1') {
    for(const event of [
      {type:'hit',source:'manual',key:'r',hunter,finale:true,heavy:true},
      {type:'hurt',hunter},
    ]) {
      renderer.onBattleEvent({...event,id:99,x:enemy.x,y:enemy.y,time:run.time,damage:15});
      assert.equal(renderer.shakeThrough,0,'Jongin keeps camera fixed under both incoming and outgoing hits');
      const clean=renderBattle(run,{shake:true});
      const floor=clean.find(o=>o.op==='drawImage'&&o.args[0]==='local-canvas');
      const {scale,dpr,x:vx,y:vy}=renderer.viewport;
      assert.deepEqual(floor.m,[scale*dpr,0,0,scale*dpr,vx*dpr,vy*dpr],'Jongin floor is at its viewport transform');
      run.step(1/30);
      // Remove only the event debouncer so the independent incoming hit is exercised too.
      renderer.lastImpulse=-2;
    }
  }
  gameFrames[hunter]={illustration:rendered,impact,...(id==='jongin_r1'?{preparation,echo:extra,fixedCamera:true}:{})};
}
console.log(JSON.stringify({mode:'Node recording Canvas; no pixel rasterization',
  illustrationFiles:4,directionalAnchorCases:12,manualMotifs:motifs,distinctRichCommandStreams:derivedPaths.size,
  gameFrames,particleSwitch:true,reducedMotion:true,balancedCanvas:true,enemyOutlineLast:true}));
