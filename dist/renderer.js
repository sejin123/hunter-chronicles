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
const FX_LIFETIME = .46;
const QUIET = new Set(['shadow','auto','dot']);
const AMBIENT_DUST = Array.from({length:28}, (_,i)=>({
  x:hashSeed(i*3+1), y:hashSeed(i*3+2), speed:4+hashSeed(i+71)*9,
}));
function hashSeed(value) {
  const mixed = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
  return mixed - Math.floor(mixed);
}
const BASE_PALETTE = ['#93bfff', '#11192e'];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const phaseOf = ({ remaining = 0, duration = 1 }) => clamp(1 - remaining / Math.max(0.001, duration), 0, 1);
const hash = hashSeed;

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
    this.unitRasters = new WeakMap();
    this.backdrop = document.createElement('canvas');
    this.backdropKey = null;
    this.viewport = { scale: 1, x: 0, y: 0, dpr: 1 };
    this.pose = new WeakMap();
    this.layers = [];
    this.damage = [];
    this.bursts = [];
    this.shakeThrough = 0;
    this.lastImpulse = -2;
    this.shakeStrength = 0;
    this.stillThrough = 0;
    this.poseHeldAt = 0;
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
      const dust=AMBIENT_DUST[i];
      const x=(dust.x*width+time*dust.speed)%width;
      const y=(dust.y*height+Math.sin(time*.42+i)*26+height)%height;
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
    if(this.crowded)return;
    oval(ctx, x, y + 1, r * 0.67, r * 0.30);
    ctx.fillStyle = '#00040a80';
    ctx.fill();
  }

  sprite(image, x, footY, height, flip = false, widthLimit = Infinity, smallEnemy = false) {
    const ctx = this.ctx;
    const width = Math.min(widthLimit, height * image.naturalWidth / image.naturalHeight);
    let source=image;
    if(smallEnemy && this.crowded){
      // Scale decoded enemy art once per displayed resolution bucket instead of
      // asking Canvas to resample the same 512px image 140 times each frame.
      const pixels=height*this.viewport.scale*this.viewport.dpr;
      const limit=pixels<=64?64:pixels<=128?128:256;
      if(pixels<=256 && image.naturalHeight>=2*limit){
        let buckets=this.unitRasters.get(image);
        if(!buckets){buckets=new Map();this.unitRasters.set(image,buckets);}
        source=buckets.get(limit);
        if(!source){
          source=document.createElement('canvas');
          source.height=limit;source.width=Math.max(1,Math.round(limit*image.naturalWidth/image.naturalHeight));
          const raster=source.getContext('2d');
          raster.imageSmoothingQuality='high';
          raster.drawImage(image,0,0,source.width,source.height);
          buckets.set(limit,source);
        }
      }
    }
    if(!flip){ctx.drawImage(source,x-width/2,footY-height,width,height);return;}
    ctx.save();ctx.translate(x,footY);ctx.scale(-1,1);
    ctx.drawImage(source,-width/2,-height,width,height);ctx.restore();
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

  drawTelegraph(effect, reduced, outlines) {
    const ctx = this.ctx, phase = phaseOf(effect);
    shapePath(ctx, effect);
    if (!outlines) {
      ctx.fillStyle = 'rgba(239,57,86,' + (.16 + phase * .08) + ')';
      ctx.fill();
      shapePath(ctx, effect, .18 + phase * .82);
      ctx.fillStyle = 'rgba(255,112,114,' + (.1 + phase * .12) + ')';
      ctx.fill();
      return;
    }
    // A dark keyline works over pale flames, the dashed line over dark floors.
    ctx.lineWidth=4;ctx.strokeStyle='#2a1224';ctx.stroke();
    ctx.setLineDash(phase < .8 ? [8,4] : []);
    ctx.strokeStyle=phase < .8 ? '#ff7e91' : '#ffd1aa';
    ctx.lineWidth=2.2;ctx.stroke();ctx.setLineDash([]);
    if (phase>.7 && !reduced) {
      shapePath(ctx,effect,.18+phase*.82);
      ctx.lineWidth=1;ctx.strokeStyle='#ffb9ac';ctx.stroke();
    }
  }

  drawExploration(site) {
    if (!site || !['offered','ready','fighting'].includes(site.state)) return;
    const ctx=this.ctx, ready=site.state==='ready', fighting=site.state==='fighting';
    ctx.save();ctx.translate(site.x,site.y);
    const color=ready?'#a3f4c4':fighting?'#f3a789':'#ead69b';
    ctx.strokeStyle=color;ctx.fillStyle='#1a2229';ctx.lineWidth=2;
    const r=Math.max(12,Math.min(22,site.r||17));
    ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeRect(-6,-4,12,9);ctx.beginPath();ctx.moveTo(-6,-1);ctx.lineTo(6,-1);
    if(ready){ctx.moveTo(-5,-5);ctx.lineTo(-3,-9);ctx.lineTo(6,-7);}
    else {ctx.moveTo(0,-1);ctx.lineTo(0,2);}
    ctx.stroke();ctx.restore();
  }

  drawActiveZones(run) {
    const ctx=this.ctx;
    const loop=(shape,color,strong)=>{
      shapePath(ctx,shape);ctx.fillStyle=color+'0a';ctx.fill();
      ctx.lineWidth=strong?2:1.2;ctx.strokeStyle=color+(strong?'bb':'88');ctx.stroke();
      if(strong){
        ctx.setLineDash([3,10]);
        shapePath(ctx,shape,.96);ctx.stroke();ctx.setLineDash([]);
      }
    };
    if(run.domain)loop(run.domain,'#c39ff6',true);
    for(const pending of run.delayed??[]){
      if(pending.stage===run.stage&&['wall','field'].includes(pending.skill?.pattern))
        loop(pending.shape,AURA[run.hunter]??'#e6cfaf',false);
    }
  }

  drawMarkers(run) {
    const ctx=this.ctx, p=run.player, target=run.aimTarget, swap=run.swapTarget;
    for (const unit of [target,swap]) {
      if (!unit || unit.hp<=0) continue;
      const r=Math.max(10,unit.r+3), x=unit.x, y=unit.y;
      ctx.save();ctx.translate(x,y);ctx.scale(1,.68);
      ctx.beginPath();
      // Opposing brackets mark the enemy; a double diamond marks a shadow.
      if(unit===swap){
        for(const side of [-1,1]){
          ctx.moveTo(side*(r+4),-5);ctx.lineTo(side*r,0);ctx.lineTo(side*(r+4),5);
          ctx.moveTo(side*(r+9),-5);ctx.lineTo(side*(r+5),0);ctx.lineTo(side*(r+9),5);
        }
      } else {
        ctx.arc(0,0,r,-.7,.7);ctx.moveTo(-Math.cos(.7)*r,Math.sin(.7)*r);
        ctx.arc(0,0,r,Math.PI-.7,Math.PI+.7);
      }
      ctx.strokeStyle='#111222';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle=unit===swap?'#d7acff':'#fff4c4';ctx.lineWidth=1.8;ctx.stroke();ctx.restore();
    }
    const dx=run.lastMove?.x??p.facingX, dy=run.lastMove?.y??p.facingY;
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    const r=(p.r||12)+6;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(dy,dx));
    ctx.beginPath();ctx.moveTo(r+6,0);ctx.lineTo(r,-3);ctx.lineTo(r,3);ctx.closePath();
    ctx.lineWidth=2;ctx.strokeStyle='#12182a';ctx.stroke();ctx.fillStyle='#dff8ff';ctx.fill();ctx.restore();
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
    const color = hostile ? '#ff879c' : projectile.type === 'fire' ? '#ffb17f' : projectile.type==='shadow'?'#ac99cf':AURA[projectile.type]??'#a9ceff';
    const speed = Math.hypot(vx, vy) || 1;
    ctx.beginPath();
    const tail=projectile.type==='fire'?r+25:r+15;
    ctx.moveTo(x-vx/speed*tail,y-vy/speed*tail);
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
    const holdPose = player && !reduced && this.stillThrough > time;
    const pose = this.unitPose(unit, holdPose ? this.poseHeldAt : time, reduced);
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
    const inDomain=shadow && run.domain && Math.hypot(x-run.domain.x,y-run.domain.y)<=run.domain.r;
    if (shadow && (run.commandTime>0 || inDomain)) {
      oval(ctx,x,y,r*1.28,r*.62);
      ctx.strokeStyle=inDomain?'#e2b9ff':'#ad8dea';ctx.lineWidth=inDomain?2.5:1.5;ctx.stroke();
    }
    if (image) {
      if (unit.hurt && !reduced && this.quality && !this.crowded) ctx.filter = 'brightness(1.65) saturate(0.82)';
      if (!player && unit.attacking && !reduced && this.quality && !this.crowded) ctx.filter = shadow ? 'brightness(1.35)' : 'brightness(1.24) saturate(1.35)';
      const lean=player && unit.attacking && !reduced ? (pose.frame==='attack_windup'?-2:3)*(unit.transformed?1.6:1) : 0;
      this.sprite(image, x + lean*Math.cos(unit.attackAngle||0), foot + lean*Math.sin(unit.attackAngle||0), height, pose.flip, Infinity, !player && !boss && !shadow);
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
      ctx.fillStyle = '#ecf5ff';
      ctx.fill();
    }
    if (!unit.invincible && (boss || unit.elite || (!shadow && !player && unit.hp < unit.maxHp))) {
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

  drawWeaponTrace(effect, hunter, phase, reduced) {
    const ctx=this.ctx;
    const directional=['strip','line','cone'].includes(effect.shape);
    const reach=directional ? effect.length ?? effect.range ?? 42 : effect.r ?? 32;
    if (!(reach>0)) return;
    const angle=effect.angle??0, pattern=effect.pattern;
    ctx.save();
    // Decorations stay in the tested attack shape, even for narrow strips.
    shapePath(ctx,effect);ctx.clip();
    ctx.translate(effect.x,effect.y);ctx.rotate(angle);
    const x=directional ? reach*.53 : 0;
    const span=directional ? Math.min(reach*.44,80) : Math.min(reach*.78,95);
    const spread=effect.shape==='strip' ? Math.min(effect.width*.40,15) : Math.min(reach*.29,30);
    const animate=reduced?0:phase;
    ctx.lineCap='round';
    if(hunter==='jinwoo') {
      if (['legion','command','swap'].includes(pattern)) {
        ctx.fillStyle='#24213c';ctx.strokeStyle='#b397f1';ctx.lineWidth=1.4;
        for(let i=-1;i<=1;i++){
          const at=x+i*span*.48, h=span*(i===0?.76:.5)*(1-animate*.38);
          ctx.beginPath();ctx.moveTo(at-6,spread*.65);ctx.lineTo(at+2,spread*.65-h);
          ctx.lineTo(at+5,spread*.55);ctx.closePath();ctx.fill();ctx.stroke();
        }
      } else {
        ctx.strokeStyle='#22213c';ctx.lineWidth=5;
        for(const sign of [-1,1]){
          const offset=sign*span*.21;
          ctx.beginPath();ctx.moveTo(x+offset-span*.58,sign*spread*.85);
          ctx.lineTo(x+offset+span*.62,-sign*spread*.75);ctx.stroke();
          ctx.lineWidth=1.8;ctx.strokeStyle='#d6c6ff';ctx.stroke();ctx.lineWidth=5;ctx.strokeStyle='#22213c';
        }
      }
    } else if(hunter==='haein') {
      // The moving crescent and its thin afterimage share the same attack arc.
      const radius=directional ? reach*.86 : span;
      const pivot=directional ? 0 : -radius*.12;
      const end=directional ? .62 : Math.PI*1.48;
      const start=directional ? -.62 : -.32*Math.PI;
      ctx.strokeStyle='#f2c472';ctx.lineWidth=effect.finale?4:2.2;
      ctx.beginPath();ctx.arc(pivot,0,radius,start,end);ctx.stroke();
      ctx.strokeStyle='#fff9e4';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.arc(pivot,0,radius*.95,start+(end-start)*.15,end);ctx.stroke();
      if(directional && effect.shape==='strip'){
        ctx.beginPath();ctx.moveTo(reach*.14,-spread*.72);ctx.quadraticCurveTo(x,spread*.48,reach*.94,0);ctx.stroke();
      }
    } else if(hunter==='yoonho') {
      ctx.strokeStyle='#d7f4ff';ctx.lineWidth=effect.finale?4:2.8;
      const heavy=['push','transform','charge'].includes(pattern);
      if(heavy){
        ctx.beginPath();ctx.arc(0,0,reach*(.56+.36*animate),-.87,.87);ctx.stroke();
      }
      for(let i=-1;i<=1;i++){
        const shift=i*spread*.48;
        ctx.beginPath();ctx.moveTo(x-span*.55,shift-spread*.40);
        ctx.quadraticCurveTo(x+span*.12,shift+spread*.68,x+span,shift-spread*.12);ctx.stroke();
      }
    } else if(hunter==='jongin') {
      ctx.strokeStyle='#ffad61';ctx.lineWidth=2;
      if (directional || pattern==='wall'){
        for(const side of [-1,1]){
          ctx.beginPath();ctx.moveTo(0,side*spread);ctx.lineTo(reach,side*spread);ctx.stroke();
        }
      } else {
        // Most of a persistent zone stays clear; a few bright vents mark its rim.
        for(let i=0;i<3;i++){
          const a=i*TAU/3+.45, px=Math.cos(a)*reach*.76, py=Math.sin(a)*reach*.76;
          ctx.beginPath();ctx.moveTo(px-3,py+3);ctx.quadraticCurveTo(px+4,py-4,px+1,py-10-6*animate);ctx.stroke();
        }
        if(pattern==='meteor'||pattern==='fireball'){
          ctx.strokeStyle='#fff1c2';ctx.lineWidth=3;
          ctx.beginPath();ctx.moveTo(-span*.26,-span*.8);ctx.lineTo(0,0);ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  drawEffect(effect, run, reduced) {
    const ctx=this.ctx, p=phaseOf(effect);
    const {x,y}=effect;
    if (!Number.isFinite(x)||!Number.isFinite(y))return;
    const type=effect.type??'impact', hunter=run.hunter?.id??run.hunter;
    const hostile=/enemy|danger|boss|hostile/.test(type);
    const shadow=effect.source==='shadow'||type==='shadow';
    const quiet=shadow||QUIET.has(effect.source);
    const zone=type==='firefield'||['wall','field','vortex'].includes(effect.pattern);
    const attack=/skill|burst|attack|slash/.test(type);
    const color=hostile?'#ff8eaa':shadow?'#b89cfa':zone&&hunter==='jongin'?'#ff9c64':AURA[hunter]||'#d4e9ff';
    const fade=Math.min(1,(1-p)*3.5);
    const radius=effect.r??effect.radius??20, length=effect.length??radius;
    ctx.save();
    if(effect.shape){
      shapePath(ctx,effect);
      ctx.fillStyle=color+(effect.windup?'10':zone?'12':quiet?'09':'13');
      ctx.strokeStyle=color+(effect.windup?'cc':quiet?'55':'aa');
      ctx.lineWidth=effect.finale?2.8:1.45;
      ctx.globalAlpha=fade;
      if(effect.windup)ctx.setLineDash([3,5]);
      ctx.fill();ctx.stroke();ctx.setLineDash([]);
    }
    if(attack&&effect.shape&&!hostile&&!effect.windup&&!shadow){
      ctx.globalAlpha=fade*(quiet?.42:.92);
      this.drawWeaponTrace(effect,hunter,p,reduced);
    }
    const suffix=p<.23?'start':p<.64?'peak':'fade';
    const id=effect.sprite?.replace(/((?:stone|frost|_[ab])_)(?:start|peak|fade)(?=\.webp$|$)/,`$1${suffix}`);
    if(id&&!effect.windup && !(quiet&&this.crowded)){
      const image=this.asset('vfx',id);
      if(image){
        // Texture reinforces the exact outline; it cannot spill beyond a hitbox.
        if(effect.shape){shapePath(ctx,effect);ctx.clip();}
        const size=clamp((effect.shape==='circle'?radius:length)*1.36,24,190);
        const w=size*image.naturalWidth/image.naturalHeight;
        ctx.translate(x,y);
        if(effect.shape==='cone'||effect.shape==='strip'){
          ctx.rotate(effect.angle??0);ctx.translate(length*.4,0);
        }
        ctx.globalAlpha=fade*(zone?.19:quiet?.27:reduced?.32:.48);
        ctx.drawImage(image,-w/2,-size/2,w,size);
      }
    }
    ctx.restore();
  }

  onBattleEvent(event) {
    if (!event || !Number.isFinite(event.time)) return;
    const {type, x, y, time} = event;
    const located = Number.isFinite(x) && Number.isFinite(y);
    if(type==='guarded'&&located&&this.showNumbers!==false&&this.damage.length<18&&
        !this.damage.some(mark=>mark.guard&&mark.id===event.id&&time-mark.time<.32)){
      this.damage.push({id:event.id,x,y,time,guard:true});
    }
    if ((type==='hit'||type==='hurt') && located && event.damage>0) {
      this.eventDamage=true;
      const quiet=type==='hit'&&QUIET.has(event.source);
      if (this.showNumbers!==false) {
        const previous=quiet&&this.damage.find(mark=>mark.quiet&&mark.id===event.id&&time-mark.time<.28);
        if(previous){previous.value+=Math.round(event.damage);previous.count++;}
        else if(this.damage.length<(quiet?14:38)||type==='hurt'){
          if(this.damage.length>=40)this.damage.shift();
          this.damage.push({x,y,time,id:event.id,quiet,count:1,value:Math.max(1,Math.round(event.damage)),
            critical:!!event.critical,incoming:type==='hurt'});
        }
      }
      const manual=event.source==='manual';
      const finale=manual && event.finale && event.key==='r';
      const heavy=manual && (event.heavy||event.finale||event.critical||event.pattern==='push'||event.pattern==='meteor');
      if((finale || heavy || type==='hurt') && time-this.lastImpulse>(finale?.15:.36)){
        this.lastImpulse=time;
        this.shakeStrength=finale?2.1:heavy?1.35:.75;
        this.shakeThrough=time+(finale?.13:.085);
        if(heavy||finale){this.poseHeldAt=time;this.stillThrough=time+(finale?.065:.036);}
      }
      if(this.showParticles!==false && !quiet && type==='hit' && this.bursts.length<22){
        this.bursts.push({x,y,time,hit:true,large:!!finale,hunter:event.hunter,
          color:AURA[event.hunter]||'#d8e9ff',angle:event.angle??this.lastRun?.player.attackAngle??0});
      }
    }
    if(type==='dashTrail'&&located&&Number.isFinite(event.fromX)&&Number.isFinite(event.fromY)&&this.bursts.length<26)
      this.bursts.push({x,y,time,fromX:event.fromX,fromY:event.fromY,color:AURA[event.hunter]||'#d3eaff'});
    if(this.showParticles!==false && located && this.bursts.length<26 && (type==='kill'&&event.boss || type==='perfectDodge'))
      this.bursts.push({x,y,time,large:!!event.boss,color:event.boss?'#ffd28b':AURA[event.hunter]||'#dfd4ff'});
  }

  drawBursts(time, reduced) {
    const ctx = this.ctx;
    let pending = 0;
    for (const burst of this.bursts) {
      const age = (time - burst.time) / FX_LIFETIME;
      if (age < 0 || age >= 1) continue;
      this.bursts[pending++] = burst;
      if (reduced || !this.showParticles || !this.quality) continue;
      if(Number.isFinite(burst.fromX)){
        ctx.globalAlpha=(1-age)*.55;
        ctx.beginPath();ctx.moveTo(burst.fromX,burst.fromY);ctx.lineTo(burst.x,burst.y);
        ctx.lineWidth=2;ctx.strokeStyle=burst.color;ctx.stroke();continue;
      }
      if(burst.hit && age>.56)continue;
      const radius = (burst.large ? 34 : burst.hit ? 10 : 17) * (.25 + age);
      const count = burst.large ? 8 : burst.hit ? (burst.hunter==='jinwoo'?4:burst.hunter==='haein'?3:5) : 4;
      ctx.globalAlpha = (1-age)*.8;
      ctx.strokeStyle = burst.color;
      ctx.lineWidth = burst.large ? 2.2 : 1.4;
      ctx.beginPath();
      for (let i=0;i<count;i++) {
        const a = i * TAU / count + (burst.angle ?? burst.x);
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
      const label = mark.guard?'방어':(mark.critical ? '✦ ' : mark.incoming ? '−' : '') + mark.value+(mark.count>1?' ('+mark.count+'회)':'');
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
      this.lastImpulse = -2;
      this.shakeStrength = 0;
      this.stillThrough = 0;
      this.poseHeldAt = 0;
      this.eventDamage = false;
      this.frameCost = 0;
      this.quality = 1;
      this.preload(run);
    }
    const { width = 960, height = 540, time = 0 } = run;
    const ctx = this.ctx;
    this.crowded=(run.enemies?.length??0)>75;
    this.worldTransform(width, height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    if (!reducedMotion && shake && time < this.shakeThrough) {
      const impulse = this.shakeStrength*clamp((this.shakeThrough-time)/.10,0,1);
      ctx.translate(Math.sin(time*113)*impulse,Math.cos(time*97)*impulse);
    }
    const map = run.activeMap ?? run.map ?? run.chapterInfo?.map;
    const mapId = typeof map === 'string' ? map.split('/').at(-1).replace(/\.(?:webp|png)$/i, '') : '';
    this.drawBackdrop(width, height, mapId, this.asset('maps', map));
    if(this.showParticles&&this.quality)this.drawAmbient(run,width,height,mapId,reducedMotion);
    this.drawActiveZones(run);
    this.drawObjective(run.objective, time, reducedMotion);
    this.drawExploration(run.exploration);
    for (const effect of run.effects ?? []) this.drawEffect(effect, run, reducedMotion);
    for (const warning of run.telegraphs ?? []) this.drawTelegraph(warning, reducedMotion, false);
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
    this.drawMarkers(run);
    this.drawBursts(time, reducedMotion);
    this.drawDamage(time, reducedMotion);
    // Telegraph outlines and timing stay visible even during a large ultimate.
    for (const warning of run.telegraphs ?? []) this.drawTelegraph(warning, reducedMotion, true);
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
