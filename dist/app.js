import { HUNTERS, CHAPTERS, ART } from './data.js';
import { AdventureRun } from './adventure-run.js';
import { DIFFICULTIES, buildEncounter, getGate } from './gates.js';
import { readSave, writeSave, createSave, beginExpedition, awardBattleXp, rememberTrainingChoices, finishExpedition, battleProfile, applyCommand, GEAR, JOBS } from './progression.js';
import { openHub, DEFAULT_BINDINGS, keyLabel } from './hub.js';
import { mountBattleUI, updateBattleUI, setBattleBindings, battleFeedback } from './battle-ui.js';
import { Renderer } from './renderer.js';
import { GameAudio } from './audio.js';
import { openPanel } from './library.js';
import { openStoryJournal } from './story-journal.js';

const $ = id => document.getElementById(id);
const names = {jinwoo:'SUNG JINWOO',haein:'CHA HAE-IN',jongin:'CHOI JONG-IN',yoonho:'BAEK YOONHO'};
const ids = Object.keys(HUNTERS);
const tags = {jinwoo:['단검','그림자 군단'],haein:['검술','연속 참격'],jongin:['화상','연쇄 폭발'],yoonho:['분노','야수화']};
const movement = ['left','right','up','down'];
const settingsKey = 'gatechronicles.settings.v2';
const html = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const time = n => [Math.floor(n/60),Math.floor(n%60)].map(d=>String(d).padStart(2,'0')).join(':');
const UI = {running:'전투 중',paused:'일시정지',choosing:'강화 선택',won:'작전 성공',lost:'작전 실패'};
const artNames = new Map(ART.map(a=>[a.category+'/'+a.id,a.label]));
const defaults = {muted:false,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,musicVolume:.65,sfxVolume:.8,
  shake:true,particles:true,cutIns:true,damageNumbers:true,aim:'auto',bindings:{...DEFAULT_BINDINGS}};
function getSettings(){
  let previous={};
  try {previous=JSON.parse(localStorage.getItem(settingsKey)||localStorage.getItem('gatechronicles.settings.v1'))||{};}catch{}
  const result={...defaults,bindings:{...defaults.bindings}};
  for(const [key,val] of Object.entries(defaults)) {
    if(typeof val==='boolean' && typeof previous[key]==='boolean')result[key]=previous[key];
  }
  for(const key of ['musicVolume','sfxVolume'])if(Number.isFinite(previous[key]))result[key]=Math.max(0,Math.min(1,previous[key]));
  if(previous.aim==='pointer')result.aim='pointer';
  const bindings={...defaults.bindings,...previous.bindings};
  const values=Object.keys(DEFAULT_BINDINGS).map(k=>bindings[k]);
  if(values.every(v=>typeof v==='string'&&v.length<30)&&new Set(values).size===values.length)result.bindings=bindings;
  return result;
}
const settings=getSettings(), audio=new GameAudio(), renderer=new Renderer($('battleCanvas'));
let save=readSave(), hunter=save.lastHunter, run=null, runId='', settled=null, overlayKey='', feedbackTimer, lastFrame=performance.now(), dirty=false;
let selected={mode:'story',chapter:1,difficulty:'NORMAL',floor:1,trialTier:1};
const held=new Set(), stick={x:0,y:0};
const controls={movement:0,dodge:0,skill:0,interact:0,q:0,w:0,e:0,r:0};
const profile=()=>save.profiles[hunter];
function store(){dirty=false;if(!writeSave(save))$('saveNote').textContent='브라우저 저장 공간을 확인하세요.';}
function notify(message){$('toast').textContent=message;clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>{$('toast').textContent='';},2300);}
function refreshSettings(){
  audio.setMuted(settings.muted);audio.setVolumes?.(settings.musicVolume,settings.sfxVolume);
  document.body.classList.toggle('no-motion',settings.reducedMotion);
  $('quickSound').innerHTML=settings.muted?'&#9834;<small>×</small>':'&#9835;';
  $('quickSound').setAttribute('aria-label',settings.muted?'음소거 해제':'음소거');
  $('quickSound').setAttribute('aria-pressed',String(settings.muted));
  setBattleBindings(settings.bindings);
}
function changeSettings(patch){Object.assign(settings,patch);try{localStorage.setItem(settingsKey,JSON.stringify(settings));}catch{}refreshSettings();}
function clearInput(){held.clear();stick.x=0;stick.y=0;$('stick').firstElementChild.style.transform='';}
function goHome(next=true){
  if(dirty)store();
  run=null;settled=null;overlayKey='';clearInput();$('overlay').hidden=true;
  $('mainMenu').hidden=false;$('battle').hidden=true;document.body.classList.remove('playing');
  if(next&&selected.mode==='story')selected.chapter=Math.min(profile().cleared+1,CHAPTERS[hunter].length);
  const p=profile(),info=HUNTERS[hunter],isStory=selected.mode==='story';
  const mission=buildEncounter({...selected,hunter,seed:1}),gate=getGate(selected.mode);
  document.documentElement.style.setProperty('--accent',info.color);
  $('featured').style.setProperty('--portrait','url("./art/portraits/'+hunter+'.webp")');
  $('rank').textContent=hunter==='jinwoo'?(p.jobChange?'SHADOW MONARCH':'PLAYER'):'S-RANK';
  $('hunterName').textContent=info.name;$('hunterEnglish').textContent=names[hunter];$('hunterDesc').textContent=info.blurb;
  $('hunterTags').innerHTML=tags[hunter].map(s=>'<span class="tags">'+s+'</span>').join('');
  $('growthSummary').textContent='Lv.'+p.level+'　·　'+p.gold.toLocaleString('ko-KR')+' G　·　'+(JOBS[hunter]?.[p.promotion.path]?.[p.promotion.tier]||info.title);
  $('briefMap').style.backgroundImage='linear-gradient(0deg,#10101da0,transparent),url("./art/maps/'+mission.map+'.webp")';
  $('chIndex').textContent=(isStory?'CHAPTER '+String(selected.chapter).padStart(2,'0'):gate.rank)+'　/　'+selected.difficulty;
  $('stageTitle').textContent=mission.title;$('objectiveText').textContent=isStory?mission.objective:gate.description;
  $('storyBtn').hidden=!isStory;$('progressText').textContent=p.cleared+' / '+CHAPTERS[hunter].length;
  $('progressFill').style.width=(100*p.cleared/CHAPTERS[hunter].length)+'%';
  $('roster').innerHTML=ids.map(h=>'<button class="roster-card" data-hunter="'+h+'" aria-pressed="'+(h===hunter)+'"><span class="thumb" style="background-image:url(./art/portraits/'+h+'.webp)"></span><b>'+HUNTERS[h].name+'</b><small>Lv.'+save.profiles[h].level+' · '+HUNTERS[h].title+'</small></button>').join('');
  audio.scene('lobby');
}
function hub(tab){
  const readOnly=!!run;
  if(run?.status==='running')act('pause');
  openHub(tab,{hunter,profile:profile(),settings,mode:selected.mode,difficulty:selected.difficulty,readOnly,
    chapter:selected.chapter,floor:selected.floor,onSettings:changeSettings,onCommand:(cmd,args)=>{
      if(run)return {ok:false,message:'본부에서 정비할 수 있습니다.'};
      const result=applyCommand(profile(),cmd,args);
      if(result.ok){store();goHome(false);}
      return result;
    },onGate:choice=>{
      if(run||!getGate(choice.mode))return;
      selected={...selected,...choice};selected.chapter=choice.mode==='story'?Math.max(1,Math.min(choice.chapter||profile().cleared+1,profile().cleared+1,CHAPTERS[hunter].length)):0;
      if(!DIFFICULTIES[selected.difficulty])selected.difficulty='NORMAL';
      goHome(false);
    }, onReset:()=>{if(run)return;save=createSave();hunter=save.lastHunter;selected.mode='story';store();goHome();}
  });
}
function event(ev){
  audio.play(ev);renderer.onBattleEvent?.(ev);battleFeedback(ev,settings);
  switch(ev.type){
    case 'xp':
      if(selected.mode==='story'){
        const result=awardBattleXp(profile(),runId,ev.amount);
        if(result.levelUps>0)store();else if(result.xp)dirty=true;
      }
      break;
    case 'choose':
      if(selected.mode==='story'&&rememberTrainingChoices(profile(),runId,ev.level,ev.choices))store();
      break;
    case 'skillReward':
      if(!ev.temporary&&selected.mode==='story'){
        applyCommand(profile(),'skillReward',{runId,earnedLevel:run.player.level,id:ev.id,level:ev.level,evolved:ev.evolved});
        store();
      }
      break;
    case 'boss':audio.scene('boss');break;
    case 'stage':if(ev.text)notify(ev.text);break;
    case 'extract':notify('그림자 추출 성공 · 이그리트');break;
    case 'skillBlocked':notify(ev.reason);break;
    case 'upgrade':if(ev.title)notify(ev.title+' 획득');break;
  }
}
function start(retry=false){
  if(dirty)store();
  clearInput();for(const k of Object.keys(controls))controls[k]=0;
  const seed=retry&&run?run.seed:crypto.getRandomValues(new Uint32Array(1))[0];
  const p=profile(),build=battleProfile(p);
  runId=beginExpedition(p,{...selected,gateId:selected.mode});
  store();settled=null;overlayKey='';
  run=new AdventureRun({...selected,hunter,seed,profile:build,difficultyId:selected.difficulty,onEvent:event});
  $('mainMenu').hidden=true;$('battle').hidden=false;document.body.classList.add('playing');
  $('missionType').textContent=(selected.mode==='story'?'STORY '+String(selected.chapter).padStart(2,'0'):getGate(selected.mode).name)+'　 /　'+selected.difficulty;
  $('battleTitle').textContent=run.chapterInfo.title;$('hudName').textContent=HUNTERS[hunter].name;
  audio.unlock();audio.scene('battle');lastFrame=performance.now();
  $('battleCanvas').focus({preventScroll:true});window.scrollTo(0,0);
  notify(run.time===0?'기본 공격은 자동입니다 · '+run.objective.text:run.objective.text);
  display();
}
function act(name){
  if(!run)return;
  if(name==='skill')name='e';
  if(run.status==='running'&&Object.hasOwn(controls,name)){controls[name]++;if(['q','w','e','r'].includes(name))controls.skill++;}
  if(!run.action(name))return;
  if(name==='pause'){clearInput();audio.scene('pause');if(dirty)store();}
  if(name==='resume'){lastFrame=performance.now();audio.unlock();audio.scene(run.enemies.some(e=>e.boss)?'boss':'battle');$('battleCanvas').focus({preventScroll:true});}
  display();
}
function rewardAction(action,index){
  if(run?.status!=='choosing')return;
  const earnedLevel=run.player.level;
  const consumed=action==='skip'||(action==='choose'&&run.choices[index]?.fallback);
  const changed=action==='choose'?run.choose(index):action==='banish'?run.banish(index):action==='reroll'?run.reroll():run.skip();
  if(changed===false)return;
  if(selected.mode==='story'){
    if(consumed){applyCommand(profile(),'consumeBattleTraining',{runId,earnedLevel});store();}
    else if((action==='banish'||action==='reroll')&&rememberTrainingChoices(profile(),runId,earnedLevel,run.choices))store();
  }
  overlayKey='';display();if(run.status==='running')$('battleCanvas').focus({preventScroll:true});
}
function button(id,label,primary=false){return '<button id="'+id+'"'+(primary?' class="primary"':'')+'>'+html(label)+'</button>';}
let hudAt=0;
function display(){
  if(!run)return;
  const {status,player,objective:g}=run,layer=$('overlay');
  updateBattleUI(run,settings);
  const key=status+(status==='choosing'?player.level:'');
  if(performance.now()>=hudAt||key!==overlayKey){
    hudAt=performance.now()+100;
    $('clock').textContent=time(run.time);$('stateLabel').textContent=UI[status];
    const unit=['survive','defend'].includes(g.type)?'초':'';
    const objective=g.text.replace(/\bF\b/g,keyLabel(settings.bindings.interact));
    $('goalNow').textContent=objective+' · '+Math.min(Math.floor(g.progress||0),Math.ceil(g.target))+'/'+Math.ceil(g.target)+unit+(g.subgoal?' · '+g.subgoal+' '+g.secondaryProgress+'/1':'');
    $('hpBar').style.width=100*player.hp/player.maxHp+'%';$('resourceBar').style.width=100*player.resource/player.maxResource+'%';
    $('hpLabel').textContent='HP '+Math.ceil(player.hp)+' / '+Math.ceil(player.maxHp);
    $('skillLabel').textContent=player.resourceName+' '+Math.floor(player.resource)+' / '+Math.floor(player.maxResource);
  }
  if(key===overlayKey)return;overlayKey=key;layer.hidden=status==='running';$('pauseBtn').disabled=status!=='running';
  if(layer.hidden){layer.replaceChildren();return;}
  clearInput();let title='',copy='',actions='',label='';
  if(status==='paused'){
    title='일시정지';copy='전투 시간과 스킬 재사용 시간이 멈췄습니다.';label='PAUSED';
    actions=button('resumeBtn','전투 재개',true)+button('battleStats','능력치·스킬 정보')+button('retryBtn','재시작')+button('lobbyBtn','본부로');
    if(run.mode==='endless'&&run.time>=60)actions+=button('withdrawBtn','보상 정산 후 귀환');
  }else if(status==='choosing'){
    title='강화 선택';label='LEVEL '+player.level;copy=selected.mode==='story'?'선택한 스킬은 다음 스토리 작전에도 유지됩니다.':'이번 게이트에서 사용할 강화를 고르세요.';
    actions=run.choices.map((c,i)=>'<button class="choice-btn" data-choose="'+i+'"><b>'+(i+1)+'. '+html(c.title)+'</b><small>'+html(c.text)+'</small></button>').join('');
    if(run.rerollsLeft>0)actions+=button('rerollBtn','다시 뽑기 · '+run.rerollsLeft);
    if(run.banishesLeft>0)actions+=run.choices.map((c,i)=>'<button class="reward-extra" data-banish="'+i+'">'+html(c.title)+' 제외</button>').join('');
    actions+=button('skipBtn','건너뛰기');
  }else if(run.result){
    const res=run.result;
    if(!settled){settled=finishExpedition(profile(),runId,res);store();audio.scene('pause');if(settled.trial)audio.play('promotion');for(const item of settled.loot||[])audio.play(GEAR[item.id]?.grade===3?'legendary':'loot');}
    label=res.won?'OPERATION CLEAR':'MISSION FAILED';title=res.won?'작전 성공 · '+res.rank:'작전 실패';
    copy=html(res.reason)+' · '+time(res.time)+' · 처치 '+res.kills+' · 받은 피해 '+res.damageTaken;
    copy+='<br>정산 경험치 +'+settled.xp+' · 골드 +'+settled.gold+' · 헌터 Lv.'+profile().level;
    if(profile().pendingTraining.length)copy+='<br>미선택 레벨 보상 '+profile().pendingTraining.length+'개 · 본부의 스킬 또는 퀘스트에서 선택하세요.';
    if(settled.loot.length)copy+='<br>획득 장비 · '+settled.loot.map(i=>html(GEAR[i.id]?.name||i.id)).join(', ');
    if(settled.trial)copy+='<br>전직 완료 · 새 직업의 효과를 본부에서 확인하세요.';
    if(res.won&&res.unlocks?.shadows?.length) {
      copy+='<br>'+ (profile().jobChange?'군단 합류 · ':'전직 후 편성 · ')+res.unlocks.shadows.map(id=>html(artNames.get('shadows/'+id)||id)).join(', ');
      if(settled.first&&hunter==='jinwoo'&&selected.chapter===4){
        const closing=CHAPTERS.jinwoo[3];
        copy+='<br><img class="shadow-reveal" src="./art/story/arise_igris.webp" alt="전직 퀘스트에서 일어선 이그리트"><br>'+html(closing.resultDialogue[0].text)+'<br>'+(profile().jobChange?'본부에서 이그리트를 편성하고 E로 군단을 소환하세요.':'본부의 전직 시험을 완료하면 그림자 편성과 지휘가 열립니다.');
      }
    }
    if(!res.won)copy+='<br>붉은 공격 예고의 바깥으로 이동하거나 회피하세요.';
    if(res.won&&selected.mode==='story'&&res.nextChapter)actions+=button('nextBtn','다음 챕터',true);
    if(res.won&&selected.mode==='story')actions+=button('resultJournal','작전 기록');
    actions+=button('retryBtn','같은 작전 재도전')+button('lobbyBtn','본부로');
  }
  layer.innerHTML='<div class="overlay-card" role="dialog" aria-modal="true" aria-labelledby="battleDialogTitle"><span class="eyebrow">'+label+'</span><h2 id="battleDialogTitle">'+title+'</h2><p>'+copy+'</p><div class="overlay-actions">'+actions+'</div></div>';
  layer.querySelector('button')?.focus({preventScroll:true});
}
function frame(now){
  if(run){
    const x=Number(held.has('right'))-Number(held.has('left'))+stick.x;
    const y=Number(held.has('down'))-Number(held.has('up'))+stick.y;
    run.step(Math.min(.10,(now-lastFrame)/1000),{x,y});renderer.draw(run,settings);display();
    if(dirty&&now-lastStore>1000){store();lastStore=now;}
  }
  lastFrame=now;requestAnimationFrame(frame);
}
let lastStore=0;
function campaign(n){selected={...selected,mode:n?'story':'free',chapter:n};goHome(false);}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.hub){hub(b.dataset.hub);return;}
  if(b.dataset.panel){if(run?.status==='running')act('pause');openPanel(b.dataset.panel,{hunter,save,settings,difficulty:selected.difficulty,onChapter:campaign});return;}
  if(b.dataset.hunter){hunter=b.dataset.hunter;save.lastHunter=hunter;selected.mode='story';store();audio.unlock();audio.play('select');goHome();return;}
  if(b.dataset.choose!=null||b.dataset.banish!=null){rewardAction(b.dataset.choose!=null?'choose':'banish',Number(b.dataset.choose??b.dataset.banish));return;}
  if(b.dataset.action){act(b.dataset.action);return;}
  switch(b.id){
    case 'launch':start();break;case 'resumeBtn':act('resume');break;case 'pauseBtn':act('pause');break;
    case 'retryBtn':start(true);break;case 'lobbyBtn':goHome();break;
    case 'withdrawBtn':act('resume');act('withdraw');break;
    case 'nextBtn':selected.chapter=run.result.nextChapter;start();break;
    case 'storyBtn':case 'resultJournal':openStoryJournal(hunter,selected.chapter,{clear:profile().cleared>=selected.chapter,result:run?.result});break;
    case 'battleStats':hub('status');break;case 'baseTab':if(!run)goHome(false);break;
    case 'quickSound':audio.unlock();changeSettings({muted:!settings.muted});break;
    case 'rerollBtn':rewardAction('reroll');break;case 'skipBtn':rewardAction('skip');break;
  }
});
function binding(code){return Object.entries(settings.bindings).find(([,v])=>v===code)?.[0];}
window.addEventListener('keydown',e=>{
  if(!run||document.querySelector('dialog[open]'))return;
  const a=binding(e.code);
  if(run.status!=='running'&&e.code==='Tab'){
    const buttons=[...$('overlay').querySelectorAll('button:not(:disabled)')];
    if(buttons.length){e.preventDefault();const idx=buttons.indexOf(document.activeElement);buttons[(idx+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();}
    return;
  }
  if(run.status==='choosing'&&/^Digit[123]$/.test(e.code)){e.preventDefault();if(!e.repeat)rewardAction('choose',+e.code.slice(-1)-1);return;}
  if(!a||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Space'&&e.target.tagName==='BUTTON'&&run.status!=='running')return;
  e.preventDefault();if(e.repeat)return;
  if(a==='pause'){if(run.status==='running')act('pause');else if(run.status==='paused')act('resume');return;}
  if(run.status!=='running')return;
  if(movement.includes(a)){if(!held.has(a))controls.movement++;held.add(a);}
  else if(a==='info')hub('status');else act(a);
});
window.addEventListener('keyup',e=>held.delete(binding(e.code)));
function lostFocus(){clearInput();if(run?.status==='running')act('pause');if(dirty)store();}
window.addEventListener('blur',lostFocus);document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus();});
window.addEventListener('pagehide',()=>{if(dirty)store();});
const pad=$('stick');
function moveStick(e){const bounds=pad.getBoundingClientRect(),x=e.clientX-bounds.left-bounds.width/2,y=e.clientY-bounds.top-bounds.height/2,k=Math.max(20,Math.hypot(x,y));stick.x=x/k;stick.y=y/k;pad.firstElementChild.style.transform='translate('+20*stick.x+'px,'+20*stick.y+'px)';}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);moveStick(e);};pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))moveStick(e);};pad.onlostpointercapture=()=>{stick.x=0;stick.y=0;pad.firstElementChild.style.transform='';};
$('battleCanvas').onpointermove=e=>{if(!run||settings.aim!=='pointer')return;const rect=e.target.getBoundingClientRect(),v=renderer.viewport;run.setAim((e.clientX-rect.left-v.x)/v.scale,(e.clientY-rect.top-v.y)/v.scale);};
$('battleCanvas').onpointerleave=()=>run?.setAim(null,null);
window.gameStatus=()=>run?structuredClone({status:run.status,mode:run.mode,difficultyId:run.difficultyId,hunter,chapter:run.chapter,time:run.time,player:run.player,enemies:run.enemies,telegraphs:run.telegraphs,objective:run.objective,skillSlots:run.skillSlots,shadows:run.shadows,controls,kills:run.kills}):{status:'lobby',hunter,...selected,controls:{...controls}};
mountBattleUI({onAction:act,onStats:()=>hub('status')});refreshSettings();goHome();requestAnimationFrame(frame);
