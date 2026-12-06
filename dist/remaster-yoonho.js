import {after,watch,circle,strip,dist,endpoint,targetsIn,targetOf,living,dashTo} from './remaster-core.js';

export const yoonhoSpells={
  yoonho_q5(run,s,aim,damage){
    const p=run.player,arc={...strip(p.x,p.y,aim.angle,s.castRange,46),shape:'cone',arc:1.35};
    const target=targetsIn(run,arc).sort((a,b)=>dist(a,p)-dist(b,p))[0];
    run.skillEffect(s,arc,.26);
    if(!target)return;
    run.strike(s,target,damage);
    if(!living(run,target))return;
    if(target.boss){
      target.exposedUntil=Math.max(target.exposedUntil||0,run.time+2);
      target.staggerSkill=s.id;target.staggerUntil=target.exposedUntil;
    }
    else{
      target.liftUntil=run.time+.52;
      target.rootUntil=Math.max(target.rootUntil||0,target.liftUntil);
      target.recover=Math.max(target.recover||0,.52);
    }
  },
  yoonho_w5(run,s){
    const p=run.player,shape=circle(p.x,p.y,s.radius);
    const tell=run.skillEffect(s,shape,s.duration,true);
    let inside=new Set(targetsIn(run,shape).map(e=>e.id)),firstAt=null;
    watch(run,s.duration,()=>{
      const current=targetsIn(run,shape).filter(e=>!e.boss);
      for(const e of current){
        if(inside.has(e.id))continue;
        if(firstAt===null){
          firstAt=run.time;
          tell.remaining=0;
          run.skillEffect(s,shape,.3);
        }
        if(run.time-firstAt<=.16){
          e.rootUntil=Math.max(e.rootUntil||0,run.time+1.25);
          e.snareUntil=run.time+1.25;
        }
      }
      inside=new Set(current.map(e=>e.id));
      return firstAt!==null&&run.time-firstAt>.16;
    });
  },
  yoonho_e5(run,s,aim){
    const p=run.player,a=Math.atan2(run.lastMove.y,run.lastMove.x);
    dashTo(run,s,endpoint(p,a,s.length));
    run.skillEffect(s,circle(p.x,p.y,28),.22);
    const near=run.selectEnemy(p,s.castRange,false);
    if(near){run.setMoveDirection(near.x-p.x,near.y-p.y);p.attackAngle=Math.atan2(near.y-p.y,near.x-p.x);}
  },
  yoonho_r4(run,s,aim,damage){
    const target=circle(aim.x,aim.y,s.radius),core=circle(aim.x,aim.y,s.radius*.48);
    run.skillEffect(s,target,.44,true);
    after(run,.44,()=>{
      dashTo(run,s,target);
      run.skillEffect(s,target,.34,false,true);
      run.skillEffect(s,core,.28,false,true).innerImpact=true;
      const centered=new Set(targetsIn(run,core).map(e=>e.id));
      for(const e of targetsIn(run,target)){
        if(centered.has(e.id))run.strike(s,e,damage*1.45);
        else if(!e.boss){
          const a=Math.atan2(e.y-target.y,e.x-target.x);
          const fromX=e.x,fromY=e.y;
          run.moveUnit(e,Math.cos(a)*66,Math.sin(a)*66);
          run.emit('skillMotion',{skillId:s.id,fromX,fromY,x:e.x,y:e.y});
        }
      }
    });
  },
  yoonho_r5(run,s,aim,damage){
    const home={x:run.player.x,y:run.player.y},remaining=run.enemies.filter(e=>
      living(run,e)&&e.adventureBleed?.until>run.time&&dist(e,home)<=s.castRange+(e.r||0));
    const trail=[];
    for(let from=home;trail.length<3&&remaining.length;){
      remaining.sort((a,b)=>dist(a,from)-dist(b,from));
      const e=remaining.shift();
      trail.push({e,id:e.id});
      from=e;
    }
    run.skillEffect(s,circle(home.x,home.y,34),.18,true);
    trail.forEach(({e,id},i)=>{
      after(run,.15+.18*i,()=>{
        if(!living(run,e)||e.id!==id)return;
        const a=Math.atan2(run.player.y-e.y,run.player.x-e.x);
        dashTo(run,s,endpoint(e,a,(e.r||12)+8));
        run.skillEffect(s,circle(e.x,e.y,34),.24,false,i===trail.length-1);
        run.strike(s,e,damage*(trail.length===1?1.45:.72));
      });
    });
    if(trail.length)after(run,.18+.18*trail.length,()=>dashTo(run,s,home));
  }
};
