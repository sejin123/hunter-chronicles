import { BOSS_TACTICS, ENCOUNTER_RULES } from './gates.js';

// The role changes the movement target and attack resolution, keeping the sprite hitbox authoritative.
export const ENEMY_ROLES={
  goblin:'flank',soldier_ant:'flank',wolf:'charge',ice_bear:'charge',ice_elf:'ranged',
  knight:'shield',stone_guard:'shield',ant_guard:'shield',raider_blade:'assassin',
  high_orc:'support',demon_sentry:'summoner',subway_spider:'detonate',orc_axeman:'pursue',pump_crab:'pursue',
};
const tau=2*Math.PI;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const makeCircle=(x,y,r)=>({shape:'circle',x,y,r,width:2*r,length:r,angle:0,arc:tau});
const makeStrip=(x,y,angle,length,width)=>({shape:'strip',x,y,r:0,width,length,angle,arc:0});
const makeCone=(x,y,angle,length,arc)=>({shape:'cone',x,y,r:0,width:length,length,angle,arc});
const profile=(shape,label,action='strike')=>({shape,label,action});
const sig={
 stone_idol:[profile('strip','광선 심판'),profile('circle','시선 고정','gaze'),profile('circle','석상 소집','summon')],
 kasaka:[profile('strip','독니 돌진','dash'),profile('circle','독 늪','poison'),profile('strip','쌍독니','doubleDash')],
 igris_crimson:[profile('strip','붉은 검기','dash'),profile('cone','검의 가드','guard'),profile('cone','연환 검격','fan')],
 baruka:[profile('strip','서리 돌진','dash'),profile('strip','얼음벽','frost'),profile('circle','서리 분신','mirror')],
 kargalgan:[profile('circle','저주 룬','poison'),profile('circle','권속의 축복','empower'),profile('circle','연환 주술','rings')],
 baran:[profile('strip','뇌전'),profile('circle','비룡 호출','summon'),profile('cone','뇌룡의 숨결','fan')],
 ant_king:[profile('strip','개미왕 습격','dash'),profile('circle','친위군','summon'),profile('strip','연속 매복','doubleDash')],
 architect:[profile('strip','심판 광선'),profile('circle','석상 창조','summon'),profile('strip','심판 격자','cross')],
 antares:[profile('cone','용의 브레스','scorch'),profile('circle','용린 각성','empower'),profile('cone','파괴의 포효','fan')],
};
const reserves={stone_idol:'stone_guard',architect:'stone_guard',ant_king:'soldier_ant',baran:'demon_sentry',baruka:'ice_elf'};
const eliteTraits=['barrier','haste','drain','poison','frost','ember'];
const fallback={
 ant_queen:['summon','rings','poison'],giant:['strike','dash','rings'],frost_monarch:['frost','rings','cross'],
 beast_monarch:['dash','fan','doubleDash'],plague_monarch:['poison','summon','rings'],cerberus:['dash','scorch','fan'],
 vulcan:['strike','scorch','rings'],metus:['summon','poison','cross'],hwang_dongsuk:['guard','dash','fan'],
};
export function armEnemy(run,enemy){
 enemy.role=enemy.boss?'boss':(ENEMY_ROLES[enemy.kind]||'pursue');
 enemy.phase=1;enemy.recover=0;enemy.skillClock=3.5+run.random()*3;enemy.lane=enemy.id%2?1:-1;
 enemy.eliteTrait=enemy.elite?eliteTraits[Math.floor(run.random()*eliteTraits.length)]:null;
 if(enemy.eliteTrait==='barrier')enemy.barrier=enemy.maxHp*.22;
 if(enemy.eliteTrait==='haste')enemy.speed*=1.2;
 if(enemy.elite)run.emit('elite',{kind:enemy.kind,id:enemy.id,trait:enemy.eliteTrait});
}
export function adjustIncoming(run,e,damage){
 if(e.guardUntil>run.time){
   const dx=run.player.x-e.x,dy=run.player.y-e.y;
   if(dx*e.facingX+dy*e.facingY>0)damage*=.38;
 }
 if(e.barrier>0){const absorbed=Math.min(e.barrier,damage);e.barrier-=absorbed;damage-=absorbed}
 return Math.max(0,damage);
}
export function enemyMotion(run,e,target,distance,dt){
 if(!e.boss && e.skillClock>0)e.skillClock-=dt;
 if(e.boss){
   const phase=e.hp/e.maxHp>.7?1:e.hp/e.maxHp>.3?2:3;
   if(phase>e.phase){
     e.phase=phase;e.phaseChangedAt=run.time;e.recover=Math.max(e.recover,.4);
     run.emit('bossPhase',{kind:e.kind,id:e.id,phase,label:BOSS_TACTICS[e.kind]?.[phase]||phase+'단계 격화'});
   }
 }
 e.recover=Math.max(0,e.recover-dt);
 const dx=target.x-e.x,dy=target.y-e.y,len=distance||1;
 let x=dx/len,y=dy/len, speed=e.speed;
 if(e.role==='flank'||e.role==='assassin'){
   const lead=e.role==='assassin'?58:42;
   if(distance>70){
     const tx=target.x+clamp((target.vx||0)*.44,-72,72)-y*lead*e.lane;
     const ty=target.y+clamp((target.vy||0)*.44,-72,72)+x*lead*e.lane;
     const d=Math.hypot(tx-e.x,ty-e.y)||1;x=(tx-e.x)/d;y=(ty-e.y)/d;
   }
 }
 if(e.role==='support'||e.role==='summoner'||e.role==='ranged'){
   if(distance<112){x*=-1;y*=-1;speed*=.6}else if(distance<185)speed=0;
 }
 if(e.boss && distance<122)speed=0;
 if(e.warning>0||e.recover>0)speed=0;
 return {x:x*speed,y:y*speed};
}
function queue(run,e,shape,duration,amount,action,label,delay=0){
 const time=duration+delay;
 run.telegraphs.push({...shape,source:e.id,attacker:e.kind,damage:amount,duration:time,remaining:time,action,label,sprite:'vfx/warn_'+shape.shape+'.webp'});
}
function callAllies(run,e,kind,amount){
 const cap=Math.min(run.enemyCap(),e.boss?ENCOUNTER_RULES.bossRoomCap:42);
 for(let i=0;i<amount&&run.enemies.length<cap;i++)run.spawnEnemy(kind);
}
function specialMove(run,e,target,distance){
 if(e.role==='support' && e.skillClock<=0){
   const wounded=run.enemies.filter(a=>a!==e&&a.hp>0&&!a.boss&&a.hp<a.maxHp&&dist(a,e)<170);
   if(wounded.length){wounded.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);const ally=wounded[0];ally.hp=Math.min(ally.maxHp,ally.hp+ally.maxHp*.16);run.addEffect(makeCircle(ally.x,ally.y,31),'ward',.36);e.skillClock=5;return true}
 }
 if(e.role==='summoner'&&e.skillClock<=0){callAllies(run,e,'knight',1);e.skillClock=9;return true}
 if(e.role==='shield'&&e.skillClock<=0){e.guardUntil=run.time+1.6;e.skillClock=5.5;return false}
 if(e.role==='detonate'&&distance<70){queue(run,e,makeCircle(e.x,e.y,64),.86,e.damage*1.6,'detonate','독성 폭발');e.warning=.86;e.cooldown=3;return true}
 if(['charge','assassin'].includes(e.role)&&e.skillClock<=0&&distance<205){
   const angle=Math.atan2(target.y-e.y,target.x-e.x),length=Math.min(230,distance+30);
   queue(run,e,makeStrip(e.x,e.y,angle,length,e.role==='charge'?43:28),.64,e.damage*1.15,'dash','돌진 예고');
   e.warning=.64;e.cooldown=1.65;e.skillClock=4.8;return true;
 }
 return false;
}
export function tryEnemyAttack(run,e,target,distance,targetsObjective,taunt){
 if(e.role!=='boss'&&specialMove(run,e,target,distance))return;
 if(e.boss||e.role==='ranged'){queuePattern(run,e,target);return}
 if(distance>e.r+target.r+7)return;
 const angle=Math.atan2(target.y-e.y,target.x-e.x);
 queue(run,e,makeCone(e.x,e.y,angle,e.r+37,1.95),.31,e.damage,'melee','근접 공격');
 e.warning=.31;e.cooldown=1.28;
}
function queuePattern(run,e,t){
 const difficulty=run.rules.index;
 const sequence=sig[e.kind];
 const phase=e.phase||1;
 const count=phase===1?1:phase===2?2:3;
 const i=e.pattern++;
 let pattern;
 if(e.boss){
   if(sequence)pattern=sequence[i%count];
   else {
     const actions=fallback[e.kind]||['strike','dash','rings'];
     pattern=profile(['cone','strip','circle'][i%count],BOSS_TACTICS[e.kind]?.[0]||'보스 공격',actions[i%count]);
   }
   // The invulnerable prologue statue alternates gaze and laser on a timer as no HP phase can be crossed.
   if(e.kind==='stone_idol'&&e.invincible)pattern=sequence[i%Math.min(3,2+Number(run.stageTime>18))];
 }else pattern=profile('strip','원거리 사격');
 const angle=Math.atan2(t.y-e.y,t.x-e.x);
 const duration=e.boss?(.98-(phase-1)*.08):.76;
 const shape=pattern.shape==='circle'?makeCircle(t.x,t.y,66+phase*8):pattern.shape==='cone'?makeCone(e.x,e.y,angle,198+phase*14,1.16):makeStrip(e.x,e.y,angle,e.boss?570:265,e.boss?53+phase*7:36);
 queue(run,e,shape,duration,e.damage,pattern.action,pattern.label);
 if(pattern.action==='fan'||(e.boss&&difficulty>=2&&i%4===3)){
   queue(run,e,makeStrip(e.x,e.y,angle+.48,330,38),duration,e.damage*.75,'strike',pattern.label,.38);
 }
 if(pattern.action==='cross'||(e.boss&&difficulty===3&&i%5===4)){
   queue(run,e,makeStrip(t.x-165,t.y,0,330,42),duration,e.damage*.76,'strike',pattern.label,.55);
 }
 if(pattern.action==='doubleDash')queue(run,e,makeStrip(t.x+Math.cos(angle)*95,t.y+Math.sin(angle)*95,angle+Math.PI,190,54),duration,e.damage*.7,'dash',pattern.label,.57);
 if(pattern.action==='rings'||pattern.action==='mirror'){
   queue(run,e,makeCircle(clamp(t.x+(t.vx||80)*.45,48,912),clamp(t.y+(t.vy||40)*.45,48,492),68),duration,e.damage*.8,'strike',pattern.label,.54);
 }
 e.warning=duration;e.cooldown=e.boss?(duration+1.65/ENCOUNTER_RULES.bossFrequency/(1+.16*(phase-1))):3.55;
 run.emit('telegraph',{id:e.id,shape:shape.shape,duration,boss:e.boss,label:pattern.label,phase});
}
export function resolveWarning(run,e,w,hitsPlayer,hitsObjective){
 const p=run.player;
 const danger=hitsPlayer && (w.action!=='gaze'||p.moving);
 const source={enemy:e,action:w.action,attacker:w.attacker||e.kind, attack:w.label, type:w.action==='gaze'?'gaze':w.shape};
 if(danger && run.takeEncounterHit(w.damage,source)){
   if(e.eliteTrait==='drain')e.hp=Math.min(e.maxHp,e.hp+w.damage*.45);
   if(w.action==='frost'||e.eliteTrait==='frost')p.chillUntil=run.time+1.35;
   if(w.action==='poison'||e.eliteTrait==='poison'||e.eliteTrait==='ember'){
     p.dotUntil=run.time+2.8;
     p.dotSource={attacker:source.attacker,attack:w.label+' · 지속 피해',type:'dot'};
   }
 }else if(danger&&!run.adventureReady&&p.dodging>0&&p.perfectAt!==run.time){p.perfectAt=run.time;p.resource=Math.min(p.maxResource,p.resource+p.maxResource*.10);run.emit('perfectDodge');}
 if(hitsObjective){
   run.objective.hp=Math.max(0,run.objective.hp-w.damage*.42);
   run.objectiveHit={attacker:run.enemyLabel(source.attacker),attack:source.attack};
 }
 switch(w.action){
   case 'dash':case 'doubleDash':
     run.moveUnit(e,Math.cos(w.angle)*Math.min(w.length,148),Math.sin(w.angle)*Math.min(w.length,148));break;
   case 'summon':callAllies(run,e,reserves[e.kind]||run.pickEnemy(),e.phase+1);break;
   case 'empower':
     for(const a of run.enemies) if(a!==e&&dist(e,a)<250)a.barrier=Math.max(a.barrier||0,a.maxHp*.18);
     break;
   case 'guard':e.guardUntil=run.time+1.25;break;
   case 'poison':case 'scorch':case 'frost':
     if(run.hazards.length<10)run.hazards.push({...w,type:w.action,next:run.time+.65,expires:run.time+2.8,damage:e.damage*.28});
     break;
   case 'detonate':e.hp=0;run.removeEnemy(e);break;
 }
 if(e.boss)e.recover=.40+(e.phase===3?.08:.2);
 run.addEffect(w,'danger',.26);
}
export function tickHazards(run,inShape,dt){
 for(let i=run.hazards.length-1;i>=0;i--){
   const h=run.hazards[i];
   if(run.time>=h.expires){run.hazards.splice(i,1);continue}
   if(run.time<h.next)continue;
   h.next=run.time+.62;
   run.addEffect(h,'danger',.57);
   if(inShape(h,run.player)){run.takeEncounterHit(h.damage,{attacker:h.attacker,attack:h.label+' · 지면 잔류',type:'hazard'});if(h.type==='frost')run.player.chillUntil=run.time+.8}
 }
 if(run.player.dotUntil>run.time && !(run.player.dotTick>run.time)){run.player.dotTick=run.time+.9;run.takeEncounterHit(2.2,run.player.dotSource||{attacker:'지속 효과',attack:'지속 피해',type:'dot'})}
}
