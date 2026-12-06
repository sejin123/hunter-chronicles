import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { AdventureRun } from '../dist/adventure-run.js';
import { CHAPTERS } from '../dist/data.js';
import { GATES,recommendedForChapter } from '../dist/gates.js';
import { createSave, beginExpedition, awardBattleXp, rememberTrainingChoices, finishExpedition, battleProfile, applyCommand, GEAR, TALENTS, hubModel } from '../dist/progression.js';

const prefix=process.argv.includes('--integration')?'rebirth-integration-':'rebirth-';
const out = name => new URL('../dist/evidence/'+prefix+name+'.json',import.meta.url);
const STEP=1/30;
const SEEDS=[37,79,173,311,521,887];
const strategies = {
  automatic:{movement:false}, movement:{movement:true}, dodge:{movement:true,dodge:true},
  qwe:{movement:true,dodge:true,skills:true}, ultimate:{movement:true,dodge:true,skills:true,ultimate:true},
  optimized:{movement:true,dodge:true,skills:true,ultimate:true,outfit:'optimized'},
  average:{movement:true,dodge:true,skills:true,ultimate:true,outfit:'average'},
  below:{movement:true,dodge:true,skills:true,ultimate:true,outfit:'average',levelOffset:-5},
  above:{movement:true,dodge:true,skills:true,ultimate:true,outfit:'average',levelOffset:10}
};
const num = n=>Number(n.toFixed(2));
const norm=(x,y)=>{const d=Math.hypot(x,y);return {x:d?x/d:0,y:d?y/d:0,d};};
const toward=(a,b)=>norm(b.x-a.x,b.y-a.y);
function inWarning(w,p){
 const d=norm(p.x-w.x,p.y-w.y),buffer=16;
 if(w.shape==='circle')return d.d < w.r+buffer;
 const dx=p.x-w.x,dy=p.y-w.y;
 const forward=dx*Math.cos(w.angle)+dy*Math.sin(w.angle);
 const side=dy*Math.cos(w.angle)-dx*Math.sin(w.angle);
 if(forward< -buffer||forward>w.length+buffer)return false;
 return w.shape==='strip'?Math.abs(side)<w.width/2+buffer:Math.abs(Math.atan2(side,forward))<w.arc/2+Math.atan2(buffer,Math.max(1,forward));
}
function pilot(run,style,frame,variant){
 const p=run.player,g=run.objective;
 const spatial=['escape','extract','checkpoint','interact'].includes(g.type);
 const protect=['escort','defend'].includes(g.type);
 const anchor=protect?g:p, goal=toward(p,g);
 let target,dist=Infinity;
 for(const e of run.enemies){if(e.invincible)continue;const d=toward(anchor,e).d;if(d<dist){dist=d;target=e;}}
 const enemy=target?toward(p,target):null;
 let move=norm(Math.cos(frame/95+variant),Math.sin(frame/95+variant));
 if(spatial || (protect && (!target||goal.d>(g.type==='escort'?74:85))))move=goal;
 else if(target){
   const reach=p.range*(protect?.52:.74);
   if(enemy.d>reach+14)move=enemy;
   else if(enemy.d<reach-15)move=norm(-enemy.x,-enemy.y);
   else move=norm(enemy.y*(variant%2?1:-1),enemy.x*(variant%2?-1:1));
 }
 if(style.movement && !spatial && run.telegraphs.some(w=>w.remaining<.6)){
   const options=[move];
   for(let i=0;i<12;i++)options.push(norm(Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)));
   let best=Infinity,bestOption=move;
   for(const opt of options){
     let cost=-move.x*opt.x-move.y*opt.y;
     for(const w of run.telegraphs){if(w.remaining>.6)continue;
       const travel=p.speed*(w.remaining+.035);
       const point={x:Math.min(run.width-24,Math.max(24,p.x+opt.x*travel)),y:Math.min(run.height-24,Math.max(24,p.y+opt.y*travel))};
       if(inWarning(w,point))cost+=5;
     }
     if(cost<best){best=cost;bestOption=opt;}
   }
   move=bestOption;
 }
 if(!style.movement)move={x:0,y:0};
 if(spatial&&goal.d<g.r+13)run.action('interact');
 if(style.dodge && (run.telegraphs.some(w=>w.remaining<.11&&inWarning(w,p)) || (frame%80===0 && enemy?.d<42) || (g.subgoal?.includes('회피')&&!g.secondaryProgress)))run.action('dodge');
 if(style.skills && frame%5===0){
   const near=run.enemies.filter(e=>toward(p,e).d<270);
   // Attack skills use the production automatic target selection.
   if(style.ultimate && (near.some(e=>e.boss&&!e.invincible)||near.length>=4))run.action('r');
   if(near.length || g.subgoal && !g.secondaryProgress) {
     // Casting the class mechanic before lower-priority casts preserves a resource reserve for it.
     for(const key of ['e','q','w'])run.action(key);
   }
   if(p.hp<p.maxHp*.55)run.action('potion');
 }
 return move;
}
function rewardIndex(run) {
 const eligible=run.choices;
 const priority=c=>c.evolved?9:run.activeAutos.includes(c.id)?7:c.id===run.loadout.e?6:c.id.startsWith('passive_power')?5:c.id===run.loadout.q?4:0;
 let best=0;for(let i=1;i<eligible.length;i++)if(priority(eligible[i])>priority(eligible[best]))best=i;
 return best;
}
function exercise({profile,chapter,seed,difficulty,style,variant=0,limit=240,bossDamage,mode='story',trialTier=1,floor=1,endlessWithdraw=null,onSettlement=null}) {
 const p=profile, hunter=p.hunter;
 const id=beginExpedition(p,{mode,chapter,difficulty,gateId:mode,trialTier});
 let bossSince=null;
 const bossTimes=[], events={},inputs={};
 const onEvent=e=>{
  events[e.type]=(events[e.type]||0)+1;
  if(mode==='story'&&e.type==='xp')awardBattleXp(p,id,e.amount);
  if(mode==='story'&&e.type==='choose')rememberTrainingChoices(p,id,e.level,e.choices);
  if(e.type==='skillReward'&&!e.temporary){
   const granted=applyCommand(p,'skillReward',{runId:id,earnedLevel:run.player.level,id:e.id,level:e.level,evolved:e.evolved});
   assert(granted.ok,granted.message);
  }
  if(e.type==='boss')bossSince=e.time;
  if(e.type==='kill'&&e.boss&&bossSince!==null){bossTimes.push(num(e.time-bossSince));bossSince=null;}
 };
 const run=new AdventureRun({hunter,chapter,seed,profile:battleProfile(p),difficultyId:difficulty,difficulty:bossDamage==null?{}:{bossDamage},mode,trialTier,floor,onEvent});
 assert.equal(run.difficultyId,difficulty);
 const initialLevel=p.level;
 for(let frame=0;frame<limit/STEP&&!run.result;frame++){
   if(run.status==='choosing'){
     const index=rewardIndex(run),earnedLevel=run.player.level;
     const fallback=run.choices[index].fallback;
     run.choose(index);
     if(mode==='story'&&fallback)assert(applyCommand(p,'consumeBattleTraining',{runId:id,earnedLevel}).ok);
   }
   if(mode==='endless'&&endlessWithdraw!==null&&run.time>=endlessWithdraw)run.action('withdraw');
   const move=pilot(run,style,frame,variant);
   if(move.x||move.y)inputs.movementFrames=(inputs.movementFrames||0)+1;
   run.step(STEP,move);
 }
 const r=run.result, time=run.time;
 if(r){
   const preLevel=p.level, prePending=p.pendingTraining.length;
   const payout=finishExpedition(p,id,r);
   if(onSettlement){
     const replay=finishExpedition(p,id,r);
     onSettlement({preLevel,prePending,combatXp:p.activeRun.xp,xp:payout.xp,
       newLevels:payout.levelUps,pending:p.pendingTraining.length,level:p.level,replayApplied:replay.applied});
   }
 }
 return {mode,chapter,seed,difficulty,hunter,initialLevel,won:r?.won??false,rank:r?.rank??null,reason:r?.reason??'timeout',time:num(time),stage:run.stage+1,objective:run.objective.type,damageTaken:num(run.damageTaken),hp:num(run.player.hp),maxHP:run.player.maxHp,kills:run.kills,levelUps:events.choose??run.metrics.levelUps,casts:run.metrics.casts,ultimates:run.metrics.ultimates,dodgeUses:events.dodge||0,healingPickups:run.potionsCollected||0,bossKillSeconds:bossTimes,dps:num((run.metrics.totalDamage||0)/Math.max(.01,time)),nextChapter:r?.nextChapter??null};
}
function fixture(hunter,chapter,style){
 const p=createSave().profiles[hunter];p.cleared=chapter-1;
 p.level=Math.max(1,recommendedForChapter(chapter)+(style.levelOffset||0));
 const gear=(style.outfit==='optimized'?['demon','guard','swift','ember','relic']:style.outfit==='average'?['fang','guard']:[]);
 for(const [n,id] of gear.entries()){
  const item=GEAR[id];assert(item,'Unknown gear fixture: '+id);
  const uid='gear-'+n;p.inventory.push({uid,id,plus:style.outfit==='optimized'?3:0});p.gear[item.slot]=uid;
 }
 if(style.outfit==='optimized')for(const id of Object.values(p.loadout).flat())p.skillLevels[id]=3;
 return p;
}
function summary(rows){
 const average=(key,subset=rows)=>subset.length?num(subset.reduce((a,r)=>a+r[key],0)/subset.length):null;
 const wins=rows.filter(r=>r.won);
 return {n:rows.length,winRate:num(100*wins.length/rows.length),wins:wins.length,deaths:rows.filter(r=>r.reason==='사망').length,timeouts:rows.filter(r=>r.reason==='timeout').length,meanClearSeconds:average('time',wins),meanSeconds:average('time'),meanDamage:average('damageTaken'),meanHP:average('hp'),meanKills:average('kills'),meanHealingPickups:average('healingPickups'),meanLevelUps:average('levelUps'),meanUltimates:average('ultimates'),meanDps:average('dps')};
}
async function assessBalance(){
 const rows=[];const groups={};
 for(const difficulty of ['EASY','NORMAL','HARD','HELL']){
  for(const [name,style] of Object.entries(strategies)){
   const samples=SEEDS.map((seed,variant)=>exercise({profile:fixture('jinwoo',2,style),chapter:2,seed,difficulty,style,variant}));
   groups[difficulty+'-'+name]=summary(samples);rows.push(...samples.map(r=>({...r,strategy:name})));
  }
 }
 const data={method:'Deterministic production AdventureRun simulations at 30 input samples/sec, fixed internal physics. Same six seeds and objectives for each condition. Jinwoo story chapter 2, chapter recommendation, starter skills and starter weapon unless specified. Automatic stays still; movement also navigates objectives; dodge adds evade; QWE adds Q/W/E and limited healing; ultimate also casts R at a boss or a crowd. Average uses two rare items; optimized uses 5 items, +3 equipment and level-3 starter skills; below/above change level −5/+10 on average equipment. These are test save fixtures with production attributes/items and no invulnerability; human first-attempt rates and FPS are not estimated from the simulation.',references:{seeds:SEEDS,targets:{EASY:[90,100],NORMAL:[65,85],HARD:[35,55],HELL:[10,25]},independentRenderMeasurements:'rebirth-render.json'},executedAt:new Date().toISOString(),groups,rows};
 await writeFile(out('balance'),JSON.stringify(data,null,2)+'\n');
 console.log('balance',Object.fromEntries(Object.keys(data.references.targets).map(d=>[d,groups[d+'-average'].winRate])));
}
function maintainHunter(p){
 const actions={};
 const perform=(action,args)=>{const r=applyCommand(p,action,args);if(r.ok)actions[action]=(actions[action]||0)+1;return r.ok;};
 for(const key of ['first','champion','veteran'])perform('quest',{id:key});
 for(const key of ['guard','swift','ember','relic','fang'])if(!p.inventory.some(i=>GEAR[i.id].slot===GEAR[key].slot&&GEAR[i.id].grade>=1))perform('buy',{id:key});
 for(const slot of ['weapon','armor','ring','necklace','rune']){
  const items=p.inventory.filter(i=>GEAR[i.id].slot===slot && (!GEAR[i.id].hunter||GEAR[i.id].hunter===p.hunter));
  const best=items.sort((x,y)=>GEAR[y.id].grade-GEAR[x.id].grade||y.plus-x.plus)[0];
  if(best&&p.gear[slot]!==best.uid)perform('equipGear',{id:best.uid});
 }
 const attributes=[p.hunter==='jongin'?'intellect':'strength','vitality','sense','agility'];
 let i=0;
 while(p.points>0&&i<200){if(!perform('stat',{id:attributes[i++%attributes.length]}))break;}
 for(const node of TALENTS[p.hunter]){
  for(let j=0;j<node.max;j++)if(!perform('talent',{id:node.id}))break;
 }
 for(const id of [p.hunter+'_auto2','passive_power',p.hunter+'_w1',p.hunter+'_q1',p.hunter+'_auto1']){
  perform('trainSkill',{id});perform('equipSkill',{id});
 }
 return actions;
}
async function assessCampaign(difficulty='EASY',equipped=false){
 const campaigns={};let cleared=0;
 for(const [hunter,chapters] of Object.entries(CHAPTERS)){
  const p=createSave().profiles[hunter],attempts=[],maintenance=[],trials=[];
  for(const c of chapters){
   let won=false;
   if(equipped){
    maintenance.push({chapter:c.number,actions:maintainHunter(p)});
    const trial=hubModel(p).sections.promotion.flatMap(row=>row.actions||[]).find(a=>a.action==='startTrial'&&!a.disabled);
    if(trial)trials.push(exercise({profile:p,chapter:0,mode:'trial',trialTier:trial.args.tier,seed:79,difficulty,style:strategies.ultimate,limit:900}));
   }
   for(const [variant,seed] of SEEDS.entries()){
    const r=exercise({profile:p,chapter:c.number,difficulty,style:strategies.ultimate,seed,variant,limit:360});
    attempts.push(r);if(!r.won)continue;
    assert.equal(r.nextChapter,c.number<chapters.length?c.number+1:null);assert.equal(p.cleared,c.number);
    cleared++;won=true;break;
   }
   if(!won)break;
  }
  campaigns[hunter]={cleared:p.cleared,total:chapters.length,finalLevel:p.level,attempts,...(equipped?{tier:p.promotion.tier,maintenance,trials}:{})};
  console.log('campaign',hunter,p.cleared,chapters.length,attempts.length);
 }
 const data={difficulty,equipmentPolicy:equipped?'Spend earned resources at headquarters to equip dropped or shop items, allocate earned stat/talent points, train skills and enter unlocked trials.':'No between-chapter spending or equipment changes.',method:'Continuous per-hunter campaign from a new profile on the specified single difficulty, using ordinary actions, production XP collection, reward selection, settlement and chapter unlocks. At most six fixed seeds per chapter. Failures and retry XP are retained. A blocked chapter stops that hunter route.',status:cleared===43?'pass':'partial',cleared,total:43,executedAt:new Date().toISOString(),campaigns};
 await writeFile(out(equipped?'campaign-equipped':difficulty==='EASY'?'campaign':'campaign-'+difficulty.toLowerCase()),JSON.stringify(data,null,2)+'\n');
}
async function pairedPrologue(){
 const seeds=[37,43,79,113,173,229,311,433,577,701], before=[],after=[];
 for(const [variant,seed] of seeds.entries()) {
   for(const [value,rows] of [[1,before],[1.2,after]]) {
     const p=createSave().profiles.jinwoo;
     rows.push(exercise({profile:p,chapter:1,seed,difficulty:'NORMAL',style:strategies.qwe,variant,bossDamage:value}));
   }
 }
 const median=xs=>{const a=xs.slice().sort((a,b)=>a-b);return num((a[4]+a[5])/2);};
 const block=rows=>({...summary(rows),medianDamage:median(rows.map(r=>r.damageTaken)),rows});
 const data={executedAt:new Date().toISOString(),method:'Same new Jinwoo profile, NORMAL chapter 1, 10 paired seeds, 30 action samples/sec, same independent pilot and variant per pair. Only boss damage scalar changed within the production constructor. No skill, equipment, difficulty or enemy HP adjustments.',parameter:'Jinwoo chapter 1 boss damage scalar',values:[1,1.2],before:block(before),after:block(after)};
 await writeFile(out('paired-prologue'),JSON.stringify(data,null,2)+'\n');
 console.log('paired prologue',data.before.wins,data.after.wins,data.before.meanDamage,data.after.meanDamage,data.before.medianDamage,data.after.medianDamage);
}
export {exercise,strategies};
const target=fileURLToPath(import.meta.url)===process.argv[1]?(process.argv[2]||'all'):'';
async function assessReplayModes(){
 const scenarios=GATES.filter(g=>g.id!=='story').map(g=>({hunter:'jinwoo',mode:g.id,level:g.recommendedLevel}));
 for(const hunter of ['haein','jongin','yoonho'])scenarios.push({hunter,mode:'trial',level:20});
 const runs=[];
 for(const sc of scenarios){
   const p=createSave().profiles[sc.hunter];p.level=sc.level;
   const sample=exercise({profile:p,chapter:0,seed:79,difficulty:'NORMAL',mode:sc.mode,style:strategies.ultimate,limit:1300,endlessWithdraw:61});
   console.log('mode',sc.mode,sc.hunter,sample.reason,sample.stage,sample.time);
   runs.push(sample);
 }
 await writeFile(out('gates'),JSON.stringify({method:'Independent gate smoke runs with a standard recommended-level profile and starter equipment. Start with the same seed on NORMAL, use the real actions and track wins, defeats and timeouts. Withdraw requested after 61s in endless mode. Trials are exercised for every hunter. One run per gate distinguishes an observed attempt from a statistical estimate.',time:new Date().toISOString(),runs},null,2)+'\n');
}
if(target==='early-growth'){
 const rows=[];
 for(const hunter of Object.keys(CHAPTERS))for(const seed of [37,79,173]){
   const p=createSave().profiles[hunter];
   for(let chapter=1;chapter<=3;chapter++){
     let settlement;
     const sample=exercise({profile:p,chapter,seed,difficulty:'NORMAL',style:strategies.ultimate,
       limit:360,onSettlement:detail=>settlement=detail});
     if(settlement){
       assert.equal(settlement.pending-settlement.prePending,settlement.newLevels);
       assert.equal(settlement.replayApplied,false);
     }
     rows.push({hunter,seed,chapter,won:sample.won,reason:sample.reason,time:sample.time,
       damageTaken:sample.damageTaken,kills:sample.kills,entryLevel:sample.initialLevel,settlement});
     if(!sample.won)break;
   }
 }
 await writeFile(out('early-growth'),JSON.stringify({method:'Three independent fresh NORMAL profiles per hunter (seeds 37, 79, 173), three sequential chapters. Same pilot, 30 input samples/s, base equipment and no between-stage spending. Battle choices taken and settlement choices deferred. Repeat settlement called once per mission to verify idempotence. A failed chapter stops its trajectory.',rows},null,2)+'\n');
 console.log('Early stages:',rows.length,'runs,',rows.filter(r=>r.won).length,'clears');
}
if(target==='all'||target==='gates')await assessReplayModes();
if(target==='all'||target==='paired')await pairedPrologue();
if(target==='all'||target==='balance')await assessBalance();
if(target==='all'||target==='campaign')await assessCampaign();

if(target==='all'||target==='normal-campaign')await assessCampaign('NORMAL');
function frameRateTrial(rate){
 const p=createSave().profiles.jinwoo;
 const run=new AdventureRun({hunter:'jinwoo',chapter:1,mode:'story',seed:43,difficultyId:'NORMAL',profile:battleProfile(p)});
 for(let tenth=0;tenth<50;tenth++){
   if(tenth===3||tenth===34)run.action('dodge');
   if(tenth===5)run.action('q');
   if(tenth===16)run.action('w');
   const directions=[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
   const move=directions[Math.floor(tenth/10)%4];
   for(let frame=0;frame<rate/10;frame++)run.step(1/rate,move);
 }
 return {rate,time:num(run.time),hp:num(run.player.hp),position:[num(run.player.x),num(run.player.y)],resource:num(run.player.resource),cooldowns:run.skillSlots.map(s=>num(s.remaining)),kills:run.kills,enemies:run.enemies.length,status:run.status};
}
if(target==='all'||target==='frame-invariance'){
 const rows=[30,60,120].map(frameRateTrial);
 const compared=rows.map(({rate,...rest})=>rest);
 assert.deepEqual(compared[0],compared[1]);assert.deepEqual(compared[1],compared[2]);
 await writeFile(out('framerate'),JSON.stringify({method:'Same seed and timestamps for right/down/left/up movement, Q, W and dash; vary engine step input frequency between 30, 60 and 120 Hz for 5 real simulation seconds. Identical fixed-step outcomes at two decimals.',status:'pass',rows},null,2)+'\n');
 console.log('frame-invariance pass');
}

if(target==='all'||target==='equipped-campaign')await assessCampaign('NORMAL',true);
if(target==='all'||target==='defend'){
 const data=[];
 for(const mode of ['red','jeju'])for(const [variant,seed] of SEEDS.entries()){
   const gate=GATES.find(g=>g.id===mode),pr=createSave().profiles.jinwoo;pr.level=gate.recommendedLevel;
   data.push(exercise({profile:pr,chapter:0,seed,difficulty:'NORMAL',mode,style:strategies.ultimate,variant,limit:1300}));
 }
 await writeFile(out('defend'),JSON.stringify({method:'Two long protection modes, same six seeds; fixed chapter-recommended level and starter gear only. The pilot prioritizes the nearest enemy to the defense objective. No added healing, armor or stat bonuses.',data},null,2)+'\n');
 console.log('defend:',data.map(r=>[r.mode,r.reason,r.stage,r.time]));
}
if(target==='all'||target==='defend-prepared'){
 const data=[],p=createSave().profiles.jinwoo, snapshots={};
 for(const c of CHAPTERS.jinwoo){
   maintainHunter(p);
   const trial=hubModel(p).sections.promotion.flatMap(section=>section.actions||[]).find(a=>a.action==='startTrial'&&!a.disabled);
   if(trial)exercise({profile:p,chapter:0,mode:'trial',trialTier:trial.args.tier,seed:79,difficulty:'NORMAL',style:strategies.ultimate,limit:900});
   for(const mode of ['red','jeju']){
     if(!snapshots[mode]&&p.level>=GATES.find(g=>g.id===mode).recommendedLevel)snapshots[mode]=structuredClone(p);
   }
   if(snapshots.red&&snapshots.jeju)break;
   for(const [variant,seed] of SEEDS.entries()){
     const r=exercise({profile:p,chapter:c.number,seed,difficulty:'NORMAL',style:strategies.ultimate,variant,limit:360});
     if(r.won)break;
   }
 }
 for(const mode of ['red','jeju']) {
  const earned=snapshots[mode];assert(earned,'Missing a normally earned, level-eligible profile for '+mode);
  for(const [variant,seed] of SEEDS.entries()){
   data.push(exercise({profile:structuredClone(earned),chapter:0,mode,seed,difficulty:'NORMAL',style:strategies.ultimate,variant,limit:1400}));
  }
 }
 const gear=Object.fromEntries(Object.entries(snapshots).map(([k,p])=>[k,{level:p.level,cleared:p.cleared,tier:p.promotion.tier,gear:p.gear,stats:p.attributes}]));
 await writeFile(out('defend-prepared'),JSON.stringify({method:'Use snapshots actually earned by the Jinwoo NORMAL campaign pilot at the first chapter lobby meeting each raid recommendation. Learned skills, equipment, points and all movement/skill actions use the production rules. For each saved build replay 6 fixed gate seeds with no gameplay exceptions.',gear,data},null,2)+'\n');
 console.log('prepared defend:',data.map(r=>[r.mode,r.reason,r.stage,r.time]));
}
if(target==='awakening'){
 const rows=[];
 for(const hunter of Object.keys(CHAPTERS)){
  const p=createSave().profiles[hunter],trials=[],story=[],farm=[];
  let trialAttempts=0;
  function tryTrial(){
   const node=hubModel(p).sections.promotion.flatMap(s=>s.actions||[]).find(a=>a.action==='startTrial'&&!a.disabled);
   if(!node)return;
   const tier=node.args.tier, seed=SEEDS[trialAttempts++%SEEDS.length];
   const before={level:p.level,xp:p.xp,knownSkills:Object.keys(p.skillLevels).length,ownedItems:p.inventory.length};
   const r=exercise({profile:p,chapter:0,mode:'trial',trialTier:tier,seed,difficulty:'NORMAL',style:strategies.ultimate,limit:900});
   const after={level:p.level,xp:p.xp,knownSkills:Object.keys(p.skillLevels).length,ownedItems:p.inventory.length};
   assert(after.level>=before.level&&after.knownSkills>=before.knownSkills&&after.ownedItems>=before.ownedItems);
   trials.push({tier,won:r.won,reason:r.reason,before,after,tierAfter:p.promotion.tier,seconds:r.time});
  }
  for(const c of CHAPTERS[hunter]){
   maintainHunter(p);tryTrial();
   for(const [variant,seed] of SEEDS.entries()){
    const r=exercise({profile:p,chapter:c.number,seed,difficulty:'NORMAL',style:strategies.ultimate,variant,limit:360});story.push({chapter:c.number,won:r.won});if(r.won)break;
   }
   if(p.cleared<c.number)break;
  }
  for(let n=0;n<120&&p.promotion.tier<4;n++){
   maintainHunter(p);tryTrial();if(p.promotion.tier===4)break;
   const before=p.level,seed=SEEDS[n%SEEDS.length];
   const r=exercise({profile:p,chapter:0,mode:'gate-e',seed,difficulty:'NORMAL',style:strategies.ultimate,variant:n%6,limit:900});
   farm.push({won:r.won,kills:r.kills,seconds:r.time,levelFrom:before,levelTo:p.level});
  }
  rows.push({hunter,storyCleared:p.cleared,finalLevel:p.level,finalTier:p.promotion.tier,story,farm,trials});
  await writeFile(out('awakening'),JSON.stringify({method:'No save fixtures. Each hunter starts level 1 on NORMAL with economy, XP, training and gear acquired by ordinary game actions. Completes story, then repeatedly runs E-grade gates until eligible for the four hunter trials. Rewards and progression only through production settlement.',rows},null,2)+'\n');
  console.log('awakening',hunter,p.level,p.promotion.tier,'farm runs',farm.length);
 }
}
