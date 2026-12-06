import { after, watch, circle, strip, segment, endpoint, dashTo, targetsIn, living } from './remaster-core.js';

function sweepFlight(run, skill, from, to, damage, returning=false) {
  const flightTime = .15;
  const started = run.time;
  const hit = new Set();
  let previous = from;
  const angle=Math.atan2(to.y-from.y,to.x-from.x);
  run.skillProjectile(skill, from, to, returning);
  // Sweep only the distance travelled this tick; each enemy can be cut once per leg.
  watch(run, flightTime + .1, () => {
    const t = Math.min(1, (run.time - started) / flightTime);
    const current = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    const blade = segment(previous, current, 18);
    for (const enemy of targetsIn(run, blade)) {
      if (hit.has(enemy.id)) continue;
      hit.add(enemy.id);
      run.strike(skill, enemy, damage, angle);
    }
    previous = current;
    return t >= 1;
  });
}

function returningCut(run, skill, aim, damage) {
  const from = { x: run.player.x, y: run.player.y };
  const tip = endpoint(from, aim.angle, skill.castRange);
  // Keep the turnaround on the field; shots aimed towards a boundary can still return.
  tip.x = Math.max(0, Math.min(run.width, tip.x));
  tip.y = Math.max(0, Math.min(run.height, tip.y));
  sweepFlight(run, skill, from, tip, damage * .8);
  after(run, .34, () => {
    const destination = { x: run.player.x, y: run.player.y };
    sweepFlight(run, skill, tip, destination, damage * 1.05, true);
  });
}

function bladeSnare(run, skill, aim, damage) {
  const length = Math.min(168, skill.castRange * .8);
  const across = aim.angle + Math.PI / 2;
  const first = endpoint(aim, across, -length / 2);
  const blade = strip(first.x, first.y, across, length, 18);
  const tell = run.skillEffect(skill, blade, skill.duration, true);
  const armedAt = run.time + .18;
  const expiresAt = run.time + skill.duration;
  watch(run, skill.duration, () => {
    if (run.time >= expiresAt) return true;
    if (run.time < armedAt) return false;
    const caught = targetsIn(run, blade);
    if (!caught.length) return false;
    tell.remaining = 0;
    run.skillEffect(skill, blade, .26);
    for (const enemy of caught) run.strike(skill, enemy, damage * 1.25);
    return true;
  });
}

function crossingStep(run, skill, aim, damage) {
  const p = run.player;
  const start = { x: p.x, y: p.y };
  const facing = Math.atan2(p.facingY, p.facingX);
  const retreat = endpoint(start, facing + Math.PI * .75, Math.min(110, skill.castRange * .5));
  dashTo(run, skill, retreat);
  const center = endpoint(start, facing, 18);
  const length = Math.min(116, skill.castRange * .58);
  const angle = facing + Math.PI / 4;
  const first = endpoint(center, angle, -length / 2);
  run.impact(skill, strip(first.x, first.y, angle, length, 32), damage);
}

function triangleRoute(run, skill, aim, damage) {
  const p = run.player;
  const range = enemy => Math.hypot(enemy.x - p.x, enemy.y - p.y);
  const targets = targetsIn(run, circle(p.x, p.y, skill.castRange))
    .sort((a, b) => range(a) - range(b)).slice(0, 3);
  if (!targets.length) return;
  for (const enemy of targets) run.skillEffect(skill, circle(enemy.x, enemy.y, 11), .12, true);
  const vertex = enemy => ({ x: enemy.x, y: enemy.y });
  if (targets.length === 1) {
    const enemy = targets[0], id = enemy.id;
    for (let i = 0; i < 3; i++) {
      after(run, .12 + i * .18, () => {
        if (enemy.id !== id || !living(run, enemy)) return;
        const angle = aim.angle + (i % 2 ? -.8 : .8);
        const from = endpoint(enemy, angle, -22);
        run.skillEffect(skill, strip(from.x, from.y, angle, 44, 24), .16, false, i === 2);
        run.strike(skill, enemy, damage * .45);
      });
    }
    return;
  }
  // Mark the positions at cast time so the telegraph and all three edges agree.
  const vertices = targets.map(vertex);
  vertices.forEach((from, i) => {
    const to = vertices[(i + 1) % vertices.length];
    const edge = segment(from, to, 24);
    const delay = .12 + i * .18;
    run.skillEffect(skill, edge, delay, true);
    after(run, delay, () => run.impact(skill, edge, damage * .65, i === vertices.length - 1));
  });
}

function fallingBlossom(run, skill, aim, damage) {
  const blade = strip(run.player.x, run.player.y, aim.angle, skill.castRange, 32);
  run.skillEffect(skill, blade, .55, true);
  after(run, .55, () => run.impact(skill, blade, damage * 1.55, true));
}

export const haeinSpells = {
  haein_q5: returningCut,
  haein_w5: bladeSnare,
  haein_e5: crossingStep,
  haein_r4: triangleRoute,
  haein_r5: fallingBlossom,
};
