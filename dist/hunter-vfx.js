import { HUNTER_VFX } from './hunter-vfx-profiles.js';
import { drawHunterMotif } from './hunter-vfx-draw.js';

const setupPatterns = new Set(['guard', 'counter', 'haste', 'stealth', 'transform', 'focus']);
const visuals = new Map();
for (const [hunter, theme] of Object.entries(HUNTER_VFX)) {
  for (const [slot, phases] of Object.entries(theme.skills)) {
    const id=`${hunter}_${slot}`;
    visuals.set(id, { id, palette: theme.palette, phases });
  }
}

export function skillVisual(id, pattern) {
  if (id === 'jinwoo_e1' && pattern === 'stealth') return visuals.get('jinwoo_e3');
  if (id === 'jinwoo_w1' && pattern === 'stun') return visuals.get('jinwoo_w2');
  if (id === 'jinwoo_r1' && pattern === 'focus') return visuals.get('jinwoo_w5');
  return visuals.get(id) ?? null;
}

export function footprintGeometry(effect) {
  const { x, y, shape } = effect;
  const facing = effect.angle ?? effect.castAngle ?? 0;
  const radius = effect.r ?? effect.radius ?? 18;
  const length = effect.length ?? radius;
  const from = { x, y };
  const directional = shape === 'strip' || shape === 'line' || shape === 'cone';
  const to = directional
    ? { x: x + Math.cos(facing) * length, y: y + Math.sin(facing) * length } : from;
  const center = directional ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } : from;
  return { at: center, center, from, to, facing, shape, radius, length, width: effect.width, arc: effect.arc };
}

export function effectPhase(effect) {
  if (!effect.windup) return 'active';
  if (effect.field || effect.duration >= .9 && !setupPatterns.has(effect.pattern)) return 'field';
  return 'cast';
}

export function bodySetup(effect) {
  return effect.windup && setupPatterns.has(effect.pattern) && !effect.counter;
}

export function paintSkill(ctx, visual, phase, geometry, progress, time, reducedMotion, fallback, variant) {
  const motif = visual?.phases[phase] ?? fallback;
  if (!motif) return false;
  return drawHunterMotif(ctx, variant ? { ...motif, ...variant } : motif, visual.palette, geometry,
    { phase, progress, time: time * 1000, reducedMotion });
}
