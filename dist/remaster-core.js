import {inShape} from './engine.js';

export const circle=(x,y,r)=>({shape:'circle',x,y,r,length:r,width:r*2,angle:0,arc:Math.PI*2});
export const strip=(x,y,angle,length,width)=>({shape:'strip',x,y,angle,length,width,r:0,arc:0});
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const segment=(a,b,width)=>strip(a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x),dist(a,b),width);
export const endpoint=(a,angle,length)=>({x:a.x+Math.cos(angle)*length,y:a.y+Math.sin(angle)*length});
export const living=(run,e)=>!!e&&e.hp>0&&!e.retired&&!e.invincible&&run.enemies.includes(e);
export const targetsIn=(run,shape)=>run.enemies.filter(e=>e.hp>0&&!e.retired&&!e.invincible&&inShape(shape,e));

export function targetOf(run,aim,range) {
  if(living(run,aim.target))return aim.target;
  const p=run.player;
  return targetsIn(run,strip(p.x,p.y,aim.angle,range,64)).sort((a,b)=>dist(a,p)-dist(b,p))[0]||null;
}

export function stageState(run) {
  if(!run.remaster||run.remaster.stage!==run.stage)run.remaster={stage:run.stage,tasks:[]};
  return run.remaster;
}

export function after(run,delay,fn) {
  stageState(run).tasks.push({due:run.time+delay,fn});
}

export function watch(run,duration,test) {
  stageState(run).tasks.push({until:run.time+duration,test});
}

export function tickTasks(run) {
  const state=stageState(run),tasks=state.tasks;
  state.tasks=[];
  for(const task of tasks){
    if(task.test){
      if(run.time<=task.until&&!task.test())state.tasks.push(task);
    }else if(run.time>=task.due)task.fn();
    else state.tasks.push(task);
  }
}

export function hitArea(run,s,shape,damage,finale=false,excluded=null) {
  run.skillEffect(s,shape,.26,false,finale);
  for(const e of targetsIn(run,shape))if(!excluded?.has(e.id))run.strike(s,e,damage);
}

export function dashTo(run,s,pos) {
  const p=run.player,fromX=p.x,fromY=p.y;
  run.moveUnit(p,pos.x-fromX,pos.y-fromY);
  run.emit('dashTrail',{fromX,fromY,x:p.x,y:p.y,pattern:s.pattern,id:s.id});
}
