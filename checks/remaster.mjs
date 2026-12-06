import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { AdventureRun } from '../dist/adventure-run.js';
import { Renderer } from '../dist/renderer.js';
import { drawTechniqueInk } from '../dist/technique-ink.js';
import { drawRemasteredImpact, isRemasteredImpact } from '../dist/impact-remaster.js';
import { SKILLS, SKILL_BY_ID } from '../dist/skills.js';
import { SAVE_KEY, applyCommand, battleProfile, createSave, readSave, writeSave } from '../dist/progression.js';

// Keep the approved art-book order independent of the implementation's catalogue.
const expected = {
  jinwoo: [
    '난도|단검 투척|급소 찌르기|그림자 참격|절단선',
    '지배자의 권능|살기|권능 방출|군주의 영역|단검 받아내기',
    '그림자 소환|질주|은신|그림자 교환|그림자 미끼',
    '그림자 군주의 강림|그림자 폭풍|그림자 대군|최후의 일격|왕의 사냥명령',
  ],
  haein: [
    '섬광 참격|빛의 검격|초승달 베기|연속 참격|되짚는 검선',
    '검무|검기 폭발|수호의 검|빛의 영역|검선 봉쇄',
    '빛의 돌진|반격 자세|신속|환영 참격|엇걸음',
    '초월 검무|천검난무|빛의 심판|삼각 검로|낙화 일섬',
  ],
  yoonho: [
    '맹수의 발톱|연속 할퀴기|지면 강타|흡혈 공격|턱밑 올려치기',
    '야수의 포효|강철 피부|사냥 본능|위압|영역 긋기',
    '맹수의 돌진|부분 야수화|분노 분출|야수의 반격|측면 도약',
    '완전 야수화|야수왕의 포효|파괴의 발톱|백호 낙하|핏자국 추격',
  ],
  jongin: [
    '화염구|화염 창|불기둥|불꽃 연쇄|갈래불',
    '화염벽|화염 보호막|화염 지뢰|용암 지대|열기 굴절막',
    '화염 회오리|화염 폭발|마력 충전|염룡의 숨결|잔불 회수',
    '대재앙의 메테오|지옥불|화염룡|소각선|백열 초점',
  ],
};
const slots = ['q','w','e','r'];
const signatureIds = ['jinwoo_q4','haein_e2','yoonho_q3','jongin_r1'];
const report = { catalogue: 0, equippedCasts: 0, skillsWithLiveEffects: 0, cooldownBlocks: 0, artFiles: 0 };
const allIds = new Set();
const uniqueArt = new Set();
const sampledMotifs = new Set();
const sampledImpacts = new Set();

// The simulation provides the actual positions and shapes. Only the Canvas 2D
// sink and already-loaded texture handles are substituted in the Node check.
function sampleArtwork(effect, run) {
  const signature = isRemasteredImpact(effect);
  const seen = signature ? sampledImpacts : sampledMotifs;
  if (seen.has(effect.skillId)) return;
  const operations = [];
  const context = new Proxy({globalAlpha:1}, {
    get: (obj,key) => key in obj ? obj[key] : (...args) => operations.push([key,...args]),
  });
  const renderer = {ctx:context, showParticles:true, quality:1,
    asset:(folder, id) => {assert.equal(folder,'remaster'); assert.equal(id,run.hunter); return {id};}};
  const painted = signature ? drawRemasteredImpact(renderer,effect,.4,false)
    : drawTechniqueInk(context,effect,run,.4);
  if (!painted) return; // Untriggered Cha Hae-In stance is deliberately plain.
  assert(operations.some(([op]) => ['stroke','fill','drawImage'].includes(op)), effect.skillId + ' painted');
  const values = operations.flatMap(([, ...args]) => args.filter(v => typeof v === 'number'));
  assert(values.every(Number.isFinite), effect.skillId + ' finite drawing coordinates');
  seen.add(effect.skillId);
}

function sampleProjectile(shot, run) {
  if (sampledMotifs.has(shot.skillId)) return;
  const ops = [];
  const ctx = new Proxy({globalAlpha:1}, {
    get: (obj,key) => key in obj ? obj[key] : (...args) => {
      ops.push([key,...args]);
      if (key.endsWith('Gradient')) return {addColorStop(){}};
    },
  });
  const renderer = Object.assign(Object.create(Renderer.prototype), {ctx, lastRun:run, quality:1, asset:()=>null});
  renderer.drawProjectile(shot);
  assert(ops.some(([op]) => ['stroke','fill'].includes(op)), shot.skillId + ' visible projectile');
  assert(ops.flatMap(([, ...args]) => args.filter(v => typeof v === 'number')).every(Number.isFinite));
  sampledMotifs.add(shot.skillId);
}

async function webp(relativePath) {
  const bytes = await readFile(new URL('../dist/' + relativePath, import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', relativePath);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', relativePath);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, relativePath + ' complete RIFF payload');
  if (relativePath.startsWith('art/remaster/')) {
    const format = bytes.toString('ascii',12,16);
    const alpha = format === 'VP8L' ? bytes.readUInt32LE(21) & 0x10000000
      : format === 'VP8X' ? bytes[20] & 0x10 : 0;
    assert(alpha, relativePath + ' declared transparency for the combat overlay');
  }
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert(!uniqueArt.has(hash), relativePath + ' duplicated art');
  uniqueArt.add(hash);
  report.artFiles++;
}

// A veteran is a finite starting fixture. Learning, equipping, casting and frame
// updates below all go through the game's public progression/combat entry points.
function veteran(hunter) {
  const p = createSave().profiles[hunter];
  Object.assign(p, {level: 85, cleared: 13, gold: 10000});
  p.promotion.tier = 3;
  if (hunter === 'jinwoo') {
    p.jobChange = true;
    p.shadows = ['igris','iron','tusk','tank','beru'];
    p.squad = ['igris','iron','beru'];
  }
  return p;
}

function equip(profile, id) {
  if (!profile.skillLevels[id]) {
    assert.equal(applyCommand(profile, 'trainSkill', {id}).ok, true, id + ' learn at headquarters');
  }
  assert.equal(applyCommand(profile, 'equipSkill', {id}).ok, true, id + ' equip at headquarters');
}

function scenario(id, withTarget = true) {
  const skill = SKILL_BY_ID[id];
  const profile = veteran(skill.hunter);
  equip(profile, id);
  for (const auto of [...profile.loadout.auto]) {
    assert(applyCommand(profile, 'removeSkill', {id:auto}).ok);
  }
  const events = [];
  const run = new AdventureRun({hunter: skill.hunter, mode: 'story', chapter: 2,
    seed: 47, profile: battleProfile(profile), onEvent: event => events.push(event)});
  assert.equal(run.slotInfo(skill.slot).id, id, 'battle must retain headquarters loadout');
  run.enemies.length = 0;
  run.spawnClock = Infinity;
  Object.assign(run.player, {x: run.width / 2, y: run.height / 2, autoTimer: 1000});
  for (const [i, shadow] of run.shadows.entries()) {
    Object.assign(shadow, {x: run.player.x + 40 + 10 * i, y: run.player.y, attackTimer: 1000});
  }
  let target;
  if (withTarget) {
    target = run.spawnEnemy('knight', {x: run.player.x + 52, y: run.player.y});
    Object.assign(target, {x: run.player.x + 52, y: run.player.y, hp: 100000, maxHp: 100000, speed: 0, cooldown: 1000, rootUntil: 1000});
    if (id === 'jongin_r5') target.elite = true;
    if (id === 'jongin_e5') run.applyBurn(target);
    if (id === 'yoonho_r5') target.adventureBleed = {until:5, tick:10, damage:1};
  }
  return {run, events, target, profile};
}

function step(run, frames, observe = () => {}) {
  for (let i = 0; i < frames; i++) {
    run.step(1 / 60);
    observe();
  }
}

const castEvents = (events, id) => events.filter(e => (e.type === 'skill' || e.type === 'ultimate') && e.id === id);

for (const [hunter, rows] of Object.entries(expected)) {
  for (const [i, slot] of slots.entries()) {
    const actual = SKILLS.filter(s => s.hunter === hunter && s.slot === slot);
    const names = rows[i].split('|');
    assert.equal(actual.length, names.length, hunter + ' / ' + slot + ' alternatives');
    for (const [variant, name] of names.entries()) {
      const id = hunter + '_' + slot + (variant + 1);
      assert(actual.some(s => s.id === id && s.name === name), id + ' ' + name);
      assert.equal(SKILL_BY_ID[id].name, name, id + ' lookup');
      assert(!allIds.has(id), id + ' unique');
      allIds.add(id);
      report.catalogue++;
      await webp('art/skill-art/' + id + '.webp');

      const {run, events} = scenario(id);
      const first = run.slotInfo(slot);
      assert.equal(run.action(slot), true, id + ' cast from equipped slot');
      assert.equal(castEvents(events, id).length, 1, id + ' one cast event');
      assert.equal(run.metrics.casts[slot], 1, id + ' one accepted input');
      assert.equal(run.slotInfo(slot).remaining, first.cooldown, id + ' started cooldown');
      report.equippedCasts++;
      assert.equal(run.action(slot), false, id + ' immediately repeated input');
      assert(events.some(e => e.type === 'skillBlocked' && e.key === slot && e.reason.includes('재사용')), id + ' cooldown feedback');
      assert.equal(castEvents(events, id).length, 1, id + ' duplicate must not dispatch');
      report.cooldownBlocks++;

      let effectSeen = false;
      function observeEffect() {
        for (const shot of run.projectiles) {
          if (shot.skillId !== id || shot.remaining <= 0) continue;
          assert(Number.isFinite(shot.x) && Number.isFinite(shot.y) && shot.duration > 0, id + ' renderable projectile');
          if(!signatureIds.includes(id))sampleProjectile(shot,run);
          effectSeen = true;
        }
        if (events.some(e => e.skillId === id && e.type === 'skillLink')) effectSeen = true;
        for (const fx of run.effects) {
          if (fx.skillId !== id || fx.remaining <= 0) continue;
          assert(Number.isFinite(fx.x) && Number.isFinite(fx.y) && fx.duration > 0, id + ' renderable effect');
          sampleArtwork(fx,run);
          effectSeen = true;
        }
      }
      observeEffect();
      step(run, 120, observeEffect);
      assert(effectSeen, id + ' spawned its own renderable effect on a live simulation frame');
      report.skillsWithLiveEffects++;
      if (id === 'jongin_r5') assert.equal(events.filter(e => e.type === 'hit' && e.skillId === id).length,5,'four focused ticks and a finisher on an elite');
      if (id === 'yoonho_r5' || id === 'jinwoo_r5') assert(events.some(e => e.type === 'hit' && e.skillId === id), id + ' marks a valid target');
    }
  }
}
for (const id of signatureIds) await webp('art/skill-art/' + id + '-scene.webp');
for (const hunter of Object.keys(expected)) await webp('art/remaster/' + hunter + '.webp');

{
  const {run, events} = scenario('jongin_r1');
  run.player.resource = 0;
  assert.equal(run.action('r'), false);
  assert(events.some(e => e.type === 'skillBlocked' && e.reason.includes('마력')));
  assert.equal(run.cooldowns.r, 0);
  assert.equal(castEvents(events, 'jongin_r1').length, 0);
  assert(!run.effects.some(fx => fx.skillId === 'jongin_r1'));
  report.insufficientMana = true;
}
{
  const {run, events} = scenario('jongin_r1', false);
  const location = {x: run.player.x, y: run.player.y};
  assert(run.action('r'));
  step(run, 100);
  assert.deepEqual({x:run.player.x, y:run.player.y}, location, 'meteor leaves the caster in place');
  assert(!events.some(e => e.type === 'hit' && e.skillId === 'jongin_r1'), 'empty ground is not a hit');
  assert.equal(run.metrics.totalDamage, 0);
  report.missedMeteor = true;
}
{
  const {run, events, target} = scenario('haein_e2');
  const enemyHp = target.hp;
  assert(run.action('e'));
  step(run, 12);
  assert.equal(target.hp, enemyHp, 'taking a counter stance must not hurt nearby enemies');
  assert(!events.some(e => e.type === 'counter'));
  assert(!run.effects.some(isRemasteredImpact), 'gold counter appears only when an attack is blocked');
  const before = run.player.hp;
  assert.equal(run.hurtPlayer(20), false);
  const reply = run.effects.find(isRemasteredImpact);
  assert(reply && reply.skillId === 'haein_e2', 'a successful guard paints the counter');
  sampleArtwork(reply,run);
  assert.equal(run.player.hp, before);
  assert(target.hp < enemyHp, 'incoming attack activates the counter');
  assert.equal(events.filter(e => e.type === 'counter').length, 1);
  const after = target.hp;
  run.hurtPlayer(20);
  assert.equal(target.hp, after, 'same guard cannot counter twice');
  assert.equal(events.filter(e => e.type === 'counter').length, 1);
  report.counterRequiresIncomingAttack = true;
}
{
  const early = createSave().profiles.jinwoo;
  const before = structuredClone(early.loadout);
  const lockedId = 'jinwoo_e4';
  assert.equal(applyCommand(early, 'trainSkill', {id:lockedId}).ok, false);
  assert.equal(applyCommand(early, 'equipSkill', {id:lockedId}).ok, false);
  assert.deepEqual(early.loadout, before);
  const run = new AdventureRun({hunter:'jinwoo', chapter:1, profile:battleProfile(early)});
  assert(!run.equipReward(lockedId));
  assert.equal(run.slotInfo('e').id, before.e);
  report.lockedStorySkill = true;

  const commander = veteran('jinwoo');
  equip(commander,'jinwoo_r5');
  commander.squad = ['igris','iron','tusk'];
  const waiting = new AdventureRun({hunter:'jinwoo',chapter:2,profile:battleProfile(commander)});
  waiting.spawnEnemy('knight',{x:waiting.player.x + 125, y:waiting.player.y});
  const mana = waiting.player.resource;
  assert.equal(waiting.action('r'),false,'Beru must be in the deployed squad');
  assert.match(waiting.slotInfo('r').blockedReason,/베르/);
  assert.equal(waiting.cooldowns.r,0);
  assert.equal(waiting.player.resource,mana);
  report.missingBeruBlocked = true;
}
{
  const storage = new Map();
  const memory = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
  };
  // A literal pre-remaster v2 save has neither the new skills nor art fields.
  memory.setItem(SAVE_KEY, JSON.stringify({version:2, lastHunter:'haein', profiles:{
    haein:{level:60, cleared:8, gold:325, skillLevels:{haein_q2:3, haein_e2:2}, loadout:{q:'haein_q2',e:'haein_e2'}},
  }}));
  const save = readSave(memory);
  const hero = save.profiles.haein;
  assert.equal(save.lastHunter, 'haein');
  assert.equal(hero.gold,325);
  assert.equal(hero.skillLevels.haein_q2,3);
  assert.equal(hero.loadout.e,'haein_e2');
  assert.equal(hero.skillLevels.haein_r5,undefined);
  equip(hero,'haein_r5');
  assert(writeSave(save,memory));
  const restored = readSave(memory).profiles.haein;
  assert.deepEqual(restored.loadout,hero.loadout);
  assert.deepEqual(restored.skillLevels,hero.skillLevels);
  assert.equal(restored.gold,hero.gold);
  const run = new AdventureRun({hunter:'haein', chapter:2, profile:battleProfile(restored)});
  assert.equal(run.slotInfo('r').id,'haein_r5');
  assert(run.action('r'));
  report.preRemasterSave = true;
}
{
  const {run, events} = scenario('jongin_r1');
  const renderer = Object.assign(Object.create(Renderer.prototype), {damage:[], bursts:[], shakeThrough:0,
    shakeStrength:0, lastImpulse:-2, stillThrough:0, lastRun:run});
  run.onEvent = event => { events.push(event); renderer.onBattleEvent(event); };
  assert(run.action('r'));
  step(run,75);
  assert(events.some(e => e.type === 'hit' && e.skillId === 'jongin_r1' && e.damage > 0), 'confirmed meteor impact');
  assert.equal(renderer.shakeThrough,0,'Jongin landing a hit has no camera impulse');
  run.hurtPlayer(20);
  assert(events.some(e => e.type === 'hurt' && e.damage > 0));
  assert.equal(renderer.shakeThrough,0,'Jongin taking damage has no camera impulse');
  assert.equal(renderer.shakeStrength,0);
  report.jonginFixedCamera = true;
}
assert.equal(sampledMotifs.size,76);
assert.deepEqual([...sampledImpacts].sort(),[...signatureIds].sort());
report.paintedVectorSkills = sampledMotifs.size;
report.paintedSignatureSkills = sampledImpacts.size;
assert.equal(report.equippedCasts,80);
console.log(JSON.stringify(report));
