import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {SKILLS,SKILL_BY_ID,EVOLUTIONS,getStarterLoadout,getSkillStats,describeSkill} from '../dist/skills.js';
import {AdventureRun} from '../dist/adventure-run.js';
import {applyCommand,awardBattleXp,battleProfile,beginExpedition,createSave,xpNeeded} from '../dist/progression.js';

const hunters=['jinwoo','haein','jongin','yoonho'];
assert.equal(SKILLS.length,100);
assert.equal(Object.keys(SKILL_BY_ID).length,100);
assert.equal(EVOLUTIONS.length,6);
for(const hunter of hunters) {
  const counts=Object.fromEntries(['q','w','e','r','auto'].map(slot=>[slot,SKILLS.filter(s=>s.hunter===hunter&&s.slot===slot).length]));
  assert.deepEqual(counts,{q:4,w:4,e:4,r:3,auto:6});
}
for(const s of SKILLS){
  await access(new URL('../dist/'+s.icon,import.meta.url));
  if(s.animation)await access(new URL('../dist/art/vfx/'+s.animation+'.webp',import.meta.url));
  assert(s.description&&s.name);
  assert.equal(getSkillStats(s.id,99).level,5);
}
assert.deepEqual([1,2,3,4,5].map(l=>getSkillStats('jinwoo_q2',l).count),[1,2,3,5,6]);
assert(getSkillStats('jinwoo_q2',5).homing);
assert.equal(describeSkill('jinwoo_e1',1,false,{jobChange:false}).pattern,'stealth');

function hero(hunter,legacy=false) {
  const p=createSave().profiles[hunter];
  if(!legacy)return p;
  p.level=83;p.cleared=10;p.jobChange=hunter==='jinwoo';p.promotion.tier=3;
  if(p.jobChange){p.shadows=['igris','iron','tusk','tank','beru'];p.squad=['igris','iron','tusk'];}
  return p;
}
function runFor(p,options={}) {
  return new AdventureRun({hunter:p.hunter,chapter:1,mode:'story',seed:13,profile:battleProfile(p),...options});
}
function advance(run,n) {for(let i=0;i<n;i++)run.step(1/60);}
function target(run) {
  const enemy=run.spawnEnemy('knight',{x:run.player.x+58,y:run.player.y});
  Object.assign(enemy,{x:run.player.x+58,y:run.player.y,maxHp:1e5,hp:1e5});
  return enemy;
}
let manualCount=0,autoCount=0;
for(const s of SKILLS.filter(s=>s.hunter!=='common')){
  const p=hero(s.hunter,true);p.skillLevels[s.id]=5;
  if(s.slot==='auto')p.loadout.auto=[s.id];else p.loadout[s.slot]=s.id;
  const events=[];
  const run=runFor(p,{onEvent:e=>events.push(e)});
  const enemy=target(run);
  run.setAim(enemy.x,enemy.y);
  if(s.slot==='auto') {
    run.autoAttack();
    assert(events.some(e=>e.type==='autoSkill'&&e.id===s.id),s.name+' equipped auto attack');
    autoCount++;
  } else {
    const before=run.player.resource, info=run.slotInfo(s.slot);
    assert.equal(run.action(s.slot),true,s.name+' accepted');
    if(s.pattern!=='charge')assert(run.player.resource<before,s.name+' cost');
    assert.equal(run.slotInfo(s.slot).remaining,info.cooldown);
    assert(!run.action(s.slot),s.name+' double cast blocked');
    assert(events.some(e=>e.type==='skillBlocked'));
    assert(events.some(e=>e.type===(s.slot==='r'?'ultimate':'skill')&&e.id===s.id));
    run.action('pause');advance(run,10);
    assert.equal(run.slotInfo(s.slot).remaining,info.cooldown);
    run.action('resume');advance(run,11);
    assert(run.slotInfo(s.slot).remaining<info.cooldown,s.name+' cooldown ticks after resume');
    manualCount++;
  }
}
for(const recipe of EVOLUTIONS){
  const p=hero(SKILL_BY_ID[recipe.id].hunter==='common'?'jinwoo':SKILL_BY_ID[recipe.id].hunter,true);
  p.skillLevels[recipe.id]=5;p.skillLevels[recipe.partner]=2;p.level=50;
  const events=[];
  const run=runFor(p,{onEvent:e=>events.push(e)});
  run.player.xp=run.player.nextXp;run.offerUpgrades();
  const idx=run.choices.findIndex(c=>c.id===recipe.id);
  assert(idx>=0&&run.choices[idx].evolved,recipe.name+' offered');
  assert(run.choose(idx));
  assert(events.some(e=>e.type==='skillReward'&&e.id===recipe.id&&e.evolved&&!e.temporary));
  assert(run.evolutions.has(recipe.id));
  assert.equal(describeSkill(recipe.id,5,true,p).name,recipe.name);
}
const p=hero('haein');
const id=beginExpedition(p,{mode:'story',chapter:1});
let rewards=0;
const run=runFor(p,{onEvent(e){
  if(e.type==='xp')awardBattleXp(p,id,e.amount);
  if(e.type==='skillReward'){assert(applyCommand(p,'skillReward',e).ok);rewards++;}
}});
const amount=xpNeeded(1)+xpNeeded(2)+4;
run.pickups=[{x:run.player.x,y:run.player.y,type:'xp',amount}];
advance(run,1);
assert.equal(p.level,3);assert.equal(run.status,'choosing');assert.equal(run.choices.length,3);
const banned=run.choices[0].id;
assert(run.banish(0));assert(!run.choices.some(c=>c.id===banned));
assert(run.reroll());assert(run.reroll());assert(!run.reroll());
assert(run.choose(0));assert.equal(run.status,'choosing');
assert(run.skip());assert.equal(run.status,'running');
assert.equal(run.player.level,p.level);assert.equal(run.player.xp,p.xp);assert.equal(rewards,1);
const next=runFor(p,{chapter:2});
assert.deepEqual(next.levels,run.levels);
assert.deepEqual(next.cooldowns,{q:0,w:0,e:0,r:0});
const temp=runFor(p,{mode:'endless'});
assert(temp.temporaryBuild);assert.equal(temp.player.level,1);
temp.player.xp=12;temp.offerUpgrades();const tempId=temp.choices[0].id;
const old=p.skillLevels[tempId];temp.choose(0);assert.equal(p.skillLevels[tempId],old);

const pre=hero('jinwoo'), early=runFor(pre);
assert.equal(early.shadows.length,0);assert(early.action('e'));assert(early.player.invulnerable>0);assert.equal(early.shadows.length,0);
const late=runFor(hero('jinwoo',true));assert.equal(late.shadows.length,3);
assert(late.action('r'));assert.equal(late.shadows.length,5);
advance(late,400);assert.equal(late.shadows.length,3);
const combat=runFor(hero('haein'));assert(combat.action('dodge'));
const hp=combat.player.hp;combat.hurtPlayer(50);
assert.equal(combat.player.hp,hp);assert.equal(combat.metrics.perfectDodges,1);
const burn=runFor(hero('jongin')),burned=target(burn);
burn.applyBurn(burned);burn.applyBurn(burned);assert.equal(burned.burnStacks,2);
assert(burn.action('e'));assert(burn.stageBurnBursts>0);assert(burned.hp<burned.maxHp);
const capped=runFor(hero('jinwoo',true));
capped.levels=Object.fromEntries(SKILLS.map(s=>[s.id,5]));
capped.evolutions=new Set(EVOLUTIONS.map(e=>e.id));capped.player.xp=capped.player.nextXp;
capped.offerUpgrades();assert.equal(capped.choices.length,3);
assert(capped.choices.every(c=>c.fallback));assert(capped.choose(1));
console.log(JSON.stringify({catalog:100,manualCasts:manualCount,autoCasts:autoCount,evolutions:6,storySave:true,temporaryIsolation:true,shadowDeployment:true,perfectDodge:true,burnBurst:true,allMaxFallback:true}));
