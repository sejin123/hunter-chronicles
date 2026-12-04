import assert from 'node:assert/strict';
import { CHAPTERS, Run } from '../dist/engine.js';

const STEP = 1 / 30;
const LIMIT = 240 / STEP;
const SEEDS = [37, 79, 173, 311];

function vector(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  return { x: distance ? dx / distance : 0, y: distance ? dy / distance : 0, distance };
}

function nearest(origin, enemies) {
  return enemies.filter(enemy => !enemy.invincible).reduce((best, enemy) => {
    const distance = vector(origin, enemy).distance;
    return distance < best.distance ? { enemy, distance } : best;
  }, { enemy: null, distance: Infinity }).enemy;
}

function threatened(warning, point) {
  const dx = point.x - warning.x;
  const dy = point.y - warning.y;
  const radius = 19;
  if (warning.shape === 'circle') return Math.hypot(dx, dy) < warning.r + radius;
  const forward = dx * Math.cos(warning.angle) + dy * Math.sin(warning.angle);
  const side = dy * Math.cos(warning.angle) - dx * Math.sin(warning.angle);
  if (forward < -radius || forward > warning.length + radius) return false;
  if (warning.shape === 'strip') return Math.abs(side) < warning.width / 2 + radius;
  return Math.hypot(dx, dy) < warning.length + radius &&
    Math.abs(Math.atan2(side, forward)) < warning.arc / 2 + Math.atan2(radius, Math.max(1, forward));
}

function command(run, frame, variant) {
  const p = run.player;
  const goal = run.objective;
  const scripted = ['checkpoint', 'escape', 'extract', 'interact'].includes(goal.type);
  const protective = goal.type === 'defend' || goal.type === 'escort';
  const goalGap = vector(p, goal);
  const target = nearest(protective ? goal : p, run.enemies);
  const targetGap = target ? vector(p, target) : null;
  const angle = (frame / 200 + variant) * Math.PI;
  const orbit = Math.floor(frame / 230 + variant) % 2 ? 1 : -1;
  let movement = { x: Math.cos(angle), y: Math.sin(angle) };
  if (scripted) movement = goalGap;
  else if (protective && (!target || goalGap.distance > (goal.type === 'escort' ? 85 : 117))) movement = goalGap;
  else if (target) {
    const desired = (goal.type === 'defend' ? .57 : .79) * p.range;
    if (targetGap.distance > desired + 16) movement = targetGap;
    else if (targetGap.distance < desired - 18) movement = { x: -targetGap.x, y: -targetGap.y };
    else movement = { x: targetGap.y * orbit, y: -targetGap.x * orbit };
  }
  if (!scripted) {
    const warnings = run.telegraphs.filter(warning => warning.remaining < .55);
    if (warnings.length) {
      const options = [movement, ...Array.from({ length: 12 }, (_, index) => ({
        x: Math.cos(index * Math.PI / 6), y: Math.sin(index * Math.PI / 6),
      }))];
      const cost = option => {
        let total = -(option.x * movement.x + option.y * movement.y);
        for (const warning of warnings) {
          const travel = p.speed * (warning.remaining + .02);
          const point = {
            x: Math.max(23, Math.min(run.width - 23, p.x + option.x * travel)),
            y: Math.max(23, Math.min(run.height - 23, p.y + option.y * travel)),
          };
          if (threatened(warning, point)) total += 5;
        }
        return total;
      };
      movement = options.reduce((best, option) => cost(option) < cost(best) ? option : best);
    }
    if (run.skillReady() && ((targetGap && targetGap.distance < Math.max(150, p.range * 1.24)) ||
          (goal.subgoal && !goal.secondaryProgress && goal.progress >= goal.target))) {
      const aim = targetGap || movement;
      run.step(0, { x: aim.x, y: aim.y, skill: true });
    }
  }
  return {
    x: movement.x, y: movement.y,
    dodge: (frame % 40 === 0 && targetGap?.distance < 40) ||
      run.telegraphs.some(warning => warning.remaining < .055 && threatened(warning, p)),
    interact: scripted && goalGap.distance <= goal.r + 15,
  };
}

function play(hunter, chapter, seed, variant) {
  const run = new Run({ hunter, chapter, seed, profile: {} });
  for (let frame = 0; frame < LIMIT && !run.result; frame++) {
    if (run.status === 'choosing') {
      const upgrade = run.choices.findIndex(option => ['vitals', 'power', 'precision'].includes(option.id));
      run.choose(Math.max(0, upgrade));
    }
    run.step(STEP, command(run, frame, variant));
  }
  return {
    seed, won: !!run.result?.won, reason: run.result?.reason ?? 'timeout',
    stage: run.stage + 1, target: run.objective.type, progress: Math.round(run.objective.progress),
    time: Math.round(run.time), nextChapter: run.result?.nextChapter,
  };
}

const failures = [];
const clears = [];
for (const [hunter, chapters] of Object.entries(CHAPTERS)) {
  for (const [index] of chapters.entries()) {
    const chapter = index + 1;
    let winner;
    const attempts = [];
    for (const [variant, seed] of SEEDS.entries()) {
      const result = play(hunter, chapter, seed, variant);
      attempts.push(result);
      if (!result.won) continue;
      winner = result;
      break;
    }
    if (!winner) {
      failures.push({ hunter, chapter, attempts });
      continue;
    }
    assert.equal(winner.nextChapter, chapter < chapters.length ? chapter + 1 : null);
    clears.push({ hunter, chapter, seed: winner.seed });
  }
}
console.log(JSON.stringify({ cleared: clears.length, failures, clears }, null, 2));
assert.equal(failures.length, 0, 'Every campaign chapter requires a reachable victory using normal engine inputs.');
