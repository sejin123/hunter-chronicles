// Remaster art is registered to ground coordinates; the portrait sprites stand
// above those coordinates. No camera, battle state, or wall-clock input here.
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const unit = n => clamp(n, 0, 1);
const easeOut = n => 1 - (1 - unit(n)) ** 3;
const fadeAfter = (p, start) => unit((1 - p) / (1 - start));
const roots = {
  jinwoo_q4: 'jinwoo', haein_e2: 'haein', yoonho_q3: 'yoonho', jongin_r1: 'jongin',
};

export function isRemasteredImpact(effect) {
  return !!effect && Object.hasOwn(roots, effect.skillId) &&
    (effect.skillId !== 'haein_e2' || effect.counter === true);
}

function angleFor(effect) {
  // Circles have no orientation; the simulation records the actual aim separately.
  if (Number.isFinite(effect.castAngle)) return effect.castAngle;
  if (Number.isFinite(effect.angle)) return effect.angle;
  if (Number.isFinite(effect.targetX) && Number.isFinite(effect.targetY))
    return Math.atan2(effect.targetY - effect.y, effect.targetX - effect.x);
  return 0;
}

// Mirror west-facing brushwork about its contact rather than turning the
// painting upside down. Depth follows the attack vector even for vertical aim.
function orient(ctx, angle) {
  const dx = Math.cos(angle), dy = Math.sin(angle), side = dx < 0 ? -1 : 1;
  ctx.transform(dx, dy, -dy * side * .78, dx * side * .78 + .22, 0, 0);
}

function ring(ctx, x, y, rx, ry, color, width, a = 0, b = TAU) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, a, b);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function stroke(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawSlash(ctx, image, e, p, reduced, rich) {
  const angle = angleFor(e), dx = Math.cos(angle), dy = Math.sin(angle);
  const reach = clamp(e.length ?? e.range ?? 152, 20, 350);
  const hit = Number.isFinite(e.hitX) && Number.isFinite(e.hitY);
  const aimed = Number.isFinite(e.targetX) && Number.isFinite(e.targetY);
  const gx = hit ? e.hitX : aimed ? e.targetX : e.x + dx * reach * .78;
  const gy = hit ? e.hitY : aimed ? e.targetY : e.y + dy * reach * .78;
  const gap = Math.hypot(gx - e.x, gy - e.y);
  const length = clamp(gap / .71, 80, reach * 1.55 + 80);
  const height = clamp(length * .80, 78, 184);
  const rise = clamp((e.hitRadius ?? 15) * 1.22, 15, 43);
  ctx.translate(gx, gy - rise);
  orient(ctx, angle);
  const swing = reduced ? 1 : easeOut(.31 + p * 3.15);
  ctx.globalAlpha *= fadeAfter(p, .52);
  if (image) {
    ctx.save();
    ctx.scale(length, height);
    ctx.translate(-.858, -.352);
    if (!reduced && swing < 1) {
      // Reveal the back of the sweep from its leading edge; the actual
      // contact at the tip is already visible on the first simulation frame.
      const left = .86 - .85 * swing;
      ctx.beginPath(); ctx.rect(left, 0, 1 - left, 1); ctx.clip();
    }
    ctx.drawImage(image, 0, 0, 1, 1);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.moveTo(-length * .65 * swing, height * .29);
    ctx.quadraticCurveTo(length * .045, height * .16, 0, 0);
    ctx.quadraticCurveTo(-length * .08, -height * .10, -length * .52 * swing, -height * .04);
    stroke(ctx, '#cbbeff', 1.55);
  }
  if (rich && hit && p < .37) {
    ctx.globalAlpha *= 1 - p / .37;
    ctx.beginPath();
    ctx.moveTo(-5, 5); ctx.lineTo(6, -6); ctx.moveTo(1, -4); ctx.lineTo(-1, 4);
    stroke(ctx, '#f1efff', 1.2);
  }
}

function drawCounter(ctx, image, e, p, reduced) {
  const angle = angleFor(e), dx = Math.cos(angle), dy = Math.sin(angle);
  const hand = 14;
  ctx.translate(e.x + dx * hand, e.y - 21 + dy * hand);
  orient(ctx, angle);
  const size = clamp((e.r ?? 115) * 1.31, 105, 167);
  ctx.globalAlpha *= fadeAfter(p, .49);
  if (image) {
    ctx.save();
    ctx.scale(size, size);
    ctx.translate(-.232, -.674);
    if (!reduced && p < .43) {
      // The parry spark is visible immediately; reveal its counter cut along
      // the rising diagonal without moving the spark away from the sword.
      const edge = .268 + .69 * easeOut(p / .43);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(edge - .13, 0);
      ctx.lineTo(edge + .13, 1); ctx.lineTo(0, 1);
      ctx.closePath(); ctx.clip();
    }
    ctx.drawImage(image, 0, 0, 1, 1);
    ctx.restore();
  } else {
    const reach = size * (reduced ? .73 : .12 + easeOut(p * 4) * .61);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(reach * .42, -reach * .72, reach, -reach * .46);
    stroke(ctx, '#ffda85', 2);
    ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(4, -4);
    ctx.moveTo(-4, -3); ctx.lineTo(4, 3); stroke(ctx, '#fff0c6', 1.2);
  }
}

function drawGroundbreak(ctx, image, e, p, reduced, rich) {
  const r = clamp(e.r ?? e.radius ?? 70, 12, 145);
  const angle = angleFor(e), dx = Math.cos(angle), dy = Math.sin(angle);
  ctx.globalAlpha *= fadeAfter(p, .40);
  if (!image) {
    ring(ctx, e.x, e.y, r, r, '#9ed0db77', 1);
  }
  ctx.translate(e.x - dx * r * .63, e.y - dy * r * .63);
  orient(ctx, angle);
  const size = r * 2.05;
  const surge = reduced ? 1 : .36 + .64 * easeOut(p * 3.3);
  if (image) {
    ctx.save();
    // The ground root stays put as the wedge advances across the area.
    ctx.scale(size * surge, size * (reduced ? .90 : .68 + .22 * surge));
    ctx.drawImage(image, -.104, -.725, 1, 1);
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(size * .26, -2); ctx.lineTo(size * .39, -7);
    ctx.lineTo(size * .54, -4); ctx.lineTo(size * .76 * surge, -13);
    stroke(ctx, '#c7eaf5', 1.8);
  }
  if (rich && p > .20) {
    // Chips are emitted from within the impacted ground patch, then settle.
    const flight = unit((p - .2) / .8);
    ctx.fillStyle = '#a39682';
    for (let n = 0; n < 4; n++) {
      const x = size * (.30 + n * .105 + flight * .14);
      const y = -size * (.04 + Math.sin(flight * Math.PI) * (.12 + (n % 2) * .08));
      const s = 2.6 - n * .29;
      ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * 1.25);
      ctx.lineTo(x + s * .83, y - s * .28); ctx.lineTo(x + s * .42, y + s * .50);
      ctx.closePath(); ctx.fill();
    }
  }
}

function meteorImage(ctx, image, x, y, size, side, airborne) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side * size, size);
  ctx.translate(-.252, -.795);
  if (airborne) {
    // Separate the rock from the painted contact ring. The ring always
    // belongs to the floor, including when the falling rock is off screen.
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(1, 0); ctx.lineTo(1, .56);
    ctx.lineTo(.60, .65); ctx.lineTo(.43, .71); ctx.lineTo(.34, .76);
    ctx.lineTo(.28, .785); ctx.lineTo(.245, .787); ctx.lineTo(.21, .757);
    ctx.lineTo(.168, .70); ctx.lineTo(.137, .61); ctx.lineTo(0, .48);
    ctx.closePath(); ctx.clip();
  }
  ctx.drawImage(image, 0, 0, 1, 1);
  ctx.restore();
}

function drawMeteor(ctx, image, e, p, reduced, rich) {
  const r = clamp(e.r ?? e.radius ?? 156, 16, 240);
  const { x, y } = e;
  if (e.echo) {
    // An upgraded meteor can deal later damage ticks. Its initial impact is
    // the only one that drops a body or sends a wave across the floor.
    ctx.globalAlpha *= fadeAfter(p, .12);
    ctx.beginPath(); ctx.moveTo(x - 8, y + 2); ctx.lineTo(x - 2, y);
    ctx.lineTo(x + 2, y + 1); ctx.lineTo(x + 9, y - 4);
    stroke(ctx, '#ffb26b', 1.4);
    return;
  }
  const size = clamp(r * 1.44, 124, 274);
  const side = Math.cos(angleFor(e)) < 0 ? -1 : 1;
  if (e.windup) {
    // This is an actual circular ground hitbox, seen top-down: do not
    // flatten its outline to match the contact ring painted on the sprite.
    ring(ctx, x, y, r, r, '#db98587a', 1.5);
    const inset = r * (reduced ? .82 : .62 + .36 * p);
    ring(ctx, x, y, inset, inset, '#f9c48cb0', 1, -.62 * Math.PI, .72 * Math.PI);
    if (image && !reduced && p > .24) {
      const drop = unit((p - .24) / .76);
      const air = 1 - drop * drop;
      ctx.globalAlpha *= unit((p - .24) * 8);
      meteorImage(ctx, image, x + side * size * .38 * air, y - size * .72 * air,
        size * (.68 + drop * .32), side, true);
    }
    return;
  }
  if (image && p < .67) {
    ctx.save();
    ctx.globalAlpha *= unit((.67 - p) / .34);
    meteorImage(ctx, image, x, y, size, side, false);
    ctx.restore();
  }
  ctx.globalAlpha *= fadeAfter(p, .36);
  const shock = r * (reduced ? .76 : .18 + .82 * easeOut(p));
  ring(ctx, x, y, shock, shock * .77, '#e89b57b5', reduced ? 1.1 : 2.4 - p);
  if (rich) {
    for (let n = 0; n < 6; n++) {
      const a = n * TAU / 6 + .42;
      const near = (11 + n * 1.4) * (1 + p * 1.5);
      const far = near + (3 + n % 3) * (1 - p);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * near, y + Math.sin(a) * near * .68);
      ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far * .68 - (1 - p) * 3);
      stroke(ctx, n % 2 ? '#f58e48' : '#ffcf86', 1.25);
    }
  }
}

const painters = {jinwoo: drawSlash, haein: drawCounter, yoonho: drawGroundbreak, jongin: drawMeteor};

// progress is the battle simulation's 0..1 phase, never real elapsed time.
// Draw after units and before floating numbers and hostile telegraph outlines.
export function drawRemasteredImpact(renderer, effect, progress, reduced = false) {
  if (!isRemasteredImpact(effect) || !Number.isFinite(effect.x) || !Number.isFinite(effect.y))
    return false;
  if (!Number.isFinite(progress) || progress < 0 || progress >= 1) return true;
  const ctx = renderer.ctx;
  const hunter = roots[effect.skillId];
  const enabled = renderer.showParticles !== false;
  const minimal = reduced || !enabled;
  const rich = !minimal && !!renderer.quality && !renderer.crowded;
  const image = enabled ? renderer.asset('remaster', hunter) : null;
  ctx.save();
  try {
    ctx.globalAlpha *= !enabled ? .59 : reduced ? .73 : 1;
    painters[hunter](ctx, image, effect, progress, minimal, rich);
  } finally {
    ctx.restore();
  }
  return true;
}
