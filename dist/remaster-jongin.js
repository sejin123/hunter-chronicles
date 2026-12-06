import {after,stageState,circle,strip,segment,dist,endpoint,living,targetsIn,hitArea} from './remaster-core.js';

function rayTarget(run,start,angle,length,width,skip){
  const dx=Math.cos(angle),dy=Math.sin(angle);
  return targetsIn(run,strip(start.x,start.y,angle,length,width)).filter(e=>!skip?.has(e.id))
    .sort((a,b)=>(a.x-b.x)*dx+(a.y-b.y)*dy)[0];
}

function shot(run,start,end){
  run.addProjectile(start,end.x,end.y,'fire');
}

export const jonginSpells={
  jongin_q5(run,s,aim,damage){
    const p=run.player,at={x:p.x,y:p.y},full=endpoint(at,aim.angle,s.castRange);
    const victim=rayTarget(run,at,aim.angle,s.castRange,24);
    const land=victim?{x:victim.x,y:victim.y}:full;
    shot(run,at,land);
    run.skillEffect(s,segment(at,land,24),.15,true);
    after(run,.15,()=>{
      const first=rayTarget(run,at,aim.angle,dist(at,land)+15,24);
      if(!first)return;
      const split={x:first.x,y:first.y},hit=new Set([first.id]);
      run.skillEffect(s,circle(first.x,first.y,22),.2);
      run.strike(s,first,damage);
      for(const offset of [-.79,.79]){
        const a=aim.angle+offset,length=s.castRange*.62,enemy=rayTarget(run,split,a,length,24,hit);
        const end=enemy?{x:enemy.x,y:enemy.y}:endpoint(split,a,length);
        shot(run,split,end);
        const path=segment(split,end,24);
        after(run,.15,()=>{
          run.skillEffect(s,path,.2);
          const contact=rayTarget(run,split,a,path.length+8,24,hit);
          if(contact){hit.add(contact.id);run.strike(s,contact,damage*.65);}
        });
      }
    });
  },
  jongin_w5(run,s,aim,damage){
    const at=endpoint(run.player,aim.angle,52),a=aim.angle+Math.PI/2,half=s.length/2;
    const start=endpoint(at,a,-half);
    const wall=strip(start.x,start.y,a,s.length,12);
    const effect=run.skillEffect(s,wall,s.duration,true);
    stageState(run).heatWall={s,wall,at,a,half,damage,effect,until:run.time+s.duration};
  },
  jongin_e5(run,s,aim,damage){
    const at=run.player,embers=run.enemies.filter(e=>living(run,e)&&e.burnStacks>0&&dist(e,at)<=s.castRange+(e.r||0))
      .sort((a,b)=>dist(a,at)-dist(b,at)).slice(0,3);
    run.skillEffect(s,circle(at.x,at.y,22),.2,true);
    for(const e of embers){
      const from={x:e.x,y:e.y},id=e.id;
      e.burnStacks--;
      if(!e.burnStacks){e.burnRemaining=0;e.burnTick=undefined;}
      shot(run,from,at);
      after(run,.15,()=>hitArea(run,s,segment(from,run.player,22),damage*.78,false,new Set([id])));
    }
  },
  jongin_r4(run,s,aim,damage){
    const normal=aim.angle-Math.PI/2,width=36,length=s.length;
    for(let i=0;i<3;i++){
      const mid=endpoint(aim,normal,54*(1-i)),start=endpoint(mid,aim.angle,-length/2);
      const lane=strip(start.x,start.y,aim.angle,length,width),delay=.28+i*.27;
      run.skillEffect(s,lane,delay,true);
      after(run,delay,()=>hitArea(run,s,lane,damage*.8,i===2));
    }
  },
  jongin_r5(run,s,aim,damage){
    const p=run.player;
    const focus=run.enemies.filter(e=>living(run,e)&&(e.elite||e.boss)&&dist(e,p)<=s.castRange+(e.r||0));
    const target=run.aimMode==='direction'?
      targetsIn(run,strip(p.x,p.y,aim.angle,s.castRange,48)).find(e=>focus.includes(e)):
      (focus.includes(aim.target)?aim.target:focus.sort((a,b)=>dist(p,a)-dist(p,b))[0]);
    const id=target?.id;
    run.skillEffect(s,target?segment(p,target,16):strip(p.x,p.y,aim.angle,s.castRange,16),.22,true);
    if(!target)return;
    let broken=false;
    const locked=()=>living(run,target)&&target.id===id&&dist(target,p)<=s.castRange+(target.r||0);
    const start=run.time;
    stageState(run).focus={id,until:start+1.2,valid:()=>{if(!locked())broken=true;}};
    for(let i=0;i<4;i++)after(run,.24+i*.26,()=>{
      if(!locked())broken=true;
      if(broken)return;
      run.skillEffect(s,segment(p,target,16),.25);
      run.strike(s,target,damage*.22);
      if(i===3&&locked()){
        run.skillEffect(s,circle(target.x,target.y,25),.3,false,true);
        run.strike(s,target,damage*1.15);
      }
    });
  }
};

// Hostile ranged attacks in this game resolve as warned strips. Trim the real
// strip at its first intersection, so units in front of the wall can still be hit.
export function reflectRanged(run,enemy,w){
  const state=stageState(run),b=state.heatWall;
  if(!b||run.time>b.until||enemy.boss||enemy.elite||enemy.role!=='ranged'||w.shape!=='strip'||w.action!=='strike')return;
  const normal=b.a-Math.PI/2,nx=Math.cos(normal),ny=Math.sin(normal);
  const approach=Math.cos(w.angle)*nx+Math.sin(w.angle)*ny;
  if(Math.abs(approach)<.005)return;
  const t=((b.at.x-w.x)*nx+(b.at.y-w.y)*ny)/approach;
  if(t<0||t>w.length)return;
  const point=endpoint(w,w.angle,t);
  const across=(point.x-b.at.x)*Math.cos(b.a)+(point.y-b.at.y)*Math.sin(b.a);
  if(Math.abs(across)>b.half)return;
  state.heatWall=null;
  if(b.effect.skillId===b.s.id)b.effect.remaining=0;
  w.length=t;
  const id=enemy.id;
  shot(run,point,enemy);
  run.skillEffect(b.s,segment(point,enemy,18),.24);
  after(run,.15,()=>{if(living(run,enemy)&&enemy.id===id)run.strike(b.s,enemy,b.damage);});
}
