import { HUNTERS } from './data.js';
import { AdventureRun } from './adventure-run.js';
import { GameAudio } from './audio.js';
import { Renderer } from './renderer.js';
import { createSave, battleProfile } from './progression.js';
import { SKILLS, SKILL_BY_ID } from './skills.js';

const $ = id => document.getElementById(id);
const slots = ['q', 'w', 'e', 'r'];
const signatures = {jinwoo:'jinwoo_q4', haein:'haein_e2', yoonho:'yoonho_q3', jongin:'jongin_r1'};
const colors = {jinwoo:'#ceb0ff', haein:'#f1d79d', yoonho:'#b6dfef', jongin:'#ffb384'};
const skills = SKILLS.filter(skill => slots.includes(skill.slot));
const field = $('field'), renderer = new Renderer(field), audio = new GameAudio();
const remembered = new Map(), hotkeys = new Set();
const direction = {x:0,y:0};
const media = matchMedia('(prefers-reduced-motion: reduce)');
$('reduced').checked = media.matches;
media.addEventListener('change', e => { $('reduced').checked=e.matches; run?.setReducedMotion(e.matches); });
audio.setMuted(true);
audio.setVolumes(0, .75);

let run, skill, serial=0, fired=false, ready=false, hits=0, lastFrame=0;
let pointer=null;

function fromHash() {
  const match = location.hash.match(/(?:^#|_)(jinwoo|haein|yoonho|jongin)_([qwer][1-5])$/i);
  const id = match ? match[1].toLowerCase()+'_'+match[2].toLowerCase() : signatures[location.hash.slice(1)];
  return skills.find(s=>s.id===id) || SKILL_BY_ID[signatures.jinwoo];
}

function control(text, data, selected, image) {
  const b=document.createElement('button');
  b.type='button'; b.dataset.choice=data; b.setAttribute('aria-pressed',String(selected));
  if(image){
    const img=document.createElement('img'); img.src='./art/'+image+'.webp'; img.alt=''; img.decoding='async'; b.append(img);
  }
  const label=document.createElement('span'); label.textContent=text; b.append(label);
  return b;
}

function renderControls() {
  const focus=document.activeElement?.dataset.choice;
  document.documentElement.style.setProperty('--accent',colors[skill.hunter]);
  $('hunters').replaceChildren(...Object.keys(signatures).map(h=>control(HUNTERS[h].name,h,h===skill.hunter,'portraits/'+h)));
  $('slots').replaceChildren(...slots.map(k=>control(k.toUpperCase(),k,k===skill.slot)));
  $('picks').replaceChildren(...skills.filter(s=>s.hunter===skill.hunter&&s.slot===skill.slot)
    .map(s=>control(s.name,s.id,s.id===skill.id,'skill-art/'+s.id)));
  if(focus)document.querySelector('[data-choice="'+focus+'"]')?.focus({preventScroll:true});
  $('slotLabel').textContent=HUNTERS[skill.hunter].name+' · '+skill.slot.toUpperCase();
  $('skillName').textContent=skill.name;
  $('description').textContent=run.slotInfo(skill.slot).description;
  $('cast').textContent=skill.slot.toUpperCase()+' 다시 시전';
}

function practiceProfile(s) {
  const p=createSave().profiles[s.hunter];
  p.level=85; p.cleared=13; p.promotion.tier=3;
  p.skillLevels[s.id]=1; p.loadout[s.slot]=s.id; p.loadout.auto=[];
  if(s.hunter==='jinwoo'){
    p.jobChange=true;
    p.shadows=['igris','iron','tusk','tank','beru'];
    p.squad=['command','legion','swap','royalHunt'].includes(s.pattern)||['jinwoo_e4','jinwoo_r5','jinwoo_w4'].includes(s.id)?['igris','iron','beru']:[];
  }
  return battleProfile(p);
}

function setupTargets(sim, s) {
  const {player:p}=sim;
  if(s.id==='yoonho_q4')p.hp=p.maxHp*.72;
  const reactive=['haein_e2','haein_w3','yoonho_w2','yoonho_e4','jongin_w2','jinwoo_w5','jinwoo_r4','jinwoo_e5'].includes(s.id);
  const crossing=['jinwoo_q5','yoonho_w5'].includes(s.id);
  const ranged=s.id==='jongin_w5';
  const lead=reactive?30:ranged?163:crossing?(s.id==='yoonho_w5'?sim.slotInfo(s.slot).radius+37:119):74;
  const offsets=reactive||ranged||crossing?[[lead,0]]:[[lead,0],[lead+44,-46],[lead+46,48]];
  offsets.forEach(([dx,dy],i)=>{
    const enemy=sim.spawnEnemy(ranged?'ice_elf':reactive?'orc_axeman':'knight',{x:sim.width-25,y:24});
    Object.assign(enemy,{x:p.x+dx,y:p.y+dy,hp:20000,maxHp:20000,speed:crossing?78:0,
      cooldown:reactive?.08:ranged?.12:10000,damage:4,skillClock:10000});
    if(s.id==='jongin_r5'&&i===0)enemy.elite=true;
    if(s.id==='jongin_e5'||s.id==='jongin_e2')sim.applyBurn(enemy);
    if(s.id==='yoonho_r5')enemy.adventureBleed={until:8,tick:9,damage:1};
  });
}

function newArena() {
  const sim=new AdventureRun({hunter:skill.hunter,chapter:2,profile:practiceProfile(skill),seed:43,onEvent:handleEvent});
  // The same world units, combat classes and attacks play in a smaller practice field.
  sim.width=640; sim.height=360;
  sim.map=sim.activeMap='maps/guild_training.webp';sim.secondaryMap=null;
  sim.objective={type:'endless',active:false,hp:0};
  sim.exploration=null; sim.props=[]; sim.enemies=[]; sim.telegraphs=[]; sim.hazards=[]; sim.pickups=[];
  sim.spawnClock=Infinity;
  Object.assign(sim.player,{x:234,y:200,facingX:1,facingY:0,autoTimer:10000});
  sim.shadows.forEach((shadow,i)=>Object.assign(shadow,{x:sim.player.x+38+i*18,y:sim.player.y+24-i*17,attackTimer:10000}));
  sim.setReducedMotion($('reduced').checked);
  setupTargets(sim,skill);
  return sim;
}

function handleEvent(event) {
  renderer.onBattleEvent(event);
  audio.play(event);
  if(event.type==='hit'&&event.skillId===skill.id){
    hits++;
    $('feedback').textContent=skill.name+' · 적중 '+hits+'회';
  }else if(event.type==='counter'){
    $('feedback').textContent=skill.name+' · 표적의 공격 반격 성공';
  }else if((event.type==='skill'||event.type==='ultimate')&&event.id===skill.id){
    $('feedback').textContent=skill.name+' · '+(skill.id==='haein_e2'?'반격 자세 · 표적이 접근 중':'시전');
  }else if(event.type==='skillBlocked')$('feedback').textContent=event.reason;
}

function fire() {
  if(!ready||fired||!run)return;
  hits=0;
  fired=run.action(skill.slot);
}

function select(s, updateHash=true) {
  const changed=skill?.id!==s.id;
  skill=s;remembered.set(s.hunter+'_'+s.slot,s.id);
  if(updateHash&&location.hash!=='#'+s.id)history.replaceState(null,'','#'+s.id);
  const generation=++serial;
  fired=false;ready=false;hits=0;hotkeys.clear();direction.x=direction.y=0;
  run=newArena();
  if(changed)renderControls();
  renderer.draw(run,{reducedMotion:$('reduced').checked,shake:false});
  $('feedback').textContent='전장 준비 중';
  // The first strike should still be visible on a cold connection.
  const needed=[...renderer.assets.entries()].filter(([key])=>key.includes(s.hunter)||key==='maps/guild_training'||key.startsWith('enemies/'));
  Promise.allSettled(needed.map(([,img])=>img.decode())).then(()=>{
    if(serial!==generation)return;
    ready=true;fire();
  });
}

function chooseSlot(slot) {
  select(SKILL_BY_ID[remembered.get(skill.hunter+'_'+slot)||skill.hunter+'_'+slot+'1']);
}

document.querySelector('main').addEventListener('click',event=>{
  const key=event.target.closest('[data-choice]')?.dataset.choice;
  if(!key)return;
  if(Object.hasOwn(signatures,key))select(SKILL_BY_ID[signatures[key]]);
  else if(slots.includes(key))chooseSlot(key);
  else if(SKILL_BY_ID[key])select(SKILL_BY_ID[key]);
});
$('cast').addEventListener('click',()=>select(skill));
$('dodge').addEventListener('click',()=>{if(ready)run.action('dodge');});
$('reduced').addEventListener('change',()=>run.setReducedMotion($('reduced').checked));
$('loop').addEventListener('change',()=>{if($('loop').checked)select(skill);});
$('sound').addEventListener('change',async()=>{
  if($('sound').checked){await audio.unlock();if($('sound').checked){audio.setMuted(false);audio.play('select');}}
  else audio.setMuted(true);
});
window.addEventListener('hashchange',()=>select(fromHash(),false));
window.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.code.startsWith('Arrow')){event.preventDefault();hotkeys.add(event.code);return;}
  const slot=event.code.match(/^Key([QWER])$/)?.[1]?.toLowerCase();
  if(slot){event.preventDefault();if(!event.repeat)chooseSlot(slot);}
  if(event.code==='Space'&&!event.target.closest('button,input,a')){
    event.preventDefault();if(!event.repeat&&ready)run.action('dodge');
  }
});
window.addEventListener('keyup',e=>hotkeys.delete(e.code));
field.addEventListener('pointerdown',event=>{
  field.focus({preventScroll:true});field.setPointerCapture(event.pointerId);
  pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
});
field.addEventListener('pointermove',event=>{
  if(!pointer||pointer.id!==event.pointerId)return;
  const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y,gap=Math.hypot(dx,dy);
  direction.x=gap>7?dx/gap:0;direction.y=gap>7?dy/gap:0;
});
function stopInput(){hotkeys.clear();pointer=null;direction.x=direction.y=0;}
field.addEventListener('lostpointercapture',stopInput);
window.addEventListener('blur',stopInput);
document.addEventListener('visibilitychange',()=>{lastFrame=0;stopInput();});
function frame(now) {
  const dt=lastFrame?Math.min((now-lastFrame)/1000,.08):0;lastFrame=now;
  if(!document.hidden&&ready){
    const x=direction.x+Number(hotkeys.has('ArrowRight'))-Number(hotkeys.has('ArrowLeft'));
    const y=direction.y+Number(hotkeys.has('ArrowDown'))-Number(hotkeys.has('ArrowUp'));
    if(run.time<7)run.step(dt,{x,y});
    renderer.draw(run,{reducedMotion:$('reduced').checked,shake:false});
    if($('loop').checked&&run.time>=4.5)select(skill);
  }
  requestAnimationFrame(frame);
}
select(fromHash());
requestAnimationFrame(frame);
