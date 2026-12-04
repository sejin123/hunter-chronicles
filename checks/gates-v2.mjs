import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Run } from '../dist/engine.js';
import { CHAPTERS } from '../dist/data.js';
import { DIFFICULTIES, GATES, BOSS_TACTICS, buildEncounter } from '../dist/gates.js';
import { ENEMY_ROLES } from '../dist/enemy-tactics.js';

const sample = (options = {}) => new Run({hunter:'jinwoo', mode:'gate-e', seed:37, ...options});
const spriteExists = sprite => existsSync(new URL('../dist/art/'+sprite, import.meta.url));

for (const hunter of Object.keys(CHAPTERS)) {
  for (const gate of GATES) {
    const run = sample({hunter,mode:gate.id});
    assert.equal(run.mode,gate.id);
    assert.equal(run.chapter,gate.id==='story'?1:0);
    assert(spriteExists(run.map),run.map);
    for (const prop of run.props) assert(spriteExists(prop.sprite),prop.sprite);
    for (const step of run.stages) if(step.boss) {
      const boss=run.spawnEnemy(step.boss,{boss:true,category:step.bossCategory});
      assert(spriteExists(boss.sprite),boss.sprite);
    }
  }
}
const first = buildEncounter({mode:'story',hunter:'jinwoo',chapter:1});
assert(first.stages[0].seconds>=60 && first.stages.at(-1).altar);
const gated = sample({mode:'story',chapter:8,profile:{}});
assert(!gated.jobChanged && !gated.shadows.length && !gated.unlockedShadows.size);
const mage = sample({hunter:'jongin',chapter:8,profile:{jobChange:true,shadows:['igris'],squad:['igris']}});
assert(!mage.jobChanged && !mage.shadows.length);
const trained = sample({profile:{jobChange:true,shadows:['igris','tank','iron','beru'],squad:['tank','beru','igris']}});
assert.deepEqual(trained.shadows.map(shadow=>shadow.kind),['tank','beru','igris']);

for (const [id,rules] of Object.entries(DIFFICULTIES)) {
  const base=sample(), run=sample({difficultyId:id});
  const standard=base.spawnEnemy('goblin'), adjusted=run.spawnEnemy('goblin');
  assert(Math.abs(adjusted.hp/standard.hp-rules.hp)<1e-8);
  assert(Math.abs(adjusted.damage/standard.damage-rules.damage)<1e-8);
  const boss = run.spawnEnemy('baruka',{boss:true});
  assert(Math.abs(boss.hp/base.spawnEnemy('baruka',{boss:true}).hp-rules.bossHp)<1e-8);
  const highlyLeveled=sample({difficultyId:id,profile:{level:99}});
  assert.equal(highlyLeveled.spawnEnemy('goblin').hp,adjusted.hp);
}
const crowd=sample();
for(let i=0;i<200;i++)crowd.spawnEnemy('wolf');
assert.equal(crowd.enemies.length,140);
assert(crowd.enemies.every(enemy=>Math.hypot(enemy.x-crowd.player.x,enemy.y-crowd.player.y)>=108));
crowd.separateEnemies();
for (const [id,role] of Object.entries(ENEMY_ROLES)) assert.equal(sample().spawnEnemy(id).role,role);

for (const id of Object.keys(BOSS_TACTICS)) {
  const events=[];
  const run=sample({onEvent:e=>events.push(e)});
  const boss=run.spawnEnemy(id,{boss:true});
  for(const fraction of [.69,.29]){
    run.damageEnemy(boss,boss.hp-boss.maxHp*fraction);
    run.updateEnemies(1/60);
    assert.equal(boss.phase,fraction>.3?2:3);
  }
  assert.deepEqual(events.filter(e=>e.type==='bossPhase').map(e=>e.phase),[2,3]);
  for(let n=0;n<3;n++){boss.cooldown=0;boss.recover=0;boss.warning=0;run.updateEnemies(1/60);}
  assert.equal(new Set(run.telegraphs.map(w=>w.label)).size,3,id);
  assert(run.telegraphs.every(w=>w.remaining>0&&spriteExists(w.sprite)),id);
}
const flask=sample();
flask.player.hp/=2;
assert(flask.action('potion'));
assert.equal(flask.potions,1);
assert.equal(flask.potionsUsed,1);
assert(flask.action('potion'));
assert(!flask.action('potion'));
const survival=sample({mode:'endless'});
assert.equal(survival.action('withdraw'),false);
survival.time=61;
assert(survival.action('withdraw'));
assert(survival.result.won);
assert(!survival.action('withdraw'));
const timeout=sample({mode:'challenge'});
timeout.time=timeout.chapterInfo.deadline-.001;
timeout.step(1/60);
assert.equal(timeout.result.reason,'도전 제한 시간 종료');

console.log('게이트 16종 × 헌터 4인, 주요 보스 9종 × 3단계, 난이도 4종, 140개체 상한, 해금·포션·귀환·도전 제한 검증 통과');

// Validate immutable generation IDs and delayed recycling across fixed-step boundaries.
const recycled=sample();
const old=recycled.spawnEnemy('goblin',{x:170,y:200});
const previousId=old.id;
old.taunt={shadow:{x:1},until:50};
old.adventureBleed={until:50,damage:20};
old.burnStacks=3;
const ally={commandTarget:old};
recycled.shadows.push(ally);
recycled.damageEnemy(old,old.hp+1);
assert.equal(old.hp,0,'A killing hit can still inspect its former target until the next tick');
const immediate=recycled.spawnEnemy('wolf',{x:300,y:220});
assert.notEqual(immediate,old,'A chained cast cannot immediately recycle its own target');
recycled.step(1/60);
assert.equal(ally.commandTarget,null);
const next=recycled.spawnEnemy('ice_elf',{x:310,y:225});
assert.equal(next,old);
assert.notEqual(next.id,previousId);
assert.equal(next.kind,'ice_elf');
assert.equal(next.adventureBleed,undefined);
assert.equal(next.taunt,undefined);
assert.equal(next.burnStacks,undefined);
assert(recycled.enemies.every(e=>e.id!==previousId));

// Stress pool capacity and exercise reuse without changing combat counts or RNG.
const stress=sample(), bursts=200, rounds=12;
for(let i=0;i<rounds;i++){
  for(let j=0;j<140;j++)stress.spawnEnemy('goblin');
  for(const enemy of [...stress.enemies])stress.damageEnemy(enemy,enemy.hp+1);
  for(let j=0;j<bursts;j++){
    stress.addProjectile(stress.player,200,220,'shadow');
    stress.addEffect({shape:'circle',x:200,y:220,r:22},'skill',.12);
  }
  stress.updateEffects(.20);
  stress.step(1/60);
  for(const pool of Object.values(stress.pools))assert(pool.free.length<=pool.limit);
}
assert.equal(stress.kills,140*rounds);
const report=Object.fromEntries(Object.entries(stress.pools).map(([kind,p])=>[kind,{created:p.created,reused:p.reused,maxRetained:p.limit}]));
for(const p of Object.values(report)) assert(p.reused>0);
assert.equal(report.enemies.created,140);
console.log('Pooled record stress',JSON.stringify(report));
