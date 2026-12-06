import { drawRemasteredImpact, isRemasteredImpact } from './impact-remaster.js';
import { drawTechniqueInk } from './technique-ink.js';
import { bodySetup, effectPhase, footprintGeometry, paintSkill, skillVisual } from './hunter-vfx.js';
import { hunterFrame } from './hunter-skill-motion.js';
import { atlasFrame, drawAtlasFrame } from './hunter-atlas.js';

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
// A shared material palette keeps casts, trails and confirmed impacts related.
// Early Jinwoo uses steel-blue blades; shadow sigils only accompany real shadow skills.
const MATERIAL = {
  jinwoo: { edge:'#a678f5', body:'#7052bd', core:'#eee1ff', ink:'#231d3a' },
  jinwoo_early: { edge:'#a8c6ff', body:'#6f88b7', core:'#eaf5ff', ink:'#17263e' },
  haein: { edge:'#eab85f', body:'#d48a39', core:'#fff9df', ink:'#4e3627' },
  jongin: { edge:'#ff9c4e', body:'#e85932', core:'#fff1bd', ink:'#4d232d' },
  yoonho: { edge:'#90d6ef', body:'#5b9dbc', core:'#ecfbff', ink:'#1e3544' },
};
const FX_LIFETIME = .46;
const QUIET = new Set(['shadow','auto','dot']);
const ATLAS_FOREGROUND=new Set(['pillar','fall','counter']);
const overActors=frame=>ATLAS_FOREGROUND.has(frame.mode)||frame.id==='yoonho_r4';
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
    this.lightRasters = new Map();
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
    this.lightRasters.clear();
  }

  glow(x, y, radius, color, opacity = 1, squash = 1) {
    if (!this.quality || !Number.isFinite(radius) || radius <= 0) return;
    // Only the few material colors allocate a small reusable light texture.
    this.lightRasters ||= new Map();
    let light = this.lightRasters.get(color);
    if (!light) {
      light = document.createElement('canvas');
      light.width = light.height = 96;
      const paint = light.getContext('2d');
      const gradient = paint.createRadialGradient(48,48,1,48,48,48);
      gradient.addColorStop(0,color+'8c');
      gradient.addColorStop(.28,color+'48');
      gradient.addColorStop(.67,color+'13');
      gradient.addColorStop(1,color+'00');
      paint.fillStyle = gradient;
      paint.fillRect(0,0,96,96);
      this.lightRasters.set(color,light);
    }
    const ctx=this.ctx;
    ctx.save();ctx.globalAlpha*=opacity;
    ctx.drawImage(light,x-radius,y-radius*squash,radius*2,radius*2*squash);
    ctx.restore();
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
      const extension=key.startsWith('atlasfx/')?'png':'webp';
      image.src = `./art/${key}.${extension}`;
      this.assets.set(key, image);
    }
    const image = this.assets.get(key);
    return image.complete && image.naturalWidth > 0 ? image : null;
  }

  preload(run) {
    const hunter = this.hunterId(run);
    this.asset('remaster', hunter.replace(/_early$/, ''));
    for(const slot of ['q','w','e','r'])this.asset('atlasfx',run.loadout?.[slot]);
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
      // Cached edge lighting gives the illustrated floor depth without noisy
      // textures or any extra geometry that could be mistaken for obstacles.
      for (const side of [0,1]) {
        const x=width*(side ? .88 : .12), y=height*(side ? .78 : .18);
        const lightPool=ctx.createRadialGradient(x,y,0,x,y,width*.31);
        lightPool.addColorStop(0,light+'20');
        lightPool.addColorStop(1,light+'00');
        ctx.fillStyle=lightPool;ctx.fillRect(0,0,width,height);
      }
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

  drawActiveZones(run, reduced = false) {
    const ctx=this.ctx;
    const loop=(shape,color,strong,skillId)=>{
      const visual=skillVisual(skillId);
      if(visual?.phases.field){
        const geo=footprintGeometry(shape);
        if(!this.paintAtlas(visual,'field',geo,.32,reduced)){
          ctx.save();shapePath(ctx,shape);ctx.clip();
          paintSkill(ctx,visual,'field',geo,.32,run.time,this.quietVfx(reduced));ctx.restore();
        }
        shapePath(ctx,shape);ctx.strokeStyle=visual.palette.glow+'bb';ctx.lineWidth=1.6;ctx.stroke();
        return;
      }
      shapePath(ctx,shape);ctx.fillStyle=color+'0a';ctx.fill();
      ctx.lineWidth=strong?2:1.2;ctx.strokeStyle=color+(strong?'bb':'88');ctx.stroke();
      if(this.quality&&!this.crowded){
        ctx.save();shapePath(ctx,shape);ctx.clip();
        ctx.setLineDash(strong?[9,16]:[3,12]);
        ctx.lineDashOffset=reduced?0:-(run.time??0)*5;
        shapePath(ctx,shape,.93);ctx.strokeStyle=color+'80';ctx.lineWidth=1;ctx.stroke();ctx.setLineDash([]);
        if(shape.shape==='circle'||shape.r>0){
          const r=shape.r??shape.radius??20;
          for(let i=0;i<4;i++){
            const a=i*Math.PI/2+.25,px=shape.x+Math.cos(a)*r*.8,py=shape.y+Math.sin(a)*r*.8;
            ctx.beginPath();ctx.moveTo(px-4,py);ctx.lineTo(px,py-5);ctx.lineTo(px+4,py);ctx.lineTo(px,py+5);ctx.closePath();
            ctx.strokeStyle=color+'9c';ctx.stroke();
          }
        }
        ctx.restore();
      }
    };
    if(run.domain)loop(run.domain,'#c39ff6',true,run.domain.skillId);
    const visible=new Set();
    for(const pending of run.delayed??[]){
      if(pending.stage!==run.stage||visible.has(pending.shape)||!['wall','field'].includes(pending.skill?.pattern))continue;
      visible.add(pending.shape);
      loop(pending.shape,AURA[run.hunter]??'#e6cfaf',false,pending.skill.id);
    }
  }

  quietVfx(reduced) {
    return reduced || this.crowded || this.quality===0 || this.showParticles===false;
  }

  getAtlas(visual,phase,geometry) {
    if(!visual||this.showParticles===false)return null;
    const frame=atlasFrame(visual.id,phase,geometry);
    const image=frame&&this.asset('atlasfx',visual.id);
    return image?{image,frame}:null;
  }

  paintAtlas(visual,phase,geometry,progress,reduced) {
    const layer=this.getAtlas(visual,phase,geometry);
    return !!layer&&drawAtlasFrame(this.ctx,layer.image,layer.frame,geometry,phase,progress,reduced);
  }

  effectGeometry(effect) {
    const geo=footprintGeometry(effect);
    geo.innerImpact=effect.innerImpact;
    geo.counter=effect.counter;
    if(effect.counter&&Number.isFinite(effect.hitX)&&Number.isFinite(effect.hitY)){
      geo.from={x:effect.originX??effect.x,y:effect.originY??effect.y};
      geo.to={x:effect.hitX,y:effect.hitY};
    }
    return geo;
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

  drawProjectile(projectile, reduced = false) {
    const ctx=this.ctx, {x,y,r=4,vx=0,vy=0}=projectile;
    const hostile=projectile.hostile??projectile.type==='enemy';
    const visual=!hostile&&skillVisual(projectile.skillId);
    if(visual?.phases.travel){
      const calm=this.quietVfx(reduced),facing=Math.atan2(vy,vx),at={x,y:y-11};
      const travelled=Math.hypot(vx,vy)*Math.max(0,(projectile.duration??.15)-(projectile.remaining??.15));
      const length=Math.min(travelled,calm?12:46);
      const from={x:at.x-Math.cos(facing)*length,y:at.y-Math.sin(facing)*length};
      const geometry={at,from,to:at,facing,length,radius:r,scale:1.25,projectile:true};
      if(this.paintAtlas(visual,'travel',geometry,phaseOf(projectile),reduced))return;
      const patch=visual.phases.travel.kind==='bolt'?{}:{kind:'bolt'};
      if(projectile.returning)patch.tone='core';
      paintSkill(ctx,visual,'travel',geometry,phaseOf(projectile),
        this.lastRun?.time??0,calm,null,patch);
      return;
    }
    const fire=projectile.type==='fire', shadow=projectile.type==='shadow';
    const material=MATERIAL[projectile.type==='jinwoo'&&this.lastRun?.jobChanged===false?'jinwoo_early':projectile.type]||MATERIAL.jinwoo;
    const color=hostile?'#ff879c':fire?'#ff9c4e':shadow?'#ae95dd':material.edge;
    const core=hostile?'#ffe5df':fire?'#fff3ba':material.core;
    const rich=this.quality&&!this.crowded&&this.showParticles&&!reduced;
    const tail=rich?(fire?31:24):12;
    if(rich&&!hostile)this.glow(x,y,r+12,color,.55);
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(vy,vx));
    // Hostile projectiles retain a dark separation stroke and a solid red core.
    if(hostile){
      ctx.beginPath();ctx.moveTo(-tail,0);ctx.lineTo(0,0);
      ctx.strokeStyle=color+'68';ctx.lineWidth=Math.max(3,r);ctx.stroke();
      oval(ctx,0,0,r+1);ctx.fillStyle=color;ctx.strokeStyle='#321626';ctx.lineWidth=2;ctx.fill();ctx.stroke();
      oval(ctx,1,-1,Math.max(1.7,r*.42));ctx.fillStyle=core;ctx.fill();
    } else if(fire){
      ctx.beginPath();ctx.moveTo(-tail,0);ctx.quadraticCurveTo(-r*1.6,-r*1.4,r,0);
      ctx.quadraticCurveTo(-r,r*1.7,-tail,0);ctx.fillStyle='#e8643b89';ctx.fill();
      ctx.beginPath();ctx.moveTo(-tail*.66,0);ctx.quadraticCurveTo(-r,-r*1.15,r*.9,0);
      ctx.quadraticCurveTo(-r,r*1.15,-tail*.66,0);ctx.fillStyle='#ffbd66';ctx.fill();
      oval(ctx,0,0,Math.max(2,r*.67));ctx.fillStyle=core;ctx.fill();
      if(rich){
        ctx.strokeStyle='#ffd07d99';ctx.lineWidth=1;
        for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(-tail*.55,side*r*.8);ctx.lineTo(-tail*.85,side*r*1.2);ctx.stroke();}
      }
    } else {
      ctx.beginPath();ctx.moveTo(-tail,0);ctx.lineTo(-r*.6,-r*.62);ctx.lineTo(r*1.4,0);ctx.lineTo(-r*.6,r*.62);ctx.closePath();
      ctx.fillStyle=color;ctx.strokeStyle=material.ink;ctx.lineWidth=1.8;ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(-tail*.58,0);ctx.lineTo(r*.85,0);ctx.strokeStyle=core;ctx.lineWidth=1.2;ctx.stroke();
      if(shadow){ctx.beginPath();ctx.moveTo(-tail*.7,-r);ctx.lineTo(-r*2,-r*.8);ctx.strokeStyle=color+'7a';ctx.lineWidth=1;ctx.stroke();}
    }
    ctx.restore();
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
    const r=unit.r??12;
    const holdPose = player && !reduced && this.stillThrough > time;
    const basePose=this.unitPose(unit,holdPose?this.poseHeldAt:time,reduced);
    const pose=player?hunterFrame(run,unit,time,reduced,basePose):basePose;
    const x=pose.x??unit.x,y=pose.y??unit.y;
    const beast = unit.transformed && unit.transformedBy!=='yoonho_e2';
    const hunter = beast ? 'beast' : this.hunterId(run);
    const spriteId = unit.sprite ?? unit.id ?? unit.type;
    const image = player
      ? this.asset('hunters', this.poseId(hunter, pose.frame)) ?? this.asset('hunters', this.poseId(hunter, 'idle'))
      : this.asset(shadow ? 'shadows' : boss ? 'bosses' : 'enemies', spriteId);
    const height = player ? (beast ? 70 : 61) : boss ? clamp(r * 2.8, 78, 126)
      : clamp(r * (shadow ? 2.5 : 2.75), 35, 72);
    const lifted = !reduced && layer==='enemy' && !boss && unit.liftUntil>time;
    const lift = lifted ? 14*Math.sin(Math.PI*clamp((unit.liftUntil-time)/.52,0,1)) : 0;
    const foot = y + r * 0.18 + pose.bob - lift - (pose.lift??0);
    const tier = player ? run.profile?.promotion?.tier || 0 : 0;
    const teamColor = player ? AURA[run.hunter] || '#b9b8ff' : shadow ? '#9c8cf8' : boss ? '#ffa07e' : '#ff8297';
    if(this.quality&&!this.crowded&&(player||boss||unit.elite)){
      this.glow(x,y,player?32:Math.max(25,r*2.1),player?(MATERIAL[hunter]?.edge||teamColor):teamColor,
        player?.75:boss?.4:.28,.58);
    }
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
    if (player && unit.dodging && !reduced && image && this.showParticles) {
      const dx=run.lastMove?.x??unit.facingX??0,dy=run.lastMove?.y??unit.facingY??0;
      for(const distance of this.quality?[27,13]:[13]){
        ctx.globalAlpha=distance>20?.10:.22;
        this.sprite(image,x-dx*distance,foot-dy*distance,height,pose.flip);
      }
      ctx.globalAlpha=1;
    }
    const inDomain=shadow && run.domain && Math.hypot(x-run.domain.x,y-run.domain.y)<=run.domain.r;
    if (shadow && (run.commandTime>0 || inDomain)) {
      oval(ctx,x,y,r*1.28,r*.62);
      ctx.strokeStyle=inDomain?'#e2b9ff':'#ad8dea';ctx.lineWidth=inDomain?2.5:1.5;ctx.stroke();
    }
    if (image) {
      const phantom=player&&!this.quietVfx(reduced)&&(run.effects??[]).find(effect=>effect.skillId==='haein_e4'&&!effect.windup&&effect.remaining>0);
      if(phantom){
        ctx.save();ctx.globalAlpha=.20*(1-phaseOf(phantom));
        const a=phantom.castAngle??0;
        this.sprite(image,phantom.originX-Math.cos(a)*15,phantom.originY+unit.r*.18-Math.sin(a)*15,height,pose.flip);
        ctx.restore();
      }
      if (unit.hurt && !reduced && this.quality && !this.crowded) ctx.filter = 'brightness(1.65) saturate(0.82)';
      if (!player && unit.attacking && !reduced && this.quality && !this.crowded) ctx.filter = shadow ? 'brightness(1.35)' : 'brightness(1.24) saturate(1.35)';
      const lean=player && unit.attacking && !reduced ? (pose.lean??0)*(unit.transformed?1.6:1) : 0;
      const veiled=player&&run.buffs?.stealthSkill&&run.buffs.ambushUntil>time;
      ctx.globalAlpha=(pose.opacity??1)*(veiled?(reduced?.82:.58):1);
      this.sprite(image, x + lean*Math.cos(pose.angle??0), foot + lean*Math.sin(pose.angle??0), height, pose.flip, Infinity, !player && !boss && !shadow);
      ctx.globalAlpha=1;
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
    if(!player&&!shadow&&(boss||unit.elite)){
      const markerY=foot-height-(boss?15:13);
      ctx.beginPath();ctx.moveTo(x-4,markerY);ctx.lineTo(x,markerY-5);ctx.lineTo(x+4,markerY);ctx.lineTo(x,markerY+5);ctx.closePath();
      ctx.fillStyle=boss?'#eeb58b':'#bfa0db';ctx.strokeStyle='#1c1421';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();
      if(boss){
        ctx.beginPath();ctx.moveTo(x-11,markerY);ctx.lineTo(x-7,markerY-3);ctx.moveTo(x+11,markerY);ctx.lineTo(x+7,markerY-3);
        ctx.strokeStyle='#eeb58b';ctx.lineWidth=1.3;ctx.stroke();
      }
    }
    if (!unit.invincible && (boss || unit.elite || (!shadow && !player && unit.hp < unit.maxHp))) {
      healthBar(ctx, unit, foot - height - 8, boss ? Math.max(60, r * 2.2) : Math.max(19, r * 1.7), teamColor);
    }
    this.drawUnitSkills(unit,layer,run,time,reduced,foot,height,inDomain,x);
  }

  drawUnitSkills(unit,layer,run,time,reduced,foot,height,inDomain,x) {
    const calm=this.quietVfx(reduced),facing=unit.attackAngle??Math.atan2(unit.facingY??0,unit.facingX??1);
    const radius=Math.max(9,unit.r??12);
    const status=(id,y,r=radius,patch,from)=>{
      const visual=skillVisual(id);
      if(!visual?.phases.status)return;
      const at={x,y};
      const geo={at,center:at,from,to:at,facing,radius:r};
      if(!this.paintAtlas(visual,'status',geo,.35,reduced))paintSkill(this.ctx,visual,'status',geo,.35,time,calm,null,patch);
    };
    if(layer==='hunter'){
      const buffs=run.buffs??{};
      if(buffs.shield>0&&buffs.shieldUntil>time)status(buffs.shieldSkill,foot-height*.36,radius*1.55);
      if(buffs.hasteUntil>time){
        const at={x:x-Math.cos(facing)*19,y:foot-Math.sin(facing)*19};
        const moving=!calm&&Math.hypot(unit.vx??0,unit.vy??0)>1;
        if(moving)status(buffs.hasteSkill,foot,radius,null,at);
        else if(buffs.hasteSkill==='haein_e3')status(buffs.hasteSkill,foot-3,8);
        if(buffs.hasteSkill==='yoonho_w3')status(buffs.hasteSkill,foot-height*.74,8,{kind:'mark'});
      }
      if(buffs.ambushUntil>time)status(buffs.stealthSkill,foot-1,radius*1.15);
      if(unit.transformed>0)status(unit.transformedBy,foot-height*.37,radius*1.35);
      if(run.remaster?.jinwooRiposteUntil>time)status('jinwoo_w5',foot-height*.42,9);
    }else if(layer==='shadow'){
      const visual=skillVisual(run.commandSkill);
      if(run.commandTime>0&&time-run.commandCastAt<.65&&visual?.phases.active){
        const at={x,y:foot};
        const geo={at,center:at,facing,radius:radius*1.15,part:'shadow'},phase=(time-run.commandCastAt)/.65;
        if(!this.paintAtlas(visual,'active',geo,phase,reduced))paintSkill(this.ctx,visual,'active',geo,phase,time,calm);
      }
      if(inDomain||run.commandTime>0&&unit.attacking>0)status(inDomain?'jinwoo_w4':run.commandSkill,foot-height*.45,radius*.7);
    }else if(unit.hp>0){
      if(unit.burnStacks>0&&unit.burnRemaining>0)status('jongin_q1',foot-8,radius*.75,{count:unit.burnStacks});
      if(unit.adventureBleed?.until>time)status('yoonho_q1',foot-height*.43,radius*.78);
      if(unit.staggerUntil>time)status(unit.staggerSkill,unit.boss?foot-height*.64:foot-1,radius*.8);
      if(unit.snareUntil>time)status('yoonho_w5',foot,radius*.9);
    }
  }

  drawWeaponTrace(effect, hunter, phase, reduced) {
    const ctx=this.ctx, directional=['strip','line','cone'].includes(effect.shape);
    const reach=directional?effect.length??effect.range??42:effect.r??effect.radius??32;
    if(!(reach>0))return;
    const material=MATERIAL[hunter]||MATERIAL.jinwoo;
    const pattern=effect.pattern, ultimate=effect.slot==='r'||effect.finale;
    const rich=!reduced&&this.quality!==0&&this.showParticles!==false&&!this.crowded;
    const x=directional?reach*.53:0;
    const span=directional?Math.min(reach*.46,140):reach*.82;
    const spread=effect.shape==='strip'||effect.shape==='line'
      ? Math.max(2,(effect.width??26)*.42):Math.min(reach*.37,62);
    const motion=reduced?.35:clamp(phase,0,1);
    ctx.save();
    // Every material ribbon is clipped to the simulation's exact hit shape.
    shapePath(ctx,effect);ctx.clip();
    ctx.translate(effect.x,effect.y);ctx.rotate(effect.angle??0);
    ctx.lineCap='round';ctx.lineJoin='round';

    const ribbon=(sx,sy,cx,cy,ex,ey,thickness)=>{
      ctx.beginPath();ctx.moveTo(sx,sy);
      ctx.quadraticCurveTo(cx,cy-thickness,ex,ey);
      ctx.quadraticCurveTo(cx,cy+thickness*.35,sx,sy);ctx.closePath();
      ctx.fillStyle=material.body+'b8';ctx.fill();
      ctx.strokeStyle=material.edge+'b0';ctx.lineWidth=1;ctx.stroke();
      ctx.beginPath();ctx.moveTo(sx,sy);ctx.quadraticCurveTo(cx,cy-thickness*.55,ex,ey);
      ctx.strokeStyle=material.core;ctx.lineWidth=ultimate?2.5:1.5;ctx.stroke();
    };
    const arc=(radius,start,end,weight,color)=>{
      ctx.beginPath();ctx.arc(0,0,Math.max(1,radius),start,end);
      ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
    };
    if(hunter==='jinwoo'||hunter==='jinwoo_early'){
      const shadowSkill=hunter==='jinwoo'&&['legion','command','swap','field','storm'].includes(pattern);
      if(shadowSkill&&!directional){
        arc(reach*.79,0,TAU,ultimate?3:1.6,material.edge+'c8');
        arc(reach*.63,.1,TAU-.35,1,material.core+'7a');
        const count=rich?(ultimate?8:6):4;
        for(let i=0;i<count;i++){
          const a=i*TAU/count+(rich?motion*.17:0);
          const inner=reach*.38, outer=reach*(.88-motion*.09);
          ctx.save();ctx.rotate(a);
          ctx.beginPath();ctx.moveTo(inner,-3);ctx.lineTo(outer,-reach*.08);
          ctx.lineTo(outer+reach*.07,0);ctx.lineTo(inner,5);ctx.closePath();
          ctx.fillStyle=material.ink+'de';ctx.fill();ctx.strokeStyle=material.edge;ctx.lineWidth=1.5;ctx.stroke();
          ctx.beginPath();ctx.moveTo(inner+8,0);ctx.lineTo(outer,0);ctx.strokeStyle=material.core+'bf';ctx.lineWidth=1;ctx.stroke();
          ctx.restore();
        }
      } else {
        for(const sign of [-1,1]){
          const offset=sign*span*.18;
          const start=x+offset-span*.72, end=x+offset+span*.73;
          ribbon(start,sign*spread*.82,x+offset,-sign*spread*.34,end,-sign*spread*.66,ultimate?12:7);
          if(rich){
            ctx.beginPath();ctx.moveTo(start+span*.12,sign*spread*.95);
            ctx.lineTo(end-span*.14,-sign*spread*.5);
            ctx.strokeStyle=material.edge+'6b';ctx.lineWidth=ultimate?3:1;ctx.stroke();
          }
        }
        if(ultimate&&rich){
          for(let i=0;i<4;i++){
            const at=x-span*.5+i*span*.32;
            ctx.beginPath();ctx.moveTo(at,spread*.6);ctx.lineTo(at+span*.18,-spread*.65);
            ctx.strokeStyle=material.edge+'95';ctx.lineWidth=1;ctx.stroke();
          }
        }
      }
    } else if(hunter==='haein'){
      if(effect.shape==='strip'||effect.shape==='line'){
        ribbon(reach*.05,spread*.45,reach*.55,-spread*.6,reach*.98,0,Math.min(spread*.8,12));
        ribbon(reach*.16,-spread*.7,reach*.58,spread*.54,reach*.87,0,Math.min(spread*.44,6));
        if(rich){
          ctx.beginPath();ctx.moveTo(reach*.18,spread*.76);ctx.quadraticCurveTo(reach*.65,spread*.15,reach*.96,-spread*.38);
          ctx.strokeStyle=material.edge+'85';ctx.lineWidth=1;ctx.stroke();
        }
      } else {
        const start=directional?-.82:-Math.PI*.78+(rich?motion*.42:0);
        const end=directional?.82:Math.PI*.84+(rich?motion*.42:0);
        const radius=reach*(.83+motion*.06), width=ultimate?12:7;
        ctx.beginPath();ctx.arc(0,0,radius,start,end);
        ctx.arc(0,0,Math.max(1,radius-width),end,start,true);ctx.closePath();
        ctx.fillStyle=material.edge+'a6';ctx.fill();
        arc(radius,start+.09,end,ultimate?3.1:2,material.core);
        if(rich){
          arc(radius*.84,start+.13,end-.14,1.4,material.edge+'9c');
          arc(radius*.66,start+.4,end-.25,1,material.core+'5c');
        }
        if(ultimate){
          arc(radius*.51,start+.35,end+.32,3,material.edge+'a6');
          arc(radius*.51,start+.4,end+.22,1.2,material.core);
        }
      }
    } else if(hunter==='yoonho'){
      if(!directional&&['push','transform','charge','roar','burst','storm'].includes(pattern)){
        const ring=reach*(.56+motion*.35);
        for(let i=0;i<3;i++){
          const angle=i*TAU/3;
          arc(ring,angle+.13,angle+1.75,ultimate?6:3,material.body+'82');
          arc(ring,angle+.15,angle+1.72,ultimate?2.5:1.5,material.core);
        }
        if(rich){
          for(let i=0;i<6;i++){
            const a=i*TAU/6+.25;
            ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(reach*.38,-3);
            ctx.lineTo(reach*.67,-6);ctx.lineTo(reach*.76,0);ctx.lineTo(reach*.5,3);ctx.closePath();
            ctx.fillStyle=material.body+'80';ctx.fill();ctx.restore();
          }
        }
      }
      for(let i=-1;i<=1;i++){
        const shift=i*spread*.6;
        ribbon(x-span*.75,shift-spread*.27,x+span*.06,shift+spread*.65,x+span*.9,shift-spread*.2,ultimate?12:7);
      }
    } else if(hunter==='jongin'){
      const count=rich?(ultimate?9:6):4;
      if(directional){
        for(let i=0;i<count;i++){
          const t=(i+.5)/count, at=reach*t;
          const side=i%2?1:-1, width=Math.min(spread*.9,14);
          ribbon(at-reach*.15,side*spread*.35,at+reach*.04,-side*spread*.7,
            Math.min(reach,at+reach*.16),side*spread*.12,width);
        }
      } else {
        const radius=reach*(.67+motion*.2);
        arc(radius,0,TAU,ultimate?10:6,material.body+'70');
        arc(radius*.97,.1,TAU-.18,ultimate?2.8:1.5,material.edge+'df');
        for(let i=0;i<count;i++){
          const a=i*TAU/count+(rich?motion*.23:0);
          ctx.save();ctx.rotate(a);
          const base=radius*.72, tip=radius*(1.03+((i%3)*.035));
          ctx.beginPath();ctx.moveTo(base,-reach*.045);
          ctx.quadraticCurveTo(radius*.92,-reach*.14,tip,0);
          ctx.quadraticCurveTo(radius*.88,reach*.1,base,reach*.035);ctx.closePath();
          ctx.fillStyle=i%2?material.edge+'b7':material.body+'ce';ctx.fill();
          ctx.beginPath();ctx.moveTo(base+4,0);ctx.quadraticCurveTo(radius*.91,-reach*.035,tip-3,0);
          ctx.strokeStyle=material.core+'d8';ctx.lineWidth=ultimate?2:1.1;ctx.stroke();ctx.restore();
        }
        if(['meteor','fireball','ignite','burst'].includes(pattern)){
          arc(Math.max(3,reach*(.12+motion*.35)),0,TAU,ultimate?5:2,material.core+'b8');
          if(rich){
            for(let i=0;i<5;i++){
              const a=i*TAU/5+.4, inner=reach*.25, outer=reach*.57;
              ctx.beginPath();ctx.moveTo(Math.cos(a)*inner,Math.sin(a)*inner);
              ctx.lineTo(Math.cos(a+.12)*outer,Math.sin(a+.12)*outer);
              ctx.strokeStyle=material.edge+'8a';ctx.lineWidth=1.4;ctx.stroke();
            }
          }
        }
      }
    }
    ctx.restore();
  }

  drawEffect(effect, run, reduced) {
    const ctx=this.ctx, p=phaseOf(effect);
    if(p>=1)return;
    if(effect.followBeam){
      const {unit,id,range}=effect.followBeam;
      const dx=unit.x-run.player.x,dy=unit.y-run.player.y,length=Math.hypot(dx,dy);
      if(unit.id!==id||unit.hp<=0||unit.retired||unit.invincible||length>range+(unit.r??0))return;
      effect={...effect,x:run.player.x,y:run.player.y,angle:Math.atan2(dy,dx),length};
    }
    if(effect.followTarget){
      const {unit,id}=effect.followTarget;
      if(unit.id!==id||unit.hp<=0||unit.retired||!run.enemies?.includes(unit))return;
      effect={...effect,x:unit.x,y:unit.y};
    }
    const {x,y}=effect;
    if (!Number.isFinite(x)||!Number.isFinite(y))return;
    const type=effect.type??'impact', hunterId=run.hunter?.id??run.hunter;
    const hunter=hunterId==='jinwoo'&&run.jobChanged===false?'jinwoo_early':hunterId;
    const material=MATERIAL[hunter]||MATERIAL.jinwoo;
    const hostile=/enemy|danger|boss|hostile/.test(type);
    const shadow=effect.source==='shadow'||type==='shadow';
    const quiet=shadow||QUIET.has(effect.source)||effect.source==='basic';
    const zone=type==='firefield'||['wall','field','vortex'].includes(effect.pattern);
    const attack=/skill|burst|attack|slash/.test(type);
    const manualArt = effect.source==='manual' && effect.skillId;
    const visual=manualArt?skillVisual(effect.skillId,effect.pattern):null;
    const phase=effectPhase(effect),illustrated=isRemasteredImpact(effect);
    const tone=visual?.phases[phase]?.tone;
    const color=hostile?'#ff8eaa':shadow?'#b89cfa':visual?.palette[tone]??visual?.palette.glow??material.edge;
    const fade=Math.min(1,(1-p)*3.5);
    const radius=effect.r??effect.radius??20, length=effect.length??radius;
    ctx.save();
    if(effect.shape&&!bodySetup(effect)){
      shapePath(ctx,effect);
      ctx.fillStyle=color+(effect.windup?'0b':visual?'0b':zone?'10':quiet?'08':'15');
      ctx.strokeStyle=color+(effect.windup?'9a':quiet?'55':'aa');
      ctx.lineWidth=effect.finale?2.8:1.45;
      ctx.globalAlpha=fade;
      if(effect.windup)ctx.setLineDash([3,5]);
      ctx.fill();ctx.stroke();ctx.setLineDash([]);
    }
    if(effect.windup&&effect.shape==='circle'&&!visual){
      ctx.save();shapePath(ctx,effect);ctx.clip();
      ctx.strokeStyle=color+'95';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.arc(x,y,Math.max(1,radius*.84),-Math.PI/2,-Math.PI/2+p*TAU);ctx.stroke();
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2,inner=radius*.54,outer=radius*.7;
        ctx.beginPath();ctx.moveTo(x+Math.cos(a)*inner,y+Math.sin(a)*inner);
        ctx.lineTo(x+Math.cos(a)*outer,y+Math.sin(a)*outer);ctx.stroke();
      }
      ctx.restore();
    }
    const suffix=p<.23?'start':p<.64?'peak':'fade';
    const id=effect.sprite?.replace(/((?:stone|frost|_[ab])_)(?:start|peak|fade)(?=\.webp$|$)/,`$1${suffix}`);
    if(id&&!manualArt&&!effect.windup && !(quiet&&this.crowded)){
      const image=this.asset('vfx',id);
      if(image){
        ctx.save();
        // Texture reinforces the exact outline; it cannot spill beyond a hitbox.
        if(effect.shape){shapePath(ctx,effect);ctx.clip();}
        const size=clamp((effect.shape==='circle'?radius:length)*1.36,24,190);
        const w=size*image.naturalWidth/image.naturalHeight;
        ctx.translate(x,y);
        if(effect.shape==='cone'||effect.shape==='strip'){
          ctx.rotate(effect.angle??0);ctx.translate(length*.4,0);
        }
        ctx.globalAlpha=fade*(zone?.14:quiet?.18:reduced?.22:.28);
        ctx.drawImage(image,-w/2,-size/2,w,size);
        ctx.restore();
      }
    }
    let painted=illustrated;
    if(visual){
      const geometry=this.effectGeometry(effect);
      const motif=visual.phases[phase];
      let fallback=effect.windup?(visual.phases.field??visual.phases.cast??visual.phases.status):null;
      let patch=null;
      if(bodySetup(effect)){
        geometry.at={x,y:y-21};geometry.center=geometry.at;geometry.radius=20;
      }
      if(phase==='active'&&motif?.kind==='summon')patch={kind:'portal'};
      if(phase==='active'&&effect.skillId==='jinwoo_e5')fallback={kind:'burst',variant:'crack',count:5,width:1.6};
      if(phase==='active'&&effect.innerImpact&&effect.skillId==='jongin_e2')patch={kind:'burst',count:8};
      if(phase==='active'&&effect.innerImpact&&effect.skillId==='jongin_e1')patch={kind:'burst',count:6};
      if(phase==='active'&&effect.skillId==='yoonho_r4'&&!effect.innerImpact)patch={kind:'ring',count:1,width:2.4};
      if(phase==='active'&&effect.skillId==='jinwoo_r5'&&effect.shape==='strip')patch={kind:'pillar',variant:'ghost'};
      if(phase==='active'&&effect.skillId==='jongin_r5'&&effect.finale)patch={kind:'burst',tone:'core',count:7};
      const atlas=this.getAtlas(visual,phase,geometry);
      if(atlas){
        if(!overActors(atlas.frame))drawAtlasFrame(ctx,atlas.image,atlas.frame,geometry,phase,p,reduced);
        painted=true;
      }else if(!illustrated){
        ctx.save();
        ctx.globalAlpha=fade;
        if(effect.shape&&!bodySetup(effect)){
          shapePath(ctx,effect);ctx.clip();
        }
        if((patch?.kind??motif?.kind)==='pillar'){
          // The base is bound to the hit shape. The rising plume is painted above the actors.
          painted=paintSkill(ctx,visual,phase,geometry,p,run.time??0,this.quietVfx(reduced),fallback,{...patch,kind:'runes'});
        }else{
          painted=paintSkill(ctx,visual,phase,geometry,p,run.time??0,this.quietVfx(reduced),fallback,patch);
        }
        ctx.restore();
      }
    }
    if(!painted&&manualArt)painted=drawTechniqueInk(ctx,effect,run,p,reduced,this.quietVfx(reduced),shapePath);
    if(!painted&&attack&&effect.shape&&!hostile&&!effect.windup&&!shadow){
      ctx.globalAlpha=fade*(quiet?.46:.95);
      this.drawWeaponTrace(effect,hunter,p,reduced);
    }
    ctx.restore();
  }

  drawSkillForeground(effect, run, reduced) {
    if(effect.source!=='manual'||effect.remaining<=0)return false;
    const visual=skillVisual(effect.skillId,effect.pattern);
    if(!visual)return false;
    if(effect.windup){
      const duel=effect.skillId==='jinwoo_r4',hunt=effect.skillId==='jinwoo_r5';
      if(!duel&&!hunt)return false;
      const target=hunt?effect.followTarget?.unit:run.remaster?.jinwooDuel?.enemy;
      if(!target||target.hp<=0||target.retired||!run.enemies?.includes(target))return false;
      const at={x:target.x,y:target.y-Math.max(29,target.r*1.5)};
      const phase=duel?'status':'cast',geometry={at,center:at,radius:12};
      if(!this.paintAtlas(visual,phase,geometry,phaseOf(effect),reduced))
        paintSkill(this.ctx,visual,phase,geometry,phaseOf(effect),run.time,this.quietVfx(reduced));
      return true;
    }
    const atlasGeo=this.effectGeometry(effect),atlas=this.getAtlas(visual,'active',atlasGeo);
    if(atlas){
      if(overActors(atlas.frame))
        drawAtlasFrame(this.ctx,atlas.image,atlas.frame,atlasGeo,'active',phaseOf(effect),reduced);
      return true;
    }
    if(isRemasteredImpact(effect))return false;
    const specialDrop=effect.skillId==='jinwoo_r5'&&effect.shape==='strip';
    if(visual.phases.active?.kind!=='pillar'&&!specialDrop)return false;
    const geometry=footprintGeometry(effect);
    if(specialDrop){geometry.at=geometry.to;geometry.center=geometry.to;geometry.radius=20;}
    paintSkill(this.ctx,visual,'active',geometry,phaseOf(effect),run.time,this.quietVfx(reduced),null,
      specialDrop?{kind:'pillar',variant:'ghost'}:null);
    return true;
  }

  onBattleEvent(event) {
    if (!event || !Number.isFinite(event.time)) return;
    const {type, x, y, time} = event;
    const located = Number.isFinite(x) && Number.isFinite(y);
    const hero=event.hunter==='jinwoo'&&this.lastRun?.jobChanged===false?'jinwoo_early':event.hunter;
    const material=MATERIAL[hero]||MATERIAL.jinwoo;
    const visual=skillVisual(event.skillId??event.id,event.pattern);
    // A cast cue lives at the hunter's feet. It never fabricates a hit, damage
    // number, hit stop, or camera impulse when the attack has missed.
    if(!visual&&this.showParticles!==false&&located&&this.bursts.length<26&&(type==='ultimate'||type==='skill')){
      this.bursts.push({x,y,time,cast:true,large:type==='ultimate',hunter:event.hunter,
        color:material.edge,core:material.core,angle:event.angle??0});
    }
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
        if ((event.hunter ?? this.lastRun?.hunter) !== 'jongin') {
          this.shakeStrength=finale?2.1:heavy?1.35:.75;
          this.shakeThrough=time+(finale?.13:.085);
        }
        if(heavy||finale){this.poseHeldAt=time;this.stillThrough=time+(finale?.065:.036);}
      }
      if(manual&&visual&&this.bursts.length<34){
        const hitVisual=event.riposte?skillVisual('jinwoo_w5'):visual;
        this.bursts.push({x,y,time,visual:hitVisual,phase:'hit',radius:event.radius,angle:event.angle??0,
          large:!!finale,ground:hitVisual.phases.hit?.kind==='embers'});
      }else if(this.showParticles!==false && !quiet && type==='hit' && this.bursts.length<22){
        this.bursts.push({x,y,time,hit:true,large:!!finale,hunter:event.hunter,
          color:material.edge,core:material.core,angle:event.angle??this.lastRun?.player.attackAngle??0});
      }
    }
    if(located&&visual&&this.bursts.length<34){
      if(['dashTrail','skillMotion','skillLink','skillRestore'].includes(type)&&Number.isFinite(event.fromX)&&Number.isFinite(event.fromY)){
        this.bursts.push({x,y,time,fromX:event.fromX,fromY:event.fromY,visual,phase:'travel',
          ground:type==='skillMotion',delay:type==='skillLink'?(event.order??0)*.055:0});
      }else if(type==='skillGuard'){
        const angle=event.angle??0;
        this.bursts.push({x:x+Math.cos(angle)*15,y:y+Math.sin(angle)*15,time,visual,phase:'hit',angle,radius:13});
      }
    }else if(type==='dashTrail'&&located&&Number.isFinite(event.fromX)&&Number.isFinite(event.fromY)&&this.bursts.length<26){
      this.bursts.push({x,y,time,fromX:event.fromX,fromY:event.fromY,color:material.edge,core:material.core});
    }
    if(this.showParticles!==false && located && this.bursts.length<26 && (type==='kill'&&event.boss || type==='perfectDodge'))
      this.bursts.push({x,y,time,large:!!event.boss,color:event.boss?'#ffd28b':material.edge,core:material.core});
  }

  drawBursts(time, reduced) {
    const ctx = this.ctx;
    let pending = 0;
    for (const burst of this.bursts) {
      if(burst.visual){
        const elapsed=time-burst.time-(burst.delay??0);
        const duration=burst.phase==='hit'?(burst.large?.28:.20):.32;
        if(elapsed>=duration)continue;
        this.bursts[pending++]=burst;
        if(elapsed<0)continue;
        const height=burst.ground?2:15,at={x:burst.x,y:burst.y-height};
        const from=Number.isFinite(burst.fromX)?{x:burst.fromX,y:burst.fromY-height}:null;
        const facing=from?Math.atan2(at.y-from.y,at.x-from.x):burst.angle??0;
        const radius=Math.max(7,Math.min(25,burst.radius??12))*(burst.large?1.26:1);
        const fallback={kind:burst.phase==='travel'?'dash':'burst',count:3,width:1.6};
        const geo={at,from,to:at,center:at,facing,radius};
        if(!this.paintAtlas(burst.visual,burst.phase,geo,elapsed/duration,reduced))
          paintSkill(ctx,burst.visual,burst.phase,geo,elapsed/duration,time,this.quietVfx(reduced),fallback);
        continue;
      }
      const age = (time - burst.time) / FX_LIFETIME;
      if (age < 0 || age >= 1) continue;
      this.bursts[pending++] = burst;
      if (reduced || !this.showParticles || !this.quality) continue;
      if(burst.cast){
        const radius=(burst.large?39:21)*(.72+age*.3);
        ctx.save();ctx.translate(burst.x,burst.y);ctx.scale(1,.55);
        ctx.globalAlpha=(1-age)*(burst.large?.7:.4);
        ctx.strokeStyle=burst.color;ctx.lineWidth=burst.large?2:1;
        ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.stroke();
        if(burst.large){ctx.beginPath();ctx.arc(0,0,radius*.76,.3,TAU-.3);ctx.lineWidth=1;ctx.stroke();}
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+burst.angle,dx=Math.cos(a),dy=Math.sin(a);
          ctx.beginPath();ctx.moveTo(dx*radius*.84,dy*radius*.84);ctx.lineTo(dx*radius*1.06,dy*radius*1.06);ctx.stroke();
        }
        ctx.restore();continue;
      }
      if(Number.isFinite(burst.fromX)){
        const angle=Math.atan2(burst.y-burst.fromY,burst.x-burst.fromX),nx=-Math.sin(angle),ny=Math.cos(angle);
        const width=5*(1-age);
        ctx.globalAlpha=(1-age)*.36;
        ctx.beginPath();ctx.moveTo(burst.fromX,burst.fromY);
        ctx.lineTo(burst.x+nx*width,burst.y+ny*width);ctx.lineTo(burst.x-nx*width,burst.y-ny*width);ctx.closePath();
        ctx.fillStyle=burst.color;ctx.fill();
        ctx.globalAlpha=(1-age)*.75;
        ctx.beginPath();ctx.moveTo(burst.fromX,burst.fromY);ctx.lineTo(burst.x,burst.y);
        ctx.lineWidth=1.3;ctx.strokeStyle=burst.core||burst.color;ctx.stroke();continue;
      }
      if(burst.hit && age>.56)continue;
      const radius = (burst.large ? 38 : burst.hit ? 12 : 20) * (.18 + age);
      const count = this.crowded?3:burst.large ? 8 : burst.hit ? (burst.hunter==='jinwoo'?4:burst.hunter==='haein'?3:5) : 4;
      if(!this.crowded&&age<.36)this.glow(burst.x,burst.y,burst.large?45:19,burst.color,(1-age/.36)*.6);
      if(burst.large){
        ctx.globalAlpha=(1-age)*.45;ctx.strokeStyle=burst.color;ctx.lineWidth=2.2;
        oval(ctx,burst.x,burst.y,radius*1.1,radius*.72);ctx.stroke();
      }
      ctx.globalAlpha = (1-age)*.8;
      ctx.strokeStyle = burst.color;
      ctx.lineWidth = burst.large ? 2.2 : 1.4;
      ctx.beginPath();
      for (let i=0;i<count;i++) {
        const a = i * TAU / count + (burst.angle ?? burst.x);
        const dx = Math.cos(a), dy = Math.sin(a);
        const inner=radius*.4,outer=radius+(burst.large?11:6);
        ctx.moveTo(burst.x+dx*inner,burst.y+dy*inner);
        ctx.lineTo(burst.x+dx*outer,burst.y+dy*outer);
      }
      ctx.stroke();
      if(age<.28){
        const flash=(1-age/.28)*(burst.large?6:3.4);
        ctx.beginPath();ctx.moveTo(burst.x-flash,burst.y);ctx.lineTo(burst.x,burst.y-flash*1.4);
        ctx.lineTo(burst.x+flash,burst.y);ctx.lineTo(burst.x,burst.y+flash*1.4);ctx.closePath();
        ctx.fillStyle=burst.core||'#f9edff';ctx.fill();
      }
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
    this.drawActiveZones(run, reducedMotion);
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
    for (const projectile of run.projectiles ?? []) this.drawProjectile(projectile, reducedMotion);
    for (const effect of run.effects ?? []) {
      if (!this.drawSkillForeground(effect,run,reducedMotion)&&isRemasteredImpact(effect))
        drawRemasteredImpact(this, effect, phaseOf(effect), reducedMotion);
    }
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
