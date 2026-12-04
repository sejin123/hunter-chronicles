import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {AdventureRun} from '../dist/adventure-run.js';
import {Run} from '../dist/engine.js';
import {CHAPTERS} from '../dist/data.js';
import {buildEncounter, GATES, FIELD_REINFORCEMENTS} from '../dist/gates.js';
import {createSave, beginExpedition, finishExpedition, battleProfile, applyCommand, trainingOffers} from '../dist/progression.js';
import {exercise,strategies} from './rebirth-qa.mjs';
import {resolveWarning} from '../dist/enemy-tactics.js';

const report={method:'Fixed-step production engine; optional cache routes use normal movement, QWER, dodge, potion, level-up and interaction inputs from a fresh hunter. Focused assertions separately isolate exact mission and damage conditions.',routes:[]};
for(const [hunter,chapters] of Object.entries(CHAPTERS))for(const chapter of chapters){
  const encounter=buildEncounter({mode:'story',hunter,chapter:chapter.number});
  assert.deepEqual(encounter.stages,chapter.stages);
  assert.equal(encounter.objective,chapter.objective);
}
for(const gate of GATES)for(const field of ['purpose','finish','rewards','repeat','storyLink'])assert(gate[field]);
const intro=new Run({hunter:'jinwoo',chapter:1,seed:37});
assert.equal(intro.objective.type,'survive');
assert(intro.enemies.some(e=>e.invincible&&e.boss));
assert.equal(intro.objective.target,62);
intro.stageTime=62;intro.updateObjective(0);
assert.equal(intro.objective.type,'interact');
assert(!intro.interactionHint());
Object.assign(intro.player,{x:intro.objective.x,y:intro.objective.y});
assert.match(intro.interactionHint(),/시스템 제안/);
assert(intro.action('interact'));
assert(intro.result.won);
assert(!intro.action('interact'));
const trainee=new AdventureRun({hunter:'haein',mode:'story',chapter:1,seed:12,profile:battleProfile(createSave().profiles.haein)});
trainee.stageKills=10;
assert(trainee.action('q'));trainee.updateObjective(0);
assert.equal(trainee.status,'running','Q does not satisfy E-slot training');
assert(trainee.action('e'));trainee.updateObjective(0);
assert(trainee.result.won);
const optional=new Run({hunter:'haein',mode:'free',seed:79});
Object.assign(optional.player,{x:optional.exploration.x,y:optional.exploration.y});
assert.match(optional.interactionHint(),/봉인/);
assert(optional.action('interact'));
assert(!optional.action('interact'));
const guard=optional.enemies.find(e=>e.id===optional.exploration.guardId);
Object.assign(optional.player,{x:optional.objective.x,y:optional.objective.y});
assert(optional.action('interact'));
assert(optional.enemies.includes(guard),'Guardian survives a required stage transition');
assert.equal(optional.exploration.state,'fighting');
optional.damageEnemy(guard,guard.maxHp*3);
assert.equal(optional.exploration.state,'ready');
Object.assign(optional.player,{x:optional.exploration.x,y:optional.exploration.y});
assert(optional.action('interact'));
assert(!optional.action('interact'));
optional.end(false,'사망');
assert.equal(optional.result.exploration.materialBonus,0,'A failed extraction pays no bonus');

const mixed=new Run({mode:'gate-e',difficultyId:'HELL',seed:80});
const alerts=[];mixed.onEvent=e=>alerts.push(e);
mixed.time=FIELD_REINFORCEMENTS.HELL.first-3;
mixed.updateFieldReinforcements();
assert.equal(alerts.at(-1).type,'reinforcement');
assert.equal(mixed.enemies.length,0);
mixed.time+=2.99;mixed.updateFieldReinforcements();
assert.equal(mixed.enemies.length,0);
mixed.time+=.02;mixed.updateFieldReinforcements();
assert.deepEqual(mixed.enemies.map(e=>e.kind),FIELD_REINFORCEMENTS.HELL.enemies);

const last=new Run({mode:'gate-e'});
const wolf=last.spawnEnemy('wolf',{x:140,y:160});
last.player.hp=5;
resolveWarning(last,wolf,{shape:'strip',angle:0,length:115,x:140,y:160,attacker:'wolf',label:'돌진 예고',action:'dash',damage:12},true,false);
last.step(1/60);
assert.equal(last.result.recentDamage.at(-1).damage,5,'Reports actual HP lost');
assert.match(last.result.feedback,/돌진 예고/);
assert.match(last.result.feedback,/옆으로/);
assert.match(last.result.feedback,/포션/);
assert.match(last.result.rankExplanation,/미산정/);

// Drive the same public engine inputs for both the short pump room and a full ranked gate.
function playField(hunter,mode,difficulty,claim,p=createSave().profiles[hunter],referencePacing=false){
  const seed=79,entryLevel=p.level,entryChapters=p.cleared;
  const armor=p.inventory.find(item=>item.uid===p.gear.armor)?.id||null;
  const id=beginExpedition(p,{mode,difficulty});
  const run=new AdventureRun({hunter,mode,difficultyId:difficulty,seed,profile:battleProfile(p)});
  // The control uses the original normal-field pacing on an otherwise identical run.
  if(referencePacing)run.entryField=false;
  const stages=[];
  let orbit=1,escrowBefore;
  for(let i=0;i<60*600&&!run.result;i++){
    if(run.status==='choosing'){
      const score=x=>x.evolved?15:x.id==='passive_regen'?12:x.id==='passive_power'?9:run.activeAutos.includes(x.id)?8:x.id===run.loadout.q?6:1;
      const best=[...run.choices].sort((a,b)=>score(b)-score(a))[0];
      run.choose(run.choices.indexOf(best));continue;
    }
    const chest=run.exploration,g=run.objective,player=run.player;
    if(stages.at(-1)?.stage!==run.stage+1)stages.push({stage:run.stage+1,type:g.type,time:Math.round(run.time)});
    const distance=e=>Math.hypot(e.x-player.x,e.y-player.y);
    const live=run.enemies.filter(e=>!e.invincible);
    const nearest=live.reduce((a,b)=>!a||distance(b)<distance(a)?b:a,null);
    const guard=live.find(e=>e.id===chest.guardId);
    let target=['interact','checkpoint'].includes(g.type)?g:live.find(e=>e.boss)||nearest;
    if(claim&&['offered','ready'].includes(chest.state))target=chest;
    if(claim&&chest.state==='fighting'&&guard)target=guard;
    let x=Math.cos(i/65),y=Math.sin(i/65);
    if(target){
      const d=distance(target)||1;
      x=(target.x-player.x)/d;y=(target.y-player.y)/d;
      if(target!==chest&&target!==g){
        if(d<65&&nearest&&distance(nearest)<65){x*=-1;y*=-1;}
        else if(d<player.range*.82){[x,y]=[y*orbit,-x*orbit];}
        if((player.x<75&&x<0)||(player.x>885&&x>0)||(player.y<60&&y<0)||(player.y>480&&y>0)){
          orbit*=-1;x=(480-player.x)/150;y=(270-player.y)/150;
        }
      }else if(run.interactionHint()&&d<target.r+20)run.action('interact');
    }
    if(i%5===0 && run.status==='running'){
      if(player.hp<player.maxHp*.66)run.action('potion');
      if(run.telegraphs.some(w=>w.remaining<.10))run.action('dodge');
      if(nearest)for(const key of ['r','e','q','w'])run.action(key);
    }
    run.step(1/60,{x,y});
    if(chest.state==='claimed')escrowBefore=p.materials;
  }
  assert(run.result?.status,hunter+' '+mode+' must reach a terminal state');
  const won=run.result.won;
  if(mode==='free')assert(won,hunter+' optional='+claim);
  const claimed=run.exploration.state==='claimed';
  if(claimed)assert.equal(escrowBefore,0);
  const settled=finishExpedition(p,id,run.result);
  assert.equal(settled.explorationMaterials,claim&&claimed&&won?3:0);
  const earned=p.materials;
  assert(!finishExpedition(p,id,run.result).applied);
  assert.equal(p.materials,earned);
  return {hunter,mode,difficulty,seed,entryLevel,entryChapters,armor,cache:run.exploration.state,won,time:run.result.time,kills:run.kills,
    rank:run.result.rank,materialBonus:settled.explorationMaterials,...(mode==='free'?{}:{stages,reason:run.result.reason,lastDamage:run.result.recentDamage.at(-1)||null})};
}
for(const hunter of Object.keys(CHAPTERS)){
  report.routes.push(playField(hunter,'free','EASY',false),playField(hunter,'free','EASY',true));
}
report.ranked=Object.keys(CHAPTERS).flatMap(hunter=>['EASY','NORMAL'].map(difficulty=>playField(hunter,'gate-e',difficulty,true)));
const baseline={method:'Each matched control replays the same hunter, save and seed with only the entry-field wave pacing switched to the prior regular gate policy.',onramp:[]};
report.onramp=[];
function comparePrepared(trainee){
  const h=trainee.hunter;
  baseline.onramp.push(playField(h,'gate-e','NORMAL',false,structuredClone(trainee),true));
  report.onramp.push(playField(h,'gate-e','NORMAL',false,structuredClone(trainee)));
}
for(const hunter of Object.keys(CHAPTERS)){
  const trainee=createSave().profiles[hunter];
  comparePrepared(trainee);
  for(let chapter=1;chapter<=3;chapter++){
    for(const [variant,seed] of [79,37,173,311].entries()){
      if(exercise({profile:trainee,chapter,seed,variant,difficulty:'NORMAL',style:strategies.ultimate,limit:360}).won)break;
    }
    assert.equal(trainee.cleared,chapter,hunter+' could not prepare at chapter '+chapter);
    while(trainee.pendingTraining.length){
      const choices=trainingOffers(trainee);
      const pick=choices.find(c=>Object.values(trainee.loadout).flat().includes(c.args.id))||choices[0];
      assert(applyCommand(trainee,'claimTraining',pick.args).ok);
    }
    if(!trainee.gear.armor){
      if(!trainee.inventory.some(item=>item.id==='leather'))assert(applyCommand(trainee,'buy',{id:'leather'}).ok);
      const leather=trainee.inventory.find(item=>item.id==='leather');
      assert(applyCommand(trainee,'equipGear',{id:leather.uid}).ok);
    }
    if(chapter===1||chapter===3)comparePrepared(trainee);
  }
}
const wins=(rows,chapter)=>rows.filter(r=>r.entryChapters===chapter&&r.won).length;
report.entryComparison={
  method:'NORMAL gate E, same seed, same four hunters, optional challenge bypassed, one deterministic pilot. Log rows for all wins and losses. Each prepared hunter completed actual story chapters and purchased/equipped starter leather armour from earned gold. Rewards claimed through the production command.',
  scopedAdjustment:'EASY/NORMAL gate E only; at most 3 enemies per wave, 24% more time between waves, field crowd cap 12 growing to 28; all other ranks retain prior scaling.',
  groups:[0,1,3].map(clears=>({storyClears:clears,before:wins(baseline.onramp,clears),after:wins(report.onramp,clears),runs:4}))
};
report.checks=['43 chapter stage descriptions match handbook','statue survival then altar confirmation','Haein Q rejected / E accepted','guardian persists across stages','duplicate interaction and settlement rejected','loss cancels cache payout','three-second Hell reinforcements','fatal damage provenance and remaining potions'];
if(process.argv.includes('--record')){
  for(const [filename,data] of [['rebirth-missions',report],['rebirth-field-before',baseline]]){
    await writeFile(new URL('../dist/evidence/'+filename+'.json',import.meta.url),JSON.stringify(data,null,2)+'\n');
  }
}
console.log(JSON.stringify(report));
