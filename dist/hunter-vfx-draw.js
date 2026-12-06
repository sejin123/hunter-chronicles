// Geometry is supplied by combat. This module only draws, and never selects a target.
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (start, end, fraction) => start + (end - start) * fraction;
const direction = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const distance = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);
const point = (from, to, fraction) => ({x:lerp(from.x, to.x, fraction), y:lerp(from.y, to.y, fraction)});
const advance = (from, angle, length) => ({x:from.x + Math.cos(angle) * length, y:from.y + Math.sin(angle) * length});
const oscillate = (time, speed, shift = 0) => Math.sin(time * speed + shift);
const validPoint = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

function translucent(hex, alpha) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  return `${hex}${Math.round(clamp(alpha, 0, 1) * 255).toString(16).padStart(2, '0')}`;
}

function stroke(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function path(ctx, points, close = false) {
  if (points.length < 2) return false;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index++) ctx.lineTo(points[index].x, points[index].y);
  if (close) ctx.closePath();
  return true;
}

function line(ctx, a, b, color, width) {
  path(ctx, [a, b]);
  stroke(ctx, color, width);
}

function diamond(ctx, x, y, radius, color, stretch = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius * stretch);
  ctx.lineTo(x + radius, y);
  ctx.lineTo(x, y + radius * stretch);
  ctx.lineTo(x - radius, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, angle = 0, start = 0, end = TAU) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), angle, start, end);
}

function soften(ctx, x, y, radius, color, opacity) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, translucent(color, opacity));
  light.addColorStop(.35, translucent(color, opacity * .42));
  light.addColorStop(1, translucent(color, 0));
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function groundPath(g) {
  const {ctx, center, facing, radius, geo} = g;
  if (geo.outline?.length > 2) return path(ctx, geo.outline, true);
  const reach = Math.max(1, geo.length ?? radius);
  const origin = geo.from ?? center;
  if (geo.shape === 'strip' || geo.shape === 'line') {
    const offset = (geo.width ?? radius) * .5;
    const startA = advance(origin, facing + Math.PI / 2, offset);
    const startB = advance(origin, facing - Math.PI / 2, offset);
    return path(ctx, [startA, advance(startA, facing, reach), advance(startB, facing, reach), startB], true);
  }
  if (geo.shape === 'cone') {
    const arc = geo.arc ?? Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.arc(origin.x, origin.y, reach, facing - arc / 2, facing + arc / 2);
    ctx.closePath();
    return true;
  }
  ellipse(ctx, center.x, center.y, radius, radius * (geo.groundScale ?? (geo.shape === 'circle' ? 1 : .62)));
  return true;
}

function border(g, fill = 0, reserved = false) {
  const {ctx, tone, core, shadow} = g;
  groundPath(g);
  if (fill) {
    ctx.fillStyle = translucent(shadow, fill);
    ctx.fill();
  }
  ctx.setLineDash(reserved ? [3, 6] : []);
  stroke(ctx, translucent(shadow, .78), 3.8);
  stroke(ctx, translucent(tone, reserved ? .65 : .92), reserved ? 1.1 : 1.8);
  if (!reserved) stroke(ctx, translucent(core, .52), .68);
  ctx.setLineDash([]);
}

// Curved blade with a painted body, a colored bevel and a shorter specular edge.
function blade(g, x, y, angle, length, depth, curve = .3, opacity = 1) {
  const {ctx, shadow, tone, core, reduced} = g;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha *= opacity;
  const tail = -length * .71;
  const tip = length * .29;
  const bulge = -length * curve;
  const body = ctx.createLinearGradient(tail, 0, tip, 0);
  body.addColorStop(0, translucent(shadow, .02));
  body.addColorStop(.46, translucent(shadow, .88));
  body.addColorStop(.84, translucent(tone, .84));
  body.addColorStop(1, translucent(core, .95));
  ctx.beginPath();
  ctx.moveTo(tail, depth * .28);
  ctx.bezierCurveTo(-length * .31, bulge, length * .07, bulge * .85, tip, 0);
  ctx.quadraticCurveTo(-length * .1, bulge * .4 + depth, tail, depth * .28);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tail * .85, depth * .06);
  ctx.bezierCurveTo(-length * .31, bulge, length * .07, bulge * .85, tip, 0);
  stroke(ctx, translucent(tone, .9), reduced ? 1.3 : 1.8);
  ctx.beginPath();
  ctx.moveTo(-length * .25, bulge * .69);
  ctx.quadraticCurveTo(length * .09, bulge * .69, tip, 0);
  stroke(ctx, translucent(core, .94), reduced ? .8 : 1.05);
  ctx.restore();
}

function particles(g, {inward = false, flat = false, fiery = false} = {}) {
  const {ctx, center, radius, progress, tone, core, reduced} = g;
  if (reduced || !g.rich) return;
  const n = clamp(g.count * 2 + 3, 5, 15);
  const travel = inward ? 1 - progress : progress;
  for (let index = 0; index < n; index++) {
    const angle = index * 2.39996 + .6;
    const length = radius * (.12 + travel * (.4 + (index % 5) * .09));
    const x = center.x + Math.cos(angle) * length;
    const y = center.y + Math.sin(angle) * length * (flat ? .62 : .83);
    const elevation = flat ? 0 : (fiery ? 22 : 11) * Math.sin(progress * Math.PI);
    const end = {x, y:y - elevation};
    const start = advance(end, angle + Math.PI, (fiery ? 8 : 5) + index % 4);
    line(ctx, start, end, translucent(tone, .67), index % 3 ? 1 : 1.4);
    if (!(index % 3)) diamond(ctx, end.x, end.y, 1.25, core);
  }
}

function spark(g, x, y, size, angle = g.facing) {
  const {ctx, tone, core, reduced, rich} = g;
  if (rich && !reduced) soften(ctx, x, y, size * 1.7, tone, .26);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const detail = reduced ? 1 : 1.8;
  const a = size * detail;
  path(ctx, [{x:-a * .82, y:0}, {x:0, y:-size * .12}, {x:a, y:0}, {x:0, y:size * .17}], true);
  ctx.fillStyle = translucent(tone, .8);
  ctx.fill();
  line(ctx, {x:-a * .52, y:0}, {x:a * .86, y:0}, core, 1.1);
  line(ctx, {x:0, y:-size * .62}, {x:0, y:size * .62}, translucent(core, .86), .9);
  ctx.restore();
}

function slash(g) {
  const {at, facing, count, variant, phase, geo} = g;
  const span = phase === 'active' ? clamp((geo.length ?? g.radius) * .86, 46, 139) : 40;
  const n = Math.min(g.reduced ? 2 : 5, count);
  const tilt = variant === 'vertical' ? -1.25 : -.35;
  const turn = variant === 'cross' ? .82 : variant === 'parallel' ? .09 : .23;
  for (let index = 0; index < n; index++) {
    const shift = index - (n - 1) / 2;
    const crossing = variant === 'cross' ? (index % 2 ? turn : -turn) : tilt + shift * turn;
    const base = phase === 'active' && geo.shape === 'cone' ? advance(g.from, facing, span * .76) : at;
    blade(g, base.x, base.y + shift * 6, facing + crossing, span * (1 - .115 * index), g.width * 2.1,
      variant === 'crescent' || variant === 'ghost' ? .47 : variant === 'parallel' || variant === 'cross' ? .045 : .21,
      index ? .87 - index * .10 : 1);
  }
  if (phase === 'hit') spark(g, at.x, at.y, 4.2, facing - .2);
}

function claw(g) {
  const {at, facing, count, phase, variant, width, geo} = g;
  const n = Math.min(g.reduced ? 3 : 6, count);
  const length = phase === 'hit' || phase === 'status' ? 34 : clamp((geo.length ?? g.radius) * .83, 42, 138);
  const angle = facing + (variant === 'uppercut' ? -1.17 : -.35);
  const base = phase === 'active' && geo.shape === 'cone' ? advance(g.from, facing, length * .78) : at;
  for (let index = 0; index < n; index++) {
    const offset = index - (n - 1) / 2;
    const p = advance(base, angle + Math.PI / 2, offset * Math.max(4, width * 1.48));
    const turn = variant === 'cross' ? (index % 2 ? .53 : -.37) : variant === 'orbit' ? offset * .31 : offset * .08;
    const bend = variant === 'uppercut' || variant === 'crescent' || variant === 'orbit' ? .34 : .15;
    blade(g, p.x, p.y, angle + turn, length * (1 - Math.abs(offset) * .145), width * 1.6,
      bend, 1 - Math.abs(offset) * .105);
  }
  if (phase === 'hit') particles({...g, center:at, radius:22}, {flat:true});
}

function flames(ctx, x, y, width, height, tone, core, sway = 0) {
  const paint = ctx.createLinearGradient(x, y, x, y - height);
  paint.addColorStop(0, translucent(core, .96));
  paint.addColorStop(.25, translucent(tone, .91));
  paint.addColorStop(1, translucent(tone, .17));
  ctx.beginPath();
  ctx.moveTo(x - width * .5, y);
  ctx.bezierCurveTo(x - width, y - height * .26, x + width * .38, y - height * .42, x + sway, y - height);
  ctx.bezierCurveTo(x + sway + width, y - height * .51, x + width * .21, y - height * .30, x + width * .61, y);
  ctx.quadraticCurveTo(x + width * .06, y + width * .37, x - width * .5, y);
  ctx.fillStyle = paint;
  ctx.fill();
}

function bolt(g) {
  const {ctx, at, facing, radius, width, shadow, tone, core, reduced, rich, variant, geo} = g;
  const size = clamp(geo.projectileRadius ?? radius, 2.5, 10);
  const tail = reduced ? 11 : variant === 'dragon' ? 55 : variant === 'parallel' ? 44 : 33;
  const fire = g.palette.family === 'fire';
  if (rich && !reduced) soften(ctx, at.x, at.y, size * 3.1, tone, fire ? .25 : .16);
  ctx.translate(at.x, at.y);
  ctx.rotate(facing);
  const trail = ctx.createLinearGradient(-tail, 0, size, 0);
  trail.addColorStop(0, translucent(tone, 0));
  trail.addColorStop(.62, translucent(tone, .6));
  trail.addColorStop(1, core);
  ctx.beginPath();
  ctx.moveTo(-tail, 0);
  if (fire && variant !== 'parallel') {
    ctx.bezierCurveTo(-tail * .48, -size * .32, -size * 1.7, -size * 1.69, size * .76, -size * .8);
    ctx.quadraticCurveTo(size * 2.2, 0, size * .72, size * .71);
    ctx.bezierCurveTo(-size * 1.86, size * 1.65, -tail * .56, size * .1, -tail, 0);
  } else {
    ctx.lineTo(-size, -width * .59);
    ctx.lineTo(size * 1.43, 0);
    ctx.lineTo(-size, width * .58);
  }
  ctx.closePath();
  ctx.fillStyle = trail;
  ctx.fill();
  if (variant === 'dragon') {
    path(ctx, [{x:-size * 1.35, y:-size * .27}, {x:-size * 2.22, y:-size * 1.43}, {x:size * .36, y:-size * .68},
      {x:size * 1.66, y:-size * .16}, {x:size * 1.46, y:size * .38}, {x:-size * 1.43, y:size * .56}], true);
    ctx.fillStyle = translucent(shadow, .85);
    ctx.fill();
    stroke(ctx, tone, 1.4);
    diamond(ctx, size * .21, -size * .22, 1.2, core, .7);
    line(ctx, {x:size * .38, y:size * .13}, {x:size * 1.26, y:size * .1}, core, .85);
  } else if (fire && variant !== 'parallel') {
    ellipse(ctx, 0, 0, size * .7, size * .58);
    ctx.fillStyle = core;
    ctx.fill();
  } else {
    line(ctx, {x:-tail * .65, y:0}, {x:size, y:0}, core, 1.03);
  }
  if (rich && !reduced) {
    line(ctx, {x:-tail * .8, y:size * .68}, {x:-size * 1.8, y:size * .48}, translucent(tone, .66), 1.15);
    line(ctx, {x:-tail * .62, y:-size * .65}, {x:-size * 1.3, y:-size * .51}, translucent(tone, .57), .95);
  }
}

function beam(g) {
  const {ctx, from, to, core, tone, width, palette, variant, progress, rich, reduced} = g;
  if (distance(from, to) < 1) return;
  const angle = direction(from, to);
  const side = angle + Math.PI / 2;
  const reserved = variant === 'reserved';
  let control = point(from, to, .5);
  if (variant === 'return') control = advance(control, side, Math.min(distance(from, to) * .29, 32));
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(control.x, control.y, to.x, to.y);
  if (reserved) ctx.setLineDash([3, 7]);
  if (!reserved && rich && !reduced) stroke(ctx, translucent(tone, .18), width * 4.8);
  stroke(ctx, translucent(tone, reserved ? .52 : .68), reserved ? 1 : width * 1.55);
  stroke(ctx, translucent(core, reserved ? .48 : .91), reserved ? .55 : Math.max(.85, width * .46));
  ctx.setLineDash([]);
  if (reserved) {
    diamond(ctx, from.x, from.y, 2.5, tone, 1.4);
    diamond(ctx, to.x, to.y, 2.5, core, 1.4);
  } else if (rich && !reduced && palette.family === 'fire') {
    for (let index = 1; index < 8; index++) {
      const f = (index / 8 + progress * .22) % 1;
      const p = advance(point(from, to, f), side, (index % 2 ? -1 : 1) * (2 + index % 3));
      line(ctx, p, advance(p, angle, 4 + index % 2), translucent(tone, .8), .85);
    }
  }
}

function fan(g) {
  const {ctx, facing, geo, radius, count, tone, core, shadow, variant, reduced, rich, progress} = g;
  const center = geo.shape === 'cone' ? g.from : g.center;
  const arc = geo.arc ?? Math.PI * .59;
  const range = geo.length ?? radius;
  const start = facing - arc / 2;
  const end = facing + arc / 2;
  const inset = variant === 'crescent' ? .1 : .15;
  if (geo.shape === 'cone' || geo.outline) border(g, .12);
  const n = reduced ? 1 : Math.min(count, 5);
  for (let index = 0; index < n; index++) {
    const r = range * (1 - inset * index);
    const trim = index * .045;
    const a = advance(center, start + trim, r);
    const b = advance(center, end - trim, r);
    const thickness = Math.max(3, g.width * (1.1 + .2 * index));
    const middle = advance(center, facing, r - thickness * (1 + .46 * index));
    const highlight = advance(center, facing, range * .8);
    const wash = ctx.createLinearGradient(center.x, center.y, highlight.x, highlight.y);
    wash.addColorStop(0, translucent(shadow, 0));
    wash.addColorStop(.66, translucent(shadow, .67));
    wash.addColorStop(1, translucent(tone, .63 - index * .055));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.arc(center.x, center.y, r, start + trim, end - trim);
    ctx.quadraticCurveTo(middle.x, middle.y, a.x, a.y);
    ctx.fillStyle = wash;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(center.x, center.y, r, start + trim, end - trim);
    stroke(ctx, translucent(index === 0 ? core : tone, index === 0 ? .94 : .46), index === 0 ? 1.65 : .89);
    if (rich && !reduced && variant === 'dragon') {
      const p = point(a, b, .31 + (index % 3) * .18);
      const flicker = Math.sin(index * 1.72 + progress * 5) * 6;
      flames(ctx, p.x, p.y, thickness * .73, 16 + index * 3, tone, core, flicker);
    }
  }
}

function ring(g) {
  const {ctx, center, radius, progress, phase, count, width, tone, core, shadow, variant, geo, reduced} = g;
  const trueFootprint = geo.shape || geo.outline;
  const inward = variant === 'inward';
  if (trueFootprint) border(g, phase === 'field' ? .15 : 0, variant === 'reserved');
  const n = reduced ? 1 : Math.min(count, 5);
  for (let index = 0; index < n; index++) {
    const f = clamp(progress * .86 + .3 - index * .14, .19, .92);
    const run = reduced ? .82 : inward ? 1 - f * .82 : f;
    const rx = radius * run;
    const ry = rx * (geo.shape === 'circle' ? 1 : .62);
    const start = variant === 'orbit' ? index * 1.17 + progress * (reduced ? 0 : 1.2) - 1.84 : 0;
    const end = variant === 'orbit' ? start + Math.PI * (index % 2 ? 1.07 : 1.26) : TAU;
    ellipse(ctx, center.x, center.y, rx, ry, 0, start, end);
    stroke(ctx, translucent(shadow, .67 - index * .07), width * 2 + 1);
    stroke(ctx, translucent(tone, .87 - index * .12), width * (1 - index * .115));
    if (!index) stroke(ctx, translucent(core, .75), .77);
  }
  if (variant === 'inward') particles(g, {inward:true, flat:true});
  if (variant === 'crack') fracture(g, radius * .64);
  if (variant === 'vertical' && g.palette.family === 'fire') {
    const n = reduced ? 3 : 8;
    for (let index = 0; index < n; index++) {
      const angle = index * TAU / n;
      const p = advance(center, angle, radius * (.58 + index % 3 * .08));
      const height = (reduced ? 9 : 12 + Math.sin(index + progress * Math.PI) ** 2 * 24) * (1 - progress * .52);
      flames(ctx, p.x, p.y, width * 1.1, height, tone, core, reduced ? 0 : index % 3 - 1);
    }
  }
}

function fracture(g, crackRadius) {
  const {ctx, center, shadow, tone, core, facing, count, variant, progress, reduced} = g;
  const n = reduced ? Math.min(count, 3) : Math.max(3, Math.min(count + 1, 8));
  for (let index = 0; index < n; index++) {
    const angle = index * TAU / n + facing;
    const length = crackRadius * (.57 + (index % 4) * .105);
    const a = advance(center, angle, length * .12);
    const b = advance(center, angle + (index % 2 ? .24 : -.33), length * .54);
    const c = advance(center, angle - .14, length * .70);
    const d = advance(center, angle, length);
    path(ctx, [a, b, c, d]);
    stroke(ctx, shadow, 3.6);
    stroke(ctx, translucent(tone, .66), 1.6);
    if (progress < .48 || reduced) line(ctx, a, b, translucent(core, .81), .85);
    if (index % 2 === 0 && variant !== 'reserved') {
      line(ctx, b, advance(b, angle + .82, length * .29), translucent(tone, .53), .9);
    }
  }
}

function burst(g) {
  const {ctx, at, center, facing, radius, phase, progress, variant, palette, reduced, rich, count, width, tone, core} = g;
  const area = g.geo.shape || g.geo.outline;
  if (area) border(g, variant === 'crack' ? .14 : .075);
  if (variant === 'crack') fracture(g, radius * (area ? .91 : 1.24));
  if (phase === 'hit') {
    spark(g, at.x, at.y, clamp(radius * .35, 4.8, 11), facing);
    if (variant === 'talon') claw({...g, count:3, variant:'parallel'});
    if (variant === 'cross') spark(g, at.x, at.y, 4.5, facing - Math.PI / 3);
    if (palette.family === 'fire' && !reduced) flames(ctx, at.x, at.y + 2, 4, 15, tone, core);
    particles({...g, center:at, radius:clamp(radius, 12, 24)}, {fiery:palette.family === 'fire'});
    return;
  }
  if (variant !== 'crack' && !reduced && rich) soften(ctx, center.x, center.y, radius * .83, tone, .32 * (1 - progress));
  const n = reduced ? Math.min(3, count) : Math.min(9, count + 3);
  const swell = reduced ? .81 : variant === 'inward' ? 1 - progress * .76 : .44 + progress * .52;
  for (let index = 0; index < n; index++) {
    const angle = facing + index * TAU / n + (variant === 'vertical' ? -Math.PI / 2 : 0);
    const length = radius * swell * (.69 + index % 3 * .105);
    const start = advance(center, angle, length * .22);
    const end = advance(center, angle, length);
    line(ctx, start, end, translucent(tone, .8), Math.max(1, width * .73));
    line(ctx, start, advance(end, angle + Math.PI, length * .31), core, .9);
  }
  particles(g, {inward:variant === 'inward', flat:variant === 'crack', fiery:palette.family === 'fire'});
}

function pillar(g) {
  const {ctx, center, radius, count, width, progress, tone, core, palette, reduced, rich} = g;
  const fire = palette.family === 'fire';
  border(g, fire ? .17 : .08);
  const n = reduced ? 1 : Math.min(count, 7);
  const h = clamp(radius * 1.47, 26, 154) * (reduced ? .67 : .74 + .26 * Math.sin(progress * Math.PI));
  const spread = radius * .15;
  for (let index = 0; index < n; index++) {
    const x = center.x + (index - (n - 1) / 2) * spread;
    const y = center.y + index % 2 * 3;
    const column = h * (1 - Math.abs(index - (n - 1) / 2) * .11);
    const sway = reduced ? 0 : Math.sin(index * 1.4 + progress * 6) * spread * .46;
    if (fire) flames(ctx, x, y, clamp(width * 2.3, 4, 23), column, tone, core, sway);
    else {
      const foot = {x, y};
      const peak = {x:x + sway, y:y - column};
      line(ctx, foot, peak, translucent(tone, .49), width * 2.8);
      line(ctx, foot, peak, translucent(core, .88), index === (n - 1) / 2 ? 2.3 : 1.05);
      diamond(ctx, x, y, 3.2, translucent(core, .82), 1.3);
    }
  }
  if (rich && !reduced) soften(ctx, center.x, center.y, radius * .72, tone, .22);
  particles(g, {fiery:fire});
}

function zone(g) {
  const {ctx, center, radius, core, tone, shadow, palette, variant, count, time, geo, reduced} = g;
  const reserved = variant === 'reserved';
  const fire = palette.family === 'fire';
  const dark = palette.family === 'shadow';
  border(g, reserved ? .13 : dark || fire ? .43 : .19, reserved);
  if (reserved) {
    diamond(ctx, center.x, center.y, 3.3, translucent(tone, .78), 1.18);
    return;
  }
  ctx.save();
  groundPath(g);
  ctx.clip();
  if (variant === 'crack' || fire) {
    fracture({...g, progress:reduced ? 0 : (time * .0014) % 1, shadow}, radius * .89);
  } else {
    const n = reduced ? Math.min(4, count) : Math.min(8, count + 3);
    const z = geo.shape === 'circle' ? 1 : geo.groundScale ?? .62;
    for (let index = 0; index < n; index++) {
      const angle = index * TAU / n + .3;
      const x = center.x + Math.cos(angle) * radius * .88;
      const y = center.y + Math.sin(angle) * radius * .88 * z;
      const k = reduced ? .7 : .57 + .35 * oscillate(time, .003, index * 1.4);
      const at = {x,y};
      line(ctx, advance(at, angle + Math.PI, 3), advance(at, angle, 5), translucent(tone, .84), 1.2);
      diamond(ctx, x, y, k * 2.15, translucent(core, .73), 1.46);
    }
    ellipse(ctx, center.x, center.y, radius * .74, radius * .74 * z);
    ctx.setLineDash([10, 12]);
    ctx.lineDashOffset = reduced ? 0 : -time * .006;
    stroke(ctx, translucent(tone, .45), .92);
  }
  ctx.restore();
}

function groundLine(g) {
  const {ctx, from, to, geo, variant, tone, core, width, palette, reduced, phase, progress, count} = g;
  const length = distance(from, to);
  if (length < 1) return;
  const facing = direction(from, to);
  const fire = palette.family === 'fire';
  const reserved = variant === 'reserved' || phase === 'cast';
  const drawBorder = geo.shape || geo.outline;
  if (drawBorder) border(g, .12, reserved);
  if (variant === 'refract') {
    const height = (geo.width ?? 26) * .85;
    const wash = ctx.createLinearGradient(from.x, from.y - height, from.x, from.y);
    wash.addColorStop(0, translucent(tone, 0));
    wash.addColorStop(.67, translucent(tone, .19));
    wash.addColorStop(1, translucent(core, .49));
    path(ctx, [from, to, {x:to.x, y:to.y-height}, {x:from.x, y:from.y-height}], true);
    ctx.fillStyle = wash;
    ctx.fill();
    const n = reduced ? 3 : 8;
    for (let index = 0; index < n; index++) {
      const p = point(from, to, index / (n - 1));
      const flicker = reduced ? 0 : oscillate(g.time, .006, index) * 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + flicker, p.y - height * .42, p.x - flicker, p.y - height);
      stroke(ctx, translucent(tone, .76), index % 2 ? .75 : 1.35);
    }
    return;
  }
  const lanes = Math.min(variant === 'parallel' ? 3 : 1, count);
  for (let index = 0; index < lanes; index++) {
    const side = (index - (lanes - 1) / 2) * (geo.width ?? width) * .28;
    const a = advance(from, facing + Math.PI / 2, side);
    const b = advance(to, facing + Math.PI / 2, side);
    beam({...g, from:a, to:b, variant:reserved ? 'reserved' : '', rich:false});
    const steps = Math.min(reduced ? 8 : 16, Math.max(2, Math.floor(length / 14)));
    for (let step = 1; step < steps; step++) {
      const p = point(a, b, step / steps);
      const h = (reduced ? 7 : 8 + 13 * Math.sin(step * 1.28 + progress * 2.5) ** 2) * (reserved ? .34 : 1);
      if (fire && !reserved) {
        flames(ctx, p.x, p.y, width * 1.16, h, tone, core, reduced ? 0 : step % 3 - 1);
      } else {
        line(ctx, {x:p.x - 1.8, y:p.y + 1}, {x:p.x + .9, y:p.y - h}, translucent(tone, .73), .9);
        if (!reserved) diamond(ctx, p.x, p.y, 1.1, core, 1.4);
      }
    }
  }
}

function shield(g) {
  const {ctx, at, facing, radius, variant, palette, tone, core, shadow, reduced, time, phase} = g;
  const r = clamp(radius, 13, 40);
  const fire = palette.family === 'fire';
  const center = {x:at.x, y:at.y - (phase === 'hit' ? 0 : r * .37)};
  const twist = Math.cos(facing) < 0 ? -.18 : .18;
  const shift = reduced ? 0 : oscillate(time, .005) * .09;
  const vertical = r * (variant === 'refract' ? 1.16 : 1.06);
  if (variant === 'cross') {
    const middle = advance(center, facing, r * .55);
    blade(g, middle.x, middle.y, facing + .71, r * 1.77, 3.2, .042);
    blade(g, middle.x, middle.y, facing - .73, r * 1.62, 2.5, .05, .88);
    return;
  }
  for (let side = 0; side < 2; side++) {
    ellipse(ctx, center.x, center.y, r * (side ? .81 : 1), vertical, twist * (side ? -1 : 1),
      -1.25 + side * 2.92 + shift, 1.18 + side * 2.92 + shift);
    stroke(ctx, translucent(shadow, fire ? .72 : .59), side ? 4 : 6);
    stroke(ctx, translucent(tone, side ? .74 : .83), side ? 1.35 : 2.1);
    if (!side) stroke(ctx, translucent(core, .76), .8);
  }
  if (variant === 'talon' || palette.family === 'beast') {
    for (let index = -1; index <= 1; index++) {
      const x = center.x + index * r * .56;
      const y = center.y - r * .28 - Math.abs(index) * r * .04;
      path(ctx, [{x:x-r*.2,y}, {x,y:y-r*.28}, {x:x+r*.2,y}, {x:x+r*.18,y:y+r*.25}, {x:x-r*.14,y:y+r*.32}], true);
      ctx.fillStyle = translucent(shadow, .74);
      ctx.fill();
      stroke(ctx, translucent(tone, .82), 1.25);
    }
  }
}

function dash(g) {
  const {from, to, facing, count, reduced, variant, width, phase, at} = g;
  const length = Math.min(distance(from, to), reduced ? 44 : 178);
  if (length < 1) {
    if (phase === 'status') {
      blade(g, at.x, at.y - 2, facing, 22, width, .14, .7);
      blade(g, at.x, at.y - 11, facing, 13, width * .61, .08, .53);
    }
    return;
  }
  const n = reduced ? 1 : Math.min(count, 5);
  for (let index = 0; index < n; index++) {
    const y = (index - (n - 1) / 2) * width * 2.25;
    const fromSide = advance(advance(to, facing + Math.PI, length * .33), facing + Math.PI / 2, y);
    const curve = variant === 'crescent' || variant === 'ghost' ? .24 : .043;
    blade(g, fromSide.x, fromSide.y, facing + (variant === 'return' ? .16 : index % 2 * .06), length * (1 - index * .11),
      width * (index === 0 ? 1.61 : 1), curve, index ? .62 : 1);
  }
}

function portal(g) {
  const {ctx, center, count, radius, variant, tone, core, shadow, phase, progress, reduced} = g;
  const enclosing = g.geo.outline || g.geo.shape;
  border({...g, geo:enclosing ? g.geo : {...g.geo, groundScale:.38}}, .62, variant === 'reserved');
  const lift = phase === 'status' ? 0 : Math.sin(progress * Math.PI) * 11;
  const n = reduced ? 2 : Math.min(7, count + 2);
  for (let index = 0; index < n; index++) {
    const angle = index * TAU / n + .36;
    const x = center.x + Math.cos(angle) * radius * .75;
    const y = center.y + Math.sin(angle) * radius * .25;
    const crest = {x:x + Math.sin(angle) * 5, y:y - (variant === 'ghost' ? radius * .6 : 6) - (reduced ? 0 : lift)};
    const root = {x:center.x + Math.cos(angle) * radius * .25, y:center.y + Math.sin(angle) * radius * .09};
    path(ctx, [root, {x,y}, crest, {x:x + Math.cos(angle) * 5,y:y + 2}], true);
    ctx.fillStyle = translucent(shadow, .82);
    ctx.fill();
    line(ctx, {x,y}, crest, translucent(tone, .79), 1.35);
    if (!(index % 2)) diamond(ctx, crest.x, crest.y, 1.18, core, 1.4);
  }
}

function veil(g) {
  const {ctx, center, radius, phase, shadow, tone, reduced} = g;
  portal({...g, variant:'ghost', count:reduced ? 1 : 3});
  const ry = clamp(radius * 1.12, 9, 35);
  const mid = phase === 'status' ? .49 : .63;
  const paint = ctx.createLinearGradient(center.x,center.y - ry * 1.7,center.x,center.y);
  paint.addColorStop(0, translucent(shadow, 0));
  paint.addColorStop(mid, translucent(shadow, .29));
  paint.addColorStop(1, translucent(tone, .078));
  ellipse(ctx, center.x, center.y - ry * .6, radius * .48, ry);
  ctx.fillStyle = paint;
  ctx.fill();
}

function link(g) {
  const {from, to, points, variant, progress, reduced, rich, core, tone} = g;
  const destinations = points.length ? points : [to];
  for (let index = 0; index < destinations.length; index++) {
    const a = variant === 'chain' && index !== 0 ? destinations[index - 1] : from;
    const b = destinations[index];
    const returning = variant === 'return' || variant === 'inward';
    if (distance(a, b) < 1) continue;
    beam({...g, from:returning ? b : a, to:returning ? a : b, variant:returning ? 'return' : ''});
    if (!reduced && rich && returning) {
      const p = point(b, a, progress);
      diamond(g.ctx, p.x, p.y, 1.8, core, 1.1);
      line(g.ctx, p, point(b, a, Math.max(0, progress - .14)), translucent(tone, .76), 1.1);
    }
  }
}

function mark(g) {
  const {ctx, at, radius, tone, core, shadow, variant, reduced, time, phase} = g;
  const r = clamp(radius * .75, 6.5, 16);
  const y = at.y - (phase === 'status' ? r * .44 : 0);
  const a = reduced ? 0 : oscillate(time, .002) * .18;
  ellipse(ctx, at.x, y, r, r * .67, 0, -.59 + a, 2.1 + a);
  stroke(ctx, shadow, 3.2);
  stroke(ctx, translucent(tone, .92), 1.5);
  ellipse(ctx, at.x, y, r, r * .67, 0, 2.35 + a, 5.38 + a);
  stroke(ctx, translucent(tone, .83), 1.25);
  diamond(ctx, at.x, y, variant === 'crack' ? .96 : 2.7, core, 1.45);
  for (const turn of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const outer = {x:at.x + Math.cos(turn) * r * 1.31, y:y + Math.sin(turn) * r * .94};
    const inner = {x:at.x + Math.cos(turn) * r * .80, y:y + Math.sin(turn) * r * .52};
    line(ctx, inner, outer, translucent(core, .82), .9);
  }
}

function embers(g) {
  const {ctx, at, radius, count, tone, core, phase, palette, time, reduced, variant} = g;
  const n = reduced ? 2 : Math.min(count + 2, 9);
  const fire = palette.family === 'fire';
  if (phase === 'hit') spark(g, at.x, at.y, 5.4);
  for (let index = 0; index < n; index++) {
    const t = reduced ? .45 : (time * .0014 + index * .217) % 1;
    const into = variant === 'inward' ? 1 - t : 1;
    const x = at.x + ((index * 1.66) % 2 - 1) * clamp(radius * .54, 5, 13) * into;
    const y = at.y - 1 - (variant === 'inward' ? into : t) * (fire ? 14 : 5);
    const size = (index % 3 === 0 ? 2.12 : 1.32) * (1 - t * .38);
    if (fire && index % 2 && !reduced) flames(ctx, x, y, size * .85, 5 + t * 4, tone, core);
    else diamond(ctx, x, y, size, index % 2 ? core : tone, 1.22);
  }
}

function runes(g) {
  if (g.phase === 'field' || g.phase === 'cast' || g.phase === 'active') zone(g);
  else mark(g);
}

function summon(g) {
  const {points, center, phase, facing, radius, count} = g;
  for (const at of points.length ? points : [center]) {
    portal({...g, center:at, radius:Math.min(radius, 25), count:Math.min(count, 3), geo:{}});
    if (phase === 'status') {
      blade(g, at.x + Math.cos(facing) * 7, at.y - 14, facing - .28, 25, 1.9, .09, .83);
    }
  }
}

const motifs = {slash, claw, bolt, beam, fan, ring, burst, pillar, zone, line:groundLine, shield, dash, veil, portal, link, mark, embers, runes, summon};

export function drawHunterMotif(ctx, motif, palette, geometry, options = {}) {
  if (!Object.hasOwn(motifs, motif?.kind) || !validPoint(geometry?.at)) return false;
  const draw = motifs[motif.kind];
  const phase = options.phase ?? 'active';
  const progress = clamp(options.progress ?? 0, 0, 1);
  const reduced = Boolean(options.reducedMotion);
  const persistent = phase === 'field' || phase === 'status' || phase === 'travel' && motif.kind === 'bolt';
  if (!persistent && progress >= 1) return true;
  const at = geometry.at;
  const center = validPoint(geometry.center) ? geometry.center : at;
  const from = validPoint(geometry.from) ? geometry.from : at;
  const facing = Number.isFinite(geometry.facing) ? geometry.facing : validPoint(geometry.to) ? direction(from, geometry.to) : 0;
  const radius = Math.max(1, geometry.radius || (geometry.width ?? 40) * .5);
  const to = validPoint(geometry.to) ? geometry.to : advance(from, facing, radius);
  const points = geometry.points?.filter(validPoint) ?? [];
  const glow = palette?.glow ?? '#ae8ded';
  const core = palette?.core ?? '#fff5e4';
  const tone = palette?.[motif.tone] ?? glow;
  const shadow = palette?.shadow ?? '#19102a';
  const fade = persistent ? 1 : Math.min(1, (1 - progress) * (reduced ? 3 : 3.6));
  const rich = options.rich !== false && !reduced;
  const time = reduced ? 0 : options.time ?? 0;

  ctx.save();
  ctx.globalAlpha *= (options.opacity ?? 1) * fade * (reduced ? .82 : 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw({ctx, at, center, from, to, points, facing, radius, phase, progress, reduced, rich, time, geo:geometry,
    core, tone, shadow, palette:palette ?? {}, variant:motif.variant, width:clamp(motif.width ?? 2.2, .65, 9), count:clamp(Math.floor(motif.count ?? 3), 1, 10)});
  ctx.restore();
  return true;
}
