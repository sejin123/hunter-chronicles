import {Run,inShape} from './engine.js';
import {SKILLS,SKILL_BY_ID,describeSkill,getStarterLoadout,canLearnSkill,canEvolve,skillResourceCost} from './skills.js';
import {xpNeeded} from './progression.js';
import {SHADOWS,LEVEL_CAP} from './rpg-data.js';

import {stageState,tickTasks,targetOf} from './remaster-core.js';
import {jinwooSpells,updateJinwoo,incomingJinwoo,dodgeJinwoo,modifyJinwooDamage,interceptJinwoo,jinwooDecoyTarget} from './remaster-jinwoo.js';
import {haeinSpells} from './remaster-haein.js';
import {yoonhoSpells} from './remaster-yoonho.js';
import {jonginSpells,reflectRanged} from './remaster-jongin.js';
import {beginHunterMotion, moveHunterMotion, releaseHunterMotion} from './hunter-skill-motion.js';

const remasterCasts={...jinwooSpells,...haeinSpells,...yoonhoSpells,...jonginSpells};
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
      if(candidate?.hunter===this.hunter && candidate.slot===key && this.levels[candidate.id] && canLearnSkill(candidate,{...profile,hunter:this.hunter})) this.loadout[key]=candidate.id;
      this.levels[this.loadout[key]] ||= 1;
    }
    for(const key of ['auto','passive']) {
      const selected=Array.isArray(available[key])?available[key]:this.loadout[key];
      this.loadout[key]=[...new Set(selected)].filter(id=>{
        const s=SKILL_BY_ID[id];return s?.slot===key&&(s.hunter==='common'||s.hunter===this.hunter)&&canLearnSkill(s,{...profile,hunter:this.hunter})&&(!available[key]||this.levels[id]>0);
      }).slice(0,6);
      for(const id of this.loadout[key]) this.levels[id] ||= 1;
    }
    this.banned=new Set();
    this.rerollsLeft=2;
    this.banishesLeft=2;
    this.cooldowns={q:0,w:0,e:0,r:0};
    this.autoCooldowns={};
    this.delayed=[];
    this.remaster=null;
    stageState(this);
    this.counterSkill=null;
    this.incomingSource=null;
    this.buffs={shield:0,shieldUntil:0,hasteUntil:0,counterUntil:0,ambushUntil:0};
    this.aimMode='auto';
    this.lastMove={x:1,y:0};
    this.targetId=null;
    this.targetScanAt=0;
    this.domain=null;
    this.hitStop=0;
    this.nextHitStop=0;
    this.specCache=new Map();
    this.hitContext=null;
    this.combo=0;
    this.comboUntil=0;
    this.metrics={casts:{q:0,w:0,e:0,r:0},ultimates:0,criticals:0,maxCombo:0,totalDamage:0,perfectDodges:0,levelUps:0};
    this.lastBlock={};
    this.rewardDraft={skills:{},evolved:[]};
    this.jobChanged=this.hunter==='jinwoo'&&profile.jobChange===true&&(profile.cleared||0)>=4;
    this.unlockedShadows=new Set(this.jobChanged?(profile.shadows||[]).filter(id=>SHADOWS[id]&&SHADOWS[id].chapter<=profile.cleared):[]);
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
  skillSpec(id) {
    const beast=this.hunter==='yoonho'&&this.player.transformed>0;
    const cacheKey=beast?id+'@beast':id;
    let skill=this.specCache.get(cacheKey);
    if(!skill){
      skill=describeSkill(id,this.levels[id],this.evolutions.has(id),{
        ...this.profile,hunter:this.hunter,jobChange:this.jobChanged,loadout:this.loadout,
        skillLevels:this.levels,shadows:[...this.unlockedShadows],transformed:beast
      });
      this.specCache.set(cacheKey,skill);
    }
    return skill;
  }
  slotInfo(key) {
    const skill=this.skillSpec(this.loadout[key]),p=this.player,remaining=this.cooldowns[key];
    const cost=skillResourceCost(skill,p.maxResource,this.passive('mana'),SHADOWS[this.shadows[0]?.kind]?.cost);
    const blockedReason=remaining>0?'재사용까지 '+Math.ceil(remaining)+'초':p.resource<cost?p.resourceName+' '+cost+' 필요':
      p.dodging>0?'회피 중':skill.pattern==='swap'&&!this.swapTarget?'교환할 편성 그림자가 사거리 안에 없습니다':
      skill.id==='jinwoo_r5'&&!this.storedShadows.has('beru')?'본부에서 베르를 편성하세요':
      ['command','legion'].includes(skill.pattern)&&!this.storedShadows.size?'본부에서 그림자를 편성하세요':
      this.missingMarkedTarget(skill)?'사거리 안에 지정할 적이 없습니다':'';
    return {...skill,key,cost,remaining,blockedReason,ready:this.status==='running'&&!blockedReason};
  }
  missingMarkedTarget(skill){
    if(skill.id!=='jinwoo_r4'&&skill.id!=='jinwoo_r5')return false;
    const angle=Math.atan2(this.lastMove.y,this.lastMove.x);
    return !(this.aimMode==='direction'?targetOf(this,{angle},skill.castRange):this.selectEnemy(this.player,skill.castRange));
  }
  equipReward(id){
    const skill=SKILL_BY_ID[id];
    if(!skill||!MANUAL.includes(skill.slot)||!(this.levels[id]>0)||!canLearnSkill(skill,{...this.profile,hunter:this.hunter,level:Math.max(this.profile.level||1,this.player.level)}))return false;
    this.loadout[skill.slot]=id;
    this.specCache.clear();
    return true;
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
  setAimMode(mode){this.aimMode=mode==='direction'?'direction':'auto';}
  setReducedMotion(reduced){this.reducedMotion=!!reduced;if(reduced)this.hitStop=0;}
  setMoveDirection(x,y){
    const len=Math.hypot(x,y);
    if(!Number.isFinite(len)||len<.001)return;
    this.lastMove={x:x/len,y:y/len};
    if(!this.player.dodging){this.player.facingX=this.lastMove.x;this.player.facingY=this.lastMove.y;}
  }
  step(dt,input={}){
    if(this.status==='running'){
      this.setMoveDirection(Number(input.x)||0,Number(input.y)||0);
      if(this.hitStop>0&&dt>0){
        const pause=Math.min(this.hitStop,dt);
        this.hitStop-=pause;dt-=pause;
      }
    }
    return super.step(dt,input);
  }
  validTarget(e,origin,limit){
    return e.hp>0&&!e.invincible&&!e.retired&&distance(origin,e)-(e.r||0)<=limit;
  }
  selectEnemy(origin,limit,keep=true){
    const player=origin===this.player;
    let best=null,score=Infinity;
    for(const enemy of this.enemies){
      if(!this.validTarget(enemy,origin,limit))continue;
      if(keep&&player&&enemy.id===this.targetId)return enemy;
      const dx=enemy.x-origin.x,dy=enemy.y-origin.y,gap=Math.max(1,Math.hypot(dx,dy));
      const facing=player?(dx*this.lastMove.x+dy*this.lastMove.y)/gap:0;
      const value=gap*(1-.17*facing)-(enemy.elite||enemy.boss?6:0);
      if(value<score){score=value;best=enemy;}
    }
    return best;
  }
  nearestEnemy(origin,limit=Infinity){
    return this.adventureReady?this.selectEnemy(origin,limit):super.nearestEnemy(origin,limit);
  }
  get aimTarget(){return this.targetId==null?null:this.enemies.find(e=>e.id===this.targetId&&e.hp>0&&!e.invincible)||null;}
  get swapTarget(){
    if(!this.jobChanged||this.loadout.e!=='jinwoo_e4')return null;
    const range=this.skillSpec(this.loadout.e).castRange;
    let far=3, best=null;
    for(const ally of this.shadows){
      const gap=distance(ally,this.player);
      if(this.storedShadows.has(ally.kind)&&ally.hp>0&&gap<=range&&gap>far){far=gap;best=ally;}
    }
    return best;
  }
  aim(skill,automatic=false){
    const p=this.player,reach=skill.castRange,move=this.lastMove;
    const directional=skill.direction==='move'||(!automatic&&this.aimMode==='direction');
    const enemy=directional||skill.direction==='self'||skill.direction==='swap'?null:this.selectEnemy(p,reach);
    if(enemy&&!automatic)this.targetId=enemy.id;
    const fixed=skill.direction==='swap'?this.swapTarget:enemy;
    const angle=fixed?Math.atan2(fixed.y-p.y,fixed.x-p.x):Math.atan2(move.y,move.x);
    const len=fixed?Math.min(reach,distance(fixed,p)):reach;
    return {x:clamp(p.x+Math.cos(angle)*len,p.r+8,this.width-p.r-8),y:clamp(p.y+Math.sin(angle)*len,p.r+8,this.height-p.r-8),angle,target:fixed};
  }
  action(name) {
    if(name==='skill'||name==='special')name='e';
    if(!MANUAL.includes(name))return super.action(name);
    if(this.status!=='running')return false;
    const s=this.slotInfo(name), p=this.player;
    if(!s.ready) {
      const reason=s.blockedReason;
      if((this.lastBlock[name]??-2)+.45<=this.time) {this.emit('skillBlocked',{key:name,reason});this.lastBlock[name]=this.time;}
      return false;
    }
    p.resource-=s.cost;
    this.cooldowns[name]=s.cooldown;
    this.stageSkills++;
    if(this.stageSkillCasts)this.stageSkillCasts[name]++;
    this.metrics.casts[name]++;
    if(name==='r'){this.metrics.ultimates++;p.invulnerable=Math.max(p.invulnerable,.55);}
    const aim=this.aim(s);
    Object.assign(s,{castX:p.x,castY:p.y,castAngle:aim.angle,castTargetX:aim.x,castTargetY:aim.y});
    p.attackAngle=aim.angle;
    p.attacking=.25;
    beginHunterMotion(this,s,aim);
    this.emit(name==='r'?'ultimate':'skill',{key:name,id:s.id,name:s.name,pattern:s.pattern,x:p.x,y:p.y,targetX:aim.x,targetY:aim.y,angle:aim.angle});
    this.cast(s,aim);
    return true;
  }
  // Timed casts belong to the gate simulation. Pausing or choosing freezes them.
  schedule(delay,kind,skill,shape,damage,repetitions=1,interval=.23,finalDamage=0) {
    this.delayed.push({due:this.time+delay,kind,skill,shape,damage,repetitions,interval,finalDamage,stage:this.stage});
  }
  skillProjectile(skill, from, to, returning=false) {
    const shot=this.addProjectile(from,to.x,to.y,this.hunter==='jongin'?'fire':this.hunter);
    if(skill.slot!=='auto')Object.assign(shot,{skillId:skill.id,returning});
    if(from===this.player&&!returning)releaseHunterMotion(this,skill.id);
    return shot;
  }
  cast(s,aim) {
    const p=this.player;
    const radius=s.radius,damage=s.coefficient*p.attack*(p.transformed>0?1.25:1);
    const remastered=remasterCasts[s.id];
    if(remastered){stageState(this);remastered(this,s,aim,damage);return;}
    const origin=circle(p.x,p.y,s.castRange*.7);
    const target=circle(aim.x,aim.y,radius);
    const line=strip(p.x,p.y,aim.angle,s.length,s.width);
    const arc=cone(p.x,p.y,aim.angle,s.length,1.8);
    const display=(shape,duration=.18)=>this.skillEffect(s,shape,duration,true);
    const impact=(shape,mult=s.first)=>this.impact(s,shape,damage*mult,s.slot==='r'&&s.pulses===1);
    const repeat=(shape,kind='impact',delay=s.interval)=>{
      if(s.pulses>1)this.schedule(delay,kind,s,shape,damage*s.follow,s.pulses-1,s.interval,s.finish?damage*s.finish:0);
    };
    switch(s.pattern){
      case 'bolt':case 'volley': {
        const marked=s.homing&&this.aimMode!=='direction'?this.enemies.filter(e=>this.validTarget(e,p,s.castRange)):[];
        for(let i=0;i<s.pulses;i++) {
          const enemy=marked.length?marked[i%marked.length]:null;
          const angle=enemy?Math.atan2(enemy.y-p.y,enemy.x-p.x):aim.angle+(i-(s.pulses-1)/2)*.12;
          const beam=strip(p.x,p.y,angle,s.length,s.width);
          const end={x:p.x+Math.cos(angle)*beam.length,y:p.y+Math.sin(angle)*beam.length};
          this.skillProjectile(s,p,end);
          this.schedule(.15,'impact',s,beam,damage*s.first);
        }
        break;
      }
      case 'fireball':case 'mine':case 'meteor': {
        const delay=s.pattern==='meteor'?.45:s.pattern==='mine'?.65:.15;
        if(s.pattern==='fireball')this.skillProjectile(s,p,aim);
        display(target,delay);
        this.schedule(delay,'impact',s,target,damage*s.first,s.pulses,s.interval);
        break;
      }
      case 'flurry':case 'focus':
        display(line,.07);impact(line);repeat(line);
        if(s.pattern==='focus') {this.buffs.hasteUntil=this.time+s.duration;this.buffs.hasteSkill=null;this.buffs.shield+=p.maxHp*.12;this.buffs.shieldUntil=this.time+s.duration;this.buffs.shieldSkill=s.id;this.applyPassives();}
        break;
      case 'pull':case 'vortex':
        this.displace(target,true,radius*.75,s);
        if(s.pattern==='vortex')this.detonate(target,damage,s);
        impact(target);repeat(target,'impact',.4);break;
      case 'ignite':this.detonate(target,damage,s);impact(target);break;
      case 'wall':case 'field':case 'domain': {
        const zone=s.pattern==='wall'?line:target;
        if(s.pattern==='domain')this.domain={...target,until:this.time+s.duration,stage:this.stage,skillId:s.id};
        impact(zone);repeat(zone,'impact',.45);break;
      }
      case 'legion':case 'command': {
        if(!this.jobChanged)break;
        this.command={x:aim.x,y:aim.y};
        this.commandSkill=s.slot==='auto'?null:s.id;
        this.commandCastAt=this.time;
        this.commandTime=s.duration+1+this.passive('command')*.45;
        if(s.pattern==='legion')this.legionUntil=this.time+s.duration;
        this.updateShadows(0);
        for(const shadow of this.shadows){shadow.attackTimer=0;shadow.commandTarget=this.nearestEnemy(aim,240);this.moveUnit(shadow,(aim.x-shadow.x)*.62,(aim.y-shadow.y)*.62);}
        impact(target);if(s.pattern==='legion')repeat(target,'impact',.28);
        this.emit('summon',{id:s.id,x:aim.x,y:aim.y});break;
      }
      case 'swap': {
        const ally=aim.target;
        if(!ally)return;
        const {x,y}=p;
        p.x=ally.x;p.y=ally.y;ally.x=x;ally.y=y;
        this.emit('dashTrail',{fromX:x,fromY:y,x:p.x,y:p.y,pattern:s.pattern,id:s.id});
        p.invulnerable=Math.max(p.invulnerable,.4);impact(circle(p.x,p.y,radius));break;
      }
      case 'stealth':p.invulnerable=Math.max(p.invulnerable,1+.12*s.level);this.buffs.ambushUntil=this.time+s.duration;this.buffs.stealthSkill=s.id;display(origin);break;
      case 'guard':case 'counter':
        this.buffs.shield=Math.max(this.buffs.shield,p.maxHp*(s.pattern==='guard'?.21:.12));
        this.buffs.shieldUntil=this.time+s.duration;
        this.buffs.shieldSkill=s.id;
        if(s.pattern==='counter'){this.buffs.counterUntil=this.buffs.shieldUntil;this.counterSkill=s;}
        display(origin);break;
      case 'haste':this.buffs.hasteUntil=this.time+s.duration;this.buffs.hasteSkill=s.id;this.applyPassives();display(origin);break;
      case 'transform':p.transformed=Math.max(p.transformed,s.duration);p.transformedBy=s.id;impact(origin);break;
      case 'dash':{
        const fromX=p.x,fromY=p.y;
        this.moveUnit(p,Math.cos(aim.angle)*s.length,Math.sin(aim.angle)*s.length);
        line.length=Math.hypot(p.x-fromX,p.y-fromY);
        impact(line);
        if(this.hunter==='haein')this.buffs.ambushUntil=this.time+1.7;
        p.invulnerable=Math.max(p.invulnerable,.20);
        this.emit('dashTrail',{fromX,fromY,x:p.x,y:p.y,pattern:s.pattern,id:s.id});
        break;
      }
      case 'push':impact(origin);this.displace(origin,false,64,s);break;
      case 'chain': {
        let point=aim;
        const visited=new Set();
        for(let i=0;i<s.pulses;i++) {
          let closest=null,gap=i===0?radius:100+this.passive('firechain')*15;
          for(const enemy of this.enemies){const d=distance(enemy,point);if(!enemy.invincible&&enemy.hp>0&&!visited.has(enemy.id)&&d<gap){closest=enemy;gap=d;}}
          if(!closest)break;
          visited.add(closest.id);
          const from=i===0?p:point;
          if(s.slot==='auto')this.skillProjectile(s,from,closest);
          else this.emit('skillLink',{skillId:s.id,fromX:from.x,fromY:from.y,x:closest.x,y:closest.y,order:i});
          this.strike(s,closest,damage*(i?s.follow:s.first),Math.atan2(closest.y-from.y,closest.x-from.x));point=closest;
        }
        display(target);break;
      }
      case 'charge':{
        const before=p.resource;
        p.resource=Math.min(p.maxResource,p.resource+p.maxResource*.47);
        if(p.resource>before&&s.slot!=='auto')this.emit('skillRestore',{skillId:s.id,
          fromX:p.x-Math.cos(aim.angle)*32,fromY:p.y-Math.sin(aim.angle)*32,x:p.x,y:p.y});
        impact(origin);break;
      }
      case 'storm':case 'orbit':
        impact(origin);repeat(origin,'follow');
        break;
      case 'pierce':impact(line);break;
      case 'bleed':case 'drain':case 'sweep':impact(arc);break;
      case 'burst':impact(target);break;
      case 'roar':impact(origin);if(this.hunter==='yoonho')this.displace(origin,false,40,s);break;
      case 'stun':impact(origin);break;
    }
  }
  displace(shape,pull,amount,s) {
    for(const e of this.enemies) {
      const d=distance(e,shape);
      if(e.boss||e.invincible||e.hp<=0||d>shape.r+e.r||d<1)continue;
      const length=pull?-Math.min(amount,d*.8):amount;
      const fromX=e.x,fromY=e.y;
      this.moveUnit(e,(e.x-shape.x)/d*length,(e.y-shape.y)/d*length);
      if(s&&s.slot!=='auto')this.emit('skillMotion',{skillId:s.id,fromX,fromY,x:e.x,y:e.y});
    }
  }
  detonate(shape,damage,s) {
    const sources=this.enemies.filter(e=>e.burnStacks && !e.invincible && distance(e,shape)<=shape.r+e.r);
    for(const e of sources) {
      const stacks=e.burnStacks;e.burnStacks=0;
      this.stageBurnBursts++;
      this.areaHit(circle(e.x,e.y,54+12*stacks),damage*(.32+.19*stacks),7);
      if(s)this.skillEffect(s,circle(e.x,e.y,54+12*stacks),.28).innerImpact=true;
      else this.addEffect(circle(e.x,e.y,64),'burst',.28);
    }
  }
  skillEffect(s,shape,duration,windup=false,finale=false){
    if(!windup)releaseHunterMotion(this,s.id);
    const effect=this.addEffect(shape,'skill',duration,'vfx/'+s.animation+'.webp');
    Object.assign(effect,{skillId:s.id,slot:s.slot,pattern:s.pattern,source:s.slot==='auto'?'auto':'manual',windup,finale,
      originX:s.castX??this.player.x,originY:s.castY??this.player.y,
      targetX:s.castTargetX??shape.x,targetY:s.castTargetY??shape.y,castAngle:s.castAngle??shape.angle});
    return effect;
  }
  addEffect(shape,type,duration,sprite){
    const effect=super.addEffect(shape,type,duration,sprite);
    // Pooled effects retain their record. Clear optional skill-specific fields on every acquisition.
    Object.assign(effect,{skillId:null,slot:null,pattern:null,source:type==='shadow'?'shadow':'basic',windup:false,finale:false,
      counter:false,echo:false,innerImpact:false,followTarget:null,followBeam:null,originX:null,originY:null,targetX:null,targetY:null,castAngle:null,hitX:null,hitY:null,hitRadius:null});
    return effect;
  }
  impact(s,shape,damage,finale=false) {
    const effect=this.skillEffect(s,shape,s.pattern==='flurry'?.17:.26,false,finale);
    if(s.id==='jongin_r1'){
      effect.echo=!!s.meteorLanded;
      if(!s.meteorLanded)this.emit('meteorLand',{x:shape.x,y:shape.y});
      s.meteorLanded=true;
    }
    const cap=s.slot==='r'?100:s.pattern==='bolt'&&!s.pierce?1:4+s.count+(s.pierce?5:0);
    // Base areaHit owns strip/cone/radius collision and emits hit events. Apply
    // status to the hit recipients only, rather than retesting a different shape.
    const prev=this.hitContext;
    this.hitContext={skill:s,finale,angle:shape.angle};
    // Hits use one collision predicate. A locked target receives priority only
    // while its body still intersects the skill (delayed attacks can miss).
    const locked=this.aimTarget;
    const first=locked&&inShape(shape,locked)?locked:null;
    const hit=enemy=>{
      const hp=enemy.hp;
      this.damageEnemy(enemy,damage);
      if(enemy.hp<hp){
        if(effect.hitX==null){effect.hitX=enemy.x;effect.hitY=enemy.y;effect.hitRadius=enemy.r;}
        this.afterStrike(s,enemy,hp-enemy.hp);
      }
    };
    try{
      let n=0;
      if(first){hit(first);n++;}
      // damageEnemy may remove units from run.enemies, preserving this iteration's list.
      const candidates=this.enemies;
      for(const e of candidates){
        if(n>=cap)break;
        if(e!==first&&e.hp>0&&!e.invincible&&inShape(shape,e)){hit(e);n++;}
      }
    }finally{this.hitContext=prev;}
  }
  strike(s,e,damage,angle=s.castAngle){
    const before=e.hp,prev=this.hitContext;this.hitContext={skill:s,finale:false,angle};
    try{this.damageEnemy(e,damage);if(e.hp<before)this.afterStrike(s,e,before-e.hp);}
    finally{this.hitContext=prev;}
  }
  afterStrike(s,e,damage) {
    if(e.invincible)return;
    if(this.hunter==='yoonho'&&s.pattern==='dash'&&!e.boss&&e.hp>0){
      const a=this.player.attackAngle,span=this.player.transformed>0?58:34;
      this.moveUnit(e,Math.cos(a)*span,Math.sin(a)*span);e.rootUntil=Math.max(e.rootUntil||0,this.time+.22);
    }
    if(this.hunter==='jongin' && e.hp>0)this.applyBurn(e);
    if((s.pattern==='bleed'||s.bonusStatus==='bleed')&&e.hp>0) {
      e.adventureBleed={until:this.time+2.8,tick:this.time+.6,damage:damage*(.15+(this.profile.combat?.bleed||0)/100)};
    }
    if(s.pattern==='drain'){
      const p=this.player, before=p.hp;
      p.hp=Math.min(p.maxHp,p.hp+damage*.10);
      if(p.hp>before)this.emit('skillRestore',{skillId:s.id,fromX:e.x,fromY:e.y,x:p.x,y:p.y});
    }
    if(s.pattern==='stun'||s.pattern==='roar') {
      e.cooldown=Math.max(e.cooldown,e.boss?.45:1.8);
      if(!e.boss)e.rootUntil=this.time+.75;
      if(s.pattern==='roar')e.exposedUntil=this.time+2.5;
      e.staggerSkill=s.id;e.staggerUntil=this.time+(e.boss?.45:s.pattern==='roar'?2.5:.75);
      this.emit('stagger',{id:e.id,x:e.x,y:e.y});
    }
  }

  updateEffects(dt) {
    super.updateEffects(dt);
    if (!this.adventureReady) return;
    const state=stageState(this);
    if(state.focus){
      if(state.focus.until>=this.time)state.focus.valid();
      else delete state.focus;
    }
    tickTasks(this);
    if(this.hunter==='jinwoo')updateJinwoo(this,dt);
    for (const key of MANUAL) this.cooldowns[key]=Math.max(0,this.cooldowns[key]-dt);
    const tasks=this.delayed;
    this.delayed=[];
    for (const task of tasks) {
      if (task.stage!==this.stage) continue;
      if (task.due<=this.time) {
        if (task.kind==='follow') Object.assign(task.shape,{x:this.player.x,y:this.player.y});
        const last=task.repetitions===1;
        this.impact(task.skill,task.shape,last&&task.finalDamage?task.finalDamage:task.damage,last&&task.skill.slot==='r');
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
    if(this.domain&&(this.domain.until<=this.time||this.domain.stage!==this.stage))this.domain=null;
    const buffs=this.buffs,p=this.player;
    if (buffs.hasteUntil>0 && buffs.hasteUntil<=this.time) { buffs.hasteUntil=0;this.applyPassives(); }
    if (buffs.ambushUntil<=this.time) buffs.stealthSkill=null;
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
    if(this.adventureReady&&this.time>=this.targetScanAt){
      this.targetScanAt=this.time+.10;
      const reach=Math.max(this.player.range,this.skillSpec(this.loadout.q).castRange);
      this.targetId=this.selectEnemy(this.player,reach)?.id??null;
    }
    super.autoAttack();
    if (!this.adventureReady || this.player.dodging>0) return;
    for (const id of this.loadout.auto) {
      if ((this.autoCooldowns[id]||0)>this.time) continue;
      const s=this.skillSpec(id);
      if (!this.nearestEnemy(this.player,s.castRange)) {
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
    if(this.hunter==='jinwoo'&&this.hitContext?.skill?.slot==='q')
      amount=modifyJinwooDamage(this,this.hitContext.skill,enemy,amount);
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
    if(this.shadowAttack&&this.domain&&distance(this.shadowAttack,this.domain)<=this.domain.r)damage*=1.35;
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
    if(type==='dashTrail'&&this.adventureReady)moveHunterMotion(this,details);
    if(type==='hit'&&this.adventureReady){
      const skill=this.hitContext?.skill;
      const source=this.shadowAttack?'shadow':this.dealingDot||this.burnTicking?'dot':skill?(skill.slot==='auto'?'auto':'manual'):'basic';
      if(details.damage<=0){super.emit('guarded',{...details,source});return;}
      const finale=!!this.hitContext?.finale,heavy=source==='manual'&&(finale||['meteor','dash','burst','roar','transform'].includes(skill.pattern));
      details={...details,source,skillId:skill?.id,key:skill?.slot,pattern:skill?.pattern,angle:this.hitContext?.angle,
        riposte:this.hitContext?.riposte,critical:!!this.criticalHit,finale,finisher:finale,heavy};
      if(!this.reducedMotion&&heavy&&this.time>=this.nextHitStop){
        this.hitStop=Math.max(this.hitStop,finale?.065:.035);this.nextHitStop=this.time+.24;
      }
    }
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
    if(lineup.length!==this.shadows.length||lineup.some((id,i)=>this.shadows[i].kind!==id))this.shadows=lineup.map((kind,index)=>this.shadows.find(shadow=>shadow.kind===kind)||{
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

  remasterDecoyTarget(enemy){
    return this.adventureReady&&this.hunter==='jinwoo'?jinwooDecoyTarget(this,enemy):null;
  }

  interceptWarning(enemy,warning){
    if(!this.adventureReady)return false;
    stageState(this);
    if(this.hunter==='jinwoo')return interceptJinwoo(this,enemy,warning);
    if(this.hunter==='jongin')reflectRanged(this,enemy,warning);
    return false;
  }

  takeEncounterHit(amount,source){
    const prior=this.incomingSource;
    this.incomingSource=source;
    try{return super.takeEncounterHit(amount,source);}
    finally{this.incomingSource=prior;}
  }

  hurtPlayer(amount) {
    if (!this.adventureReady) return super.hurtPlayer(amount);
    const p=this.player;
    if(this.hunter==='jinwoo'&&this.incomingSource&&incomingJinwoo(this,this.incomingSource,amount))return false;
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
      const zone=circle(p.x,p.y,115),source=this.incomingSource?.enemy;
      const target=source&&inShape(zone,source)&&!source.invincible&&source.hp>0?source:
        this.enemies.find(e=>e.hp>0&&!e.invincible&&inShape(zone,e))||source;
      const counter=this.counterSkill;
      let hitPoint=null;
      if(counter?.id==='haein_e2'){
        const effect=this.skillEffect(counter,zone,.32,false,true);
        const x=target?.x??p.x+Math.cos(counter.castAngle??0)*26;
        const y=target?.y??p.y+Math.sin(counter.castAngle??0)*26;
        hitPoint={x,y};
        Object.assign(effect,{counter:true,originX:p.x,originY:p.y,targetX:x,targetY:y,
          hitX:x,hitY:y,hitRadius:target?.r??null,angle:Math.atan2(y-p.y,x-p.x),castAngle:Math.atan2(y-p.y,x-p.x)});
      }
      this.areaHit(zone,p.attack*2,8);
      if(counter&&counter.id!=='haein_e2')this.skillEffect(counter,circle(p.x,p.y,32),.26,false,true);
      if(counter)this.emit('skillGuard',{skillId:counter.id,x:p.x,y:p.y,
        angle:target?Math.atan2(target.y-p.y,target.x-p.x):counter.castAngle});
      this.emit('counter',{id:counter?.id,x:hitPoint?.x??p.x,y:hitPoint?.y??p.y});
      this.counterSkill=null;
      return false;
    }
    if (this.buffs.shield>0) {
      const absorbed=Math.min(damage,this.buffs.shield);
      this.buffs.shield-=absorbed;damage-=absorbed;
      if(absorbed>0&&this.buffs.shieldSkill){
        const source=this.incomingSource?.enemy;
        this.emit('skillGuard',{skillId:this.buffs.shieldSkill,x:p.x,y:p.y,
          angle:source?Math.atan2(source.y-p.y,source.x-p.x):p.attackAngle});
      }
      if (damage===0) {p.invulnerable=.18;return false;}
    }
    return super.hurtPlayer(damage);
  }

  dodge() {
    if (!super.dodge()) return false;
    if(this.adventureReady&&this.hunter==='jinwoo')dodgeJinwoo(this);
    if (this.passive('phantom')) {this.buffs.ambushUntil=this.time+2;this.buffs.stealthSkill=null;}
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
    const profile={...this.profile,hunter:this.hunter,level,jobChange:this.jobChanged,loadout:this.loadout,skillLevels:this.levels};
    const active=new Set(Object.values(this.loadout).flat());
    const available=SKILLS.filter(skill=>!this.banned.has(skill.id)&&canLearnSkill(skill,profile)).flatMap(skill=>{
      const current=this.levels[skill.id]||0;
      const evolution=canEvolve(skill.id,this.levels,[...this.evolutions],profile);
      if (current>=5 && !evolution) return [];
      const target=evolution?5:current+1;
      const next=describeSkill(skill.id,target,evolution,profile);
      const state=evolution?'진화':current?'강화':'신규';
      const delta=skill.slot==='passive'?(current?describeSkill(skill.id,current,false,profile).passiveBonusText+' → ':'')+next.passiveBonusText:
        (current?Math.round(describeSkill(skill.id,current,false,profile).coefficient*100)+' → ':'')+Math.round(next.coefficient*100)+'% 피해 · '+next.description;
      const weight=(active.has(skill.id)?2:1)*(exclude.includes(skill.id)?.15:1);
      return [{id:skill.id,level:target,evolved:evolution,title:next.name,text:state+' · '+(skill.slot==='auto'?'자동 공격':skill.slot==='passive'?'패시브':skill.slot.toUpperCase()+' 액티브')+' · '+(active.has(skill.id)?'장착 중':'장착 후보')+' · '+(evolution?skill.evolution.name:'Lv.'+target)+' · '+delta,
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
      if (c.id==='gate_shield') {this.buffs.shield=this.player.maxHp*.12; this.buffs.shieldUntil=this.time+8;this.buffs.shieldSkill=null;}
      if (c.id==='gate_speed') {this.buffs.hasteUntil=this.time+6; this.applyPassives();}
    } else {
      this.levels[c.id]=c.level;
      if(c.evolved)this.evolutions.add(c.id);
      this.specCache.clear();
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
