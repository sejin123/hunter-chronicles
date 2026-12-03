import { HUNTERS, CHAPTERS, FREE_GATE, ART } from './data.js';
import { Run } from './engine.js';
import { Renderer } from './renderer.js';
import { GameAudio } from './audio.js';
import { openPanel } from './library.js';
import { openStoryJournal } from './story-journal.js';

const $ = id => document.getElementById(id);
const ids = Object.keys(HUNTERS);
const keys = {save:'gatechronicles.save.v1', settings:'gatechronicles.settings.v1'};
const icon = muted => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>'+(muted?'<path d="m16 9 5 6m0-6-5 6"/>':'<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>')+'</svg>';
const english = {jinwoo:'SUNG JINWOO',haein:'CHA HAE-IN',jongin:'CHOI JONG-IN',yoonho:'BAEK YOONHO'};
const tags = {jinwoo:['암살','그림자 군단'],haein:['검술','연속 타격'],jongin:['화염 마법','광역 공격'],yoonho:['근접 격투','야수화']};
const fmtTime = sec => String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec%60)).padStart(2,'0');
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function write(key,data){try{localStorage.setItem(key,JSON.stringify(data))}catch{$('saveNote').textContent='브라우저 저장 공간을 사용할 수 없습니다.'}}
const bounded=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max?x:0;
function loadSave(raw){
 const profiles={};for(const h of ids){
 const p=raw?.version===1?raw?.profiles?.[h]:null;
 const cleared=bounded(p?.cleared,CHAPTERS[h].length);
 const unlockedItems=CHAPTERS[h].slice(0,cleared).flatMap(c=>c.unlock?.items||[]);
 const shadowSet=new Set(ART.filter(a=>a.category==='shadows').map(a=>a.id));
 profiles[h]={cleared,items:[...new Set(unlockedItems)],shadows:Array.isArray(p?.shadows)?[...new Set(p.shadows.filter(id=>h==='jinwoo'&&shadowSet.has(id)))]:[],
 level:1+cleared,jobChange:h==='jinwoo'&&cleared>=4,points:bounded(p?.points,50),
 stats:{attack:bounded(p?.stats?.attack,100),vitality:bounded(p?.stats?.vitality,140)},best:bounded(p?.best,1000000),equipped:typeof p?.equipped==='string'?p.equipped:''};
 }return {version:1,profiles,lastHunter:ids.includes(raw?.lastHunter)?raw.lastHunter:'jinwoo'};
}
let save=loadSave(read(keys.save)), hunter=save.lastHunter, chapter;
const rawSettings=read(keys.settings)||{};
const settings={muted:rawSettings.muted===true,reducedMotion:typeof rawSettings.reducedMotion==='boolean'?rawSettings.reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};
const audio=new GameAudio();const renderer=new Renderer($('battleCanvas'));
let run=null,savedRun=null,runProfile=null,overlayKey='',lastFrame=0,toastTimer=0;
let stick={x:0,y:0};const held=new Set(),controls={dodge:0,skill:0,interact:0,movement:0};
const stage=()=>chapter?CHAPTERS[hunter][chapter-1]:FREE_GATE;
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function refreshSettings(){
 audio.setMuted(settings.muted);document.body.classList.toggle('no-motion',settings.reducedMotion);
 $('quickSound').innerHTML=icon(settings.muted);$('quickSound').setAttribute('aria-pressed',String(settings.muted));
 $('quickSound').title=settings.muted?'사운드 켜기':'사운드 끄기';
}
function setSetting(k,v){if(k in settings){settings[k]=!!v;write(keys.settings,settings);refreshSettings()}}
function roster(){
 $('roster').innerHTML=ids.map(h=>'<button class="roster-card" data-hunter="'+h+'" aria-pressed="'+(h===hunter)+'"><span class="thumb" style="background-image:url(./art/portraits/'+h+'.webp)"></span><b>'+HUNTERS[h].name+'</b><small>'+HUNTERS[h].title+'</small></button>').join('');
}
function showBase(chooseNext=true){
 if(chooseNext)chapter=Math.min(save.profiles[hunter].cleared+1,CHAPTERS[hunter].length);
 const info=HUNTERS[hunter], mission=stage(), p=save.profiles[hunter];
 $('mainMenu').hidden=false;$('battle').hidden=true;document.body.classList.remove('playing');
 document.documentElement.style.setProperty('--accent',info.color);
 $('featured').style.setProperty('--portrait','url("./art/portraits/'+hunter+'.webp")');
 $('rank').textContent=hunter==='jinwoo'?(p.jobChange?'SHADOW MONARCH':'PLAYER'):'S-RANK';
 $('hunterName').textContent=info.name;$('hunterEnglish').textContent=english[hunter];
 $('hunterTags').innerHTML=tags[hunter].map(v=>'<span class="tags">'+v+'</span>').join('');
 $('hunterDesc').textContent=info.blurb;
 $('briefMap').style.backgroundImage='linear-gradient(0deg,#10101d99,transparent),url("./art/maps/'+mission.map+'.webp")';
 $('storyBtn').hidden=!chapter;
 $('chIndex').textContent=chapter?'CHAPTER '+String(chapter).padStart(2,'0'):'FREE OPERATION';
 $('stageTitle').textContent=mission.title;$('objectiveText').textContent=mission.objective;
 $('progressText').textContent=p.cleared+' / '+CHAPTERS[hunter].length;$('progressFill').style.width=(100*p.cleared/CHAPTERS[hunter].length)+'%';
 roster();audio.scene('lobby');renderLoadout();
}
function renderLoadout(){
 const p=save.profiles[hunter], el=$('loadout');
 el.replaceChildren();el.hidden=hunter!=='jinwoo'||(!p.points&&!p.shadows.length);
 if(el.hidden)return;
 if(p.points){const label=document.createElement('strong');label.textContent='능력치 포인트 '+p.points;el.append(label);
 for(const [id,title] of [['attack','공격 +2'],['vitality','체력 +5']]){
 const b=document.createElement('button');b.textContent=title;b.onclick=()=>{if(!p.points)return;p.points--;p.stats[id]+=id==='attack'?2:5;write(keys.save,save);renderLoadout()};el.append(b)}}
 if(p.shadows.length){const sel=document.createElement('select');sel.setAttribute('aria-label','지휘할 그림자');for(const id of p.shadows){const op=document.createElement('option');op.value=id;op.textContent='지휘 · '+(ART.find(a=>a.category==='shadows'&&a.id===id)?.label||id);sel.append(op)}sel.value=p.shadows.includes(p.equipped)?p.equipped:p.shadows[0];sel.onchange=()=>{p.equipped=sel.value;write(keys.save,save)};el.append(sel)}
}
function clearInput(){held.clear();stick={x:0,y:0};$('stick').firstElementChild.style.transform=''}
function toast(text){$('toast').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('toast').textContent=''},2300)}
function onEvent(event){
 audio.play(event);
 if(event.type==='boss')audio.scene('boss');
 if(event.type==='extract')toast('그림자 추출 성공 · 이그리트');
 if(event.type==='upgrade')toast(event.title+' 획득');
 if(event.type==='stage'&&event.text)toast(event.text);
}
function start(retry=false){
 clearInput();Object.keys(controls).forEach(k=>controls[k]=0);
 const seed=retry&&run?run.seed:crypto.getRandomValues(new Uint32Array(1))[0];
 if(!retry||!runProfile)runProfile=structuredClone(save.profiles[hunter]);
 run=new Run({hunter,chapter,seed,profile:structuredClone(runProfile),onEvent});
 savedRun=null;overlayKey='';lastFrame=performance.now();
 $('mainMenu').hidden=true;$('battle').hidden=false;document.body.classList.add('playing');
 $('missionType').textContent=chapter?'STORY CHAPTER '+String(chapter).padStart(2,'0'):'FREE OPERATION';
 $('battleTitle').textContent=stage().title;$('hudName').textContent=HUNTERS[hunter].name;
 audio.unlock();audio.scene('battle');$('battleCanvas').focus({preventScroll:true});window.scrollTo(0,0);
 toast(run.objective.text);syncHUD();
}
function leave(){clearInput();run=null;runProfile=null;overlayKey='';$('overlay').hidden=true;showBase()}
function changeState(action){
 if(!run)return;
 if(['skill','dodge','interact'].includes(action)&&run.status==='running')controls[action]++;
 const ok=run.action(action);if(ok){
 if(action==='pause'){clearInput();audio.scene('pause')}else if(action==='resume'){lastFrame=performance.now();audio.unlock();audio.scene(run.enemies.some(e=>e.boss)?'boss':'battle');$('battleCanvas').focus({preventScroll:true})}
 syncHUD()}
}
function persistResult(){
 if(savedRun===run)return;
 savedRun=run;
 const p=save.profiles[hunter],res=run.result;
 if(res.won){
 p.best=Math.max(p.best,Math.round(run.player.score||res.kills));
 if(chapter&&chapter===p.cleared+1){p.cleared=chapter;p.level=chapter+1;
 p.items=[...new Set([...p.items,...(res.unlocks.items||[])])];
 if(hunter==='jinwoo'){p.points+=1;p.shadows=[...new Set([...p.shadows,...res.shadows])];p.jobChange=chapter>=4;}
 else{p.stats.attack+=1;p.stats.vitality+=2;}}
 write(keys.save,save)}
}
function syncHUD(){
 if(!run)return;
 const p=run.player,g=run.objective,status=run.status;
 $('clock').textContent=fmtTime(run.time);$('goalNow').textContent=g.text+' · '+Math.min(Math.floor(g.progress||0),Math.ceil(g.target))+'/'+Math.ceil(g.target);
 if(hunter==='jongin'&&g.subgoal)$('goalNow').textContent+=' · '+g.subgoal+' '+g.secondaryProgress+'/1';
 $('hpBar').style.width=100*p.hp/p.maxHp+'%';$('resourceBar').style.width=100*p.resource/p.maxResource+'%';
 $('hpLabel').textContent='HP '+Math.ceil(p.hp)+' / '+p.maxHp+'　Lv.'+p.level;
 const skillState=p.skillReady?'준비':hunter==='jongin'&&p.resource>=p.skillCost?'재사용 대기':p.resourceName+' 충전';
 const mana=hunter==='jongin'?' · 마력 '+Math.floor(p.resource)+' / '+p.maxResource:'';
 $('skillLabel').textContent=(run.jobChanged?'그림자 지휘':HUNTERS[hunter].skill)+' · '+skillState+mana;
 $('stateLabel').textContent=({running:'전투 중',paused:'일시정지',choosing:'강화 선택',won:'작전 성공',lost:'작전 실패'})[status];
 const key=status+(status==='choosing'?p.level:'');if(key===overlayKey)return;overlayKey=key;
 const layer=$('overlay');layer.hidden=status==='running';$('pauseBtn').disabled=status!=='running';
 if(layer.hidden){layer.replaceChildren();return}
 clearInput();let title='',copy='',actions='',label='';
 if(status==='paused'){label='PAUSED';title='일시정지';copy='같은 위치에서 전투를 이어갑니다.';actions='<button class="primary" id="resumeBtn">전투 재개</button><button id="retryBtn">재시작</button><button id="lobbyBtn">본부로</button>'}
 if(status==='choosing'){label='LEVEL '+p.level;title='전투 강화 선택';copy='이번 출격에 적용할 강화 하나를 고르세요.';actions=run.choices.map((c,i)=>'<button class="choice-btn" data-choose="'+i+'"><b>'+(i+1)+'. '+escapeHTML(c.title)+'</b><small>'+escapeHTML(c.text)+'</small></button>').join('')}
 if(status==='won'||status==='lost'){
 persistResult();audio.scene('pause');const res=run.result;label=res.won?'OPERATION CLEAR':'MISSION FAILED';title=res.won?'작전 성공 · '+res.rank:'작전 실패';
 copy=escapeHTML(res.reason)+' · '+fmtTime(res.time)+' · 처치 '+res.kills+' · 받은 피해 '+res.damageTaken;
 if(res.won&&res.unlocks?.shadows?.length)copy+='<br>군단 합류 · '+res.unlocks.shadows.map(id=>escapeHTML(ART.find(a=>a.category==='shadows'&&a.id===id)?.label||id)).join(', ');
 if(res.won&&res.unlocks.items?.length)copy+='<br>획득 · '+res.unlocks.items.map(id=>escapeHTML(ART.find(a=>a.category==='items'&&a.id===id)?.label||id)).join(', ');
 if(res.won&&chapter===CHAPTERS[hunter].length)copy+='<br>'+HUNTERS[hunter].name+'의 이야기를 완주했습니다.';
 actions=(res.won&&res.nextChapter?'<button class="primary" id="nextBtn">다음 챕터</button>':'')+(res.won&&chapter?'<button id="resultJournal">작전 기록</button>':'')+'<button id="retryBtn">같은 작전 재도전</button><button id="lobbyBtn">본부로</button>';
 }
 layer.innerHTML='<div class="overlay-card"><span class="eyebrow">'+label+'</span><h2>'+title+'</h2><p>'+copy+'</p><div class="overlay-actions">'+actions+'</div></div>';
}
function frame(now){if(run){const dx=Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'));
const dy=Number(held.has('KeyS')||held.has('ArrowDown'))-Number(held.has('KeyW')||held.has('ArrowUp'));
run.step(Math.min((now-lastFrame)/1000,.10),{x:dx+stick.x,y:dy+stick.y});renderer.draw(run,{reducedMotion:settings.reducedMotion});syncHUD()}
lastFrame=now;requestAnimationFrame(frame)}
function panel(kind){
 if(run&&run.status==='running')changeState('pause');
 openPanel(kind,{hunter,save,settings,onChapter:n=>{if(run)leave();chapter=n;showBase(false)},onSetting:setSetting,onReset:()=>{save=loadSave(null);hunter=ids[0];write(keys.save,save);leave()}});
}
document.addEventListener('click',event=>{
 const b=event.target.closest('button');if(!b)return;
 if(b.id==='storyBtn'||b.id==='resultJournal'){openStoryJournal(hunter,chapter,{clear:save.profiles[hunter].cleared>=chapter,result:run?.result||undefined});return}
 if(b.dataset.panel){panel(b.dataset.panel);return}
 if(b.dataset.hunter){audio.unlock();audio.play('select');hunter=b.dataset.hunter;save.lastHunter=hunter;write(keys.save,save);showBase();return}
 if(b.dataset.choose!=null&&run){if(run.choose(Number(b.dataset.choose))){syncHUD();$('battleCanvas').focus()}return}
 if(b.dataset.action){changeState(b.dataset.action);return}
 switch(b.id){case 'launch':start();break;case 'quickSound':audio.unlock();setSetting('muted',!settings.muted);break;case 'pauseBtn':changeState('pause');break;case 'resumeBtn':changeState('resume');break;case 'retryBtn':start(true);break;case 'nextBtn':chapter=run.result.nextChapter;start();break;case 'lobbyBtn':leave();break;case 'baseTab':if(!run)showBase(false);break}
});
const movement=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
window.addEventListener('keydown',e=>{if(!run||document.querySelector('dialog[open]'))return;
 const code=e.code;if(!movement.includes(code)&&!['Space','KeyE','KeyF','Escape','KeyP','Digit1','Digit2','Digit3'].includes(code))return;
 if(code==='Space'&&e.target.tagName==='BUTTON'&&run.status!=='running')return;
 e.preventDefault();if(e.repeat)return;
 if(movement.includes(code)&&run.status==='running'){if(!held.has(code))controls.movement++;held.add(code);return}
 if(code==='Escape'||code==='KeyP'){if(run.status==='running')changeState('pause');else if(run.status==='paused')changeState('resume');return}
 if(run.status==='choosing'&&/^Digit[123]$/.test(code)){run.choose(+code.slice(-1)-1);syncHUD();return}
 const action={Space:'dodge',KeyE:'skill',KeyF:'interact'}[code];if(action)changeState(action);
});window.addEventListener('keyup',e=>held.delete(e.code));
function focusLost(){clearInput();if(run?.status==='running')changeState('pause')}
window.addEventListener('blur',focusLost);document.addEventListener('visibilitychange',()=>{if(document.hidden)focusLost()});
const pad=$('stick');function updateStick(e){const box=pad.getBoundingClientRect(),x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2,mag=Math.max(1,Math.hypot(x,y)/20);stick={x:x/mag/20,y:y/mag/20};pad.firstElementChild.style.transform='translate('+x/mag+'px,'+y/mag+'px)'}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);updateStick(e)};pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))updateStick(e)};pad.onlostpointercapture=clearInput;
window.gameStatus=()=>run?structuredClone({status:run.status,hunter,chapter,time:run.time,player:run.player,enemies:run.enemies,telegraphs:run.telegraphs,objective:run.objective,controls,kills:run.kills}):{status:'lobby',hunter,chapter,controls:{...controls}};
refreshSettings();showBase();requestAnimationFrame(frame);
