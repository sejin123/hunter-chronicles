import { ART, HUNTERS, CHAPTERS, FREE_GATE } from './data.js';

import { DIFFICULTIES, ENCOUNTER_RULES, FIELD_REINFORCEMENTS, buildEncounter, getGate } from './gates.js';
import { ENEMY_ROLES, armEnemy, adjustIncoming, enemyMotion, tryEnemyAttack, resolveWarning, tickHazards } from './enemy-tactics.js';

export { HUNTERS, CHAPTERS, FREE_GATE };
export const CAMPAIGN = CHAPTERS;

const enemyLabels = new Map(ART.filter(art=>['enemies','bosses','shadows'].includes(art.category)).map(art=>[art.id,art.label]));
const dangerAdvice = {
  gaze:'시선 고정 원 안에서는 이동을 멈추세요.', strip:'직선 예고에서 옆으로 이동하세요.',
  cone:'부채꼴 예고가 멈추면 적의 등 뒤로 이동하세요.', circle:'원형 예고의 테두리 밖으로 이동하세요.',
  hazard:'바닥에 남은 장판의 범위를 벗어나세요.', affix:'피의 계약은 자원을 회복할 때 생명력을 소비합니다.',
  dot:'독·화상은 적중한 뒤에도 잠시 피해가 이어집니다.'
};
const WIDTH = 960;
const HEIGHT = 540;
const FIXED_STEP = 1 / 60;

const SHADOW_ROLES = {
  igris: { range: 90, speed: 205, interval: .83, damage: .71 },
  tank: { range: 76, speed: 186, interval: 1.04, damage: .48 },
  iron: { range: 78, speed: 192, interval: .97, damage: .51 },
  tusk: { range: 179, speed: 182, interval: 1.09, damage: .56 },
  beru: { range: 83, speed: 285, interval: .61, damage: .52 },
  kaisel: { range: 126, speed: 295, interval: .82, damage: .48 },
  jima: { range: 128, speed: 178, interval: .91, damage: .57 },
  greed: { range: 84, speed: 202, interval: .88, damage: .72 },
  bellion: { range: 148, speed: 226, interval: .72, damage: .90 },
  shadow_mage: { range: 161, speed: 163, interval: 1.14, damage: .48 },
  shadow_knight: { range: 83, speed: 171, interval: .88, damage: .51 },
  shadow_infantry: { range: 72, speed: 194, interval: .96, damage: .43 },
};
const DEFAULT_SHADOW_ROLE = { range: 90, speed: 205, interval: .83, damage: .39 };
const DEFAULT_BOSS_DAMAGE = 1;
const PROLOGUE_BOSS_DAMAGE = 1.2;
const TAU = Math.PI * 2;
const FIRE_STACK_CAP = 3;
const FIRE_STACK_DURATION = 4;

const HUNTER_STATS = {
  jinwoo: { hp: 100, speed: 190, attack: 25, interval: .64, range: 123, resource: 100, cost: 32, regen: 23, cooldown: 1.55 },
  haein: { hp: 112, speed: 183, attack: 29, interval: .74, range: 141, resource: 4, cost: 4, regen: 0, cooldown: .9 },
  jongin: { hp: 93, speed: 174, attack: 25, interval: .83, range: 198, resource: 100, cost: 40, regen: 16, cooldown: 1 },
  yoonho: { hp: 133, speed: 178, attack: 30, interval: .7, range: 119, resource: 6, cost: 6, regen: 0, cooldown: 1 },
};

const UPGRADES = [
  { id: 'power', title: '파괴력', text: '기본 공격과 고유 기술 피해량 +18%' },
  { id: 'tempo', title: '가속', text: '기본 공격 간격 −12%' },
  { id: 'range', title: '확장', text: '공격 사거리와 고유 기술 범위 +14%' },
  { id: 'vitals', title: '생존 본능', text: '최대 체력 +14, 체력 28 회복' },
  { id: 'dash', title: '잔상', text: '회피 재사용 대기시간 −15%' },
  { id: 'swift', title: '기동력', text: '이동 속도 +10%' },
  { id: 'harvest', title: '수집가', text: '경험치 흡수 범위 +30%' },
  { id: 'skill', title: '전술 숙련', text: '고유 행동 재사용 대기시간 −20%' },
];

const BRANCHES = {
  jinwoo: [
    { id: 'precision', title: '급습 집중', text: '단검 기습 및 이그리트 집중 지휘 피해량 강화' },
    { id: 'area', title: '군세 전개', text: '기습 및 군단 집결이 더 넓은 범위에 적중' },
  ],
  haein: [
    { id: 'precision', title: '결투의 검', text: '관통 베기의 직선 범위와 피해량 강화' },
    { id: 'area', title: '검무', text: '관통 베기가 더 넓은 범위에 적중' },
  ],
  jongin: [
    { id: 'precision', title: '연쇄 점화', text: '화상 폭발 피해와 연쇄 범위 증가' },
    { id: 'area', title: '지속 화염', text: '화염 지대가 더 넓고 오래 남는다' },
  ],
  yoonho: [
    { id: 'precision', title: '폭발 야수화', text: '변신 순간 큰 피해와 넉백 발생' },
    { id: 'area', title: '지속 야수화', text: '더 긴 변신과 넓은 발톱 공격 범위' },
  ],
};

const ENEMY_TYPES = {
  goblin: { hp: 32, r: 13, speed: 43, damage: 8 },
  wolf: { hp: 31, r: 15, speed: 69, damage: 8 },
  knight: { hp: 45, r: 15, speed: 36, damage: 10 },
  high_orc: { hp: 52, r: 17, speed: 33, damage: 11 },
  soldier_ant: { hp: 41, r: 14, speed: 55, damage: 10 },
  ice_elf: { hp: 36, r: 14, speed: 40, damage: 9, ranged: true },
  ice_bear: { hp: 58, r: 20, speed: 38, damage: 11 },
  stone_guard: { hp: 50, r: 17, speed: 32, damage: 10 },
  subway_spider: { hp: 28, r: 12, speed: 64, damage: 8 },
  raider_blade: { hp: 39, r: 14, speed: 55, damage: 9 },
  demon_sentry: { hp: 49, r: 16, speed: 39, damage: 11 },
  orc_axeman: { hp: 59, r: 17, speed: 31, damage: 12 },
  ant_guard: { hp: 58, r: 17, speed: 45, damage: 11 },
  pump_crab: { hp: 44, r: 17, speed: 40, damage: 9 },
};

const GOAL_TEXT = {
  endless: '끝없는 공세에서 생존하세요',
  boss: '보스를 처치하세요',
  survive: '제한 시간까지 생존하세요',
  defend: '공격을 막고 방어 거점을 지키세요',
  escort: '구조 대상을 목표 지점까지 호위하세요',
  escape: '탈출 지점까지 이동하세요',
  checkpoint: '지원 지점에 도달하세요',
  wave: '지정된 수의 적을 처치하세요',
  trial: '적을 처치해 전투 시련을 완료하세요',
  interact: '전술 지점을 조사하세요',
  extract: '이그리트에게 다가가 그림자를 추출하세요',
};
const TYPE_ALIASES = { defeat: 'wave', kill: 'wave', rescue: 'escort' };

const clamp = (number, low, high) => Math.min(high, Math.max(low, number));
const between = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angleOf = (x, y) => Math.atan2(y, x);
const asset = (category, id) => {
  if (!id) return null;
  const path = String(id).replace(/^art\//, '').replace(/\.(?:png|webp)$/i, '');
  return (path.includes('/') ? path : category + '/' + path) + '.webp';
};
const idOf = value => String(value || '').split('/').pop().replace(/\.(png|webp)$/i, '');
const positive = (value, fallback) => Number.isFinite(+value) && +value > 0 ? +value : fallback;

function hashSeed(seed) {
  let hash = 2166136261;
  for (const char of String(seed ?? 1)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function normalized(x, y) {
  const magnitude = Math.hypot(x, y);
  return magnitude > 0 ? { x: x / magnitude, y: y / magnitude } : { x: 0, y: 0 };
}

export function inShape(shape, unit) {
  const dx = unit.x - shape.x;
  const dy = unit.y - shape.y;
  const buffer = unit.r || 0;
  if (shape.shape === 'circle') return Math.hypot(dx, dy) <= shape.r + buffer;
  const forward = dx * Math.cos(shape.angle) + dy * Math.sin(shape.angle);
  const side = dx * -Math.sin(shape.angle) + dy * Math.cos(shape.angle);
  if (shape.shape === 'strip') {
    return forward >= -buffer && forward <= shape.length + buffer && Math.abs(side) <= shape.width / 2 + buffer;
  }
  if (forward < -buffer || Math.hypot(dx, dy) > shape.length + buffer) return false;
  const margin = Math.atan2(buffer, Math.max(1, Math.hypot(dx, dy)));
  return Math.abs(Math.atan2(side, forward)) <= shape.arc / 2 + margin;
}

const circle = (x, y, r) => ({ shape: 'circle', x, y, r, length: r, width: r * 2, angle: 0, arc: TAU });
const strip = (x, y, angle, length, width) => ({ shape: 'strip', x, y, angle, length, width, r: 0, arc: 0 });
const cone = (x, y, angle, length, arc) => ({ shape: 'cone', x, y, angle, length, arc, width: length, r: 0 });

// Pools belong to one run. Cleared records retain their shape but never references
// to an enemy, a status effect, a previous shot, or a previous shadow formation.
class RecordPool {
  constructor(limit) {
    this.limit = limit;
    this.free = [];
    this.created = 0;
    this.reused = 0;
  }

  acquire() {
    if (this.free.length) {
      this.reused++;
      return this.free.pop();
    }
    this.created++;
    return {};
  }

  release(record) {
    if (this.free.length >= this.limit) return;
    for (const key in record) record[key] = undefined;
    this.free.push(record);
  }
}

function recycleExpired(records, pool) {
  let write = 0;
  for (const record of records) {
    if (record.remaining > 0) records[write++] = record;
    else pool.release(record);
  }
  records.length = write;
}

export class Run {
  constructor({ hunter = 'jinwoo', chapter = 1, seed = 1, profile = {}, difficulty = {}, mode, difficultyId = 'NORMAL', floor = 1, trialTier = 1, onEvent = () => {} } = {}) {
    if (!Object.hasOwn(HUNTER_STATS, hunter)) throw new RangeError('Unknown hunter: ' + hunter);
    this.hunter = hunter;
    this.mode = mode || (Number(chapter) ? 'story' : 'free');
    this.chapter = this.mode === 'story' ? Math.max(1, Math.floor(Number(chapter) || 1)) : 0;
    this.rules = Object.hasOwn(DIFFICULTIES, difficultyId) ? DIFFICULTIES[difficultyId] : DIFFICULTIES.NORMAL;
    this.difficultyId = this.rules.id;
    this.entryField = this.mode==='gate-e' && this.rules.index<=1;
    this.gateInfo = getGate(this.mode);
    this.floor = clamp(Math.trunc(floor) || 1, 1, 100);
    this.trialTier = clamp(Math.trunc(trialTier) || 1, 1, 4);
    this.chapterInfo = buildEncounter({mode:this.mode, hunter, chapter:this.chapter, seed, floor:this.floor, trialTier:this.trialTier});
    this.threatTier = this.mode === 'story' ? this.chapter - 1 : this.mode === 'castle' ? 3 + this.floor * .4
      : this.mode === 'trial' ? this.trialTier * 2 : Math.floor((this.gateInfo.recommendedLevel - 1) / 6);
    this.width = WIDTH;
    this.height = HEIGHT;
    this.seed = seed;
    this.profile = profile || {};
    const defaultBossDamage = this.hunter === 'jinwoo' && this.chapter === 1 ? PROLOGUE_BOSS_DAMAGE : DEFAULT_BOSS_DAMAGE;
    this.bossDamage = clamp(positive(difficulty?.bossDamage, defaultBossDamage), .25, 3);
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};
    this.reset();
  }

  reset() {
    const info = this.chapterInfo;
    const base = HUNTER_STATS[this.hunter];
    const stats = this.profile.stats || {};
    const hp = clamp(base.hp + (Number(stats.vitality ?? stats.hp) || 0), 50, 300);
    this.rng = hashSeed(this.seed);
    this.idCounter = 0;
    this.status = 'running';
    this.result = null;
    this.tutorial = this.mode==='story' && this.chapter===1 && !(this.profile?.cleared>=1) ? new Set() : null;
    this.time = 0;
    this.accumulator = 0;
    this.title = info.title || '자유 게이트';
    this.map = asset('maps', info.map || 'guild_training');
    this.secondaryMap = asset('maps', info.secondaryMap);
    this.activeMap = this.map;
    this.stage = 0;
    this.stageTime = 0;
    this.stages = info.stages?.length ? info.stages : [{ type: info.goal || 'boss' }];
    this.kills = 0;
    this.bosses = 0;
    this.elites = 0;
    this.wave = 1;
    this.potions = this.mode === 'boss-rush' ? 1 : 2;
    this.potionsUsed = 0;
    this.potionsCollected = 0;
    this.endlessSummonAt = 60;
    this.hazards = [];
    this.pools = {enemies:new RecordPool(140), projectiles:new RecordPool(160), effects:new RecordPool(192)};
    this.retiredEnemies = [];
    this.spatialBuckets = Array.from({length: 16*10}, () => []);
    this.affix = info.affix || '';
    this.nextAffixAt = 7;
    this.fieldSquad = this.mode.startsWith('gate-') ? FIELD_REINFORCEMENTS[this.difficultyId] : null;
    this.nextSquadAt = this.fieldSquad?.first ?? Infinity;
    this.squadAnnounced = false;
    this.damageTaken = 0;
    this.recentDamage = [];
    this.objectiveHit = null;
    this.exploration = this.mode === 'free' || this.mode.startsWith('gate-')
      ? {x: WIDTH * .80, y: HEIGHT * .70, r: 28, state:'offered', label:'봉인 보급함', guardId:null}
      : null;
    this.choices = [];
    this.enemies = [];
    this.shadows = [];
    this.pickups = [];
    this.telegraphs = [];
    this.effects = [];
    this.projectiles = [];
    this.props = [];
    this.commandTime = 0;
    this.unlockedShadows = new Set(this.hunter === 'jinwoo' && Array.isArray(this.profile.shadows) ? this.profile.shadows : []);
    const squad = this.profile.squad ?? [...this.unlockedShadows];
    this.storedShadows = new Set(squad.filter(id => this.unlockedShadows.has(id)).slice(0, 3));
    this.jobChanged = this.hunter === 'jinwoo' && this.profile.jobChange === true;
    this.player = {
      x: WIDTH / 2, y: HEIGHT * .65, r: 15, hp, maxHp: hp,
      resource: base.regen ? base.resource : base.resource / 2,
      maxResource: base.resource,
      resourceName: this.jobChanged ? '군단 지휘력' : { jinwoo: '기력', haein: '표식', jongin: '마력', yoonho: '분노' }[this.hunter],
      level: 1, profileLevel: Math.max(1, Math.round(positive(this.profile.level, 1))), xp: 0, nextXp: 12, score: 0,
      attack: clamp(base.attack + (Number(stats.attack) || 0), 10, 110),
      speed: clamp(base.speed + (Number(stats.speed) || 0), 100, 360),
      range: base.range, interval: base.interval, pickupRange: 112,
      dodgeCooldown: 0, dodgeInterval: ENCOUNTER_RULES.dodgeInterval, skillCooldown: 0, skillInterval: base.cooldown,
      skillCost: base.cost, skillReady: true,
      facingX: 1, facingY: 0, vx: 0, vy: 0, moving: false,
      invulnerable: 0, dodging: 0, transformed: 0, attacking: 0, hurt: 0,
      autoTimer: 0, branch: null, sprite: asset('hunters', this.hunter + '_idle'),
    };
    this.createProps(info.props);
    this.beginStage();
    this.updateShadows();
    return this;
  }

  emit(type, details = {}) {
    if(this.tutorial && ['attack','dodge','potion','skill','ultimate','upgrade'].includes(type)){
      this.tutorial.add((type==='skill'||type==='ultimate') ? details.key || 'e' : type);
    }
    this.onEvent({ type, hunter: this.hunter, chapter: this.chapter, time: this.time, ...details });
  }

  random() {
    this.rng = (this.rng + 0x6d2b79f5) >>> 0;
    let roll = this.rng;
    roll = Math.imul(roll ^ (roll >>> 15), roll | 1);
    roll ^= roll + Math.imul(roll ^ (roll >>> 7), roll | 61);
    return ((roll ^ (roll >>> 14)) >>> 0) / 4294967296;
  }

  createProps(entries) {
    if (!Array.isArray(entries)) return;
    const positions = [[16, 100], [23, 400], [920, 90], [908, 382], [370, 28], [590, 506], [145, 223], [815, 270]];
    this.props = entries.slice(0, positions.length).map((entry, index) => {
      const [x, y] = positions[index];
      return { x, y, r: 19, sprite: asset('props', typeof entry === 'string' ? entry : entry?.id), type: 'prop' };
    });
  }

  beginStage() {
    const info = this.chapterInfo;
    const stage = this.stages[this.stage] || {};
    const configured = stage.type || info.goal || 'wave';
    const type = TYPE_ALIASES[configured] || (GOAL_TEXT[configured] ? configured : 'wave');
    const scripted = ['escape', 'checkpoint', 'interact', 'extract'].includes(type);
    const seconds = positive(stage.seconds ?? stage.duration, positive(info.duration, 25));
    const count = Math.round(positive(stage.target, positive(info.target, 12)));
    const target = type === 'boss' || type === 'extract' ? 1
      : ['survive', 'defend'].includes(type) ? seconds
      : type === 'escort' ? 100
      : ['escape', 'checkpoint'].includes(type) ? 1
      : type === 'interact' ? Math.min(3, count) : count;
    const objective = {
      type, text: stage.text || stage.label || (this.stages.length === 1 && info.objective) || GOAL_TEXT[type],
      progress: 0, target, x: WIDTH * .78, y: HEIGHT * .30, r: 34,
      active: ['defend', 'escort'].includes(type) || scripted,
      hp: 0, maxHp: 0, sprite: null, nextText: this.stages[this.stage+1]?.text || this.stages[this.stage+1]?.label || '',
    };
    this.stageTime = 0;
    this.stageKills = 0;
    this.stageEliteKills = 0;
    this.hazards.length = 0;
    this.stageBossKills = 0;
    this.stageSkills = 0;
    this.stageSkillCasts = {q:0,w:0,e:0,r:0};
    this.stageEvades = 0;
    this.stageBurnBursts = 0;
    this.trialBurn = this.hunter === 'jongin' && type === 'trial' && stage.burnBurst === true;
    this.requiredAction = type==='trial' ? stage.requiredAction : null;
    this.trialSkill = !!this.requiredAction && this.requiredAction!=='dodge';
    this.trialEvade = this.requiredAction==='dodge';
    if (this.trialBurn || this.requiredAction) {
      objective.subgoal = this.trialBurn ? '불붙은 표적의 화상 폭발' : this.trialEvade ? '회피 사용' : '장착한 기술 사용';
      objective.subgoalKey = this.requiredAction;
      objective.secondaryProgress = 0;
    }
    this.spawnClock = 1;
    this.objective = objective;
    this.objectiveHit = null;
    this.stageData = stage;
    // An optional guardian can follow the hunter through a required stage transition.
    const guardian = this.exploration?.state==='fighting' ? this.enemies.find(enemy=>enemy.id===this.exploration.guardId) : null;
    for (const enemy of this.enemies) if(enemy!==guardian)this.queueRetirement(enemy);
    this.enemies.length = 0;
    if(guardian){guardian.warning=0;this.enemies.push(guardian);}
    if (this.hunter === 'jongin') {
      for (const effect of this.effects) if (effect.type === 'firefield') effect.remaining = 0;
      recycleExpired(this.effects, this.pools.effects);
    }
    this.telegraphs.length = 0;
    if (this.stage && this.secondaryMap && stage.map) this.activeMap = asset('maps', stage.map);
    else if (this.secondaryMap) this.activeMap = this.stage === 0 ? this.secondaryMap : this.map;
    if (type === 'defend') {
      Object.assign(objective, { x: WIDTH * .52, y: HEIGHT * .44, r: 44, hp: 180, maxHp: 180, sprite: asset('props', 'barricade') });
    }
    if (type === 'escort') {
      Object.assign(objective, { x: WIDTH * .23, y: HEIGHT * .56, r: 25, hp: 145, maxHp: 145, exitX: WIDTH * .80, exitY: HEIGHT * .30, sprite: asset('props', 'rescue_beacon') });
    }
    if (type === 'escape' || type === 'checkpoint') {
      objective.sprite = asset('props', type === 'escape' ? 'exit_marker' : 'rescue_beacon');
      this.moveObjectiveAway();
    }
    if (type === 'interact') {
      objective.sprite = asset('props', stage.altar ? 'altar' : 'rescue_beacon');
      if (stage.altar) Object.assign(objective,{x:WIDTH*.5,y:HEIGHT*.37});
      else this.moveObjectiveAway();
    }
    if (type === 'extract') {
      objective.sprite = asset('shadows', 'igris');
      this.moveObjectiveAway();
    }
    const boss = stage.boss || (type === 'boss' ? (info.bosses?.[this.stage] || info.boss || info.bosses?.[0]) : null);
    if (boss || type === 'boss') {
      this.spawnEnemy(boss || 'knight', { boss: true, x: WIDTH * .50, y: HEIGHT * .23, invincible: type !== 'boss', category: stage.bossCategory });
    }
    this.emit('stage', { stage: this.stage, objective: type, text: objective.text });
  }

  moveObjectiveAway() {
    const goal = this.objective;
    const player = this.player;
    goal.x = player.x < WIDTH / 2 ? WIDTH * .80 : WIDTH * .20;
    goal.y = player.y < HEIGHT / 2 ? HEIGHT * .75 : HEIGHT * .24;
  }

  action(name) {
    if (name === 'restart') {
      this.reset();
      return true;
    }
    if ((name === 'pause' || name === 'togglePause') && this.status === 'running') {
      this.status = 'paused';
      this.emit('pause');
      return true;
    }
    if (['pause', 'resume', 'togglePause'].includes(name) && this.status === 'paused') {
      this.status = 'running';
      this.emit('resume');
      return true;
    }
    if (this.status !== 'running') return false;
    if (name === 'withdraw' && this.mode === 'endless' && this.time >= 60) {
      this.end(true,'무한 던전에서 생환'); return true;
    }
    if (name === 'potion' && this.potions > 0 && this.potionsUsed < ENCOUNTER_RULES.potionLimit && this.player.hp < this.player.maxHp) {
      this.potions--; this.potionsUsed++;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * .30);
      this.emit('potion', {remaining:this.potions}); return true;
    }
    if (name === 'dodge') return this.dodge();
    if (name === 'skill' || name === 'special') return this.useSkill();
    if (name === 'interact' || name === 'extract') return this.interact();
    return false;
  }

  step(dt, input = {}) {
    if (this.status !== 'running' || !Number.isFinite(dt) || dt < 0) return this;
    const direction = normalized(Number(input.x) || 0, Number(input.y) || 0);
    if ((direction.x || direction.y) && !this.player.dodging) {
      this.player.facingX = direction.x;
      this.player.facingY = direction.y;
    }
    if (input.dodge) this.action('dodge');
    if (input.skill) this.action('skill');
    if (input.interact) this.action('interact');
    this.accumulator += Math.min(dt, .25);
    while (this.accumulator + 1e-9 >= FIXED_STEP && this.status === 'running') {
      this.tick(FIXED_STEP, direction);
      this.accumulator -= FIXED_STEP;
    }
    return this;
  }

  queueRetirement(enemy) {
    enemy.retired = true;
    this.retiredEnemies.push(enemy);
  }

  removeEnemy(enemy) {
    if (enemy.retired) return;
    this.queueRetirement(enemy);
    // Attack/status resolution may still be iterating the original array.
    this.enemies = this.enemies.filter(current => current !== enemy);
  }

  reclaimEnemies() {
    if (!this.retiredEnemies.length) return;
    for (const shadow of this.shadows) {
      if (shadow.commandTarget?.retired) shadow.commandTarget = null;
    }
    // Damage callbacks and chained skills may inspect a dead target until the
    // current step ends. Reuse starts only at the following fixed-step boundary.
    for (const enemy of this.retiredEnemies) this.pools.enemies.release(enemy);
    this.retiredEnemies.length = 0;
  }

  tick(dt, direction) {
    this.reclaimEnemies();
    const p = this.player;
    this.time += dt;
    this.stageTime += dt;
    this.wave = 1+Math.floor(this.time/45);
    if (this.chapterInfo.deadline && this.time >= this.chapterInfo.deadline) {this.end(false,'도전 제한 시간 종료');return}
    tickHazards(this, inShape, dt);
    if(this.time >= this.nextAffixAt && this.affix) {
      if(this.affix === '마력 누출') p.resource = Math.max(0,p.resource - p.maxResource*.08);
      if(this.affix === '빙결') p.chillUntil=this.time+1.2;
      if(this.affix === '피의 계약') {p.resource=Math.min(p.maxResource,p.resource+p.maxResource*.10);this.takeEncounterHit(3,{attacker:'게이트 변칙',attack:'피의 계약',type:'affix'})}
      this.nextAffixAt=this.time+10;
      this.emit('affix',{label:this.affix});
    }
    if(this.mode==='endless' && this.time>=this.endlessSummonAt && !this.enemies.some(e=>e.boss)){
      this.spawnEnemy(['kasaka','baruka','ant_king','antares'][(Math.floor(this.endlessSummonAt/60)-1)%4],{boss:true});
      this.endlessSummonAt+=60;
    }
    for (const timer of ['dodgeCooldown', 'skillCooldown', 'invulnerable', 'dodging', 'transformed', 'attacking', 'hurt', 'autoTimer']) {
      p[timer] = Math.max(0, p[timer] - dt);
    }
    this.commandTime = Math.max(0, this.commandTime - dt);
    if (this.hunter === 'jinwoo') p.resource = Math.min(p.maxResource, p.resource + dt * (this.jobChanged ? 15 : 23));
    if (this.hunter === 'jongin') p.resource = Math.min(p.maxResource, p.resource + dt * HUNTER_STATS.jongin.regen);
    p.skillReady = this.skillReady();
    const movement = p.dodging > 0 ? { x: p.dodgeX, y: p.dodgeY } : direction;
    const speed = p.dodging > 0 ? 510 : p.speed * (p.transformed > 0 ? 1.18 : 1) * (p.chillUntil > this.time ? .68 : 1);
    const previousX = p.x;
    const previousY = p.y;
    this.moveUnit(p, movement.x * speed * dt, movement.y * speed * dt);
    p.vx = (p.x - previousX) / dt;
    p.vy = (p.y - previousY) / dt;
    p.moving = !!(movement.x || movement.y);
    if(this.tutorial && p.moving)this.tutorial.add('move');

    this.updateEffects(dt);
    if (this.hunter === 'jongin') this.updateBurns(dt);
    this.updateEnemies(dt);
    if (p.hp <= 0 || (this.objective.maxHp > 0 && this.objective.hp <= 0)) {
      this.end(false, p.hp <= 0 ? '사망' : '목표 상실');
      return;
    }
    this.autoAttack();
    this.updateShadows(dt);
    this.collectPickups(dt);
    this.updateObjective(dt);
    if (this.status !== 'running') return;
    this.updateFieldReinforcements();
    this.spawnClock -= dt;
    if (this.spawnClock <= 0 && this.enemies.length < this.enemyCap()) this.spawnWave();
    if (p.xp >= p.nextXp) this.offerUpgrades();
  }

  moveUnit(unit, dx, dy) {
    const radius = unit.r || 10;
    unit.x = clamp(unit.x + dx, radius + 8, this.width - radius - 8);
    unit.y = clamp(unit.y + dy, radius + 8, this.height - radius - 8);
  }

  dodge() {
    const p = this.player;
    if (p.dodgeCooldown > 0) return false;
    p.dodgeX = p.facingX;
    p.dodgeY = p.facingY;
    p.dodging = .23;
    p.invulnerable = Math.max(p.invulnerable, .38);
    p.dodgeCooldown = p.dodgeInterval;
    this.stageEvades += 1;
    this.addEffect(circle(p.x, p.y, 28), 'dodge', .22);
    this.emit('dodge');
    return true;
  }

  skillReady() {
    const p = this.player;
    return p.skillCooldown <= 0 && p.resource >= p.skillCost && p.dodging <= 0;
  }

  nearestEnemy(origin, limit = Infinity) {
    let best = null;
    let distance = limit;
    for (const enemy of this.enemies) {
      const gap = between(origin, enemy) - enemy.r;
      if (gap <= distance && (!best || gap < distance || enemy.boss)) {
        best = enemy;
        distance = gap;
      }
    }
    return best;
  }

  autoAttack() {
    const p = this.player;
    if (p.autoTimer > 0 || p.dodging > 0) return;
    const transformed = p.transformed > 0;
    const range = p.range * (transformed ? (p.branch === 'area' ? 1.5 : 1.27) : 1);
    const target = this.nearestEnemy(p, range);
    if (!target) return;
    const angle = angleOf(target.x - p.x, target.y - p.y);
    p.attackAngle = angle;
    const d = between(p, target);
    const attack = p.attack * (transformed ? 1.42 : 1);
    let shape;
    if (this.hunter === 'jongin') {
      this.addProjectile(p, target.x, target.y, 'fire');
      shape = circle(target.x, target.y, 39);
      this.areaHit(shape, attack, 3, target, enemy => this.applyBurn(enemy));
    } else if (this.hunter === 'haein') {
      shape = strip(p.x, p.y, angle, Math.max(d + 10, range * .88), 56);
      this.areaHit(shape, attack, 3, target);
    } else {
      const arc = this.hunter === 'yoonho' ? 2.15 : 1.6;
      shape = cone(p.x, p.y, angle, range, arc);
      this.areaHit(shape, attack, transformed ? 5 : 3, target);
    }
    if (this.hunter === 'haein' || this.hunter === 'yoonho') p.resource = Math.min(p.maxResource, p.resource + 1);
    p.autoTimer = p.interval * (transformed ? .73 : 1);
    p.attacking = .23;
    this.addEffect(shape, 'attack', .2, asset('vfx', this.hunter + '_a_peak'));
    this.emit('attack', { target: target.id, damage: attack });
  }

  useSkill() {
    const p = this.player;
    if (!this.skillReady()) return false;
    p.skillCooldown = p.skillInterval;
    this.stageSkills += 1;
    this.stageSkillCasts.e++;
    p.resource -= p.skillCost;
    p.skillReady = false;
    p.attacking = .27;
    const angle = angleOf(p.facingX, p.facingY);
    p.attackAngle = angle;
    const wide = p.branch === 'area';
    const precision = p.branch === 'precision';
    const size = p.range / HUNTER_STATS[this.hunter].range;
    let shape;
    if (this.hunter === 'jinwoo' && this.jobChanged) {
      const x = clamp(p.x + p.facingX * 100, 20, WIDTH - 20);
      const y = clamp(p.y + p.facingY * 100, 20, HEIGHT - 20);
      this.command = { x, y };
      this.commandTime = wide ? 5 : 3.5;
      const leader = this.shadows[0];
      for (const shadow of this.shadows) {
        if (shadow === leader) continue;
        this.moveUnit(shadow, (x - shadow.x) * .75, (y - shadow.y) * .75);
        shadow.attackTimer = 0;
      }
      shape = circle(x, y, (wide ? 128 : 92) * size);
      const damage = p.attack * (precision ? 3.6 : 2.8);
      if (leader?.kind === 'igris') {
        this.moveUnit(leader, p.x + p.facingX * 180 * size - leader.x, p.y + p.facingY * 180 * size - leader.y);
        shape = strip(p.x, p.y, angle, Math.max(100, between(p, leader)), (wide ? 112 : 70) * size);
        this.areaHit(shape, damage, 11);
      } else if (leader?.kind === 'tank' || leader?.kind === 'iron') {
        this.moveUnit(leader, x - leader.x, y - leader.y);
        this.areaHit(shape, damage * .75, 11);
        for (const enemy of this.enemies) {
          if (enemy.boss || enemy.invincible || !inShape(shape, enemy)) continue;
          const dx = enemy.x - leader.x;
          const dy = enemy.y - leader.y;
          const direction = dx || dy ? normalized(dx, dy) : { x: p.facingX, y: p.facingY };
          this.moveUnit(enemy, direction.x * 48, direction.y * 48);
          enemy.taunt = { shadow: leader, until: this.time + 1.8 };
        }
      } else if (leader?.kind === 'tusk') {
        const aim = { x: p.x + p.facingX * 210 * size, y: p.y + p.facingY * 210 * size };
        const target = this.nearestEnemy(aim, 100 * size) || aim;
        const tx = clamp(target.x, 20, WIDTH - 20);
        const ty = clamp(target.y, 20, HEIGHT - 20);
        shape = circle(tx, ty, (wide ? 103 : 74) * size);
        this.addProjectile(leader, tx, ty, 'shadow');
        this.areaHit(shape, damage * .9, 8);
      } else if (leader?.kind === 'beru') {
        const target = this.nearestEnemy(this.command, 270 * size);
        if (target) {
          this.moveUnit(leader, target.x - leader.x, target.y - leader.y);
          leader.commandTarget = target;
          this.damageEnemy(target, damage * 1.22);
          shape = circle(leader.x, leader.y, 58 * size);
        }
      } else {
        this.areaHit(shape, damage, 11);
      }
      if (leader) {
        leader.attackTimer = .32;
        leader.attacking = .32;
      }
    } else if (this.hunter === 'jinwoo') {
      shape = strip(p.x, p.y, angle, 174 * size, wide ? 110 : 62);
      this.moveUnit(p, p.facingX * 89, p.facingY * 89);
      this.areaHit(shape, p.attack * (precision ? 4.1 : 3.15), 7);
    } else if (this.hunter === 'haein') {
      shape = strip(p.x, p.y, angle, (precision ? 315 : 265) * size, wide ? 140 : 86);
      this.areaHit(shape, p.attack * (precision ? 4.9 : 3.8), 13);
    } else if (this.hunter === 'jongin') {
      const x = clamp(p.x + p.facingX * 148, 20, WIDTH - 20);
      const y = clamp(p.y + p.facingY * 148, 20, HEIGHT - 20);
      shape = circle(x, y, (wide ? 150 : 109) * size);
      this.igniteBurns(shape, size, precision);
      const field = this.addEffect(shape, 'firefield', wide ? 4 : 2.6);
      field.tick = .35;
      field.damage = p.attack * .49;
    } else {
      p.transformed = wide ? 9 : 5.5;
      shape = circle(p.x, p.y, (wide ? 126 : 103) * size);
      this.areaHit(shape, p.attack * (precision ? 4.2 : 2.9), 10);
    }
    const effectId = this.hunter === 'jinwoo' && this.jobChanged ? 'shadow' : this.hunter;
    this.addEffect(shape, 'skill', .48, asset('vfx', effectId + '_b_peak'));
    this.emit('skill', { branch: p.branch, x: shape.x, y: shape.y });
    return true;
  }

  addEffect(shape, type, duration, sprite = null) {
    const effect = this.pools.effects.acquire();
    Object.assign(effect, shape);
    effect.type = type;
    effect.duration = duration;
    effect.remaining = duration;
    effect.sprite = sprite;
    this.effects.push(effect);
    return effect;
  }

  applyBurn(enemy) {
    if (enemy.hp <= 0 || enemy.invincible) return;
    enemy.burnStacks = Math.min(FIRE_STACK_CAP, (enemy.burnStacks || 0) + 1);
    enemy.burnRemaining = FIRE_STACK_DURATION;
    enemy.burnTick ??= .65;
  }

  updateBurns(dt) {
    for (const enemy of this.enemies) {
      if (!enemy.burnStacks) continue;
      enemy.burnRemaining -= dt;
      if (enemy.burnRemaining <= 0) {
        enemy.burnStacks = 0;
        enemy.burnTick = undefined;
        continue;
      }
      enemy.burnTick -= dt;
      if (enemy.burnTick <= 0) {
        enemy.burnTick += .65;
        this.damageEnemy(enemy, this.player.attack * .14 * enemy.burnStacks);
      }
    }
  }

  igniteBurns(shape, size, precision) {
    const attack = this.player.attack;
    const candidates = this.enemies.filter(enemy => !enemy.invincible);
    const seeds = candidates.filter(enemy => inShape(shape, enemy)).slice(0, precision ? 16 : 11);
    const queue = seeds.map(enemy => ({ enemy, linked: false }));
    const reached = new Set(seeds);
    const chainRange = (precision ? 120 : 85) * size;
    for (const { enemy, linked } of queue) {
      if (enemy.hp <= 0) continue;
      const stacks = enemy.burnStacks || 0;
      enemy.burnStacks = 0;
      enemy.burnTick = undefined;
      this.damageEnemy(enemy, attack * ((linked ? 1.1 : 3.15) + stacks * (precision ? 1.15 : .85)));
      if (!stacks) continue;
      this.stageBurnBursts += 1;
      this.addEffect(circle(enemy.x, enemy.y, chainRange), 'burst', .32);
      for (const target of candidates) {
        if (reached.has(target) || between(enemy, target) > chainRange + target.r) continue;
        reached.add(target);
        queue.push({ enemy: target, linked: true });
      }
    }
  }

  addProjectile(origin, x, y, type) {
    const duration = .15;
    const shot = this.pools.projectiles.acquire();
    shot.x = origin.x;
    shot.y = origin.y;
    shot.r = 6;
    shot.vx = (x - origin.x) / duration;
    shot.vy = (y - origin.y) / duration;
    shot.duration = duration;
    shot.remaining = duration;
    shot.type = type;
    shot.skillId = null;
    shot.returning = false;
    this.projectiles.push(shot);
    return shot;
  }

  updateEffects(dt) {
    for (const effect of this.effects) {
      effect.remaining -= dt;
      if (effect.type === 'firefield') {
        effect.tick -= dt;
        if (effect.tick <= 0 && effect.remaining > 0) {
          effect.tick += .47;
          this.areaHit(effect, effect.damage, 14);
        }
      }
    }
    recycleExpired(this.effects, this.pools.effects);
    for (const particle of this.projectiles) {
      particle.remaining -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    recycleExpired(this.projectiles, this.pools.projectiles);
  }

  areaHit(shape, damage, limit, first = null, onHit = null) {
    let hits = 0;
    if (first) {
      this.damageEnemy(first, damage);
      onHit?.(first);
      hits += 1;
    }
    for (const enemy of [...this.enemies]) {
      if (hits >= limit) break;
      if (enemy !== first && inShape(shape, enemy)) {
        this.damageEnemy(enemy, first ? damage * .72 : damage);
        onHit?.(enemy);
        hits += 1;
      }
    }
    return hits;
  }

  damageEnemy(enemy, damage) {
    if (enemy.hp <= 0 || enemy.invincible) return;
    damage = adjustIncoming(this,enemy,damage);
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hurt = .13;
    this.emit('hit', { id: enemy.id, damage, x: enemy.x, y: enemy.y, radius: enemy.r });
    if (enemy.hp > 0) return;
    this.kills += 1;
    this.stageKills += 1;
    if (enemy.boss) {this.stageBossKills++;this.bosses++;}
    if (enemy.elite) {this.elites++;this.stageEliteKills++;}
    if(this.exploration?.guardId===enemy.id && this.exploration.state==='fighting'){
      this.exploration.state='ready';
      this.exploration.label='보급품 회수';
      this.emit('exploration',{text:'정예 처치 · 봉인 보급함으로 돌아가 보급품을 회수하세요.'});
    }
    this.removeEnemy(enemy);
    this.pickups.push({ x: enemy.x, y: enemy.y, r: 5, type: 'xp', amount: enemy.boss ? 22 : enemy.elite ? 9 : 4, sprite: asset('icons', 'xp'), id: this.idCounter++ });
    if (this.potionsUsed < ENCOUNTER_RULES.potionLimit && (enemy.boss || this.kills % ENCOUNTER_RULES.guaranteedPotionKills === 0 || this.random() < ENCOUNTER_RULES.healingDrop)) {
      this.pickups.push({ x: enemy.x + 11, y: enemy.y - 8, r: 7, type: 'health', amount: enemy.boss ? 24 : 15, sprite: asset('items', 'health_potion'), id: this.idCounter++ });
    }
    this.emit('kill', { id: enemy.id, boss: enemy.boss, elite: enemy.elite, kind: enemy.kind, x: enemy.x, y: enemy.y });
  }

  hurtPlayer(damage) {
    const p = this.player;
    if (p.hp <= 0 || p.invulnerable > 0) return false;
    const scaled = p.transformed > 0 ? damage * .76 : damage;
    p.hp = Math.max(0, p.hp - scaled);
    p.hurt = .22;
    p.invulnerable = .42;
    this.damageTaken += scaled;
    this.emit('hurt', { damage: scaled, x: p.x, y: p.y });
    return true;
  }

  enemyLabel(kind) { return enemyLabels.get(kind)||kind; }

  takeEncounterHit(damage, source) {
    const before=this.player.hp;
    if(!this.hurtPlayer(damage))return false;
    const entry={attacker:this.enemyLabel(source.attacker),attack:source.attack,
      type:source.type,time:this.time,damage:Math.max(0,before-this.player.hp)};
    this.recentDamage.push(entry);
    if(this.recentDamage.length>8)this.recentDamage.shift();
    return true;
  }

  enemyCap() {
    if (this.enemies.some(e=>e.boss)) return ENCOUNTER_RULES.bossRoomCap;
    if(this.entryField)return Math.min(28,12+Math.floor(this.time/18));
    if(this.mode==='story'||this.mode==='trial') return Math.min(60,16+this.threatTier*2+Math.floor(this.stageTime/4));
    return Math.min(ENCOUNTER_RULES.cap, 12+Math.floor(this.time/3.6));
  }

  spawnWave() {
    const type = this.objective.type;
    if (['escape', 'extract', 'checkpoint', 'interact'].includes(type)) {
      this.spawnClock = .65;
      if (type !== 'extract' && this.enemies.length < 3 && this.stageTime > 2) this.spawnEnemy(this.pickEnemy());
      return;
    }
    const tier = this.threatTier + (this.mode==='endless'?Math.min(45,Math.floor(this.time/70)):0);
    const wave = Math.max(0, Math.floor(this.stageTime / 12));
    const bossRoom = type === 'boss';
    const waveSize = bossRoom ? 2 + Math.min(2, wave) : 2 + Math.min(4, wave) + (tier >= 7 ? 1 : 0);
    const count = this.entryField ? Math.min(waveSize,3) : waveSize;
    const elite = (this.stageTime >= 10 && this.random() < ENCOUNTER_RULES.eliteChance * (1 + this.rules.index*.16)) || (type === 'trial' && this.stageTime >= 5 && this.stageKills < 2);
    const cap=this.enemyCap();
    for (let index = 0; index < count && this.enemies.length < cap; index += 1) {
      const addon=index===1 && this.rules.index>=2 && wave%3===2;
      this.spawnEnemy(addon?(this.rules.index===3?'raider_blade':'ice_elf'):this.pickEnemy(), { elite: (elite || this.mode==='challenge') && index === 0 });
    }
    const interval=Math.max(.65,((bossRoom?3.65:2.6)-.09*Math.min(wave,10)-.018*tier)/(ENCOUNTER_RULES.spawn*this.rules.spawn));
    this.spawnClock=interval*(this.entryField?1.24:1);
  }

  updateFieldReinforcements() {
    const squad=this.fieldSquad;
    if(!squad || this.time<this.nextSquadAt-3 || !['survive','wave'].includes(this.objective.type))return;
    if(!this.squadAnnounced){
      this.squadAnnounced=true;
      this.nextSquadAt=Math.max(this.nextSquadAt,this.time+3);
      this.emit('reinforcement',{text:squad.label+' 접근 · 3초 뒤 동쪽 경계로 진입'});
      return;
    }
    if(this.time<this.nextSquadAt || this.enemies.length>=this.enemyCap())return;
    for(const [i,kind] of squad.enemies.entries()){
      if(this.enemies.length>=this.enemyCap())break;
      // Pick a different section of the same edge if the hunter is already camping there.
      const y=this.player.y<HEIGHT/2 ? HEIGHT*.79-i*20 : HEIGHT*.21+i*20;
      this.spawnEnemy(kind,{x:WIDTH-25,y});
    }
    this.nextSquadAt=this.time+squad.interval;
    this.squadAnnounced=false;
  }

  pickEnemy() {
    const pool = this.chapterInfo.enemies;
    if (!Array.isArray(pool) || !pool.length) return 'goblin';
    return pool[Math.floor(this.random() * pool.length)] || 'goblin';
  }

  spawnEnemy(value, { boss = false, elite = false, x, y, invincible = false, category: overrideCategory } = {}) {
    if (this.enemies.length>=ENCOUNTER_RULES.cap && !boss) return null;
    const category = overrideCategory || (typeof value === 'string' && value.includes('/') ? value.split('/')[0] : null);
    const kind = idOf(typeof value === 'object' ? value.id : value);
    const base = ENEMY_TYPES[kind] || ENEMY_TYPES.knight;
    if (x == null || y == null) {
      const side = Math.floor(this.random() * 4);
      const along = .09 + this.random() * .82;
      x = side === 0 ? 21 : side === 1 ? WIDTH - 21 : WIDTH * along;
      y = side === 2 ? 21 : side === 3 ? HEIGHT - 21 : HEIGHT * along;
    }
    if(between({x,y},this.player)<108) {
      x=this.player.x<WIDTH/2?WIDTH-28:28;
      y=this.player.y<HEIGHT/2?HEIGHT-28:28;
    }
    const tier = this.threatTier + (this.mode==='endless'?Math.min(45,Math.floor(this.time/70)):0);
    const hp = boss ? (340 + 29 * tier) * ENCOUNTER_RULES.bossHp * this.rules.bossHp : base.hp * ENCOUNTER_RULES.hp * this.rules.hp * (1 + .045 * tier) * (elite ? 2.45 : 1);
    const enemy = this.pools.enemies.acquire();
    enemy.id = this.idCounter++;
    enemy.kind = kind;
    enemy.x = x;
    enemy.y = y;
    enemy.r = boss ? 33 : elite ? base.r + 5 : base.r;
    enemy.maxHp = hp;
    enemy.hp = hp;
    enemy.boss = boss;
    enemy.elite = elite;
    enemy.invincible = invincible;
    enemy.retired = false;
    enemy.damage = this.rules.damage * (boss
      ? (18 + tier * .7) * this.bossDamage * ENCOUNTER_RULES.bossDamage
      : base.damage * ENCOUNTER_RULES.damage * (1 + tier * .055) * (elite ? 1.33 : 1));
    enemy.speed = this.rules.speed * (boss
      ? (kind === 'stone_idol' ? 4 : 44 + tier)
      : base.speed * ENCOUNTER_RULES.speed * (1 + tier * .022));
    enemy.ranged = base.ranged || boss;
    enemy.pattern = 0;
    enemy.vx = enemy.vy = enemy.facingX = 0;
    enemy.facingY = 1;
    enemy.cooldown = boss ? 1.12 : 1.1 + this.random() * 1.65;
    enemy.hurt = enemy.attacking = enemy.warning = 0;
    enemy.sprite = asset(category || (boss ? 'bosses' : ['igris', 'beru'].includes(kind) ? 'shadows' : 'enemies'), kind);
    armEnemy(this, enemy);
    this.enemies.push(enemy);
    if (boss) this.emit('boss', { id: enemy.id, kind, hp });
    return enemy;
  }

  updateEnemies(dt) {
    const p = this.player;
    const objective = this.objective;
    for (const enemy of this.enemies) {
      enemy.cooldown -= dt;
      enemy.attacking = Math.max(0, enemy.attacking - dt);
      enemy.hurt = Math.max(0, enemy.hurt - dt);
      enemy.warning = Math.max(0, enemy.warning - dt);
      const taunt = enemy.taunt?.until > this.time && this.shadows.includes(enemy.taunt.shadow) ? enemy.taunt.shadow : null;
      const targetsObjective = !taunt && objective.hp > 0 && !enemy.boss && between(enemy, p) > 96;
      const target = this.remasterDecoyTarget?.(enemy) || taunt || (targetsObjective ? objective : p);
      const dx = target.x - enemy.x;
      const dy = target.y - enemy.y;
      const direction = normalized(dx, dy);
      const distance = Math.hypot(dx, dy);
      if (!enemy.warning) {
        enemy.facingX = direction.x;
        enemy.facingY = direction.y;
      }
      const velocity = enemyMotion(this, enemy, target, distance, dt);
      const rooted=enemy.rootUntil>this.time;
      enemy.vx = rooted ? 0 : velocity.x;
      enemy.vy = rooted ? 0 : velocity.y;
      this.moveUnit(enemy, enemy.vx * dt, enemy.vy * dt);
      if (enemy.cooldown <= 0 && enemy.warning <= 0 && enemy.recover <= 0 && !rooted) {
        tryEnemyAttack(this, enemy, target, distance, targetsObjective, taunt);
      }
    }
    this.separateEnemies();
    const running = [];
    for (const warning of this.telegraphs) {
      warning.remaining -= dt;
      if (warning.remaining > 0) {
        running.push(warning);
        continue;
      }
      const enemy = this.enemies.find(item => item.id === warning.source);
      if (!enemy) continue;
      enemy.attacking = .30;
      if(this.interceptWarning?.(enemy,warning))continue;
      resolveWarning(this,enemy,warning,inShape(warning,p),objective.hp>0 && inShape(warning,objective));
    }
    this.telegraphs = running;
  }

  separateEnemies() {
    // Test each nearby pair once. The largest effective separation distance fits a 64px grid cell.
    const cells = this.spatialBuckets;
    for(const cell of cells)cell.length=0;
    for(const a of this.enemies){
      const col=Math.floor(a.x/64), row=Math.floor(a.y/64);
      for(let y=Math.max(0,row-1);y<=Math.min(9,row+1);y++){
       for(let x=Math.max(0,col-1);x<=Math.min(15,col+1);x++){
        for(const b of cells[y*16+x]){
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        const minimum = (a.r + b.r) * .73;
        if (distance >= minimum) continue;
        const shift = (minimum - distance) * .32;
        const direction = distance < .01 ? { x: 1, y: 0 } : { x: dx / distance, y: dy / distance };
        if (!a.boss) this.moveUnit(a, -direction.x * shift, -direction.y * shift);
        if (!b.boss) this.moveUnit(b, direction.x * shift, direction.y * shift);
        }
       }
      }
      cells[row*16+col].push(a);
    }
  }

  updateShadows(dt = 0) {
    if (!this.jobChanged) return;
    const lineup = [...this.storedShadows];
    const equipped = idOf(this.profile.equipped);
    if (this.storedShadows.has(equipped)) {
      lineup.splice(lineup.indexOf(equipped), 1);
      lineup.unshift(equipped);
    }
    lineup.length = Math.min(lineup.length, 3);
    if (lineup.length !== this.shadows.length || lineup.some((kind, index) => this.shadows[index].kind !== kind)) {
      const p = this.player;
      this.shadows = lineup.map((kind, index) => this.shadows.find(shadow => shadow.kind === kind) || {
        id: this.idCounter++, kind, x: p.x - 35 + index * 35, y: p.y + 26, r: 18,
        hp: 1, maxHp: 1, sprite: asset('shadows', kind), vx: 0, vy: 0, attacking: 0, attackTimer: .35,
      });
    }
    const commanded = this.commandTime > 0;
    const origin = commanded ? this.command : this.player;
    for (const shadow of this.shadows) {
      shadow.attackTimer = Math.max(0, shadow.attackTimer - dt);
      shadow.attacking = Math.max(0, shadow.attacking - dt);
      const role = Object.hasOwn(SHADOW_ROLES, shadow.kind) ? SHADOW_ROLES[shadow.kind] : DEFAULT_SHADOW_ROLE;
      const tracked = shadow.commandTarget;
      if (tracked && (!commanded || tracked.hp <= 0 || !this.enemies.includes(tracked))) shadow.commandTarget = null;
      const target = shadow.commandTarget || this.nearestEnemy(origin, commanded ? 280 : Math.max(182, role.range + 30));
      const index = lineup.indexOf(shadow.kind);
      const destination = target || { x: origin.x - 35 + index * 35, y: origin.y + 30 };
      const direction = normalized(destination.x - shadow.x, destination.y - shadow.y);
      const distance = between(destination, shadow);
      const travel = distance > (target ? target.r + (shadow.kind === 'tusk' ? 132 : 36) : 15)
        ? role.speed + (commanded ? 48 : 0) : 0;
      shadow.vx = direction.x * travel;
      shadow.vy = direction.y * travel;
      this.moveUnit(shadow, shadow.vx * dt, shadow.vy * dt);
      if (target && distance < role.range + target.r && !shadow.attackTimer) {
        shadow.attackTimer = role.interval;
        shadow.attacking = .22;
        if (shadow.kind === 'tusk') this.addProjectile(shadow, target.x, target.y, 'shadow');
        this.damageEnemy(target, this.player.attack * role.damage);
        this.addEffect(circle(target.x, target.y, 35), 'shadow', .25, asset('vfx', 'shadow_a_peak'));
      }
    }
  }

  collectPickups(dt) {
    const p = this.player;
    const remaining = [];
    for (const pickup of this.pickups) {
      const gap = between(pickup, p);
      if (gap <= 26) {
        if (pickup.type === 'xp') {
          p.xp += pickup.amount;
          this.emit('xp', { amount: pickup.amount });
        } else {
          if(this.potions+this.potionsUsed<ENCOUNTER_RULES.potionLimit) {this.potions++;this.potionsCollected++;this.emit('potionPickup',{remaining:this.potions});}
        }
      } else {
        if (gap < p.pickupRange) {
          const speed = Math.min(gap, dt * (pickup.type === 'xp' ? 450 : 360));
          pickup.x += (p.x - pickup.x) * speed / gap;
          pickup.y += (p.y - pickup.y) * speed / gap;
        }
        remaining.push(pickup);
      }
    }
    this.pickups = remaining.slice(-150);
  }

  updateObjective(dt) {
    const goal = this.objective;
    if (goal.type==='endless') {goal.progress=Math.floor(this.time);goal.target=Math.max(60,Math.ceil((this.time+.001)/60)*60);return;}
    if (goal.type === 'boss') goal.progress = this.stageBossKills;
    if (goal.type === 'wave' || goal.type === 'trial') goal.progress = Math.min(goal.target, this.mode==='challenge' ? this.stageEliteKills : this.stageKills);
    const equipped=this.trialSkill && this.loadout?.[this.requiredAction];
    if(equipped && goal.equippedSkill!==equipped && this.slotInfo){
      goal.equippedSkill=equipped;
      goal.subgoal=this.slotInfo(this.requiredAction).name+' 사용';
    }
    if (this.trialBurn) goal.secondaryProgress = Math.min(1, this.stageBurnBursts);
    if (this.trialSkill || this.trialEvade) goal.secondaryProgress = Math.min(1, this.trialSkill ? this.stageSkillCasts[this.requiredAction] : this.stageEvades);
    if (goal.type === 'survive' || goal.type === 'defend') goal.progress = Math.min(goal.target, this.stageTime);
    if ((goal.type === 'escape' || goal.type === 'checkpoint') && between(goal, this.player) <= goal.r) goal.progress = 1;
    if (goal.type === 'escort') {
      const allyNear = between(goal, this.player) <= 162;
      const enemyBlocking = this.enemies.some(enemy => between(enemy, goal) <= 48);
      if (allyNear && !enemyBlocking) {
        const dx = goal.exitX - goal.x;
        const dy = goal.exitY - goal.y;
        const distance = Math.hypot(dx, dy);
        const movement = Math.min(distance, 47 * dt);
        if (distance > 0) {
          goal.x += dx * movement / distance;
          goal.y += dy * movement / distance;
        }
        if (distance <= 11) goal.progress = goal.target;
        else goal.progress = Math.floor(goal.target * (1 - distance / 600));
      }
    }
    if (goal.progress >= goal.target && (!goal.subgoal || goal.secondaryProgress >= 1)) this.completeStage();
  }

  tutorialHint() {
    const done=this.tutorial;
    if(!done)return null;
    if(this.objective.type==='interact'||this.objective.type==='extract')return {key:'interact',text:'빛나는 목표 가까이에서 상호작용'};
    if(!done.has('move'))return {key:null,text:'이동 키로 전장을 둘러보세요.'};
    if(!done.has('attack') && this.time<5)return {key:null,text:'적이 사거리에 들어오면 기본 공격이 자동으로 나갑니다.'};
    if(this.player.hp<this.player.maxHp*.68 && this.potions>0 && !done.has('potion'))return {key:'potion',text:'포션으로 최대 체력의 30% 회복'};
    if(this.telegraphs.length && !done.has('dodge'))return {key:'dodge',text:'예고 범위를 가로질러 회피'};
    if(this.requiredAction && !done.has(this.requiredAction))return {key:this.requiredAction,text:'장착한 기술로 훈련 조건 달성'};
    for(const [key,text] of [['q','가까운 우선 표적 공격'],['w','뭉친 적에게 광역기 사용'],['e','전술기로 자리 잡기'],['r','정예나 밀집된 적에게 궁극기 사용']]){
      if(!done.has(key))return {key,text};
    }
    return null;
  }

  interactionHint() {
    const g=this.objective;
    if(['interact','extract'].includes(g.type) && between(g,this.player)<=g.r+25)
      return this.stageData.actionLabel || (g.type==='extract'?'그림자 추출':g.text);
    const chest=this.exploration;
    if(chest && between(chest,this.player)<=chest.r+25){
      if(chest.state==='offered')return '선택 · 보급함 봉인 해제 (정예 출현)';
      if(chest.state==='ready')return '보급품 회수 · 승리 시 재료 3';
    }
    return '';
  }

  interactExploration() {
    const chest=this.exploration;
    if(!chest || between(chest,this.player)>chest.r+25)return false;
    if(chest.state==='offered'){
      const kind=this.chapterInfo.enemies.find(id=>ENEMY_ROLES[id]!=='detonate')||'knight';
      const guard=this.spawnEnemy(kind,{elite:true,x:chest.x-148,y:chest.y-72});
      if(!guard)return false;
      chest.guardId=guard.id; chest.state='fighting'; chest.label='봉인 수호 정예 격파';
      this.emit('exploration',{text:'봉인 수호 정예 출현 · 처치 후 상자로 복귀'});
      return true;
    }
    if(chest.state!=='ready')return false;
    chest.state='claimed'; chest.label='보급품 확보';
    this.emit('exploration',{text:'보급품 확보 · 이번 작전 승리 시 강화 재료 +3'});
    return true;
  }

  interact() {
    const objective = this.objective;
    if (!['extract', 'interact'].includes(objective.type) || between(objective, this.player) > objective.r + 25) {
      return this.interactExploration();
    }
    objective.progress += 1;
    if (objective.type === 'extract' && this.hunter === 'jinwoo' && this.mode==='story' && this.chapter===4) {
      this.storedShadows.add('igris');
      this.unlockedShadows.add('igris');
      // The story stores this extraction. Deployment requires an earned job change.
      if(this.jobChanged)this.updateShadows();
      this.emit('extract', { id: 'igris' });
    }
    if (objective.progress >= objective.target) this.completeStage();
    else this.moveObjectiveAway();
    return true;
  }

  completeStage() {
    if (this.stage + 1 >= this.stages.length) {
      this.end(true, '목표 달성');
      return;
    }
    this.stage += 1;

    this.beginStage();
  }

  offerUpgrades() {
    const p = this.player;
    p.xp -= p.nextXp;
    p.level += 1;
    p.nextXp = 12 + (p.level - 1) * 5;
    const options = [...UPGRADES];
    const picks = [];
    if (!p.branch && p.level % 3 === 0) picks.push(...BRANCHES[this.hunter]);
    while (picks.length < 3) {
      const index = Math.floor(this.random() * options.length);
      picks.push(...options.splice(index, 1));
    }
    this.choices = picks;
    this.status = 'choosing';
    this.emit('choose', { level: p.level, choices: this.choices });
  }

  choose(index) {
    if (this.status !== 'choosing' || !Number.isInteger(index) || !this.choices[index]) return false;
    const option = this.choices[index];
    const p = this.player;
    switch (option.id) {
      case 'power': p.attack *= 1.18; break;
      case 'tempo': p.interval = Math.max(.18, p.interval * .88); break;
      case 'range': p.range = Math.min(330, p.range * 1.14); break;
      case 'vitals':
        p.maxHp += 14;
        p.hp = Math.min(p.maxHp, p.hp + 28);
        break;
      case 'dash': p.dodgeInterval = Math.max(.64, p.dodgeInterval * .85); break;
      case 'swift': p.speed = Math.min(335, p.speed * 1.10); break;
      case 'harvest': p.pickupRange = Math.min(310, p.pickupRange * 1.30); break;
      case 'skill': p.skillInterval = Math.max(.35, p.skillInterval * .8); break;
      case 'precision':
      case 'area':
        p.branch = option.id;
        break;
    }
    this.choices = [];
    this.status = 'running';
    this.emit('upgrade', { id: option.id, title: option.title, level: p.level });
    return true;
  }

  end(won, reason) {
    this.status = won ? 'won' : 'lost';
    const info = this.chapterInfo;
    const unlocks = won && this.chapter ? (info.unlock || { items: [], shadows: [], jobChange: false })
      : { items: [], shadows: [], jobChange: false };
    const nextChapter = won && this.chapter && this.chapter < CHAPTERS[this.hunter].length ? this.chapter + 1 : null;
    if (won && this.hunter === 'jinwoo') {
      for (const value of (Array.isArray(unlocks.shadows) ? unlocks.shadows : [])) {
        const id = idOf(typeof value === 'object' ? value?.id : value);
        if (id) this.unlockedShadows.add(id);
      }
    }
    const last=this.recentDamage.at(-1);
    const recent=this.recentDamage.filter(hit=>this.time-hit.time<=10);
    const worst=recent.reduce((largest,hit)=>!largest || hit.damage>largest.damage?hit:largest,null);
    const feedback=[];
    if(!won){
      if(reason==='목표 상실'){
        if(this.objectiveHit)feedback.push('거점 마지막 피해 · '+this.objectiveHit.attacker+' / '+this.objectiveHit.attack);
        feedback.push('호위 대상이나 거점 주변의 마물을 먼저 차단하세요.');
      }else if(reason==='도전 제한 시간 종료'){
        feedback.push('종료 단계 · '+this.objective.text+' ('+Math.floor(this.objective.progress)+'/'+this.objective.target+')');
      }else if(last){
        feedback.push('마지막 피해 · '+last.attacker+' / '+last.attack+' · HP −'+Math.ceil(last.damage));
        if(worst && worst!==last)feedback.push('최근 10초 최대 피해 · '+worst.attack+' · HP −'+Math.ceil(worst.damage));
        if(dangerAdvice[last.type])feedback.push(dangerAdvice[last.type]);
        if(this.potions>0 && this.potionsUsed<ENCOUNTER_RULES.potionLimit)feedback.push('종료 시 남은 포션 '+this.potions+'개');
      }
    }
    const rank=won ? this.damageTaken<this.player.maxHp*.28 ? 'S' : this.damageTaken<this.player.maxHp*.78 ? 'A' : 'B' : '–';
    this.result = {
      won, status: this.status, reason, hunter: this.hunter, chapter: this.chapter,
      level: this.player.level, time: Math.round(this.time * 10) / 10,
      kills: this.kills, damageTaken: Math.round(this.damageTaken),
      mode:this.mode, difficultyId:this.difficultyId, floor:this.floor, elites:this.elites, bosses:this.bosses,
      potions:this.potionsUsed, potionsCollected:this.potionsCollected, wave:this.wave,
      seed: this.seed, shadows: [...this.unlockedShadows], unlocks, nextChapter,
      rank, rankExplanation:won ? '누적 피격 '+(100*this.damageTaken/this.player.maxHp).toFixed(1)+'% · 종료 최대 체력 기준 28% 미만 S, 78% 미만 A, 그 이상 B' : '작전 미완료 · 등급 미산정',
      feedback:feedback.join(' · '), recentDamage:this.recentDamage.map(hit=>({...hit})),
      exploration:this.exploration?{state:this.exploration.state,materialBonus:won && this.exploration.state==='claimed'?3:0}:null,
      reward: won && this.chapter ? (info.items || []) : [],
    };
    this.emit('result', this.result);
  }

  snapshot() {
    return {
      hunter: this.hunter, chapter: this.chapter, seed: this.seed,
      time: this.time, status: this.status, stage: this.stage,
      player: { ...this.player }, enemies: this.enemies.map(enemy => ({ ...enemy })),
      objective: { ...this.objective }, choices: this.choices.map(choice => ({ ...choice })),
      result: this.result ? { ...this.result } : null,
    };
  }
}
