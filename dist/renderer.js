const TAU = Math.PI * 2;
const HUNTER_POSES = ['idle', 'walk_a', 'walk_b', 'back_idle', 'back_walk_a', 'back_walk_b',
  'attack_windup', 'attack_hit', 'evade'];
const HUNTER_IDS = ['jinwoo', 'jinwoo_early', 'haein', 'jongin', 'yoonho', 'beast'];
const PICKUP_COLORS = { xp: '#a0dcff', health: '#80ffc9', heal: '#80ffc9', mana: '#80abff', gold: '#ffd885',
  essence: '#b890ff', shadow: '#b890ff', coin: '#ffd885' };
const BOSS_ART = { pump_crab: 'enemies', igris: 'shadows', beru: 'shadows' };
const OBJECTIVE_PROPS = { defend: 'barricade', escort: 'rescue_beacon', escape: 'exit_marker',
  checkpoint: 'rescue_beacon', interact: 'rescue_beacon', extract: 'shadows/igris', trial: 'guild_dummy' };
const PALETTES = {
  red_gate: ['#88bfff', '#0c1634'], japan_gate: ['#ff9b73', '#2b1124'],
  demon_castle: ['#e39672', '#1e0c1d'], demon_summit: ['#ff9982', '#21121d'],
  jeju_coast: ['#9bc9df', '#0f2135'], insect_hive: ['#dda6ff', '#200f32'],
  monarch_battlefield: ['#12d5f5', '#0d152c'],
};
const AURA = {jinwoo:'#ba99ff',haein:'#ffe9a5',jongin:'#ff925b',yoonho:'#c4ecff'};
const FX_LIFETIME = .55;
const BASE_PALETTE = ['#93bfff', '#11192e'];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const phaseOf = ({ remaining = 0, duration = 1 }) => clamp(1 - remaining / Math.max(0.001, duration), 0, 1);
const hash = value => {
  const mixed = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
  return mixed - Math.floor(mixed);
};

function oval(ctx, x, y, rx, ry = rx) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
}

function shapePath(ctx, effect, expansion = 1) {
  const x = effect.x ?? 0;
  const y = effect.y ?? 0;
  const angle = effect.angle ?? 0;
  const radius = (effect.r ?? effect.radius ?? 18) * expansion;
  const reach = (effect.length ?? effect.range ?? radius) * expansion;
  ctx.beginPath();
  if (effect.shape === 'strip' || effect.shape === 'line') {
    const halfWidth = (effect.width ?? 26) * expansion / 2;
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    const nx = -Math.sin(angle) * halfWidth;
    const ny = Math.cos(angle) * halfWidth;
    ctx.moveTo(x + nx, y + ny);
    ctx.lineTo(x + dx + nx, y + dy + ny);
    ctx.lineTo(x + dx - nx, y + dy - ny);
    ctx.lineTo(x - nx, y - ny);
    ctx.closePath();
  } else if (effect.shape === 'cone') {
    const arc = effect.arc ?? Math.PI / 2;
    ctx.moveTo(x, y);
    ctx.arc(x, y, Math.max(reach, 0.01), angle - arc / 2, angle + arc / 2);
    ctx.closePath();
  } else {
    ctx.arc(x, y, Math.max(radius, 0.01), 0, TAU);
  }
}

function healthBar(ctx, entity, y, width, color) {
  const percent = clamp(entity.hp / Math.max(1, entity.maxHp), 0, 1);
  if (!Number.isFinite(percent)) return;
  const x = entity.x - width / 2;
  ctx.fillStyle = '#090e1b';
  ctx.fillRect(x - 1, y - 1, width + 2, 5);
  ctx.fillStyle = '#323a48';
  ctx.fillRect(x, y, width, 3);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * percent, 3);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    if (!this.ctx) throw new Error('Battle requires a Canvas 2D context.');
    this.assets = new Map();
    this.backdrop = document.createElement('canvas');
    this.backdropKey = null;
    this.viewport = { scale: 1, x: 0, y: 0, dpr: 1 };
    this.pose = new WeakMap();
    this.layers = [];
    this.damage = [];
    this.bursts = [];
    this.shakeThrough = 0;
    this.stillThrough = 0;
    this.eventDamage = false;
    this.quality = 1;
    this.frameCost = 0;
    this.lastRun = null;
    this.cssWidth = 0;
    this.cssHeight = 0;
    this.observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(entries => {
        const { width, height } = entries[0].contentRect;
        this.cssWidth = width;
        this.cssHeight = height;
      }) : null;
    this.observer?.observe(canvas);
  }

  destroy() {
    this.observer?.disconnect();
  }

  asset(category, id) {
    if (!id || typeof id !== 'string') return null;
    const clean = id.replace(/\.(?:png|webp)$/i, '');
    const folder = category === 'bosses' ? BOSS_ART[clean] ?? category : category;
    const path = clean.includes('/') ? clean : `${folder}/${clean}`;
    const key = path.replace(/^\.?\/?art\//, '');
    if (!this.assets.has(key)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = `./art/${key}.webp`;
      this.assets.set(key, image);
    }
    const image = this.assets.get(key);
    return image.complete && image.naturalWidth > 0 ? image : null;
  }

  preload(run) {
    const hunter = this.hunterId(run);
    for (const id of new Set([hunter, 'beast', ...(hunter === 'jinwoo_early' ? ['jinwoo'] : [])])) {
      for (const pose of HUNTER_POSES) {
        this.asset('hunters', this.poseId(id, pose));
      }
    }
    for (const id of [run.map, run.secondaryMap]) this.asset('maps', id);
    for (const entry of run.chapterInfo?.enemies ?? []) this.asset('enemies', entry.sprite ?? entry.id ?? entry);
    for (const entry of run.chapterInfo?.bosses ?? []) this.asset('bosses', entry.sprite ?? entry.id ?? entry);
    const boss = run.chapterInfo?.boss;
    this.asset('bosses', boss?.sprite ?? boss?.id ?? boss);
    for (const [id, suffixes] of [[hunter.replace(/_early$/, ''), ['a', 'b']], ['shadow', ['a', 'b']]]) {
      for (const suffix of suffixes) {
        for (const stage of ['start', 'peak', 'fade']) this.asset('vfx', `${id}_${suffix}_${stage}`);
      }
    }
  }

  worldTransform(width, height) {
    const viewWidth = this.cssWidth || this.canvas.clientWidth || width;
    const viewHeight = this.cssHeight || this.canvas.clientHeight || height;
    const dpr = Math.min(this.quality === 0 ? 1 : 2, window.devicePixelRatio || 1);
    const pixelWidth = Math.max(1, Math.round(viewWidth * dpr));
    const pixelHeight = Math.max(1, Math.round(viewHeight * dpr));
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    const scale = Math.min(viewWidth / width, viewHeight / height);
    const x = (viewWidth - width * scale) / 2;
    const y = (viewHeight - height * scale) / 2;
    this.viewport = { scale, x, y, dpr };
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillStyle = '#090c14';
    this.ctx.fillRect(0, 0, pixelWidth, pixelHeight);
    this.ctx.setTransform(scale * dpr, 0, 0, scale * dpr, x * dpr, y * dpr);
  }

  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const { x, y, scale } = this.viewport;
    return { x: (clientX - rect.left - x) / scale, y: (clientY - rect.top - y) / scale };
  }

  hunterId(run) {
    const id = run.player?.sprite?.split('/').at(-1).replace(/_(?:idle|walk_[ab])(?:\.webp)?$/, '') ??
      run.hunter?.id ?? run.hunter ?? 'jinwoo';
    if (id === 'jinwoo' && run.jobChanged === false) return 'jinwoo_early';
    return HUNTER_IDS.includes(id) ? id : 'jinwoo';
  }

  poseId(hunter, pose) {
    if (hunter === 'beast' && pose.startsWith('attack_')) return `beast_${pose.replace('attack_', '')}`;
    return `${hunter}_${pose}`;
  }

  drawBackdrop(width, height, id, image) {
    const key = `${width}x${height}-${id}-${Number(Boolean(image))}`;
    if (key !== this.backdropKey) {
      this.backdropKey = key;
      this.backdrop.width = width;
      this.backdrop.height = height;
      const ctx = this.backdrop.getContext('2d');
      const [light, dark] = PALETTES[id] ?? BASE_PALETTE;
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, width, height);
      if (image) {
        // Keep the landmarks on the sides while preserving the playfield proportions.
        const cropHeight = Math.min(image.naturalHeight, image.naturalWidth / (width / height) * 1.32);
        const cropY = (image.naturalHeight - cropHeight) * 0.49;
        ctx.drawImage(image, 0, cropY, image.naturalWidth, cropHeight, 0, 0, width, height);
        ctx.fillStyle = '#070b1840';
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.strokeStyle = `${light}17`;
        ctx.lineWidth = 1;
        for (let x = 0; x < width; x += 49) {
          for (let y = 0; y < height; y += 38) {
            const offset = (y / 38) % 2 * 24;
            ctx.strokeRect(x + offset, y, 48, 37);
          }
        }
      }
      const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.22,
        width / 2, height / 2, width * 0.62);
      vignette.addColorStop(0, '#0d122300');
      vignette.addColorStop(0.65, '#0d12233a');
      vignette.addColorStop(1, '#02040bdf');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = `${light}44`;
      ctx.strokeRect(7.5, 7.5, width - 15, height - 15);
      ctx.fillStyle = `${light}9c`;
      for (const x of [8, width - 26]) {
        for (const y of [8, height - 10]) ctx.fillRect(x, y, 18, 2);
      }
    }
    this.ctx.drawImage(this.backdrop, 0, 0);
  }

  drawAmbient(run, width, height, mapId, reduced) {
    if (reduced) return;
    const ctx = this.ctx;
    const time = run.time ?? 0;
    const [light] = PALETTES[mapId] ?? BASE_PALETTE;
    ctx.fillStyle = light;
    for (let i = 0; i < 28; i += 1) {
      const x = (hash(i * 3 + 1) * width + time * (4 + hash(i + 71) * 9)) % width;
      const y = (hash(i * 3 + 2) * height + Math.sin(time * 0.42 + i) * 26 + height) % height;
      ctx.globalAlpha = 0.11 + (Math.sin(i + time * 1.7) + 1) * 0.13;
      ctx.fillRect(x, y, i % 5 === 0 ? 2.3 : 1.3, i % 5 === 0 ? 2.3 : 1.3);
    }
    ctx.globalAlpha = 1;
  }

  groundShadow(x, y, r, opacity = 0.66) {
    const ctx = this.ctx;
    oval(ctx, x + 1, y + 2, r, r * 0.45);
    ctx.fillStyle = `rgba(3,5,13,${opacity})`;
    ctx.fill();
    oval(ctx, x, y + 1, r * 0.67, r * 0.30);
    ctx.fillStyle = '#00040a80';
    ctx.fill();
  }

  sprite(image, x, footY, height, flip = false, widthLimit = Infinity) {
    const ctx = this.ctx;
    const width = Math.min(widthLimit, height * image.naturalWidth / image.naturalHeight);
    ctx.save();
    ctx.translate(x, footY);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(image, -width / 2, -height, width, height);
    ctx.restore();
  }

  drawProp(prop, time) {
    const { x, y } = prop;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const id = prop.sprite ?? prop.id ?? OBJECTIVE_PROPS[prop.type];
    const image = this.asset('props', id);
    const r = prop.r ?? 17;
    this.groundShadow(x, y, r * 1.24);
    if (image) {
      this.sprite(image, x, y + r * 0.28, clamp(r * 2.6, 36, 105));
    } else {
      const ctx = this.ctx;
      ctx.fillStyle = '#283b58';
      ctx.strokeStyle = '#8094b1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x - r * 0.8, y - r * 1.35);
      ctx.lineTo(x + r * 0.8, y - r * 1.35);
      ctx.lineTo(x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (prop.maxHp && prop.active !== false) {
      healthBar(this.ctx, prop, y - r * 2.3 + Math.sin(time * 2) * 0.45, Math.max(28, r * 2), '#93e6d8');
    }
  }

  drawObjective(objective, time, reduced) {
    if (!objective || objective.active === false || !Number.isFinite(objective.x) ||
        !Number.isFinite(objective.y) || !Object.hasOwn(OBJECTIVE_PROPS, objective.type)) return;
    const ctx = this.ctx;
    const { x, y, r = 26 } = objective;
    const radius = Math.max(20, r);
    const pulse = reduced ? 0.6 : (Math.sin(time * 4) + 1) / 2;
    const color = objective.type === 'extract' ? '#c29afb'
      : ['escape', 'checkpoint'].includes(objective.type) ? '#84fbe5' : '#83b5ff';
    const wash = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.8);
    wash.addColorStop(0, `${color}49`);
    wash.addColorStop(1, `${color}00`);
    ctx.fillStyle = wash;
    ctx.fillRect(x - radius * 1.8, y - radius * 1.8, radius * 3.6, radius * 3.6);
    ctx.fillStyle = `${color}14`;
    ctx.strokeStyle = `${color}b0`;
    ctx.lineWidth = 1.8;
    oval(ctx, x, y, radius);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = `${color}53`;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = reduced ? 0 : -time * 14;
    oval(ctx, x, y, radius + 4 + pulse * 3);
    ctx.stroke();
    ctx.setLineDash([]);
    const arrowY = y - radius - 23 - pulse * 4;
    ctx.beginPath();
    ctx.moveTo(x - 5, arrowY);
    ctx.lineTo(x + 5, arrowY);
    ctx.lineTo(x, arrowY + 7);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  drawTelegraph(effect, reduced) {
    const ctx = this.ctx;
    const phase = phaseOf(effect);
    shapePath(ctx, effect);
    ctx.fillStyle = `rgba(217,45,89,${0.15 + phase * 0.14})`;
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#ff708c';
    ctx.lineWidth = 1.65;
    ctx.stroke();
    ctx.setLineDash([]);
    shapePath(ctx, effect, 0.2 + phase * 0.8);
    ctx.fillStyle = `rgba(255,93,115,${0.11 + phase * 0.19})`;
    ctx.fill();
    if (phase > 0.78 || reduced) {
      ctx.strokeStyle = '#ffd0b5';
      ctx.lineWidth = 1.55;
      ctx.stroke();
    }
  }

  drawPickup(pickup, time, reduced) {
    const ctx = this.ctx;
    const { x, y, r = 5 } = pickup;
    const color = PICKUP_COLORS[pickup.type] ?? '#c6dbff';
    const bob = reduced ? 0 : Math.sin(time * 5 + x * 0.057) * 2.8;
    oval(ctx, x, y + 1, r + 3, (r + 3) * 0.39);
    ctx.fillStyle = `${color}33`;
    ctx.fill();
    const image = this.asset('items', pickup.sprite);
    if (image) {
      this.sprite(image, x, y + bob + 3, Math.max(15, r * 2.4));
    } else {
      const size = pickup.type === 'xp' ? Math.min(5.5, r) : Math.min(8, r);
      ctx.beginPath();
      ctx.moveTo(x, y + bob - size - 2);
      ctx.lineTo(x + size, y + bob);
      ctx.lineTo(x, y + bob + size);
      ctx.lineTo(x - size, y + bob);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.strokeStyle = '#e5f5efbd';
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    }
  }

  drawProjectile(projectile) {
    const ctx = this.ctx;
    const { x, y, r = 4, vx = 0, vy = 0 } = projectile;
    const hostile = projectile.hostile ?? projectile.type === 'enemy';
    const color = hostile ? '#ff879c' : projectile.type === 'fire' ? '#ffb17f' : '#a9ceff';
    const speed = Math.hypot(vx, vy) || 1;
    ctx.beginPath();
    ctx.moveTo(x - vx / speed * (r + 15), y - vy / speed * (r + 15));
    ctx.lineTo(x, y);
    ctx.strokeStyle = `${color}78`;
    ctx.lineWidth = Math.max(2, r);
    ctx.stroke();
    oval(ctx, x, y, r + 2);
    ctx.fillStyle = `${color}65`;
    ctx.fill();
    oval(ctx, x, y, Math.max(2, r * 0.7));
    ctx.fillStyle = color;
    ctx.fill();
  }

  unitPose(entity, time, reduced) {
    let state = this.pose.get(entity);
    if (!state || state.entityId !== entity.id) {
      state = { entityId: entity.id, hp: entity.hp, time, sinceAttack: -1, flip: false, x: entity.x, y: entity.y };
      this.pose.set(entity, state);
    }
    if (!this.eventDamage && this.showNumbers && Number.isFinite(entity.hp) && entity.hp < state.hp && this.damage.length < 40) {
      this.damage.push({ x: entity.x, y: entity.y, value: Math.max(1, Math.round(state.hp - entity.hp)), time });
    }
    const dx = entity.x - state.x;
    const dy = entity.y - state.y;
    const moving = entity.moving ?? (Math.abs(dx) + Math.abs(dy) > 0.1 || Math.hypot(entity.vx ?? 0, entity.vy ?? 0) > 1);
    const direction = entity.attacking && Number.isFinite(entity.attackAngle)
      ? Math.cos(entity.attackAngle) : entity.facingX || entity.vx || dx;
    if (Math.abs(direction) > 0.07) state.flip = direction < 0;
    const back = (entity.facingY ?? entity.vy ?? dy) < -0.26;
    const beat = Math.floor(time * 8 + (entity.x % 17) * 0.11) % 2;
    const bob = reduced ? 0 : moving ? Math.sin(time * 15 + entity.x * 0.08) * 1.75 : Math.sin(time * 4 + entity.y) * 0.55;
    if (entity.attacking && state.sinceAttack < 0) state.sinceAttack = time;
    if (!entity.attacking) state.sinceAttack = -1;
    const attackAge = time - state.sinceAttack;
    let frame = moving ? `walk_${beat ? 'b' : 'a'}` : 'idle';
    if (back) frame = `back_${frame}`;
    if (entity.attacking) frame = attackAge < 0.085 ? 'attack_windup' : 'attack_hit';
    if (entity.dodging) frame = 'evade';
    Object.assign(state, { hp: entity.hp, time, x: entity.x, y: entity.y });
    return { frame, flip: state.flip, bob, moving };
  }

  drawUnit(unit, layer, run, time, reduced) {
    const ctx = this.ctx;
    const player = layer === 'hunter';
    const shadow = layer === 'shadow';
    const boss = !player && unit.boss;
    const { x, y, r = 12 } = unit;
    const holdPose = !reduced && this.stillThrough > time;
    const pose = this.unitPose(unit, holdPose ? this.stillThrough - .045 : time, reduced);
    const hunter = unit.transformed ? 'beast' : this.hunterId(run);
    const spriteId = unit.sprite ?? unit.id ?? unit.type;
    const image = player
      ? this.asset('hunters', this.poseId(hunter, pose.frame)) ?? this.asset('hunters', this.poseId(hunter, 'idle'))
      : this.asset(shadow ? 'shadows' : boss ? 'bosses' : 'enemies', spriteId);
    const height = player ? (unit.transformed ? 70 : 61) : boss ? clamp(r * 2.8, 78, 126)
      : clamp(r * (shadow ? 2.5 : 2.75), 35, 72);
    const foot = y + r * 0.18 + pose.bob;
    const tier = player ? run.profile?.promotion?.tier || 0 : 0;
    const teamColor = player ? AURA[run.hunter] || '#b9b8ff' : shadow ? '#9c8cf8' : boss ? '#ffa07e' : '#ff8297';
    this.groundShadow(x, y, r * (boss ? 1.32 : 1.17), player ? 0.7 : 0.58);
    if (player || shadow || boss || unit.elite) {
      oval(ctx, x, y, r * 1.08, r * 0.58);
      ctx.strokeStyle = `${teamColor}${player ? 'db' : 'a7'}`;
      ctx.fillStyle = `${teamColor}${player ? '27' : '15'}`;
      ctx.lineWidth = player ? 1.8 : 1.3;
      ctx.fill();
      ctx.stroke();
    }
    if (tier > 0) {
      // Each advancement adds a separate rune to the hunter's permanent aura.
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, .55);
      ctx.strokeStyle = teamColor;
      ctx.globalAlpha = .85;
      ctx.lineWidth = 1.6;
      const angle = reduced ? 0 : time * .45;
      for (let i = 0; i < tier; i++) {
        const a = angle + i * TAU / tier;
        ctx.beginPath(); ctx.arc(0,0,r*1.55,a,a+.72); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(Math.cos(a)*r*1.4,Math.sin(a)*r*1.4);
        ctx.lineTo(Math.cos(a)*r*1.74,Math.sin(a)*r*1.74); ctx.stroke();
      }
      ctx.restore();
    }
    if (player && unit.invulnerable) {
      oval(ctx, x, y - r * 0.1, r * 1.4, r * 0.91);
      ctx.strokeStyle = '#d4eaff9c';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    if (player && unit.dodging && !reduced && image) {
      ctx.globalAlpha = 0.19;
      this.sprite(image, x - (unit.facingX ?? 0) * 15, foot - (unit.facingY ?? 0) * 15, height, pose.flip);
      ctx.globalAlpha = 1;
    }
    if (image) {
      if (unit.hurt && !reduced && this.quality) ctx.filter = 'brightness(1.65) saturate(0.82)';
      if (!player && unit.attacking && !reduced && this.quality) ctx.filter = shadow ? 'brightness(1.35)' : 'brightness(1.24) saturate(1.35)';
      this.sprite(image, x, foot, height, pose.flip);
      ctx.filter = 'none';
    } else {
      oval(ctx, x, y - r / 2, r * 0.8, r * 0.92);
      ctx.fillStyle = teamColor;
      ctx.strokeStyle = '#101022';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fill();
    }
    if (player) {
      ctx.beginPath();
      ctx.moveTo(x - 4, foot - height - 8);
      ctx.lineTo(x + 4, foot - height - 8);
      ctx.lineTo(x, foot - height - 3);
      ctx.closePath();
      ctx.fillStyle = '#c3c8ff';
      ctx.fill();
    }
    if (boss || unit.elite || (!shadow && !player && unit.hp < unit.maxHp)) {
      healthBar(ctx, unit, foot - height - 8, boss ? Math.max(60, r * 2.2) : Math.max(19, r * 1.7), teamColor);
    }
    if (!player && !shadow && unit.burnStacks) {
      for (let index = 0; index < unit.burnStacks; index++) {
        const offset = (index - (unit.burnStacks - 1) / 2) * 7;
        oval(ctx, x + offset, foot - height - 15, 2.2);
        ctx.fillStyle = '#ffab72';
        ctx.fill();
      }
    }
  }

  drawEffect(effect, run, reduced) {
    const ctx = this.ctx;
    const p = phaseOf(effect);
    const { x, y } = effect;
    const radius = effect.r ?? effect.radius ?? 23;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const type = effect.type ?? 'impact';
    const hostile = /enemy|danger|boss|hostile/.test(type);
    const shadow = /shadow|summon|extract/.test(type);
    const skill = /skill|burst|attack|slash/.test(type);
    const fire = type === 'firefield';
    const suffix = p < 0.23 ? 'start' : p < 0.64 ? 'peak' : 'fade';
    const hunter = this.hunterId(run).replace(/_early$/, '');
    const color = hostile ? '#ff7593' : shadow || hunter === 'jinwoo' && skill ? '#b195ff'
      : fire || hunter === 'jongin' && skill ? '#ffae76' : hunter === 'haein' && skill ? '#ffe6a5'
      : skill ? '#a0d4ff' : '#e6e9ff';
    const variant = /skill|burst/.test(type) ? 'b' : 'a';
    const family = shadow ? 'shadow' : skill && !hostile ? hunter : '';
    const id = effect.sprite?.replace(/((?:stone|frost|_[ab])_)(?:start|peak|fade)(?=\.webp$|$)/, `$1${suffix}`)
      ?? (family ? `${family}_${variant}_${suffix}` : null);
    const image = this.asset('vfx', id);
    const fade = Math.min(1, (1 - p) * 2.8);
    if (fire) {
      const ring = ctx.createRadialGradient(x, y, radius * 0.23, x, y, Math.max(radius, 1));
      ring.addColorStop(0, '#a430243d');
      ring.addColorStop(0.78, '#eb79204d');
      ring.addColorStop(1, '#ffbb6f00');
      ctx.globalAlpha = fade;
      ctx.fillStyle = ring;
      oval(ctx, x, y, radius);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (effect.shape || /level|summon|extract/.test(type)) {
      shapePath(ctx, effect, 0.78 + p * 0.26);
      ctx.fillStyle = `${color}33`;
      ctx.strokeStyle = `${color}ed`;
      ctx.globalAlpha = fade;
      ctx.lineWidth = 1.25 + (1 - p) * 1.6;
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (image) {
      const length = effect.length ?? radius;
      const size = clamp((effect.shape === 'circle' ? radius : length) * 1.72, 48, 310);
      const width = size * image.naturalWidth / image.naturalHeight;
      ctx.save();
      ctx.translate(x, y);
      if (effect.shape === 'cone' || effect.shape === 'strip') {
        ctx.rotate(effect.angle ?? 0);
        ctx.translate(length * 0.28, 0);
      }
      ctx.globalAlpha = fade * (reduced ? 0.58 : 0.95);
      ctx.drawImage(image, -width / 2, -size / 2, width, size);
      ctx.restore();
    }
    if (!reduced && this.showParticles && this.quality) {
      const count = skill || shadow ? 10 : 5;
      const span = clamp(radius * 0.78, 9, 54);
      ctx.lineWidth = 1.25;
      for (let i = 0; i < count; i += 1) {
        const angle = hash(i + x) * TAU;
        const distance = (0.3 + hash(y + i * 2)) * span * (p + 0.18);
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const length = (1 - p) * (3 + hash(x + i * 7) * 8);
        ctx.beginPath();
        ctx.moveTo(x + dx * distance, y + dy * distance);
        ctx.lineTo(x + dx * (distance + length), y + dy * (distance + length));
        ctx.globalAlpha = fade * 0.84;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  onBattleEvent(event) {
    if (!event || !Number.isFinite(event.time)) return;
    const {type, x, y, time} = event;
    const located = Number.isFinite(x) && Number.isFinite(y);
    if ((type === 'hit' || type === 'hurt') && located) {
      this.eventDamage = true;
      if (this.showNumbers !== false && this.damage.length < 52) {
        this.damage.push({x, y, time, value:Math.max(1,Math.round(event.damage || 0)),
          critical:event.critical === true, incoming:type === 'hurt'});
      }
    }
    const impact = type === 'ultimate' || type === 'kill' && event.boss || type === 'hit' && event.critical;
    if (impact || type === 'hurt') this.shakeThrough = time + (impact ? .12 : .07);
    if (impact) this.stillThrough = time + .045;
    if (this.showParticles !== false && located && this.bursts.length < 32 &&
        (type === 'kill' || type === 'ultimate' || type === 'perfectDodge')) {
      this.bursts.push({x,y,time,large:type === 'ultimate' || event.boss,
        color:type === 'kill' && event.boss ? '#ffd28b' : AURA[event.hunter] || '#dfd4ff'});
    }
  }

  drawBursts(time, reduced) {
    const ctx = this.ctx;
    let pending = 0;
    for (const burst of this.bursts) {
      const age = (time - burst.time) / FX_LIFETIME;
      if (age < 0 || age >= 1) continue;
      this.bursts[pending++] = burst;
      if (reduced || !this.showParticles || !this.quality) continue;
      const radius = (burst.large ? 52 : 17) * (.25 + age);
      const count = burst.large ? 9 : 4;
      ctx.globalAlpha = (1-age)*.8;
      ctx.strokeStyle = burst.color;
      ctx.lineWidth = burst.large ? 2.2 : 1.4;
      ctx.beginPath();
      for (let i=0;i<count;i++) {
        const a = i * TAU / count + burst.x;
        const dx = Math.cos(a), dy = Math.sin(a);
        ctx.moveTo(burst.x + dx*radius,burst.y + dy*radius);
        ctx.lineTo(burst.x + dx*(radius+5),burst.y + dy*(radius+5));
      }
      ctx.stroke();
    }
    this.bursts.length = pending;
    ctx.globalAlpha = 1;
  }

  drawDamage(time, reduced) {
    const ctx = this.ctx;
    let pending = 0;
    for (const mark of this.damage) {
      if (this.showNumbers && time >= mark.time && time - mark.time < .63) this.damage[pending++] = mark;
    }
    this.damage.length = pending;
    if (!this.damage.length) return;
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0d1325e6';
    ctx.fillStyle = '#f1eaff';
    for (const mark of this.damage) {
      const age = clamp((time - mark.time) / 0.63, 0, 1);
      const y = mark.y - 38 - (reduced ? 0 : age * 23);
      ctx.fillStyle = mark.critical ? '#ffda82' : mark.incoming ? '#ff9fa7' : '#f1eaff';
      ctx.font = mark.critical ? '850 17px system-ui, sans-serif' : '700 14px system-ui, sans-serif';
      const label = (mark.critical ? '✦ ' : mark.incoming ? '−' : '') + mark.value;
      ctx.globalAlpha = Math.min(1, (1 - age) * 2.7);
      ctx.strokeText(label, mark.x + 8, y);
      ctx.fillText(label, mark.x + 8, y);
    }
    ctx.globalAlpha = 1;
  }

  draw(run, { reducedMotion = false, shake = true, damageNumbers = true, particles = true } = {}) {
    if (!run?.player) return;
    const begin = performance.now();
    this.showNumbers = damageNumbers !== false;
    this.showParticles = particles !== false;
    if (run !== this.lastRun) {
      this.lastRun = run;
      this.pose = new WeakMap();
      this.damage.length = 0;
      this.bursts.length = 0;
      this.shakeThrough = 0;
      this.stillThrough = 0;
      this.eventDamage = false;
      this.frameCost = 0;
      this.quality = 1;
      this.preload(run);
    }
    const { width = 960, height = 540, time = 0 } = run;
    const ctx = this.ctx;
    this.worldTransform(width, height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    if (!reducedMotion && shake && time < this.shakeThrough) {
      const impulse = clamp((this.shakeThrough-time)*19,0,2.1);
      ctx.translate(Math.sin(time*113)*impulse,Math.cos(time*97)*impulse);
    }
    const map = run.activeMap ?? run.map ?? run.chapterInfo?.map;
    const mapId = typeof map === 'string' ? map.split('/').at(-1).replace(/\.(?:webp|png)$/i, '') : '';
    this.drawBackdrop(width, height, mapId, this.asset('maps', map));
    this.drawAmbient(run, width, height, mapId, reducedMotion);
    this.drawObjective(run.objective, time, reducedMotion);
    for (const pickup of run.pickups ?? []) this.drawPickup(pickup, time, reducedMotion);

    this.layers.length = 0;
    this.addLayers(run.props, 'prop');
    this.addLayers(run.enemies, 'enemy');
    this.addLayers(run.shadows, 'shadow');
    this.layers.push({ unit: run.player, kind: 'hunter' });
    const objective = run.objective;
    if (objective && objective.active !== false && (objective.sprite || OBJECTIVE_PROPS[objective.type])) {
      this.layers.push({ unit: objective, kind: 'prop' });
    }
    this.layers.sort((a, b) => a.unit.y - b.unit.y);
    for (const { unit, kind } of this.layers) {
      if (kind === 'prop') this.drawProp(unit, time);
      else this.drawUnit(unit, kind, run, time, reducedMotion);
    }
    for (const projectile of run.projectiles ?? []) this.drawProjectile(projectile);
    for (const effect of run.effects ?? []) this.drawEffect(effect, run, reducedMotion);
    this.drawBursts(time, reducedMotion);
    this.drawDamage(time, reducedMotion);
    // Telegraph outlines and timing stay visible even during a large ultimate.
    for (const warning of run.telegraphs ?? []) this.drawTelegraph(warning, reducedMotion);
    ctx.restore();
    this.frameCost = this.frameCost * .94 + (performance.now() - begin) * .06;
    if (this.frameCost > 15) this.quality = 0;
    else if (this.frameCost < 7.5) this.quality = 1;
  }

  addLayers(units, kind) {
    for (const unit of units ?? []) {
      if (Number.isFinite(unit.x) && Number.isFinite(unit.y)) this.layers.push({ unit, kind });
    }
  }
}

export default Renderer;
