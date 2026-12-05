import { HUNTERS, CHAPTERS, ART } from './data.js';
import { AdventureRun } from './adventure-run.js';
import { DIFFICULTIES, buildEncounter, getGate } from './gates.js';
import { readSave, writeSave, createSave, beginExpedition, awardBattleXp, rememberTrainingChoices, finishExpedition, battleProfile, applyCommand, hubModel, describeReward, GEAR, jobTitle } from './progression.js';
import { SKILLS, SKILL_BY_ID, canLearnSkill, describeSkill } from './skills.js';
import { skillIconURL, HUNTER_VISUALS } from './skill-icons.js';
import { installMenuKeyboard, releaseScreenKeys } from './keyboard.js';
import { openGrowthRewards, openSkillEquipChoice } from './reward-flow.js';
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
  if(previous.aim==='direction')result.aim='direction';
  const known=Object.keys(DEFAULT_BINDINGS),used=new Set(),bindings={};
  const valid=code=>typeof code==='string'&&/^(Key[A-Z]|Digit[04-9]|Arrow(Up|Down|Left|Right)|Space|Tab|Escape|Enter|Backspace|Shift(Left|Right)|Bracket(Left|Right)|Semicolon|Comma|Period|Slash|Backquote|Minus|Equal)$/.test(code);
  // Preserve previously configured actions first. C was available for rebinding
  // in older saves, so a new potion shortcut must not displace that action.
  for(const action of known){
    const code=previous.bindings?.[action];
    if(valid(code)&&!used.has(code)){bindings[action]=code;used.add(code);}
  }
  for(const action of known){
    if(bindings[action])continue;
    const candidates=[DEFAULT_BINDINGS[action],'KeyV','KeyT',...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',c=>'Key'+c)];
    const code=candidates.find(key=>!used.has(key));
    bindings[action]=code;used.add(code);
  }
  result.bindings=bindings;
  if(previous.aim==='pointer'||(previous.bindings&&known.some(k=>previous.bindings[k]!==bindings[k]))){
    try{localStorage.setItem(settingsKey,JSON.stringify({...previous,aim:result.aim,bindings}));}catch{}
  }
  return result;
}
const settings=getSettings(), audio=new GameAudio(), renderer=new Renderer($('battleCanvas'));
let save=readSave(), hunter=save.lastHunter, run=null, runId='', settled=null, overlayKey='', feedbackTimer, lastFrame=performance.now(), dirty=false;
let selected={mode:'story',chapter:1,difficulty:'NORMAL',floor:1,trialTier:1};
const held=new Set(), stick={x:0,y:0};
const controls={movement:0,dodge:0,skill:0,interact:0,potion:0,q:0,w:0,e:0,r:0};
const profile=()=>save.profiles[hunter];
function store(){
  const saved=writeSave(save);
  dirty=false;
  if(!saved)$('saveNote').textContent='진행을 저장할 수 없습니다. 다른 탭의 기록 또는 브라우저 저장 공간을 확인하세요.';
  return saved;
}
function notify(message){$('toast').textContent=message;clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>{$('toast').textContent='';},2300);}
function refreshSettings(){
  audio.setMuted(settings.muted);audio.setVolumes?.(settings.musicVolume,settings.sfxVolume);
  document.body.classList.toggle('no-motion',settings.reducedMotion);
  document.body.classList.toggle('no-particles',!settings.particles);
  $('quickSound').innerHTML=settings.muted?'&#9834;<small>×</small>':'&#9835;';
  $('quickSound').setAttribute('aria-label',settings.muted?'음소거 해제':'음소거');
  $('quickSound').setAttribute('aria-pressed',String(settings.muted));
  setBattleBindings(settings.bindings);
  if (!$('mainMenu').hidden) renderLoadoutPreview(profile());
  run?.setAimMode(settings.aim);run?.setReducedMotion(settings.reducedMotion);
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
  const visual=HUNTER_VISUALS[hunter];
  document.documentElement.style.setProperty('--accent',visual?.accent||info.color);
  document.documentElement.style.setProperty('--accent-rgb',visual?.rgb||'164, 135, 255');
  document.body.dataset.hunter=hunter;
  $('featured').style.setProperty('--portrait','url("./art/portraits/'+hunter+'.webp")');
  $('rank').textContent=hunter==='jinwoo'?(p.cleared>0?'시스템 플레이어':'E급 헌터'):'S급 헌터';
  $('hunterName').textContent=info.name;$('hunterEnglish').textContent=names[hunter];$('hunterDesc').textContent=hunter==='jinwoo'&&!p.jobChange?'그림자 군단을 얻기 전의 성진우. 단검과 회피로 빈틈을 만들고, 집중 공격으로 눈앞의 위협을 돌파하세요.':info.blurb;
  $('hunterTags').innerHTML=(hunter==='jinwoo'&&!p.jobChange?['단검','생존']:tags[hunter]).map(s=>'<span class="tags">'+s+'</span>').join('');
  $('growthSummary').textContent=(hunter==='jinwoo'?'시스템 Lv.':'숙련 Lv.')+p.level+'　·　'+p.gold.toLocaleString('ko-KR')+' G　·　'+jobTitle(p);
  $('briefMap').style.backgroundImage='linear-gradient(0deg,#10101da0,transparent),url("./art/maps/'+mission.map+'.webp")';
  $('chIndex').textContent=(isStory?'CHAPTER '+String(selected.chapter).padStart(2,'0'):gate.rank)+'　/　'+selected.difficulty;
  $('stageTitle').textContent=mission.title;$('objectiveText').textContent=isStory?mission.objective:gate.description;
  $('storyBtn').hidden=!isStory;$('progressText').textContent=p.cleared+' / '+CHAPTERS[hunter].length;
  $('progressFill').style.width=(100*p.cleared/CHAPTERS[hunter].length)+'%';
  const focusHunter=document.activeElement?.dataset.hunter;
  $('roster').innerHTML=ids.map(h=>'<button class="roster-card" data-hunter="'+h+'" aria-pressed="'+(h===hunter)+'"><span class="thumb" style="background-image:url(./art/portraits/'+h+'.webp)"></span><b>'+HUNTERS[h].name+'</b><small>Lv.'+save.profiles[h].level+' · '+jobTitle(save.profiles[h])+'</small></button>').join('');
  if(focusHunter)document.querySelector('[data-hunter="'+focusHunter+'"]')?.focus({preventScroll:true});
  updateHeadquarters(p);
  renderLoadoutPreview(p);
  audio.scene('lobby');
}
function renderLoadoutPreview(p){
  const rack=$('loadoutPreview');
  if(!rack)return;
  const roles={q:'주력기',w:'광역기',e:'고유기',r:'궁극기'};
  rack.replaceChildren(...['q','w','e','r'].map(key=>{
    const skillId=p.loadout[key],level=p.skillLevels[skillId]||0;
    const spec=describeSkill(skillId,Math.max(1,level),p.evolved.includes(skillId),p);
    const button=document.createElement('button');
    button.type='button';button.id='loadout-'+key;button.className='loadout-card';button.dataset.hub='skills';button.dataset.slot=key;
    const available=!!spec&&level>0&&canLearnSkill(spec,p);
    button.dataset.available=String(available);
    const keycap=document.createElement('kbd');
    const shortKeys={Backspace:'⌫',BracketLeft:'[',BracketRight:']',ShiftLeft:'L⇧',ShiftRight:'R⇧',Semicolon:';',Comma:',',Period:'.',Slash:'/',Backquote:'`',Minus:'−',Equal:'=',Enter:'↵',Space:'␣'};
    keycap.textContent=shortKeys[settings.bindings[key]]||keyLabel(settings.bindings[key]);
    keycap.title=keyLabel(settings.bindings[key]);
    const icon=document.createElement('img');icon.alt='';icon.width=48;icon.height=48;
    icon.src=skillIconURL(spec||{slot:key,pattern:'empty'},hunter);
    const copy=document.createElement('span');copy.className='loadout-copy';
    const label=document.createElement('small');label.textContent=roles[key]+(spec?.evolved?' · 진화':'');
    const name=document.createElement('strong');name.textContent=spec?.name||'미장착';
    const state=document.createElement('span');state.className='loadout-level';
    state.textContent=available?'Lv.'+level:spec?'습득 필요':'편성하기';
    copy.append(label,name);button.append(keycap,icon,copy,state);
    button.setAttribute('aria-label',keyLabel(settings.bindings[key])+' · '+roles[key]+' · '+(spec?.name||'미장착')+' · '+state.textContent+' · 스킬 편성 열기');
    return button;
  }));
}
function updateHeadquarters(p){
  const pending=p.pendingTraining.length,badge=$('readyRewards'),tasks=$('headquartersTasks');
  badge.hidden=!pending;
  badge.textContent='미선택 성장 보상 · '+pending+'개';
  const model=hubModel(p),links=[];
  if(model.status.nextTrial?.ready)links.push(['promotion',hunter==='jinwoo'?'전직 시험 가능':'숙련 시험 가능']);
  if(p.talentPoints)links.push(['talents','특성 '+p.talentPoints+'점 사용 가능']);
  const extra=Object.keys(p.skillLevels).filter(id=>['q','w','e','r'].includes(SKILL_BY_ID[id]?.slot)&&!Object.values(p.loadout).includes(id));
  if(extra.length)links.push(['skills','교체 가능한 액티브 '+extra.length+'개']);
  const quests=model.sections.quests.filter(card=>card.actions?.some(a=>a.action==='quest'&&!a.disabled));
  if(quests.length)links.push(['quests','받을 퀘스트 보상 '+quests.length+'개']);
  tasks.hidden=!links.length;
  tasks.innerHTML=links.map(([tab,title])=>'<button data-hub="'+tab+'">'+html(title)+'</button>').join('');
}
function restoreHomeFocus(id='launch'){
  if(!$('mainMenu').hidden&&!document.querySelector('dialog[open]'))$(id)?.focus({preventScroll:true});
}
function homeRewards(onReturn){
  const done=()=>{
    goHome(false);
    if(onReturn)onReturn();else restoreHomeFocus(profile().pendingTraining.length?'readyRewards':'launch');
  };
  releaseScreenKeys();
  openGrowthRewards(profile(),{onSave:store,onComplete:done,onBack:done,continueLabel:'본부로'});
}
// Every route that launches a new run passes here, including retries and repeated gates.
function requestStart({retry=false,nextChapter=null}={}){
  const advance=()=>{
    if(nextChapter!==null)selected={...selected,mode:'story',chapter:nextChapter};
    start(retry);
  };
  const p=profile();
  if(!p.pendingTraining.length){advance();return;}
  const label=nextChapter!==null?'다음 챕터':retry?'재도전':'출격';
  const back=()=>{
    if(run){overlayKey='';display();}else{goHome(false);restoreHomeFocus();}
  };
  releaseScreenKeys();
  openGrowthRewards(p,{onSave:store,onComplete:advance,onDefer:advance,onBack:back,
    continueLabel:label,deferLabel:'보상 보류하고 '+label});
}
function resultRewards(){
  if(!run?.result)return;
  if(run.result.nextChapter){requestStart({nextChapter:run.result.nextChapter});return;}
  const home=()=>{goHome();restoreHomeFocus();};
  openGrowthRewards(profile(),{onSave:store,onComplete:home,onBack:()=>{overlayKey='';display();},continueLabel:'본부로'});
}
function hub(tab){
  const readOnly=!!run;
  if(run?.status==='running')act('pause');
  openHub(tab,{hunter,profile:profile(),settings,mode:selected.mode,difficulty:selected.difficulty,readOnly,
    chapter:selected.chapter,floor:selected.floor,onSettings:changeSettings,onRewards:homeRewards,onCommand:(cmd,args)=>{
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
    case 'reinforcement':case 'exploration':case 'stage':if(ev.text)notify(ev.text);break;
    case 'extract':notify('그림자 추출 성공 · 이그리트');break;
    case 'skillBlocked':notify(ev.reason);break;
    case 'upgrade':if(ev.title)notify(ev.title+' 획득');break;
  }
}
function start(retry=false){
  releaseScreenKeys();
  if(dirty)store();
  clearInput();for(const k of Object.keys(controls))controls[k]=0;
  const seed=retry&&run?run.seed:crypto.getRandomValues(new Uint32Array(1))[0];
  const p=profile(),build=battleProfile(p);
  entrySkills=new Set(SKILLS.filter(s=>canLearnSkill(s,p)).map(s=>s.id));
  trialReadyAtStart=hubModel(p).status.nextTrial.ready;
  runId=beginExpedition(p,{...selected,gateId:selected.mode});
  store();settled=null;overlayKey='';
  run=new AdventureRun({...selected,hunter,seed,profile:build,difficultyId:selected.difficulty,onEvent:event});
  run.setAimMode(settings.aim);run.setReducedMotion(settings.reducedMotion);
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
  if(run.status==='running')run.setMoveDirection(Number(held.has('right'))-Number(held.has('left'))+stick.x,Number(held.has('down'))-Number(held.has('up'))+stick.y);
  if(!run.action(name))return;
  if(name==='pause'){clearInput();audio.scene('pause');if(dirty)store();}
  if(name==='resume'){lastFrame=performance.now();audio.unlock();audio.scene(run.enemies.some(e=>e.boss)?'boss':'battle');$('battleCanvas').focus({preventScroll:true});}
  display();
}
function rewardAction(action,index,equipDecision=null){
  if(run?.status!=='choosing')return;
  const offer=run.choices[index],slot=SKILL_BY_ID[offer?.id]?.slot;
  const manual=action==='choose'&&['q','w','e','r'].includes(slot);
  if(manual&&!run.levels[offer.id]&&equipDecision===null){
    const current=run.slotInfo(slot);
    releaseScreenKeys();
    openSkillEquipChoice({name:offer.title,slot,currentName:current.name,
      onChoose:equip=>rewardAction('choose',index,equip),
      onBack:()=>document.querySelector('[data-choose="'+index+'"]')?.focus()});
    return;
  }
  const earnedLevel=run.player.level;
  const consumed=action==='choose'&&run.choices[index]?.fallback;
  const changed=action==='choose'?run.choose(index):action==='banish'?run.banish(index):action==='reroll'?run.reroll():run.skip();
  if(changed===false)return;
  if(manual&&equipDecision===true){
    if(selected.mode==='story'){
      const equipment=applyCommand(profile(),'equipSkill',{id:offer.id});
      if(equipment.ok)run.equipReward(offer.id);
      store();
    }else run.equipReward(offer.id);
  }
  if(selected.mode==='story'){
    if(consumed){applyCommand(profile(),'consumeBattleTraining',{runId,earnedLevel});store();}
    else if((action==='banish'||action==='reroll')&&rememberTrainingChoices(profile(),runId,earnedLevel,run.choices))store();
  }
  overlayKey='';display();if(run.status==='running')$('battleCanvas').focus({preventScroll:true});
}
function button(id,label,primary=false){return '<button id="'+id+'"'+(primary?' class="primary"':'')+'>'+html(label)+'</button>';}
let hudAt=0,entrySkills=new Set(),trialReadyAtStart=false;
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
    $('goalNow').textContent=objective+' · '+Math.min(Math.floor(g.progress||0),Math.ceil(g.target))+'/'+Math.ceil(g.target)+unit+(g.subgoal?' · '+g.subgoal+(g.subgoalKey?' ['+keyLabel(settings.bindings[g.subgoalKey])+']':'')+' '+(g.secondaryProgress||0)+'/1':'');
    $('hpBar').style.width=100*player.hp/player.maxHp+'%';$('resourceBar').style.width=100*player.resource/player.maxResource+'%';
    $('hpLabel').textContent='HP '+Math.ceil(player.hp)+' / '+Math.ceil(player.maxHp);
    $('skillLabel').textContent=player.resourceName+' '+Math.floor(player.resource)+' / '+Math.floor(player.maxResource);
  }
  if(key===overlayKey)return;
  releaseScreenKeys();overlayKey=key;layer.hidden=status==='running';$('pauseBtn').disabled=status!=='running';
  if(layer.hidden){layer.replaceChildren();return;}
  clearInput();let title='',copy='',actions='',label='';
  if(status==='paused'){
    title='일시정지';copy='전투 시간과 스킬 재사용 시간이 멈췄습니다.';label='PAUSED';
    actions=button('resumeBtn','전투 재개',true)+button('battleStats','능력치·스킬 정보')+button('retryBtn','재시작')+button('lobbyBtn','본부로');
    if(run.mode==='endless'&&run.time>=60)actions+=button('withdrawBtn','보상 정산 후 귀환');
  }else if(status==='choosing'){
    title='강화 선택';label='LEVEL '+player.level;copy=selected.mode==='story'?'선택한 스킬은 다음 스토리 작전에도 유지됩니다.':'이번 게이트에서 사용할 강화를 고르세요.';
    const view={...profile(),level:player.level,skillLevels:run.levels,evolved:[...run.evolutions],loadout:run.loadout};
    actions=run.choices.map((c,i)=>{
      const d=c.fallback?null:describeReward(view,c.id,c.level,c.evolved);
      return '<button class="choice-btn" data-choose="'+i+'"><span class="choice-meta">'+html(d?[d.kind,d.slot,d.loadout].filter(Boolean).join(' · '):'이번 전투 보급')+'</span><b>'+(i+1)+'. '+html(c.title)+'</b><small>'+html(d?.effect||c.text)+'</small>'+(d?'<small>'+html(d.delta)+'</small><small>'+html(d.detail)+'</small>':'')+'</button>';
    }).join('');
    if(run.rerollsLeft>0)actions+=button('rerollBtn','다시 뽑기 · '+run.rerollsLeft);
    if(run.banishesLeft>0)actions+=run.choices.map((c,i)=>'<button class="reward-extra" data-banish="'+i+'">'+html(c.title)+' 제외</button>').join('');
    actions+=button('skipBtn',selected.mode==='story'?'Esc · 보상 보류하고 전투 재개':'Esc · 이번 임시 강화 넘기기');
  }else if(run.result){
    const res=run.result;
    if(!settled){settled=finishExpedition(profile(),runId,res);store();audio.scene('pause');if(settled.trial)audio.play('promotion');for(const item of settled.loot||[])audio.play(GEAR[item.id]?.grade===3?'legendary':'loot');}
    label=res.won?'OPERATION CLEAR':'MISSION FAILED';title=res.won?'작전 성공 · '+res.rank:'작전 실패';
    const p=profile(),initial=p.activeRun?.entryLevel??p.level,lines=[];
    lines.push(html(res.reason)+' · '+time(res.time)+' · 처치 '+res.kills+' · 받은 피해 '+res.damageTaken);
    if(res.rankExplanation)lines.push('<span class="judgment">'+html(res.rankExplanation)+'</span>');
    if(res.feedback)lines.push(html(res.feedback));
    lines.push('<span class="payout">'+(hunter==='jinwoo'?'시스템':'숙련')+' Lv.'+initial+' → '+p.level+' · 정산 XP +'+settled.xp+' · 골드 +'+settled.gold+(settled.materials?' · 재료 +'+settled.materials:'')+'</span>');
    if(settled.bonusXp)lines.push('첫 클리어 성장 보너스 '+settled.bonusXp+' XP 포함');
    if(res.exploration?.state==='claimed')lines.push('선택 도전 완료');
    if(settled.loot.length)lines.push('획득 장비 · '+settled.loot.map(item=>html(GEAR[item.id]?.name||item.id)).join(', '));
    if(settled.trial)lines.push(hunter==='jinwoo'?'전직 완료 · 본부에서 새 능력을 확인하세요.':'숙련 시험 완료 · 다음 단계의 전투 기술이 열렸습니다.');
    if(settled.masteryReward)lines.push(html(settled.masteryReward));
    if(settled.first&&res.nextChapter)lines.push('다음 작전 개방 · '+html(CHAPTERS[hunter][res.nextChapter-1].title));
    const newSkills=SKILLS.filter(s=>!entrySkills.has(s.id)&&canLearnSkill(s,p));
    if(newSkills.length)lines.push('새로 배울 수 있는 기술 · '+newSkills.slice(0,3).map(s=>html(s.name)).join(', ')+(newSkills.length>3?' 외 '+(newSkills.length-3)+'개':''));
    if(!trialReadyAtStart&&hubModel(p).status.nextTrial.ready)lines.push(hunter==='jinwoo'?'전직 시험에 도전할 수 있습니다.':'숙련 시험에 도전할 수 있습니다.');
    if(p.pendingTraining.length)lines.push('미선택 성장 보상 '+p.pendingTraining.length+'개 · 선택한 강화는 다음 작전부터 적용됩니다.');
    copy=lines.map(line=>'<div>'+line+'</div>').join('');
    if(res.won&&res.unlocks?.shadows?.length) {
      copy+='<br>'+ (profile().jobChange?'군단 합류 · ':'전직 후 편성 · ')+res.unlocks.shadows.map(id=>html(artNames.get('shadows/'+id)||id)).join(', ');
      if(settled.first&&hunter==='jinwoo'&&selected.chapter===4){
        const closing=CHAPTERS.jinwoo[3];
        copy+='<br><img class="shadow-reveal" src="./art/story/arise_igris.webp" alt="전직 퀘스트에서 일어선 이그리트"><br>'+html(closing.resultDialogue[0].text)+'<br>'+(profile().jobChange?'본부에서 이그리트와 군단 지휘를 편성한 뒤 ['+html(keyLabel(settings.bindings.e))+']로 소환하세요.':'본부의 전직 시험을 완료하면 그림자 편성과 지휘가 열립니다.');
      }
    }
    if(p.pendingTraining.length)actions+=button(res.nextChapter?'nextBtn':'postRewards','성장 보상 선택 · '+p.pendingTraining.length+'개',true);
    else if(res.won&&selected.mode==='story'&&res.nextChapter)actions+=button('nextBtn','다음 챕터',true);
    if(res.nextChapter&&p.pendingTraining.length)actions+=button('deferNextBtn','보상 보류하고 다음 챕터');
    if(res.won&&selected.mode==='story')actions+=button('resultJournal','작전 기록');
    actions+=button('retryBtn','같은 작전 재도전')+button('lobbyBtn','본부로');
  }
  layer.innerHTML='<div class="overlay-card overlay-'+status+'" role="dialog" aria-modal="true" aria-labelledby="battleDialogTitle"><span class="eyebrow">'+label+'</span><h2 id="battleDialogTitle">'+title+'</h2><div class="result-lines">'+copy+'</div><div class="overlay-actions">'+actions+'</div></div>';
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
    case 'readyRewards':homeRewards();break;case 'postRewards':resultRewards();break;case 'launch':requestStart();break;case 'resumeBtn':act('resume');break;case 'pauseBtn':act('pause');break;
    case 'retryBtn':requestStart({retry:true});break;case 'lobbyBtn':goHome();restoreHomeFocus();break;
    case 'withdrawBtn':act('resume');act('withdraw');break;
    case 'nextBtn':if(run?.result?.nextChapter)requestStart({nextChapter:run.result.nextChapter});break;
    case 'deferNextBtn':if(run?.result?.nextChapter){selected.chapter=run.result.nextChapter;start();}break;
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
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(run.status!=='running'&&e.code==='Escape'&&!e.repeat){
    e.preventDefault();
    if(run.status==='paused')act('resume');
    else if(run.status==='choosing')rewardAction('skip');
    else if(run.result){goHome();restoreHomeFocus();}
    return;
  }
  if(run.status==='choosing'&&/^Digit[123]$/.test(e.code)){e.preventDefault();if(!e.repeat)rewardAction('choose',+e.code.slice(-1)-1);return;}
  if(!a)return;
  if(run.status!=='running'&&!(run.status==='paused'&&a==='pause'))return;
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
window.gameStatus=()=>run?structuredClone({status:run.status,mode:run.mode,difficultyId:run.difficultyId,hunter,chapter:run.chapter,time:run.time,player:run.player,enemies:run.enemies,telegraphs:run.telegraphs,objective:run.objective,skillSlots:run.skillSlots,shadows:run.shadows,controls,kills:run.kills}):{status:'lobby',hunter,...selected,controls:{...controls}};
installMenuKeyboard(()=>!run?document.body:run.status==='running'?null:$('overlay'));
mountBattleUI({onAction:act,onStats:()=>hub('status')});refreshSettings();goHome();
document.querySelector('[data-hunter="'+hunter+'"]')?.focus({preventScroll:true});
requestAnimationFrame(frame);
