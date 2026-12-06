import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describeSkill } from '../dist/skills.js';
import {
  SAVE_KEY, BACKUP_KEY, LEGACY_KEY, createSave, readSave, writeSave, beginExpedition,
  awardBattleXp, finishExpedition, applyCommand, hubModel, combatStats, battleProfile, xpNeeded, rememberTrainingChoices, trainingOffers
} from '../dist/progression.js';

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key,value) { this.values.set(key,String(value)); }
}
const won = { won:true, rank:'A', damageTaken:30, time:65, kills:12, bosses:1, elites:4, seed:12 };
const lose = { won:false, time:12, kills:2, damageTaken:70 };
function round(p,options,result=won) {
  return finishExpedition(p,beginExpedition(p,options),result);
}
function earnedXp(p,amount) {
  const id=beginExpedition(p,{mode:'story',chapter:1});
  return awardBattleXp(p,id,amount);
}

const store=new MemoryStorage();
const empty=readSave(store);
assert.equal(empty.version,2);
assert.equal(Object.keys(empty.profiles).length,4);
for(const [hunter,p] of Object.entries(empty.profiles)){
  const model=hubModel(p);
  assert.equal(model.sections.skills.length,hunter==='jinwoo'?42:41);
  assert.equal(model.sections.skills.some(c=>c.id==='passive_command'),hunter==='jinwoo');
  assert.equal(model.sections.equipment.length,1);
  assert.equal(model.sections.talents.length,6);
  assert.equal(model.sections.promotion[0].actions[0].disabled,true);
  assert.equal(p.level,1);
  assert.equal(p.hunter,hunter);
  assert.ok(Number.isFinite(model.status.power));
  assert.equal(model.sections.shadows.length,hunter==='jinwoo'?12:0);
  for(const section of Object.values(model.sections))for(const card of section){
    assert.ok(card.id&&card.title);
    if(card.icon)assert.ok(existsSync(new URL('../dist/'+card.icon,import.meta.url)),card.icon);
  }
}
assert.equal(writeSave(empty,store),true);

const original={version:1,lastHunter:'jinwoo',profiles:{jinwoo:{level:7,cleared:6,equipped:'tank',stats:{attack:12,vitality:15},points:3},haein:{level:3,cleared:2}}};
const classic=new MemoryStorage();
classic.setItem(LEGACY_KEY,JSON.stringify(original));
const migrated=readSave(classic);
const legacyHunter=migrated.profiles.jinwoo;
assert.equal(legacyHunter.level,7);
assert.equal(legacyHunter.cleared,6);
assert.equal(legacyHunter.equipped,'tank');
assert.equal(legacyHunter.stats.attack,12);
assert.ok(legacyHunter.shadows.includes('iron'));
assert.equal(legacyHunter.jobChange,true);
assert.equal(migrated.profiles.haein.level,3);
assert.equal(writeSave(migrated,classic),true);
assert.deepEqual(JSON.parse(classic.getItem(LEGACY_KEY)),original);
classic.setItem(SAVE_KEY,'{partial');
assert.equal(readSave(classic).profiles.jinwoo.level,7);
classic.setItem(SAVE_KEY,JSON.stringify({version:2,lastHunter:'jongin',profiles:{jinwoo:[]}}));
assert.equal(readSave(classic).lastHunter,'jinwoo');
assert.equal(readSave(classic).profiles.jinwoo.level,7);
classic.setItem(BACKUP_KEY,'[]');
assert.equal(readSave(classic).profiles.jinwoo.level,7);
classic.setItem(LEGACY_KEY,'{}');
assert.equal(readSave(classic).profiles.jinwoo.level,1);

const p=empty.profiles.jinwoo;
const id=beginExpedition(p,{mode:'story',chapter:1,difficulty:'HARD'});
const firstLevel=xpNeeded(1);
assert.equal(awardBattleXp(p,id,firstLevel+5).levelUps,1);
assert.equal(p.xp,5);
assert.ok(p.points>=2&&p.talentPoints>=1);
assert.ok(applyCommand(p,'stat',{id:'strength'}).ok);
assert.ok(applyCommand(p,'talent',{id:'branch0a'}).ok);
assert.equal(applyCommand(p,'talent',{id:'branch0b'}).ok,false);
const q=p.loadout.q;
assert.ok(applyCommand(p,'skillReward',{id:q,level:2}).ok);
assert.equal(applyCommand(p,'skillReward',{id:q,level:2}).ok,false);
const settled=finishExpedition(p,id,won);
assert.equal(settled.first,true);
assert.ok(settled.loot.length>0&&settled.gold>0);
const after=structuredClone(p);
assert.equal(finishExpedition(p,id,won).applied,false);
assert.equal(awardBattleXp(p,id,100).xp,0);
assert.equal(applyCommand(p,'skillReward',{id:q,level:3}).ok,false);
assert.deepEqual(p,after);
assert.equal(p.cleared,1);
assert.equal(p.records['story:1:HARD'].rank,'A');
assert.equal(round(p,{mode:'story',chapter:1,difficulty:'HARD'},{...won,rank:'S',damageTaken:4}).first,false);
assert.equal(p.records['story:1:HARD'].rank,'S');
assert.equal(p.records['story:1:HARD'].damage,4);
assert.ok(applyCommand(p,'quest',{id:'daily'}).ok);
assert.equal(applyCommand(p,'quest',{id:'daily'}).ok,false);
const xpBefore=p.xp;
const gate=beginExpedition(p,{mode:'endless',difficulty:'EASY'});
assert.equal(awardBattleXp(p,gate,9999).xp,0);
assert.equal(applyCommand(p,'skillReward',{id:q,level:3}).ok,false);
assert.equal(p.xp,xpBefore);
assert.ok(finishExpedition(p,gate,lose).applied);
assert.equal(p.skillLevels[q],2);
assert.equal(p.records['endless:endless:EASY'].survival,12);
assert.equal(writeSave(empty,store),true);
const reload=readSave(store);
const restored=reload.profiles.jinwoo;
assert.deepEqual(restored.skillLevels,p.skillLevels);
assert.deepEqual(battleProfile(restored).combat,combatStats(p));
assert.equal(restored.records['story:1:HARD'].clears,2);
assert.equal(reload.profiles.haein.level,1);
assert.ok(applyCommand(restored,'buy',{id:'leather'}).ok);
const armor=restored.inventory.at(-1);
const beforeArmor=combatStats(restored);
assert.ok(applyCommand(restored,'equipGear',{id:armor.uid}).ok);
assert.ok(combatStats(restored).hp>beforeArmor.hp);
assert.equal(applyCommand(restored,'sell',{id:armor.uid}).ok,false);
assert.ok(applyCommand(restored,'upgradeGear',{id:armor.uid}).ok);
assert.ok(combatStats(restored).hp>beforeArmor.hp+12);
assert.ok(applyCommand(restored,'removeGear',{id:armor.uid}).ok);
assert.deepEqual(combatStats(restored),beforeArmor);
assert.ok(applyCommand(restored,'dismantle',{id:armor.uid}).ok);
assert.equal(restored.materials,3);
assert.equal(applyCommand(restored,'sell',{id:armor.uid}).ok,false);

const other=reload.profiles.haein;
assert.ok(applyCommand(other,'path',{path:1}).ok);
assert.equal(round(other,{mode:'trial',trialTier:1}).trial,false);
assert.equal(other.promotion.tier,0);
earnedXp(other,10000);
assert.equal(other.points,0);
assert.equal(applyCommand(other,'stat',{id:'strength'}).ok,false);
const saveBeforeTrial={level:other.level,skills:structuredClone(other.skillLevels),inventory:structuredClone(other.inventory)};
assert.equal(round(other,{mode:'trial',trialTier:1},lose).trial,false);
assert.deepEqual(other.skillLevels,saveBeforeTrial.skills);
const specialization=round(other,{mode:'trial',trialTier:1});
assert.equal(specialization.trial,true);
assert.match(specialization.masteryReward,/반격 자세/);
assert.equal(other.promotion.path,1);
assert.match(hubModel(other).status.job,/빛의 검사/);
assert.ok(other.level>=saveBeforeTrial.level);
assert.deepEqual(other.skillLevels,{...saveBeforeTrial.skills,haein_e2:1});
assert.equal(other.loadout.e,'haein_e1');
assert.equal(applyCommand(other,'path',{path:0}).ok,false);
assert.equal(round(other,{mode:'trial',trialTier:1}).trial,false);
assert.deepEqual(other.shadows,[]);
assert.equal(applyCommand(other,'shadowEquip',{id:'igris'}).ok,false);
assert.ok(other.inventory.some(i=>i.uid===saveBeforeTrial.inventory[0].uid));

// Chapter order, the trial and the story extraction must all be satisfied.
const recruit=createSave().profiles.jinwoo;
earnedXp(recruit,10000);
assert.equal(round(recruit,{mode:'trial',trialTier:1}).trial,false);
assert.equal(round(recruit,{mode:'story',chapter:4}).first,false);
for(let c=1;c<=4;c++)assert.ok(round(recruit,{mode:'story',chapter:c}).first);
assert.equal(recruit.jobChange,false);
assert.deepEqual(recruit.shadows,[]);
assert.equal(round(recruit,{mode:'trial',trialTier:1}).trial,true);
assert.ok(recruit.jobChange);
assert.ok(recruit.shadows.includes('igris'));
assert.ok(!recruit.shadows.includes('beru'));
assert.equal(recruit.squad[0],'igris');
assert.ok(applyCommand(recruit,'shadowUpgrade',{id:'igris'}).ok);
assert.equal(recruit.shadowLevels.igris,2);
assert.ok(applyCommand(recruit,'shadowRemove',{id:'igris'}).ok);
const storage2=new MemoryStorage();
const s2=createSave();s2.profiles.jinwoo=recruit;
writeSave(s2,storage2);
assert.deepEqual(readSave(storage2).profiles.jinwoo.squad,[]);
assert.ok(applyCommand(recruit,'shadowEquip',{id:'igris'}).ok);
assert.equal(battleProfile(recruit).formation[0],'igris');

// A valid recipe consumes its one evolution only after both skill levels are met.
const h=createSave().profiles.haein;
earnedXp(h,5000);
for(let level=2;level<=5;level++)assert.ok(applyCommand(h,'skillReward',{id:'haein_w1',level}).ok);
assert.equal(applyCommand(h,'skillReward',{id:'haein_w1',evolved:true}).ok,false);
for(let level=1;level<=2;level++)assert.ok(applyCommand(h,'skillReward',{id:'passive_haste',level}).ok);
assert.ok(applyCommand(h,'skillReward',{id:'haein_w1',evolved:true}).ok);
assert.equal(applyCommand(h,'skillReward',{id:'haein_w1',evolved:true}).ok,false);
assert.equal(describeSkill('haein_w1',5,true,h).name,'무한 검무');
assert.ok(applyCommand(h,'skillReward',{id:'haein_w2',level:1}).ok);
assert.ok(applyCommand(h,'equipSkill',{id:'haein_w2'}).ok);
assert.ok(applyCommand(h,'equipSkill',{id:'haein_w1'}).ok);
assert.equal(h.skillLevels.haein_w1,5);

// Merge different hunters; a stale tab never overwrites the same hunter's newer state.
const cstore=new MemoryStorage();writeSave(createSave(),cstore);
const one=readSave(cstore),two=readSave(cstore);
earnedXp(one.profiles.jinwoo,500);
earnedXp(two.profiles.haein,500);
assert.ok(writeSave(one,cstore));assert.ok(writeSave(two,cstore));
assert.ok(readSave(cstore).profiles.jinwoo.level>1);
assert.ok(readSave(cstore).profiles.haein.level>1);
const stale=readSave(cstore),fresh=readSave(cstore);
earnedXp(fresh.profiles.jinwoo,500);assert.ok(writeSave(fresh,cstore));
earnedXp(stale.profiles.jinwoo,200);
assert.equal(writeSave(stale,cstore),false);
// Restart with the training overlay open. The original three skills remain
// available in the hub, and the old button cannot spend the next level's token.
const ledgerStore=new MemoryStorage();
const ledger=createSave(),learner=ledger.profiles.jinwoo;
const deferredId=beginExpedition(learner,{mode:'story',chapter:1});
const gained=awardBattleXp(learner,deferredId,xpNeeded(1)+xpNeeded(2)+xpNeeded(3));
assert.equal(gained.levelUps,3);
const offered=['jinwoo_q1','jinwoo_e1','passive_power'];
assert.ok(rememberTrainingChoices(learner,deferredId,2,offered.map(id=>({id}))));
assert.ok(writeSave(ledger,ledgerStore));
const reopened=readSave(ledgerStore),hero=reopened.profiles.jinwoo;
assert.deepEqual(hero.pendingTraining.map(t=>t.level),[2,3,4]);
const offers=hubModel(hero).sections.skills[0].actions;
assert.deepEqual(offers.map(a=>a.args.id),offered);
const fromHub=offers[0];
assert.ok(applyCommand(hero,fromHub.action,fromHub.args).ok);
assert.equal(applyCommand(hero,fromHub.action,fromHub.args).ok,false);
assert.equal(applyCommand(hero,'skillReward',{earnedLevel:2,runId:deferredId,id:'jinwoo_e1',level:2}).ok,false);
assert.equal(hero.skillLevels.jinwoo_q1,2);
// Skipping and selecting a temporary fallback both use the same one-time
// consumption command. Rerolling does not consume a reward.
assert.ok(rememberTrainingChoices(hero,deferredId,3,[{id:'passive_critical'}]));
assert.equal(hero.pendingTraining.length,2);
assert.ok(applyCommand(hero,'consumeBattleTraining',{earnedLevel:3,runId:deferredId}).ok);
assert.equal(applyCommand(hero,'consumeBattleTraining',{earnedLevel:3,runId:deferredId}).ok,false);
assert.ok(applyCommand(hero,'consumeBattleTraining',{earnedLevel:4,runId:deferredId}).ok);
assert.equal(hero.pendingTraining.length,0);
const result=finishExpedition(hero,deferredId,won);
assert.ok(result.levelUps>1);
assert.equal(hero.pendingTraining.length,result.levelUps);
assert.equal(finishExpedition(hero,deferredId,won).applied,false);
assert.ok(writeSave(reopened,ledgerStore));
const post=readSave(ledgerStore).profiles.jinwoo;
const newRunId=beginExpedition(post,{mode:'story',chapter:2});
assert.equal(applyCommand(post,'consumeBattleTraining',{runId:newRunId,earnedLevel:post.pendingTraining[0].level}).ok,false);
for(let count=0;count<result.levelUps;count++){
 const card=hubModel(post).sections.quests[0];
 assert.equal(card.id,'unclaimed-training');
 assert.equal(card.actions.length,3);
 assert.ok(applyCommand(post,card.actions[0].action,card.actions[0].args).ok);
}
assert.equal(post.pendingTraining.length,0);
const old=JSON.parse(ledgerStore.getItem(SAVE_KEY));
delete old.profiles.jinwoo.pendingTraining;
ledgerStore.setItem(SAVE_KEY,JSON.stringify(old));
assert.deepEqual(readSave(ledgerStore).profiles.jinwoo.pendingTraining,[]);
console.log('PASS: interrupted choices, payout multi-level claims, skip, fallback, replay, restart and pre-ledger migration.');
console.log('PASS: 4 independent profiles, 120-skill catalogue, migration/recovery, persisted story growth, idempotent settlement, gear, quests, advancement, talents, exclusive army, slots, evolution and cross-tab conflict handling.');

// One-time first-clear acceleration is smaller only in chapter one.
// A clean training clear now introduces three decisions (previously six).
const trainingSave=createSave(),student=trainingSave.profiles.haein;
const lesson=beginExpedition(student,{mode:'story',chapter:1,difficulty:'NORMAL'});
const lessonResult=finishExpedition(student,lesson,{won:true,bosses:0,kills:0});
assert.deepEqual([lessonResult.xp,lessonResult.bonusXp,student.level,student.pendingTraining.length],[138,93,4,3]);
assert.equal(finishExpedition(student,lesson,{won:true}).applied,false);
assert.equal(round(student,{mode:'story',chapter:1,difficulty:'NORMAL'},{won:true,bosses:0,kills:0}).bonusXp,0);
const later=finishExpedition(student,beginExpedition(student,{mode:'story',chapter:2,difficulty:'NORMAL'}),{won:true,bosses:0,kills:0});
assert.equal(later.bonusXp,Math.round(3.6*xpNeeded(10)));

// Claiming a new Q technique can leave the existing selection intact, or equip
// the technique in the same transaction. Old button arguments cannot spend twice.
for(const equip of [false,true]){
 const testSave=createSave(),swordswoman=testSave.profiles.haein;
 swordswoman.level=3;swordswoman.pendingTraining=[{level:3,choices:['haein_q2','haein_q1','passive_power']}];
 const choice=trainingOffers(swordswoman)[0];
 assert.equal(choice.args.id,'haein_q2');
 const args={...choice.args,equip};
 assert.equal(applyCommand(swordswoman,'claimTraining',{...args,hunter:'jinwoo'}).ok,false);
 assert.ok(applyCommand(swordswoman,'claimTraining',args).ok);
 assert.equal(applyCommand(swordswoman,'claimTraining',args).ok,false);
 const storage=new MemoryStorage();writeSave(testSave,storage);
 const reopened=readSave(storage).profiles.haein;
 assert.equal(reopened.skillLevels.haein_q2,1);
 assert.equal(reopened.loadout.q,equip?'haein_q2':'haein_q1');
 assert.equal(reopened.pendingTraining.length,0);
}

const obsolete=createSave(),oldFighter=obsolete.profiles.jongin;
oldFighter.level=21;oldFighter.gold=18;
oldFighter.promotion.tier=1;delete oldFighter.masteryLessons;
oldFighter.skillLevels.jongin_q2=2;
oldFighter.skillLevels.passive_command=3;oldFighter.loadout.passive=['passive_command'];
const obsoleteStore=new MemoryStorage();obsoleteStore.setItem(SAVE_KEY,JSON.stringify(obsolete));
const repaired=readSave(obsoleteStore),mage=repaired.profiles.jongin;
assert.equal(mage.level,21);assert.equal(mage.refundedGold,30+54+78);
assert.equal(mage.gold,18+mage.refundedGold);
assert(!mage.skillLevels.passive_command);assert(!mage.loadout.passive.includes('passive_command'));
assert(writeSave(repaired,obsoleteStore));
assert.equal(readSave(obsoleteStore).profiles.jongin.gold,mage.gold);
assert.equal(mage.masteryLessons,1);assert.equal(mage.skillLevels.jongin_q2,3);
assert.equal(readSave(obsoleteStore).profiles.jongin.skillLevels.jongin_q2,3);

const scout=createSave().profiles.yoonho;
const venture=beginExpedition(scout,{mode:'gate-e',difficulty:'NORMAL'});
const exploration={state:'claimed',materialBonus:3};
const bonus=finishExpedition(scout,venture,{won:true,exploration,seed:3});
assert.equal(bonus.explorationMaterials,3);assert.equal(bonus.materials,3);
assert.equal(finishExpedition(scout,venture,{won:true,exploration}).materials,0);
assert.equal(round(scout,{mode:'free'},{won:false,exploration}).explorationMaterials,0);
assert.equal(round(scout,{mode:'story',chapter:1},{won:true,exploration}).explorationMaterials,0);
console.log('PASS: first-clear XP 138, multi-claim queue, explicit slot choices, army skill reimbursement and optional gate settlement.');
