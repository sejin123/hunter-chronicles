import assert from 'node:assert/strict';
import {AdventureRun} from '../dist/adventure-run.js';
import {battleProfile, createSave} from '../dist/progression.js';
import {canLearnSkill, describeSkill} from '../dist/skills.js';

const report = {};
function make(hunter, prepare, mode='story'){
  const p=createSave().profiles[hunter];p.level=85;p.cleared=13;
  p.jobChange=hunter==='jinwoo';p.promotion.tier=3;
  if(p.jobChange){p.shadows=['igris','iron','tusk'];p.squad=[...p.shadows];}
  prepare?.(p);
  const events=[];
  const run=new AdventureRun({hunter,chapter:2,seed:47,mode,profile:battleProfile(p),onEvent:e=>events.push(e)});
  run.enemies.length=0;run.spawnClock=1e5;
  run.player.x=run.width/2;run.player.y=run.height/2;
  return {run,events};
}
function enemyAt(run,x,y,hp=1e6){
  const e=run.spawnEnemy('knight',{x,y});
  Object.assign(e,{x,y,hp,maxHp:hp,invincible:false,elite:false,boss:false});
  return e;
}
function setSlot(profile,id){
  const spec=describeSkill(id,1,false,profile);
  profile.skillLevels[id]=1;profile.loadout[spec.slot]=id;
}
{
  const {run}=make('haein');
  const p=run.player;
  const behind=enemyAt(run,p.x-65,p.y),front=enemyAt(run,p.x+68,p.y);
  enemyAt(run,p.x+10,p.y).invincible=true;
  const s=run.slotInfo('q');
  assert.equal(run.aim(s).target,front,'range, front-facing and damage immunity are checked');
  assert.equal(run.aimTarget,front);
  behind.x=p.x-58;
  assert.equal(run.aim(s).target,front,'small distance changes do not switch the active target');
  front.x=p.x+s.castRange+100;
  assert.equal(run.aim(s).target,behind,'out-of-range lock releases');
  run.setMoveDirection(0,1);
  let x=p.x,y=p.y;
  assert(run.action('e'));assert(Math.abs(p.x-x)<1e-8&&p.y>y,'dash follows input despite enemy behind');
  run.setMoveDirection(0,0);run.aim(s);
  assert(run.action('dodge'));assert.equal(p.dodgeX,0);assert.equal(p.dodgeY,1,'stationary dodge keeps last input');
  report.keyboardAimAndDodge=true;
}
{
  const {run}=make('jongin');
  const p=run.player;run.setMoveDirection(0,-1);
  const target=enemyAt(run,p.x+80,p.y+10);
  const s=run.slotInfo('q');
  assert.equal(run.aim(s).target,target);assert.equal(run.aim(s).x,target.x);
  run.setAimMode('direction');assert.equal(run.aim(s).target,null);assert(run.aim(s).y<p.y);
  assert.equal(run.aim(s).x,p.x);
  p.y=p.r+8;assert.equal(run.aim(s).y,p.r+8,'no placement beyond the playable area');
  report.keyboardGround=true;
}
{
  const {run,events}=make('jinwoo',p=>setSlot(p,'jinwoo_e4'));
  const p=run.player;
  for(const a of run.shadows){a.x=p.x+safelyOutside(run);a.y=p.y;}
  function safelyOutside(r){return r.slotInfo('q').castRange+400;}
  const before=p.resource;
  assert.equal(run.swapTarget,null);assert(!run.action('e'));assert.equal(run.cooldowns.e,0);assert.equal(p.resource,before);
  assert.match(events.at(-1).reason,/사거리/);
  run.shadows[0].x=p.x+30;run.shadows[1].x=p.x-85;
  const chosen=run.swapTarget;assert.equal(chosen,run.shadows[1]);
  const x=p.x, destination=chosen.x;
  assert(run.action('e'));assert.equal(p.x,destination);assert.equal(chosen.x,x);
  report.keyboardShadowSwap=true;
}
{
  const young=make('jinwoo',p=>{p.cleared=1;p.jobChange=false;p.shadows=[];p.squad=[];}).run;
  assert.equal(young.slotInfo('r').pattern,'focus');assert.equal(young.slotInfo('r').animation,'jinwoo_a_peak');
  assert.equal(young.shadows.length,0);
  for(const [chapter,pattern] of [[4,'command'],[9,'legion']]){
    const {run}=make('jinwoo',p=>{p.cleared=chapter;});assert.equal(run.slotInfo('r').pattern,pattern);
  }
  const story={hunter:'jinwoo',jobChange:true,level:90,cleared:7};
  assert(!canLearnSkill('jinwoo_e4',story));story.cleared=8;assert(canLearnSkill('jinwoo_e4',story));
  assert(!canLearnSkill('jinwoo_w4',story));story.cleared=9;assert(canLearnSkill('jinwoo_w4',story));
  assert(!canLearnSkill('passive_command',{hunter:'haein',level:90,cleared:13,jobChange:true}));
  report.storyRestrictions=true;
}
{
  const {run,events}=make('haein');const p=run.player;
  const enemy=enemyAt(run,p.x+35,p.y);
  const spec=run.slotInfo('r');
  run.action('r');
  assert(events.some(e=>e.type==='hit'&&e.source==='manual'&&e.skillId===spec.id));
  for(let i=0;i<120;i++){run.time+=1/60;run.updateEffects(1/60);}
  const hits=events.filter(e=>e.type==='hit'&&e.skillId===spec.id&&e.id===enemy.id);
  assert.equal(hits.length,spec.pulses);assert.equal(hits.filter(e=>e.finale).length,1);
  assert(hits.at(-1).damage>hits[1].damage);assert.equal(run.hitStop,.065);
  run.setReducedMotion(true);assert.equal(run.hitStop,0);
  report.rhythmAndFinalHit=true;
}
{
  const {run}=make('yoonho');const base=run.slotInfo('e').length;
  assert(run.action('r'));assert(run.player.transformed>0);
  assert(run.slotInfo('e').length>base,'beast charge travels farther than human charge');
  report.transformedDash=true;
}
{
  const {run,events}=make('jongin');const p=run.player;
  const a=enemyAt(run,p.x+40,p.y);a.barrier=1e6;
  run.action('q');for(let i=0;i<20;i++){run.time+=1/60;run.updateEffects(1/60);}
  assert(!events.some(e=>e.type==='hit'&&e.id===a.id));
  assert(events.some(e=>e.type==='guarded'&&e.id===a.id));assert(!a.burnStacks);
  report.blockedImpact=true;
}
{
  const {run}=make('jinwoo',p=>setSlot(p,'jinwoo_w4'));
  const p=run.player,enemy=enemyAt(run,p.x+72,p.y);
  assert(run.action('w'));
  assert.equal(run.slotInfo('w').pattern,'domain');
  assert(run.domain&&run.domain.until>run.time);
  // Hold the per-hit critical roll and enemy defense constant for this pair.
  run.random=()=>.99;
  const ally=run.shadows[0];
  run.shadowAttack=ally;ally.x=run.domain.x;ally.y=run.domain.y;
  let before=enemy.hp;run.damageEnemy(enemy,100);const inside=before-enemy.hp;
  ally.x=run.domain.x+run.domain.r+10;
  before=enemy.hp;run.damageEnemy(enemy,100);const outside=before-enemy.hp;
  assert(Math.abs(inside/outside-1.35)<1e-7);
  run.shadowAttack=null;
  run.time=run.domain.until+.02;run.updateEffects(.02);
  assert.equal(run.domain,null);
  report.shadowDomain35Percent=true;
}
console.log(JSON.stringify(report));
