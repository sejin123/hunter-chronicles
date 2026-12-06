import {inShape} from './engine.js';
import {after, circle, strip, targetOf, living} from './remaster-core.js';

const CUT_LENGTH=108, CUT_WIDTH=16, CUT_LIFE=3.5;
const DECOY_LIFE=3, DECOY_LURE=170, PARRY_TIME=.55, DUEL_TIME=4;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const melee=action=>action==='melee'||action==='dash'||action==='doubleDash';

function endMarker(marker){
  if(marker?.effect && marker.effect.skillId===marker.skill.id)marker.effect.remaining=0;
}
function effect(run,skill,shape,duration,windup=false,finale=false){
  return run.skillEffect(skill,shape,duration,windup,finale);
}
function mark(run,name,skill,shape,duration,fields){
  const old=run.remaster[name];
  if(old&&old.until>run.time)endMarker(old);
  return run.remaster[name]={skill,shape,until:run.time+duration,
    effect:effect(run,skill,shape,duration,true),...fields};
}
function cross(run,s,target,size){
  for(const a of [-Math.PI/4,Math.PI/4]){
    const startX=target.x-Math.cos(a)*size/2,startY=target.y-Math.sin(a)*size/2;
    effect(run,s,strip(startX,startY,a,size,8),.22,false,true);
  }
}
function expire(run,key){
  const item=run.remaster[key];
  if(!item)return null;
  if(run.time<item.until)return item;
  delete run.remaster[key];
  return null;
}
function sameEnemy(run,record){return record.enemy?.id===record.enemyId && living(run,record.enemy);}

export const jinwooSpells={
  jinwoo_q5(run,s,aim,damage){
    const p=run.player,ang=aim.angle,across=ang+Math.PI/2;
    const midX=p.x+Math.cos(ang)*69,midY=p.y+Math.sin(ang)*69;
    const line=strip(midX-Math.cos(across)*CUT_LENGTH/2,midY-Math.sin(across)*CUT_LENGTH/2,across,CUT_LENGTH,CUT_WIDTH);
    const inside=new Set(run.enemies.filter(e=>living(run,e)&&inShape(line,e)).map(e=>e.id));
    mark(run,'jinwooCut',s,line,CUT_LIFE,{inside,damage});
  },
  jinwoo_w5(run,s,aim){
    const p=run.player;
    mark(run,'jinwooParry',s,strip(p.x,p.y,aim.angle,40,48),PARRY_TIME,{angle:aim.angle});
  },
  jinwoo_e5(run,s){
    const p=run.player,fromX=p.x,fromY=p.y,dir=run.lastMove;
    mark(run,'jinwooDecoy',s,circle(fromX,fromY,18),DECOY_LIFE,{x:fromX,y:fromY,r:16});
    run.moveUnit(p,dir.x*88,dir.y*88);
    run.emit('dashTrail',{fromX,fromY,x:p.x,y:p.y,pattern:s.pattern,id:s.id});
  },
  jinwoo_r4(run,s,aim,damage){
    const enemy=targetOf(run,aim,s.castRange);
    if(!enemy)return;
    mark(run,'jinwooDuel',s,circle(enemy.x,enemy.y,enemy.r+8),DUEL_TIME,{enemy,enemyId:enemy.id,damage,evaded:null});
  },
  jinwoo_r5(run,s,aim,damage){
    const enemy=targetOf(run,aim,s.castRange);
    if(!enemy||!run.storedShadows.has('beru'))return;
    const targetId=enemy.id;
    const tell=effect(run,s,circle(enemy.x,enemy.y,enemy.r+10),.35,true);
    tell.followTarget={unit:enemy,id:targetId};
    after(run,.35,()=>{
      if(!living(run,enemy)||enemy.id!==targetId)return;
      const {x,y}=enemy,ordinary=!enemy.elite&&!enemy.boss;
      const beru=run.shadows.find(unit=>unit.kind==='beru');
      if(beru){run.moveUnit(beru,x-beru.x-12,y-beru.y);beru.attacking=.3;beru.attackTimer=Math.max(beru.attackTimer,.3);}
      effect(run,s,strip(x,y-54,Math.PI/2,54,16),.24,false,true);
      run.strike(s,enemy,damage);
      if(!ordinary||living(run,enemy))return;
      const ring=circle(x,y,74);
      effect(run,s,ring,.3,false,true);
      const nearby=run.enemies.filter(e=>e!==enemy&&living(run,e)&&inShape(ring,e));
      for(const victim of nearby.slice(0,5))run.strike(s,victim,damage*.44);
    });
  }
};

function finishDuel(run,duel){
  if(run.remaster.jinwooDuel!==duel)return;
  delete run.remaster.jinwooDuel;
  endMarker(duel);
  // Only the marked attack can arm the finisher. Resolve it when the roll lands.
  after(run,Math.max(0,run.player.dodging),()=>{
    if(!sameEnemy(run,duel))return;
    cross(run,duel.skill,duel.enemy,72);
    run.strike(duel.skill,duel.enemy,duel.damage);
  });
}
export function updateJinwoo(run){
  const cut=expire(run,'jinwooCut');
  if(cut){
    for(const e of run.enemies){
      if(e.hp<=0||e.retired||e.invincible)continue;
      if(!inShape(cut.shape,e)){cut.inside.delete(e.id);continue;}
      if(cut.inside.has(e.id))continue;
      delete run.remaster.jinwooCut;
      endMarker(cut);
      cross(run,cut.skill,e,37);
      run.strike(cut.skill,e,cut.damage);
      break;
    }
  }
  expire(run,'jinwooParry');expire(run,'jinwooDecoy');
  const duel=expire(run,'jinwooDuel');
  if(duel){
    if(!sameEnemy(run,duel)){endMarker(duel);delete run.remaster.jinwooDuel;}
    else if(duel.effect?.skillId===duel.skill.id){duel.effect.x=duel.enemy.x;duel.effect.y=duel.enemy.y;}
  }
}
// A registered decoy is an AI destination, so the ordinary warning and wind-up still play.
export function jinwooDecoyTarget(run,e){
  const d=run.remaster?.jinwooDecoy;
  return d && d.until>run.time && !e.boss && !e.elite && !e.invincible && near(e,d)<=DECOY_LURE ? d : null;
}
export function interceptJinwoo(run,e,w){
  const duel=expire(run,'jinwooDuel');
  if(duel&&sameEnemy(run,duel)&&duel.enemy===e&&duel.evaded?.has(w))finishDuel(run,duel);
  const d=jinwooDecoyTarget(run,e);
  const aimedShot=e.role==='ranged'&&w.action==='strike'&&w.shape==='strip';
  if(!d||(!melee(w.action)&&!aimedShot)||!inShape(w,d))return false;
  endMarker(d);delete run.remaster.jinwooDecoy;
  effect(run,d.skill,circle(d.x,d.y,27),.24);
  return true;
}
export function incomingJinwoo(run,source){
  const p=run.player,e=source?.enemy;
  if(!e||!living(run,e))return false;
  const duel=expire(run,'jinwooDuel');
  if(duel&&sameEnemy(run,duel)&&duel.enemy===e&&p.dodging>0&&p.invulnerable>0)finishDuel(run,duel);
  const parry=expire(run,'jinwooParry');
  const isMelee=source.action?melee(source.action):source.type==='cone';
  if(!parry||p.invulnerable>0||!isMelee)return false;
  const dx=e.x-p.x,dy=e.y-p.y,dist=Math.hypot(dx,dy);
  if(dist>84+e.r || dx*Math.cos(parry.angle)+dy*Math.sin(parry.angle)<dist*.35)return false;
  delete run.remaster.jinwooParry;endMarker(parry);
  run.remaster.jinwooRiposteUntil=run.time+2;
  effect(run,parry.skill,circle(p.x+Math.cos(parry.angle)*22,p.y+Math.sin(parry.angle)*22,16),.17);
  return true;
}
export function modifyJinwooDamage(run,s,e,amount){
  if(s?.slot!=='q'||!living(run,e)||!(run.remaster.jinwooRiposteUntil>run.time))return amount;
  delete run.remaster.jinwooRiposteUntil;
  if(run.hitContext)run.hitContext.riposte=true;
  return amount*1.65;
}
export function dodgeJinwoo(run){
  const duel=expire(run,'jinwooDuel');
  if(!duel||!sameEnemy(run,duel))return;
  // A roll that actually leaves the warning is also a successful evade:
  // the normal incoming-hit hook is never called if the player has already moved clear.
  duel.evaded=new Set(run.telegraphs.filter(w=>w.source===duel.enemyId&&w.remaining<=run.player.dodging+.001&&inShape(w,run.player)));
}
