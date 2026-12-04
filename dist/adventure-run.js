import {Run} from './engine.js';
import {SKILLS,SKILL_BY_ID,describeSkill,getStarterLoadout,canLearnSkill,canEvolve} from './skills.js';
import {xpNeeded} from './progression.js';
import {SHADOWS,LEVEL_CAP} from './rpg-data.js';

const MANUAL = ['q','w','e','r'];
const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));
const circle=(x,y,r)=>({shape:'circle',x,y,r,length:r,width:r*2,angle:0,arc:Math.PI*2});
const strip=(x,y,angle,length,width)=>({shape:'strip',x,y,angle,length,width,r:0,arc:0});
const cone=(x,y,angle,length,arc)=>({shape:'cone',x,y,angle,length,width:length,r:0,arc});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export class AdventureRun extends Run {
  reset() {
    // The base constructor also uses reset, so no initialized subclass fields are required.
    this.adventureReady=false;
    super.reset();
    const p=this.player, profile=this.profile, c=profile.combat||{};
    this.temporaryBuild=(this.mode||'story')!=='story';
    this.levels={...profile.skillLevels};
    this.evolutions=new Set(profile.evolved||[]);
    this.loadout=getStarterLoadout(this.hunter);
    const available=profile.loadout||{};
    for(const key of MANUAL) {
      const candidate=SKILL_BY_ID[available[key]];
      if(candidate?.hunter===this.hunter && candidate.slot===key && this.levels[candidate.id] && (!candidate.requiresShadow||profile.jobChange)) this.loadout[key]=candidate.id;
      this.levels[this.loadout[key]] ||= 1;
    }
    for(const key of ['auto','passive']) {
      const selected=Array.isArray(available[key])?available[key]:this.loadout[key];
      this.loadout[key]=[...new Set(selected)].filter(id=>{
        const s=SKILL_BY_ID[id];return s?.slot===key&&(s.hunter==='common'||s.hunter===this.hunter)&&(!s.requiresShadow||profile.jobChange)&&(!available[key]||this.levels[id]>0);
      }).slice(0,6);
      for(const id of this.loadout[key]) this.levels[id] ||= 1;
    }
    this.banned=new Set();
    this.rerollsLeft=2;
    this.banishesLeft=2;
    this.cooldowns={q:0,w:0,e:0,r:0};
    this.autoCooldowns={};
    this.delayed=[];
    this.buffs={shield:0,shieldUntil:0,hasteUntil:0,counterUntil:0,ambushUntil:0};
    this.manualAim=null;
    this.combo=0;
    this.comboUntil=0;
    this.metrics={casts:{q:0,w:0,e:0,r:0},ultimates:0,criticals:0,maxCombo:0,totalDamage:0,perfectDodges:0,levelUps:0};
    this.lastBlock={};
    this.rewardDraft={skills:{},evolved:[]};
    this.jobChanged=this.hunter==='jinwoo'&&profile.jobChange===true;
    this.unlockedShadows=new Set(this.hunter==='jinwoo'?profile.shadows||[]:[]);
    const all=[...this.unlockedShadows];
    this.storedShadows=new Set((Array.isArray(profile.squad)?profile.squad:all.slice(0,3)).filter(id=>all.includes(id)).slice(0,3));
    this.shadows=[];
    this.legionUntil=0;
    this.perfectDodgeUntil=0;
    this.castSerial=0;
    p.level=this.temporaryBuild?1:Math.max(1,profile.level||1);
    p.xp=this.temporaryBuild?0:Math.max(0,profile.xp||0);
    p.nextXp=this.temporaryBuild?12:xpNeeded(p.level);
    p.resourceName={jinwoo:'마나',haein:'검기',jongin:'마력',yoonho:'분노'}[this.hunter];
    this.defaults={hp:c.hp||p.maxHp,attack:c.attack||p.attack,speed:c.speed||p.speed,
      interval:p.interval/(1+(c.haste||0)/100),range:p.range*(1+(c.range||0)/100),mp:c.mp||p.maxResource,
      dodgeInterval:Math.max(2.5,p.dodgeInterval),pickupRange:p.pickupRange};
    this.applyPassives(true);
    p.resource=p.maxResource;
    this.adventureReady=true;
    this.updateShadows(0);
    return this;
  }

  get activeAutos(){return this.loadout.auto;}
  get activePassives(){return this.loadout.passive;}
  passive(name){const id='passive_'+name;return this.loadout.passive.includes(id)?this.levels[id]||0:0;}
  get skillSlots(){return MANUAL.map(key=>this.slotInfo(key));}
  slotInfo(key) {
    const id=this.loadout[key];
    const skill=describeSkill(id,this.levels[id],this.evolutions.has(id),{jobChange:this.jobChanged});
    const summonCost=(key==='e' && this.jobChanged && skill.pattern==='command') ? (SHADOWS[this.shadows[0]?.kind]?.cost||0) : 0;
    const cost=Math.max(1,Math.round(Math.max(this.player.maxResource*skill.cost,summonCost)*(1-.04*this.passive('mana'))));
    const remaining=this.cooldowns[key];
    return {...skill,key,cost,remaining,ready:this.status==='running' && remaining<=0 && this.player.resource>=cost};
  }
  applyPassives(initial=false) {
    const p=this.player, base=this.defaults;
    const haste=this.buffs.hasteUntil>this.time?1.22:1;
    const maxHp=Math.round(base.hp*(1+.065*this.passive('vitality')));
    p.hp=initial?maxHp:Math.min(maxHp,p.hp+Math.max(0,maxHp-p.maxHp));
    p.maxHp=maxHp;
    p.maxResource=base.mp;
    p.range=base.range*(1+.07*this.passive('reach'));
    p.attack=base.attack*(1+.06*this.passive('power'));
    p.interval=Math.max(.14,base.interval/(1+.09*this.passive('haste'))/haste);
    p.speed=base.speed*(1+.035*this.passive('movement'))*haste;
    p.pickupRange=base.pickupRange*(1+.13*this.passive('magnet'));
    p.dodgeInterval=Math.max(1.6,base.dodgeInterval*(1-.055*this.passive('dodge')));
  }
  setAim(x,y) {
    this.manualAim=Number.isFinite(x)&&Number.isFinite(y)?{x:clamp(x,0,this.width),y:clamp(y,0,this.height)}:null;
  }
  aim(skill,automatic=false) {
    const p=this.player;
    const nearest=this.nearestEnemy(p,skill.range+180);
    const point=(!automatic&&this.manualAim)||nearest||{x:p.x+p.facingX*skill.range,y:p.y+p.facingY*skill.range};
    const angle=Math.atan2(point.y-p.y,point.x-p.x);
    const reach=Math.min(skill.range,Math.max(3,distance(point,p)));
    return {x:clamp(p.x+Math.cos(angle)*reach,10,this.width-10),y:clamp(p.y+Math.sin(angle)*reach,10,this.height-10),angle};
  }
  action(name) {
    if(name==='skill'||name==='special')name='e';
    if(!MANUAL.includes(name))return super.action(name);
    if(this.status!=='running')return false;
    const s=this.slotInfo(name), p=this.player;
    if(!s.ready || p.dodging>0) {
      const reason=s.remaining>0?'재사용까지 '+Math.ceil(s.remaining)+'초':p.resource<s.cost?p.resourceName+' '+s.cost+' 필요':'회피 중';
      if((this.lastBlock[name]??-2)+.45<=this.time) {this.emit('skillBlocked',{key:name,reason});this.lastBlock[name]=this.time;}
      return false;
    }
    p.resource-=s.cost;
    this.cooldowns[name]=s.cooldown;
    this.stageSkills++;
    this.metrics.casts[name]++;
    if(name==='r'){this.metrics.ultimates++;p.invulnerable=Math.max(p.invulnerable,.55);}
    const aim=this.aim(s);
    p.attackAngle=aim.angle;
    p.facingX=Math.cos(aim.angle);p.facingY=Math.sin(aim.angle);
    p.attacking=.25;
    this.cast(s,aim);
    this.emit(name==='r'?'ultimate':'skill',{key:name,id:s.id,name:s.name,x:p.x,y:p.y,angle:aim.angle});
    return true;
  }
  // Timed casts belong to the gate simulation. Pausing or choosing freezes them.
  schedule(delay,kind,skill,shape,damage,repetitions=1,interval=.23) {
    this.delayed.push({due:this.time+delay,kind,skill,shape,damage,repetitions,interval,stage:this.stage});
  }
  cast(s,aim) {
    const p=this.player;
    const scale=1+.05*this.passive('reach'),radius=(s.slot==='r'?156:66)*scale*(1+.07*s.level);
    const damage=s.coefficient*p.attack*(p.transformed>0?1.25:1);
    const origin=circle(p.x,p.y,s.range*.7*scale);
    const target=circle(aim.x,aim.y,radius);
    const line=strip(p.x,p.y,aim.angle,s.range*scale,s.slot==='r'?86:54);
    const arc=cone(p.x,p.y,aim.angle,s.range*.93*scale,1.8);
    const display=shape=>this.addEffect(shape,'skill',.24,'vfx/'+s.animation+'.webp');
    const impact=(shape,mult=1)=>this.impact(s,shape,damage*mult);
    const dash=()=>this.moveUnit(p,Math.cos(aim.angle)*s.range*.82,Math.sin(aim.angle)*s.range*.82);
    switch(s.pattern){
      case 'bolt':case 'volley': {
        for(let i=0;i<s.count;i++) {
          const marked=s.homing?this.enemies.filter(e=>!e.invincible&&distance(e,p)<=s.range*scale)[i%Math.max(1,this.enemies.length)]:null;
          const angle=marked?Math.atan2(marked.y-p.y,marked.x-p.x):aim.angle+(i-(s.count-1)/2)*.12;
          const beam=strip(p.x,p.y,angle,s.range*scale,34);
          const end={x:p.x+Math.cos(angle)*beam.length,y:p.y+Math.sin(angle)*beam.length};
          this.addProjectile(p,end.x,end.y,this.hunter==='jongin'?'fire':'shadow');
          this.schedule(.12,'impact',s,beam,damage/(1+.37*(s.count-1)));
        }
        break;
      }
      case 'fireball':case 'mine':case 'meteor': {
        const delay=s.pattern==='meteor'?.45:s.pattern==='mine'?.65:.15;
        this.addProjectile(p,aim.x,aim.y,this.hunter==='jongin'?'fire':'shadow');
        display(target); this.schedule(delay,'impact',s,target,damage*(s.pattern==='meteor'?1.45:1),1+Math.floor((s.count-1)/2),.25);
        break;
      }
      case 'flurry':case 'focus':
        display(line);impact(line,.7);
        this.schedule(.11,'impact',s,line,damage*.45,Math.max(1,s.count-1),.11);
        if(s.pattern==='focus') {this.buffs.hasteUntil=this.time+s.duration;this.buffs.shield+=p.maxHp*.12;this.buffs.shieldUntil=this.time+s.duration;this.applyPassives();}
        break;
      case 'pull':case 'vortex':
        this.displace(target,true,radius*.75);
        if(s.pattern==='vortex')this.detonate(target,damage);
        impact(target,.8);
        this.schedule(.4,'impact',s,target,damage*.36,Math.ceil(s.duration),.55);break;
      case 'ignite':this.detonate(target,damage);impact(target);break;
      case 'wall':case 'field': {
        const zone=s.pattern==='wall'?line:target;impact(zone,.65);
        this.schedule(.45,'impact',s,zone,damage*.35,Math.ceil(s.duration/.6),.6);break;
      }
      case 'legion':case 'command': {
        if(!this.jobChanged)break;
        this.command={x:aim.x,y:aim.y};
        this.commandTime=s.duration+1+this.passive('command')*.45;
        if(s.pattern==='legion')this.legionUntil=this.time+s.duration;
        this.updateShadows(0);
        for(const shadow of this.shadows){shadow.attackTimer=0;shadow.commandTarget=this.nearestEnemy(aim,240);this.moveUnit(shadow,(aim.x-shadow.x)*.62,(aim.y-shadow.y)*.62);}
        impact(target,.7);
        if(s.pattern==='legion')this.schedule(.28,'impact',s,target,damage*.48,3+this.shadows.length,.30);
        this.emit('summon',{id:s.id,x:aim.x,y:aim.y});break;
      }
      case 'swap': {
        const ally=[...this.shadows].sort((a,b)=>distance(p,b)-distance(p,a))[0];
        if(ally){const {x,y}=p;p.x=ally.x;p.y=ally.y;ally.x=x;ally.y=y;}
        else dash();
        p.invulnerable=Math.max(p.invulnerable,.4);impact(circle(p.x,p.y,radius));break;
      }
      case 'stealth':p.invulnerable=Math.max(p.invulnerable,1+.12*s.level);this.buffs.ambushUntil=this.time+s.duration;display(origin);break;
      case 'guard':case 'counter':
        this.buffs.shield=Math.max(this.buffs.shield,p.maxHp*(s.pattern==='guard'?.21:.12));
        this.buffs.shieldUntil=this.time+s.duration;
        if(s.pattern==='counter')this.buffs.counterUntil=this.buffs.shieldUntil;
        display(origin);break;
      case 'haste':this.buffs.hasteUntil=this.time+s.duration;this.applyPassives();display(origin);break;
      case 'transform':p.transformed=Math.max(p.transformed,s.duration+(s.slot==='r'?5:0));impact(origin,.7);break;
      case 'dash':impact(line);dash();p.invulnerable=Math.max(p.invulnerable,.20);break;
      case 'push':impact(origin);this.displace(origin,false,64);break;
      case 'chain': {
        let point=aim;
        const visited=new Set();
        for(let i=0;i<s.count+Math.floor(this.passive('firechain')/2);i++) {
          let closest=null,gap=i===0?radius:100+this.passive('firechain')*15;
          for(const enemy of this.enemies){const d=distance(enemy,point);if(!visited.has(enemy.id)&&d<gap){closest=enemy;gap=d;}}
          if(!closest)break;
          visited.add(closest.id);
          this.addProjectile(i===0?p:point,closest.x,closest.y,this.hunter==='jongin'?'fire':'shadow');
          this.strike(s,closest,damage*(i?0.8:1));point=closest;
        }
        display(target);break;
      }
      case 'charge':p.resource=Math.min(p.maxResource,p.resource+p.maxResource*.47);impact(origin,.67);break;
      case 'storm':case 'orbit':
        impact(origin,.8);
        if(s.pattern==='storm')this.schedule(.25,'follow',s,origin,damage*.54,s.count,.28);
        break;
      case 'pierce':impact(line);break;
      case 'bleed':case 'drain':case 'sweep':impact(arc);break;
      case 'burst':impact(target);break;
      case 'roar':case 'stun':impact(origin);break;
    }
  }
  displace(shape,pull,amount) {
    for(const e of this.enemies) {
      const d=distance(e,shape);
      if(e.boss||d>shape.r+e.r||d<1)continue;
      const length=pull?-Math.min(amount,d*.8):amount;
      this.moveUnit(e,(e.x-shape.x)/d*length,(e.y-shape.y)/d*length);
    }
  }
  detonate(shape,damage) {
    const sources=this.enemies.filter(e=>e.burnStacks && !e.invincible && distance(e,shape)<=shape.r+e.r);
    for(const e of sources) {
      const stacks=e.burnStacks;e.burnStacks=0;
      this.stageBurnBursts++;
      this.areaHit(circle(e.x,e.y,54+12*stacks),damage*(.32+.19*stacks),7);
      this.addEffect(circle(e.x,e.y,64),'burst',.28);
    }
  }
  impact(s,shape,damage) {
    this.addEffect(shape,'skill',.26,'vfx/'+s.animation+'.webp');
    const cap=s.slot==='r'?100:s.pattern==='bolt'&&!s.pierce?1:4+s.count+(s.pierce?5:0);
    // Base areaHit owns strip/cone/radius collision and emits hit events. Apply
    // status to the hit recipients only, rather than retesting a different shape.
    this.areaHit(shape,damage,cap,null,e=>this.afterStrike(s,e,damage));
  }
  strike(s,e,damage){this.damageEnemy(e,damage);this.afterStrike(s,e,damage);}
  afterStrike(s,e,damage) {
    if(e.invincible)return;
    if(this.hunter==='jongin' && e.hp>0)this.applyBurn(e);
    if((s.pattern==='bleed'||s.bonusStatus==='bleed')&&e.hp>0) {
      e.adventureBleed={until:this.time+2.8,tick:this.time+.6,damage:damage*(.15+(this.profile.combat?.bleed||0)/100)};
    }
    if(s.pattern==='drain')this.player.hp=Math.min(this.player.maxHp,this.player.hp+damage*.10);
    if(s.pattern==='stun'||s.pattern==='roar') {
      e.cooldown=Math.max(e.cooldown,e.boss?.45:1.8);
      if(!e.boss)e.rootUntil=this.time+.75;
      if(s.pattern==='roar')e.exposedUntil=this.time+2.5;
      this.emit('stagger',{id:e.id,x:e.x,y:e.y});
    }
  }

  updateEffects(dt) {
    super.updateEffects(dt);
    if (!this.adventureReady) return;
    for (const key of MANUAL) this.cooldowns[key]=Math.max(0,this.cooldowns[key]-dt);
    const tasks=this.delayed;
    this.delayed=[];
    for (const task of tasks) {
      if (task.stage!==this.stage) continue;
      if (task.due<=this.time) {
        if (task.kind==='follow') Object.assign(task.shape,{x:this.player.x,y:this.player.y});
        this.impact(task.skill,task.shape,task.damage);
        task.repetitions--;
        task.due+=task.interval;
      }
      if (task.repetitions>0) this.delayed.push(task);
    }
    for (const enemy of this.enemies) {
      for (const tag of ['adventureBleed','adventurePoison']) {
        const effect=enemy[tag];
        if (!effect) continue;
        if (effect.until<=this.time) { delete enemy[tag]; continue; }
        if (effect.tick<=this.time) {
          effect.tick+=.6;
          this.dealingDot=true;
          try { this.damageEnemy(enemy,effect.damage); } finally { this.dealingDot=false; }
        }
      }
    }
    const buffs=this.buffs,p=this.player;
    if (buffs.hasteUntil>0 && buffs.hasteUntil<=this.time) { buffs.hasteUntil=0;this.applyPassives(); }
    if (buffs.shieldUntil<=this.time) buffs.shield=0;
    if (this.comboUntil<=this.time) this.combo=0;
    const regen=(this.profile.combat?.regen||0)+.35*this.passive('recovery');
    if (regen>0) p.hp=Math.min(p.maxHp,p.hp+regen*dt);
    if (this.passive('rage')) p.resource=Math.min(p.maxResource,p.resource+dt*1.2*this.passive('rage'));
    p.skillCooldown=this.cooldowns.e;
    p.skillCost=this.slotInfo('e').cost;
    p.skillReady=this.cooldowns.e<=0 && p.resource>=p.skillCost && p.dodging<=0;
  }

  autoAttack() {
    super.autoAttack();
    if (!this.adventureReady || this.player.dodging>0) return;
    for (const id of this.loadout.auto) {
      if ((this.autoCooldowns[id]||0)>this.time) continue;
      const s=describeSkill(id,this.levels[id],this.evolutions.has(id),{jobChange:this.jobChanged});
      if (!this.nearestEnemy(this.player,s.range+45)) {
        this.autoCooldowns[id]=this.time+.16;
        continue;
      }
      this.cast(s,this.aim(s,true));
      this.autoCooldowns[id]=this.time+s.cooldown*this.player.interval/this.defaults.interval;
      this.emit('autoSkill',{id,name:s.name});
    }
  }

  damageEnemy(enemy,amount) {
    if (!this.adventureReady || enemy.hp<=0 || enemy.invincible) return super.damageEnemy(enemy,amount);
    const before=enemy.hp,p=this.player,c=this.profile.combat||{};
    const critical=!this.dealingDot && this.random()*100<Math.min(85,(c.crit??4)+4*this.passive('critical'));
    let damage=amount*(enemy.exposedUntil>this.time?1.22:1);
    if (critical) damage*=1.6+.14*this.passive('impact');
    if (!this.dealingDot && this.buffs.ambushUntil>this.time) {
      damage*=1.55+.12*this.passive('phantom');
      this.buffs.ambushUntil=0;
    }
    if (this.shadowAttack) {
      damage*=1+(c.shadow||0)/100+.07*this.passive('command')+.035*(this.profile.shadowLevels?.[this.shadowAttack.kind]||0);
    }
    if (this.burnTicking) damage*=1+(c.burn||0)/100;
    this.criticalHit=critical;
    super.damageEnemy(enemy,damage);
    this.criticalHit=false;
    const dealt=Math.max(0,before-enemy.hp);
    if (dealt===0) return;
    this.metrics.totalDamage+=dealt;
    if (critical) this.metrics.criticals++;
    if (!this.dealingDot && c.leech) p.hp=Math.min(p.maxHp,p.hp+dealt*c.leech/100);
    if (!this.dealingDot && c.poison && enemy.hp>0) enemy.adventurePoison={until:this.time+2.5,tick:enemy.adventurePoison?.tick??this.time+.65,damage:p.attack*c.poison/100};
    if (enemy.hp===0) {
      this.combo=this.comboUntil>this.time?this.combo+1:1;
      this.comboUntil=this.time+3;
      this.metrics.maxCombo=Math.max(this.metrics.maxCombo,this.combo);
    }
  }

  emit(type,details={}) {
    if (type==='hit' && this.criticalHit) details={...details,critical:true};
    super.emit(type,details);
  }

  updateBurns(dt) {
    this.burnTicking=true;
    try { super.updateBurns(dt); } finally { this.burnTicking=false; }
  }

  updateShadows(dt) {
    if (!this.adventureReady) return;
    if (!this.jobChanged) return;
    const p=this.player, targetPoint=this.commandTime>0 && this.command?this.command:p;
    const lineup=[...this.storedShadows].slice(0,3);
    if(this.legionUntil>this.time){
      for(const id of this.unlockedShadows)if(!lineup.includes(id)&&lineup.length<6)lineup.push(id);
    }
    this.shadows=lineup.map((kind,index)=>this.shadows.find(shadow=>shadow.kind===kind)||{
      id:this.idCounter++,kind,x:p.x+index*14,y:p.y+18,r:16,hp:1,maxHp:1,vx:0,vy:0,
      sprite:'shadows/'+kind+'.webp',attacking:0,attackTimer:.2
    });
    const commanded=this.commandTime>0;
    const marshal=this.shadows.some(shadow=>shadow.kind==='bellion');
    for(const [index,shadow] of this.shadows.entries()) {
      const {kind}=shadow, data=SHADOWS[kind];
      if(!data)continue;
      const target=this.nearestEnemy(targetPoint,commanded?300:Math.max(210,data.range+50));
      const destination=target||{x:p.x+(index%3-1)*34,y:p.y+28+22*Math.floor(index/3)};
      const dx=destination.x-shadow.x,dy=destination.y-shadow.y,gap=Math.max(1,Math.hypot(dx,dy));
      const speed=kind==='kaisel'||kind==='beru'?260:155;
      const step=gap>(target?data.range*.8:5)?Math.min(speed*dt,gap):0;
      shadow.vx=step>0?dx/gap*speed:0;shadow.vy=step>0?dy/gap*speed:0;
      this.moveUnit(shadow,dx/gap*step,dy/gap*step);
      shadow.attackTimer=Math.max(0,shadow.attackTimer-dt);
      shadow.attacking=Math.max(0,shadow.attacking-dt);
      if(!target||shadow.attackTimer>0||gap>data.range+target.r)continue;
      shadow.attackTimer=(kind==='beru'?.59:kind==='tusk'?1.65:1.06)*(commanded?.75:1);
      shadow.attacking=.22;
      this.shadowAttack=shadow;
      const damage=p.attack*(.31+.065*data.grade)*(commanded?1.3:1)*(marshal?1.12:1);
      try {
        if(kind==='tusk'||kind==='shadow_mage'||kind==='kaisel'){
          this.addProjectile(shadow,target.x,target.y,'shadow');
          this.areaHit(circle(target.x,target.y,kind==='tusk'?64:32),damage,kind==='tusk'?7:3);
        }else if(kind==='igris'||kind==='bellion'){
          const shape=strip(shadow.x,shadow.y,Math.atan2(dy,dx),data.range+40,54);
          this.areaHit(shape,damage,commanded?5:2);
        }else this.damageEnemy(target,damage);
        if(commanded && (kind==='iron'||kind==='tank') && !target.boss){
          target.taunt={shadow,until:this.time+1.3};this.moveUnit(target,dx/gap*30,dy/gap*30);
        }
      }finally{this.shadowAttack=null;}
      this.addEffect(circle(target.x,target.y,28),'shadow',.2,'vfx/shadow_a_peak.webp');
    }
  }

  updateEnemies(dt) {
    const rooted=this.enemies.filter(e=>e.rootUntil>this.time).map(e=>({e,x:e.x,y:e.y}));
    super.updateEnemies(dt);
    for (const {e,x,y} of rooted) {e.x=x;e.y=y;e.vx=0;e.vy=0;}
  }

  hurtPlayer(amount) {
    if (!this.adventureReady) return super.hurtPlayer(amount);
    const p=this.player;
    if (p.invulnerable>0) {
      if (p.dodging>0 && this.perfectDodgeUntil<=this.time) {
        this.perfectDodgeUntil=this.time+.5;
        this.metrics.perfectDodges++;
        p.resource=Math.min(p.maxResource,p.resource+p.maxResource*.12);
        if (this.hunter==='haein') this.buffs.ambushUntil=this.time+2.5;
        this.emit('perfectDodge',{x:p.x,y:p.y});
      }
      return false;
    }
    const armor=(this.profile.combat?.defense||0)+this.passive('armor')*4;
    let damage=amount*100/(100+armor);
    if (this.buffs.counterUntil>this.time) {
      this.buffs.counterUntil=0;
      p.invulnerable=.25;
      this.areaHit(circle(p.x,p.y,115),p.attack*2,8);
      this.emit('counter',{x:p.x,y:p.y});
      return false;
    }
    if (this.buffs.shield>0) {
      const absorbed=Math.min(damage,this.buffs.shield);
      this.buffs.shield-=absorbed;damage-=absorbed;
      if (damage===0) {p.invulnerable=.18;return false;}
    }
    return super.hurtPlayer(damage);
  }

  dodge() {
    if (!super.dodge()) return false;
    if (this.passive('phantom')) this.buffs.ambushUntil=this.time+2;
    if (this.evolutions.has('passive_dodge')&&this.passive('dodge')) {
      const shape=circle(this.player.x,this.player.y,105);
      this.schedule(.2,'impact',describeSkill(this.loadout.q,this.levels[this.loadout.q],false),shape,this.player.attack*1.7);
    }
    return true;
  }

  offerUpgrades() {
    const p=this.player;
    if (this.status!=='running'||p.xp<p.nextXp) return;
    if (!this.temporaryBuild && p.level>=LEVEL_CAP) {p.xp=0;return;}
    p.xp-=p.nextXp;
    p.level++;
    p.nextXp=this.temporaryBuild?12+5*(p.level-1):xpNeeded(p.level);
    this.metrics.levelUps++;
    this.status='choosing';
    this.drawChoices();
    this.emit('choose',{level:p.level,choices:this.choices});
  }

  drawChoices(exclude=[]) {
    const level=this.temporaryBuild?Math.max(this.profile.level||1,this.player.level):this.player.level;
    const profile={hunter:this.hunter,level,jobChange:this.jobChanged};
    const active=new Set(Object.values(this.loadout).flat());
    const available=SKILLS.filter(skill=>!this.banned.has(skill.id)&&canLearnSkill(skill,profile)).flatMap(skill=>{
      const current=this.levels[skill.id]||0;
      const evolution=canEvolve(skill.id,this.levels,[...this.evolutions],profile);
      if (current>=5 && !evolution) return [];
      const target=evolution?5:current+1;
      const next=describeSkill(skill.id,target,evolution,profile);
      const state=evolution?'진화':current?'강화':'신규';
      const delta=skill.slot==='passive'?next.description:
        (current?Math.round(describeSkill(skill.id,current,false,profile).coefficient*100)+' → ':'')+Math.round(next.coefficient*100)+'% 피해 · '+next.description;
      const weight=(active.has(skill.id)?2:1)*(exclude.includes(skill.id)?.15:1);
      return [{id:skill.id,level:target,evolved:evolution,title:next.name,text:state+' · '+(evolution?skill.evolution.name:'Lv.'+target)+' · '+delta,
        priority:evolution?2+this.random():Math.pow(Math.max(.00001,this.random()),1/weight)}];
    });
    this.choices=available.sort((a,b)=>b.priority-a.priority).slice(0,3);
    const fallback=[
      ['gate_shield','응급 방벽','이번 게이트에서 8초 동안 최대 체력의 12%를 보호막으로 흡수'],
      ['gate_charge','자원 집중','현재 고유 자원 20% 회복'],
      ['gate_speed','가속 축복','이번 게이트에서 6초 동안 이동·공격 속도 증가']
    ];
    for (const [id,title,text] of fallback) if (this.choices.length<3) this.choices.push({id,title,text,fallback:true});
  }

  choose(index) {
    if(this.status!=='choosing'||!Number.isInteger(index)||!this.choices[index])return false;
    const c=this.choices[index];
    if(c.fallback) {
      if (c.id==='gate_charge') this.player.resource=Math.min(this.player.maxResource,this.player.resource+this.player.maxResource*.2);
      if (c.id==='gate_shield') {this.buffs.shield=this.player.maxHp*.12; this.buffs.shieldUntil=this.time+8;}
      if (c.id==='gate_speed') {this.buffs.hasteUntil=this.time+6; this.applyPassives();}
    } else {
      this.levels[c.id]=c.level;
      if(c.evolved)this.evolutions.add(c.id);
      const slot=SKILL_BY_ID[c.id].slot;
      const slotLimit=Math.min(6,1+Math.floor((Math.max(this.player.level,this.profile.level||1)-1)/12));
      if(['auto','passive'].includes(slot)&&this.loadout[slot].length<slotLimit&&!this.loadout[slot].includes(c.id))
        this.loadout[slot].push(c.id);
      if(slot==='passive')this.applyPassives();
      this.rewardDraft.skills[c.id]=c.level;
      if(c.evolved)this.rewardDraft.evolved.push(c.id);
      this.emit('skillReward',{id:c.id,level:c.level,evolved:!!c.evolved,temporary:this.temporaryBuild});
    }
    this.emit('upgrade',{id:c.id,title:c.title,level:c.level});
    return this.skip();
  }

  reroll() {
    if(this.status!=='choosing'||this.rerollsLeft===0)return false;
    this.rerollsLeft--;this.drawChoices(this.choices.map(c=>c.id));return true;
  }

  banish(index) {
    if(this.status!=='choosing'||this.banishesLeft===0||!this.choices[index]||this.choices[index].fallback)return false;
    this.banned.add(this.choices[index].id);this.banishesLeft--;this.drawChoices();return true;
  }

  skip() {
    if(this.status!=='choosing')return false;
    this.choices=[];this.status='running';
    if(this.player.xp>=this.player.nextXp)this.offerUpgrades();
    return true;
  }

  end(won,reason) {
    super.end(won,reason);
    this.result.metrics=structuredClone(this.metrics);
    this.result.rewardDraft=structuredClone(this.rewardDraft);
  }
}
