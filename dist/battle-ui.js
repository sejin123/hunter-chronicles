import { ART } from './data.js';
import { ENCOUNTER_RULES } from './gates.js';
import { HUNTER_VISUALS, skillIconURL } from './skill-icons.js';

const sprite = new Map(ART.map(entry => [entry.category + '/' + entry.id, entry]));
const SLOTS = ['q', 'w', 'e', 'r'];
const DEFAULT_KEYS = { q:'KeyQ', w:'KeyW', e:'KeyE', r:'KeyR', dodge:'Space', interact:'KeyF', potion:'KeyC', stats:'Tab', up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight' };
const directions = ['동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽', '북쪽', '북동쪽'];
const labels = { dodge:'회피', interact:'상호작용', potion:'포션' };
const id = name => document.getElementById(name);
let hud, activeRun, nextUpdate = 0, lastStatus, controls, feedbackTimeout;
let bindings = { ...DEFAULT_KEYS };
let handlers = {};

function text(node, value) {
  const next = String(value ?? '');
  if (node && node.textContent !== next) node.textContent = next;
}

const KEY_CAPS = { ArrowUp:'↑', ArrowDown:'↓', ArrowLeft:'←', ArrowRight:'→', Escape:'Esc',
  Backspace:'⌫', Enter:'↵', ShiftLeft:'L⇧', ShiftRight:'R⇧', BracketLeft:'[', BracketRight:']',
  Semicolon:';', Comma:',', Period:'.', Slash:'/', Backquote:'`', Minus:'−', Equal:'=' };
function keyLabel(value) {
  return KEY_CAPS[value] || String(value || '').replace(/^Key|^Digit/, '');
}
function keyName(value) {
  return String(value || '').replace(/^Key|^Digit/, '').replace('ArrowUp','위쪽 방향키').replace('ArrowDown','아래쪽 방향키')
    .replace('ArrowLeft','왼쪽 방향키').replace('ArrowRight','오른쪽 방향키').replace('ShiftLeft','왼쪽 Shift').replace('ShiftRight','오른쪽 Shift');
}

function gauge(meter, value, max) {
  const pct = Math.max(0, Math.min(100, Math.round(value / Math.max(1, max) * 100)));
  if (meter.dataset.value !== String(pct)) {
    meter.style.setProperty('--fill', pct + '%');
    meter.dataset.value = String(pct);
  }
}

function node(tag, className, value) {
  const el = document.createElement(tag);
  el.className = className;
  if (value != null) el.textContent = value;
  return el;
}

function actionButton(key, className) {
  const button = node('button', className);
  button.type = 'button';
  button.dataset.action = key;
  button.addEventListener('click', event => {
    event.stopPropagation();
    if (key === 'stats') handlers.onStats?.();
    else handlers.onAction?.(key);
  });
  return button;
}

export function setBattleBindings(input = {}) {
  bindings = { ...DEFAULT_KEYS, ...input, stats:input.info ?? input.stats ?? DEFAULT_KEYS.stats };
  if (!controls) return;
  for (const [key, slot] of Object.entries(controls)) {
    text(slot.key, keyLabel(bindings[key]));
    slot.key.title = keyName(bindings[key]);
  }
}

export function mountBattleUI(callbacks = {}) {
  handlers = callbacks;
  if (hud) return;
  const shell = document.querySelector('.battle-shell');
  const arena = id('arena');
  if (!shell || !arena) return;
  shell.classList.add('expedition-shell');

  const instruments = node('div','battle-instruments');
  const vitals = document.querySelector('#arena .hud');
  const objective = id('missionHud');
  const portrait = node('img','battle-portrait');
  portrait.alt = '';
  const identity = node('div','battle-vitals');
  const resource = node('span','hunter-resource');
  const meterStack = node('div','hunter-meters');
  meterStack.append(...vitals.children);
  identity.append(portrait, meterStack);
  meterStack.append(resource);
  vitals.append(identity);
  const progression = node('div','battle-progress');
  const level = node('b','battle-level');
  const experience = node('span','battle-exp');
  const experienceBar = node('div','battle-mini-meter');
  progression.append(level, experience, experienceBar);
  const compass = node('small','battle-compass');
  const nextGoal = node('small','battle-next-goal');
  objective.append(compass, nextGoal);
  const telemetry = node('div','battle-telemetry');
  const kills = node('span','hunter-count');
  const combo = node('span','hunter-count');
  const gold = node('span','hunter-count');
  const aim = node('span','battle-aim-mode');
  telemetry.append(aim, kills, combo, gold);
  instruments.append(vitals, objective, progression, telemetry);
  arena.before(instruments);

  const bossPanel = node('div','battle-boss');
  const bossName = node('b','boss-name');
  const bossPhase = node('span','boss-phase');
  const bossHP = node('div','boss-meter battle-mini-meter');
  bossPanel.append(bossName, bossPhase, bossHP);
  bossPanel.hidden = true;
  instruments.after(bossPanel);

  const feedback = node('div','battle-signal');
  feedback.setAttribute('role','status');
  feedback.hidden = true;
  const feedbackPortrait = node('img','signal-portrait');
  feedbackPortrait.alt = '';
  const feedbackLine = node('b','signal-line');
  const feedbackCaption = node('small','signal-caption');
  const feedbackCopy = node('span','signal-copy');
  feedbackCopy.append(feedbackCaption, feedbackLine);
  feedback.append(feedbackPortrait, feedbackCopy);
  document.querySelector('.battle-top').append(feedback);

  const deck = node('div','battle-deck');
  const tools = id('touch');
  const stick = id('stick');
  const equipment = node('div','battle-tools');
  tools.replaceChildren(stick, equipment);
  const toolButtons = {};
  for (const key of Object.keys(labels)) {
    const button = actionButton(key, 'battle-tool');
    const cap = node('kbd','tool-key');
    const label = node('span','tool-label',labels[key]);
    button.append(cap, label);
    equipment.append(button);
    toolButtons[key] = { button, label, key:cap };
  }
  const rack = node('div','battle-rack');
  const skills = {};
  for (const key of SLOTS) {
    const button = actionButton(key, 'battle-skill');
    const image = node('img', 'battle-skill-art');
    image.alt = '';
    image.decoding = 'async';
    const emblem = node('span','battle-skill-emblem');
    const timer = node('span','battle-skill-timer');
    timer.setAttribute('aria-hidden','true');
    emblem.append(image, timer);
    const cap = node('kbd','battle-shortcut');
    const detail = node('span','battle-skill-detail');
    const title = node('b','battle-skill-title');
    const state = node('span','battle-skill-state');
    const info = node('small','battle-skill-info');
    detail.append(title, state, info);
    const tier = node('span','battle-skill-tier',key === 'r' ? '궁극기' : '');
    tier.setAttribute('aria-hidden','true');
    button.append(emblem, cap, detail, tier);
    skills[key] = {button, image, key:cap, title, state, info, timer};
    rack.append(button);
  }
  const status = actionButton('stats','battle-status-button');
  const statusKey = node('kbd','tool-key');
  status.append(statusKey, node('span','tool-label','상태'));
  equipment.append(status);
  controls = { ...skills, ...toolButtons, stats:{key:statusKey} };
  deck.append(tools, rack);
  const conditions = node('div','battle-conditions');
  const lesson = node('div','battle-tutorial');
  lesson.setAttribute('aria-live','polite');
  const lessonKey = node('kbd','tool-key');
  const lessonText = node('span','tutorial-text');
  lesson.append(lessonKey,lessonText);
  deck.append(conditions, lesson);
  arena.after(deck);
  hud = {shell, instruments, vitals, resource, portrait, level, experience, experienceBar, kills, combo, gold, compass, nextGoal, aim,
    bossPanel, bossName, bossPhase, bossHP, skills, toolButtons, conditions, lesson, lessonKey, lessonText, feedback, feedbackPortrait, feedbackLine, feedbackCaption};
  setBattleBindings(bindings);
}

function iconURL(icon, key, hunter) {
  const clean = String(icon || '').replace(/^\.?\/?art\//, '').replace(/\.webp$/, '');
  const ref = sprite.get(clean) || sprite.get('icons/' + clean);
  if (ref) return './' + ref.src;
  const fallback = hunter === 'haein' ? 'combo' : hunter === 'jongin' ? 'burn' : hunter === 'yoonho' ? 'rage' : key === 'r' ? 'command' : 'dagger';
  return './art/icons/' + fallback + '.webp';
}

function objectiveBearing(run) {
  const goal = run.objective;
  if (!goal) return '';
  const hint = run.interactionHint?.();
  if (hint) return keyLabel(bindings.interact) + ' · ' + hint;
  if (goal.type === 'survive' || goal.type === 'defend') {
    const left = Math.max(0, Math.ceil(goal.target - goal.progress));
    return '남은 시간 ' + Math.floor(left/60) + '분 ' + String(left%60).padStart(2,'0') + '초';
  }
  if (['extract','checkpoint','interact','escape','escort'].includes(goal.type)) {
    const dx = goal.x - run.player.x, dy = goal.y - run.player.y;
    if (Math.hypot(dx,dy) <= (goal.r || 24)) return '목표 지점';
    return '목표 ' + directions[(Math.round(Math.atan2(dy,dx) / (Math.PI / 4)) + 8) % 8];
  }
  const site = run.exploration;
  if (site && ['offered','ready'].includes(site.state)) {
    const bearing = Math.atan2(site.y-run.player.y,site.x-run.player.x);
    return (site.label || '봉인 상자')+' · '+directions[(Math.round(bearing/(Math.PI/4))+8)%8];
  }
  return '';
}

function updateSkills(run) {
  for (const slot of run.skillSlots ?? []) {
    const key = String(slot.key).toLowerCase();
    const view = hud.skills[key];
    if (!view) continue;
    const label = slot.name || key.toUpperCase();
    const imageURL = iconURL(slot.icon, key, run.hunter);
    const displayIcon = skillIconURL(slot, run.hunter) || imageURL;
    if (view.image.getAttribute('src') !== displayIcon) view.image.src = displayIcon;
    const cooldown = Number(slot.remaining) || 0;
    const charge = Math.max(0, Math.ceil((slot.cost || 0) - run.player.resource));
    const locked = slot.blockedReason || (run.status !== 'running' ? '전투 정지' : '조건 대기');
    const mode = cooldown > .05 ? 'cooldown' : charge > 0 ? 'empty' : slot.ready ? 'ready' : 'locked';
    const state = mode === 'cooldown' ? (cooldown < 3 ? cooldown.toFixed(1) : Math.ceil(cooldown)) + '초'
      : mode === 'empty' ? run.player.resourceName + ' ' + charge + ' 부족' : mode === 'ready' ? key === 'r' ? '궁극기 준비' : '사용 가능' : locked;
    text(view.title, label);
    text(view.state, state);
    text(view.info, (slot.evolved ? '진화' : 'Lv.' + (slot.level || 1)) + ' · 소모 ' + (slot.cost || 0));
    text(view.timer, mode === 'cooldown' ? (cooldown < 3 ? cooldown.toFixed(1) : Math.ceil(cooldown)) : '');
    if (view.button.dataset.state !== mode) view.button.dataset.state = mode;
    view.button.dataset.evolved = String(Boolean(slot.evolved));
    const aria = keyName(bindings[key]) + ' ' + label + ', ' + state;
    if (view.button.getAttribute('aria-label') !== aria) view.button.setAttribute('aria-label',aria);
    const details = label+' · '+(slot.aimLabel || '자동 조준')+' · '+run.player.resourceName+' '+slot.cost+' 소모';
    if (view.button.title !== details) view.button.title = details;
    gauge(view.button, Math.max(0, slot.cooldown - cooldown), slot.cooldown);
  }
}

function duration(amount) { return Math.max(0, Math.ceil(amount)) + '초'; }

function renderConditions(run) {
  const p = run.player;
  const buffs = run.buffs || {};
  const flags = [];
  if (p.transformed > 0) flags.push('야수화 ' + duration(p.transformed));
  if (p.invulnerable > .12) flags.push('무적 ' + duration(p.invulnerable));
  if (buffs.shield > 0) flags.push('보호막 ' + Math.ceil(buffs.shield) + ' · ' + duration(buffs.shieldUntil-run.time));
  for (const [field,label] of [['hasteUntil','가속'],['counterUntil','반격'],['ambushUntil','은신']]) {
    if (buffs[field] > run.time) flags.push(label+' '+duration(buffs[field]-run.time));
  }
  if (run.hunter === 'jinwoo' && run.jobChanged) flags.push('그림자 ' + (run.shadows?.length || 0));
  const target = run.aimTarget;
  if (target?.burnStacks > 0) flags.push('표적 · 화상 ×'+target.burnStacks+' '+duration(target.burnRemaining || 0));
  if (target?.rootUntil>run.time) flags.push('표적 · 경직 '+duration(target.rootUntil-run.time));
  if (target?.exposedUntil>run.time) flags.push('표적 · 방어 약화 '+duration(target.exposedUntil-run.time));
  if (run.domain?.until>run.time) flags.push('군주 영역 '+duration(run.domain.until-run.time));
  text(hud.conditions, flags.join('　·　'));
}

export function updateBattleUI(run, settings = {}) {
  if (!hud || !run?.player) return;
  const now = performance.now();
  if (run !== activeRun) {
    activeRun = run;
    nextUpdate = 0;
    hud.portrait.src = './art/portraits/' + run.hunter + '.webp';
    hud.feedback.hidden = true;
    clearTimeout(feedbackTimeout);
    const theme = HUNTER_VISUALS[run.hunter] || HUNTER_VISUALS.jinwoo;
    hud.shell.dataset.hunter = run.hunter;
    hud.shell.style.setProperty('--combat-accent', theme.accent);
    hud.shell.style.setProperty('--combat-rgb', theme.rgb);
    hud.shell.style.setProperty('--combat-soft', theme.soft);
    for (const view of Object.values(hud.skills)) {
      clearTimeout(view.castTimeout);
      view.button.classList.remove('is-casting');
    }
  }
  if (now < nextUpdate && lastStatus === run.status) return;
  nextUpdate = now + 100;
  lastStatus = run.status;
  const p = run.player;
  hud.vitals.dataset.health = p.hp <= p.maxHp*.25 ? 'low' : 'normal';
  const progress = run.progressView ?? p;
  text(hud.level,'Lv.' + (progress.level || 1));
  const nextXp = progress.nextXp ?? p.nextXp;
  text(hud.experience,'경험치 ' + Math.floor(progress.xp || 0) + '/' + nextXp);
  gauge(hud.experienceBar, progress.xp || 0, nextXp);
  text(hud.resource,p.resourceName + ' ' + Math.floor(p.resource) + '/' + Math.ceil(p.maxResource));
  text(hud.kills,'처치 ' + run.kills);
  const combo = Number(run.combo?.count ?? run.combo ?? 0);
  text(hud.combo, combo > 1 ? combo + ' 연속' : '');
  const earned = run.goldEarned ?? run.rewardGold ?? Math.floor(
    (run.kills*1.2 + (run.bosses ?? 0)*18) * (run.rules?.reward ?? 1)
  );
  text(hud.gold, '전투 보상 ' + (Number.isFinite(earned) ? earned : 0) + ' G');
  text(hud.compass, objectiveBearing(run));
  text(hud.nextGoal, run.objective?.nextText ? '다음 · '+run.objective.nextText : '');
  text(hud.aim,(run.aimMode ?? settings.aim) === 'direction' ? '이동 방향 조준' : '자동 조준');
  const boss = run.enemies.find(e => e.boss && e.hp > 0);
  hud.bossPanel.hidden = !boss;
  if (boss) {
    const art = sprite.get('bosses/' + boss.kind) || sprite.get('shadows/' + boss.kind) || sprite.get('enemies/' + boss.kind);
    text(hud.bossName, art?.label || boss.name || '게이트 보스');
    const pct = Math.ceil(boss.hp / Math.max(1, boss.maxHp) * 100);
    const phase = boss.phase ?? (pct > 70 ? 1 : pct > 30 ? 2 : 3);
    hud.bossPanel.dataset.phase = String(phase);
    text(hud.bossPhase, boss.invincible ? '위협 · 생존 목표' : '페이즈 ' + phase + ' · ' + pct + '%');
    hud.bossHP.hidden = boss.invincible === true;
    if (!boss.invincible) gauge(hud.bossHP,boss.hp,boss.maxHp);
  }
  updateSkills(run);
  const dodge = p.dodgeCooldown;
  text(hud.toolButtons.dodge.label, dodge > .05 ? '회피 ' + duration(dodge) : labels.dodge);
  const potions = run.potions ?? p.potions;
  hud.toolButtons.potion.button.hidden = !Number.isFinite(potions);
  if (Number.isFinite(potions)) {
    const reason = run.potionsUsed >= ENCOUNTER_RULES.potionLimit ? '사용 한도' : !potions ? '소진' : p.hp >= p.maxHp ? 'HP 최대' : '';
    text(hud.toolButtons.potion.label, '포션 '+potions+(reason?' · '+reason:''));
    hud.toolButtons.potion.button.dataset.available = String(!reason);
  }
  const interaction = run.interactionHint?.() || '';
  text(hud.toolButtons.interact.label, interaction || labels.interact);
  hud.toolButtons.interact.button.dataset.available = String(!!interaction);
  hud.toolButtons.interact.button.title = interaction || '상호작용할 대상 가까이로 이동하세요.';
  for (const view of Object.values(hud.skills)) view.button.disabled = run.status !== 'running';
  for (const view of Object.values(hud.toolButtons)) view.button.disabled = run.status !== 'running';
  renderConditions(run);
  const tip=run.tutorialHint?.();
  hud.lesson.hidden=!tip || run.status!=='running';
  const firstMove=tip && !tip.key && run.tutorial && !run.tutorial.has('move');
  const movementKeys=['left','up','down','right'].map(key=>keyLabel(bindings[key])).join(' ');
  text(hud.lessonKey,tip?.key?keyLabel(bindings[tip.key]):firstMove?movementKeys:'');
  text(hud.lessonText,tip?.text || '');
  if (settings.cutIns === false && hud.feedback.dataset.kind === 'ultimate') hud.feedbackPortrait.hidden = true;
}

export function battleFeedback(event, settings = {}) {
  if (!hud || !event) return;
  if (event.type === 'skill' || event.type === 'ultimate') {
    const view = hud.skills[event.key];
    if (view && !settings.reducedMotion) {
      clearTimeout(view.castTimeout);
      view.button.classList.add('is-casting');
      view.castTimeout = setTimeout(() => view.button.classList.remove('is-casting'), 260);
    }
  }
  let message, kind = event.type;
  switch (kind) {
    case 'ultimate': message = event.name || '궁극기'; break;
    case 'skillBlocked': message = event.reason; break;
    case 'stagger': message = '공격 지연'; break;
    case 'perfectDodge': message = '완벽 회피'; break;
    case 'promotion': message = event.name || '전직 완료'; break;
    case 'elite': message = '정예 출현'; break;
    case 'phase': case 'bossPhase': message = '보스 페이즈 ' + (event.phase ?? '전환'); break;
    default: return;
  }
  if (!message) return;
  clearTimeout(feedbackTimeout);
  const cutIn = kind === 'ultimate' && settings.cutIns !== false && !settings.reducedMotion;
  hud.feedback.dataset.kind = kind;
  text(hud.feedbackCaption, kind === 'ultimate' ? '궁극기 발동' : kind === 'perfectDodge' ? '회피 성공' : kind === 'skillBlocked' ? '사용 조건' : kind === 'promotion' ? '각성' : '전장 정보');
  hud.feedbackPortrait.hidden = !cutIn;
  if (cutIn) hud.feedbackPortrait.src = './art/portraits/' + (event.hunter || activeRun?.hunter || 'jinwoo') + '.webp';
  text(hud.feedbackLine, message);
  hud.feedback.hidden = false;
  feedbackTimeout = setTimeout(() => { hud.feedback.hidden = true; }, kind === 'ultimate' ? 1400 : 1900);
}
