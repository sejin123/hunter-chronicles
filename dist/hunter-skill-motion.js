const quietSkills = new Set(['guard','counter','daggerParry','haste','stealth','focus','duelMark','transform']);
const delayedSkills = new Set(['meteor','mine','fallingBlossom','tigerDrop','royalHunt','incinerateLines','whiteFocus']);
const get = (run, id) => run.skillMotion?.id === id ? run.skillMotion : null;

export function beginHunterMotion(run, skill, aim) {
  const quiet = quietSkills.has(skill.pattern);
  const delayed = delayedSkills.has(skill.pattern);
  run.skillMotion = {
    id:skill.id, pattern:skill.pattern, started:run.time, angle:aim.angle,
    release:quiet ? Infinity : run.time + (delayed ? .44 : .075),
    until:run.time + (quiet ? .26 : delayed ? .65 : .23),
  };
  if(skill.pattern==='tigerDrop')run.skillMotion.landing={x:aim.x,y:aim.y};
}

export function releaseHunterMotion(run, id) {
  const motion=get(run,id);
  if(!motion||run.time-motion.started>1.3)return;
  if(motion.pattern==='guard'||motion.pattern==='haste'||motion.pattern==='stealth')return;
  motion.release=run.time;
  motion.until=run.time+(motion.pattern==='transform'?.32:.19);
}

export function moveHunterMotion(run, event) {
  const motion=get(run,event.id);
  if(!motion)return;
  if(motion.landing){
    motion.landing=null;
    releaseHunterMotion(run,event.id);
    return;
  }
  const length=Math.hypot(event.x-event.fromX,event.y-event.fromY);
  if(length<2)return;
  const jump=motion.pattern==='flankLeap'||motion.pattern==='tigerDrop';
  const blink=motion.pattern==='swap';
  motion.move={fromX:event.fromX,fromY:event.fromY,toX:event.x,toY:event.y,time:run.time,
    duration:blink?.10:jump?.17:Math.min(.14,.08+length*.00028),jump,blink};
  motion.until=Math.max(motion.until,run.time+motion.move.duration+.1);
}

export function hunterFrame(run, unit, time, reduced, base) {
  const motion=run.skillMotion;
  const baseLean=unit.attacking&&!reduced?(base.frame==='attack_windup'?-2:3):0;
  const baseFrame={...base,x:unit.x,y:unit.y,angle:unit.attackAngle??0,lift:0,lean:baseLean,opacity:1};
  if(!motion||time>=motion.until||unit.dodging>0)return baseFrame;
  const { angle, release, move }=motion;
  const elapsed=time-release;
  const moving=base.moving&&elapsed>.075;
  const frame=elapsed<0?'attack_windup':elapsed<.105||!moving&&elapsed<.15?'attack_hit':base.frame;
  const flip=Math.abs(Math.cos(angle))>.08?Math.cos(angle)<0:base.flip;
  const windup=elapsed<0?-.9:2.5*Math.max(0,1-elapsed/.15);
  const pose={...baseFrame,frame,flip,angle,lean:reduced?0:windup,bob:reduced?0:base.bob*.35};
  if(!reduced&&motion.landing&&elapsed<0){
    const t=Math.max(0,Math.min(1,(time-motion.started-.11)/.33));
    if(t>0)return {...pose,frame:'evade',x:unit.x+(motion.landing.x-unit.x)*t,
      y:unit.y+(motion.landing.y-unit.y)*t,lift:Math.sin(t*Math.PI)*32};
  }
  if(reduced||!move)return pose;
  const t=Math.max(0,Math.min(1,(time-move.time)/move.duration));
  if(t>=1)return pose;
  const progress=move.blink?Number(t>=.46):1-Math.pow(1-t,2);
  return {...pose,
    x:unit.x+(move.fromX-move.toX)*(1-progress),y:unit.y+(move.fromY-move.toY)*(1-progress),
    frame:t<.72?'evade':'attack_hit',
    lift:move.jump?Math.sin(t*Math.PI)*(motion.pattern==='tigerDrop'?24:13):0,
    opacity:move.blink?.48+Math.abs(t-.5):1,
  };
}
