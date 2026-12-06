import { skillArtButton } from './library.js';
import { ART, CHAPTERS, HUNTERS } from './data.js';
import { DIFFICULTIES, GATES, recommendedForChapter, buildEncounter } from './gates.js';
import { hubModel, slotsUnlocked } from './progression.js';
import { SLOTS, STAT_NAMES, SHADOWS, MASTERY } from './rpg-data.js';
import { SKILL_BY_ID, describeSkill, skillResourceCost } from './skills.js';
import { skillIconURL, HUNTER_VISUALS } from './skill-icons.js';

const PAGES = [
  ['status', '헌터 상태', '◈'], ['skills', '스킬 장착', '✦'],
  ['equipment', '장비 가방', '▱'], ['talents', '특성 트리', '⌘'],
  ['promotion', '전직 시험', '◇'], ['shadows', '그림자 군단', '♙'],
  ['quests', '퀘스트', '▤'], ['shop', '보급 상점', '▦'],
  ['gates', '게이트 선택', '⬡'], ['settings', '환경 설정', '⚙']
];
const ART_PATHS = new Set(ART.map(a => a.src));
const DEFAULT_BINDINGS = Object.freeze({
  up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight',
  q:'KeyQ', w:'KeyW', e:'KeyE', r:'KeyR', dodge:'Space', interact:'KeyF', potion:'KeyC', info:'Tab', pause:'Escape'
});
const ACTION_LABELS = {
  up:'위로 이동', down:'아래로 이동', left:'왼쪽 이동', right:'오른쪽 이동',
  q:'주력기', w:'광역기', e:'고유기', r:'궁극기', dodge:'회피', interact:'상호작용', potion:'포션', info:'전투 정보', pause:'일시정지'
};
const GROUP_TRANSLATIONS = {Q:'Q · 주력기',W:'W · 광역기',E:'E · 고유기',R:'R · 궁극기',AUTO:'자동 공격',PASSIVE:'패시브',...SLOTS};
const DIFFICULTY_LABELS = { EASY:'쉬움',NORMAL:'보통',HARD:'어려움',HELL:'지옥' };
const decimal = new Intl.NumberFormat('ko-KR', {maximumFractionDigits:1});
const percent = value => String(Math.round(Number(value) * 100))+'%';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}
function button(text, fn, cls) {
  const node = el('button', cls, text);
  node.type = 'button';
  node.addEventListener('click', fn);
  return node;
}
function option(value, label) {
  const node = el('option', '', label);
  node.value = String(value);
  return node;
}
function image(path, className='') {
  if (!ART_PATHS.has(path)) return null;
  const node = el('img', className);
  node.src = './' + path;
  node.alt = '';
  node.decoding = 'async';
  node.loading = 'lazy';
  return node;
}
function labelledField(label, input) {
  const field = el('label','hc-field');
  field.append(el('span','hc-field-name',label),input);
  return field;
}
function metric(label, value, className='') {
  const row = el('div','hc-metric '+className);
  row.append(el('dt','',label), el('dd','',value));
  return row;
}
function formatted(value) {
  return Number.isFinite(value) ? decimal.format(value) : '—';
}
function choices(items, current, choose, label) {
  const group = el('div','hc-choice-list');
  group.setAttribute('aria-label',label);
  group.setAttribute('role','group');
  for (const [id,title] of items) {
    const node=button(title,()=>choose(id),'hc-chip');
    node.dataset.focusKey = label + ':' + id;
    node.setAttribute('aria-pressed',String(id===current));
    group.append(node);
  }
  return group;
}
export function keyLabel(code) {
  const known = {Space:'Space',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Tab:'Tab',Escape:'Esc',Enter:'Enter',Backquote:'`'};
  return known[code] || String(code).replace(/^Key/,'').replace(/^Digit/,'').replace(/(Left|Right)$/,m=>m==='Left'?'(좌)':'(우)');
}
export { DEFAULT_BINDINGS };

export function missionKeys(text, bindings = DEFAULT_BINDINGS) {
  return String(text || '').replace(/\bF\b/g,keyLabel(bindings.interact || DEFAULT_BINDINGS.interact));
}

const SKILL_FILTERS = [
  ['available','사용·습득 가능'],['equipped','장착 중'],['reserve','미장착 보유'],['locked','잠긴 기술'],['all','전체 기술']
];
function skillStates(card) {
  return {equipped:card.equipped, reserve:card.owned&&!card.equipped, locked:!card.learnable, all:true,
    available:card.learnable&&(card.owned||card.affordable)};
}
// Draw the delivery geometry in world units; the white diamond marks the hunter.
function rangeDiagram(skill) {
  const canvas=el('canvas','hc-preview-board');
  canvas.width=240;canvas.height=132;canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  if(!ctx)return canvas;
  const self=skill.direction==='self';
  const ground=skill.direction==='ground'||skill.direction==='swap';
  const x=self?canvas.width/2:18,y=canvas.height/2;
  const halfHeight=skill.shape==='circle'?skill.radius:skill.shape==='cone'?skill.length*Math.sin(.9):skill.width/2;
  const reach=skill.shape==='circle'?(ground?skill.castRange:0)+skill.radius:skill.length;
  const scale=Math.min(.46,(canvas.width-x-5)/Math.max(1,reach),(y-4)/Math.max(1,halfHeight));
  const radius=Math.max(2,skill.radius*scale),length=Math.max(2,skill.length*scale);
  const center=ground?x+skill.castRange*scale:x,grid=50*scale;
  ctx.fillStyle='#111725';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.lineWidth=1;ctx.strokeStyle='#263047';
  for(let i=x%grid;i<canvas.width;i+=grid){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,canvas.height);ctx.stroke();}
  for(let j=y%grid;j<canvas.height;j+=grid){ctx.beginPath();ctx.moveTo(0,j);ctx.lineTo(canvas.width,j);ctx.stroke();}
  ctx.beginPath();ctx.fillStyle='#647caa66';ctx.strokeStyle='#b9cdf4';ctx.lineWidth=2;
  if(skill.shape==='strip')ctx.rect(x,y-skill.width*scale/2,length,skill.width*scale);
  else if(skill.shape==='cone'){ctx.moveTo(x,y);ctx.arc(x,y,length,-.9,.9);ctx.closePath();}
  else ctx.arc(center,y,radius,0,Math.PI*2);
  ctx.fill();ctx.stroke();
  if(center!==x){
    ctx.beginPath();ctx.setLineDash([4,4]);ctx.moveTo(x,y);ctx.lineTo(center,y);ctx.stroke();
    ctx.setLineDash([]);ctx.fillStyle='#c5deff';ctx.fillRect(center-2,y-2,4,4);
  }
  ctx.beginPath();ctx.moveTo(x,y-5);ctx.lineTo(x+5,y);ctx.lineTo(x,y+5);ctx.lineTo(x-5,y);ctx.closePath();
  ctx.fillStyle='white';ctx.fill();return canvas;
}
function skillPriority(card) {
  if(card.equipped)return 0;
  if(card.owned)return 1;
  if(card.affordable)return 2;
  return card.learnable?3:4;
}

export function openHub(tab, options) {
  const {hunter,profile} = options;
  const info = HUNTERS[hunter];
  if (!info || !profile) return;
  const runningOverlay = document.getElementById('hunterHub');
  if (runningOverlay?.open) runningOverlay.close();
  const opener = document.activeElement;
  const dialog=el('dialog','hunter-hub');
  dialog.id='hunterHub';
  dialog.dataset.hunter=hunter;
  dialog.style.setProperty('--hc-accent',HUNTER_VISUALS[hunter]?.accent||info.color);
  dialog.setAttribute('aria-labelledby','hubPageTitle');
  const shell=el('div','hc-shell'), rail=el('aside','hc-rail'), nav=el('div','hc-nav');
  const identity=el('div','hc-identity');
  const portrait=image('art/portraits/'+hunter+'.webp','hc-portrait');
  if (portrait) identity.append(portrait);
  const identityCopy=el('div','hc-identity-copy');
  const railJob=el('small','');
  identityCopy.append(railJob,el('strong','',info.name));
  identity.append(identityCopy);
  nav.setAttribute('role','navigation'); nav.setAttribute('aria-label','작전 본부 메뉴');
  rail.append(identity,nav);
  const desk=el('div','hc-desk'), head=el('header','hc-head'), heading=el('h2','');
  heading.id='hubPageTitle';
  heading.tabIndex=-1;
  const close=button('닫기',()=>dialog.close(),'hc-close');
  head.append(heading,close);
  const view=el('div','hc-view');
  const notice=el('div','hc-notice');
  notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
  desk.append(head,view,notice);
  shell.append(rail,desk);dialog.append(shell);document.body.append(dialog);

  const pages=PAGES.map(row=>row[0]==='promotion'&&hunter!=='jinwoo'?['promotion',MASTERY[hunter].trial,row[2]]:row);
  const available=pages.filter(([id])=>!(id==='shadows' && hunter!=='jinwoo') && (!options.readOnly || ['status','skills','equipment','talents','promotion','shadows','settings'].includes(id)));
  let page=available.some(([id])=>id===tab)?tab:'status';
  let settings={...options.settings};
  let capture=null;
  let mode = GATES.some(g=>g.id===options.mode)?options.mode:'story';
  let difficulty=DIFFICULTIES[options.difficulty]?options.difficulty:'NORMAL';
  let chapter=Math.min(Math.max(1,options.chapter||((profile.cleared||0)+1)),CHAPTERS[hunter].length);
  let floor=Number(options.floor)||1;
  let model;
  let groupFilter='';
  let skillFilter='available';
  let expandedSkill='';
  let equipOffer='';
  let gearOrder='grade';
  let lastStatusTimer=0;
  const selectPage=id=>{
    page=id;groupFilter='';expandedSkill='';equipOffer='';capture=null;notice.textContent='';
    render(false);
    nav.querySelector('[aria-current=page]')?.focus({preventScroll:true});
  };
  for (const [id,title,glyph] of available) {
    const navButton=button('',()=>selectPage(id),'hc-nav-btn');
    navButton.dataset.hubTab=id;
    const symbol=el('span','hc-symbol',glyph);
    symbol.setAttribute('aria-hidden','true');
    navButton.append(symbol,el('span','',title));
    nav.append(navButton);
  }
  function say(message) {
    clearTimeout(lastStatusTimer);
    notice.textContent=message;
    lastStatusTimer=setTimeout(()=>{notice.textContent=''},5500);
  }
  function settingsPatch(patch) {
    Object.assign(settings,patch);
    options.onSettings?.(patch);
  }
  function setGate(overrides={}) {
    const selection={mode,gateId:mode,difficulty,chapter:mode==='story'?chapter:0,floor,...overrides};
    if(selection.mode==='trial' && !selection.trialTier) selection.trialTier=Math.min(4,(profile.promotion?.tier||0)+1);
    dialog.close();
    options.onGate?.(selection);
  }
  function command(action) {
    if(options.readOnly || action.disabled)return;
    if(action.action==='startTrial') {
      setGate({mode:'trial',gateId:'trial',chapter:0,trialTier:action.args?.tier});
      return;
    }
    const id=action.args?.id;
    const offer=action.action==='trainSkill'&&!profile.skillLevels[id]&&['q','w','e','r'].includes(SKILL_BY_ID[id]?.slot);
    const result=options.onCommand?.(action.action,action.args||{});
    if(offer&&result?.ok)equipOffer=id;
    render(true);
    if(offer&&result?.ok)view.querySelector('[data-offer-equip]')?.focus();
    if(result?.message)say(result.message);
  }
  function render(preserve=false) {
    const lastFocus=preserve?document.activeElement:null;
    const token=lastFocus?.dataset?.focusKey;
    const oldScroll=preserve?view.scrollTop:0;
    dialog.dataset.bindingCapture=String(Boolean(capture));
    model=hubModel(profile);
    railJob.textContent=MASTERY[hunter].growth+' '+profile.level+' · '+model.status.job;
    heading.textContent=available.find(([id])=>id===page)?.[1];
    for(const item of nav.children) {
      if(item.dataset.hubTab===page)item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    }
    view.replaceChildren();
    if(!options.readOnly&&options.onRewards&&model.status.pendingTraining>0&&['status','skills','quests','gates'].includes(page))renderRewardLink();
    if(page==='skills'&&equipOffer)renderEquipOffer();
    if(page==='settings')renderSettings();
    else if(page==='gates')renderGates();
    else if(page==='status')renderStatus();
    else renderCards(page);
    view.scrollTop=oldScroll;
    if(token) {
      const candidate=[...view.querySelectorAll('[data-focus-key]')].find(el=>el.dataset.focusKey===token);
      (candidate && !candidate.disabled ? candidate : heading).focus({preventScroll:true});
    }
  }
  function renderRewardLink() {
    const callout=el('div','hc-outstanding');
    const count=model.status.pendingTraining;
    const text=el('div','');
    text.append(el('strong','','미선택 성장 보상 '+count+'개'),el('small','','레벨마다 한 가지를 선택해 영구 적용합니다.'));
    const claim=button('보상 선택',()=>options.onRewards(()=>{
      if(!dialog.open)return;
      render();
      const next=view.querySelector('[data-claim-rewards]') || nav.querySelector('[aria-current=page]');
      next?.focus();
    }),'hc-primary');
    claim.dataset.claimRewards='';claim.dataset.focusKey='pending-rewards';
    callout.append(text,claim);view.append(callout);
  }
  function renderEquipOffer() {
    const id=equipOffer,skill=SKILL_BY_ID[id];
    const current=profile.loadout[skill.slot];
    if(current===id){equipOffer='';return;}
    const name=describeSkill(id,1,false,profile).name;
    const previous=describeSkill(current,profile.skillLevels[current],profile.evolved.includes(current),profile)?.name||'빈 슬롯';
    const box=el('section','hc-outstanding');
    box.append(el('strong','',name+' 습득 · '+skill.slot.toUpperCase()+' 슬롯의 '+previous+' 교체'));
    const controls=el('div','hc-actions');
    const equip=button('지금 장착',()=>{equipOffer='';command({action:'equipSkill',args:{id}});nav.querySelector('[aria-current=page]')?.focus();},'hc-primary');
    equip.dataset.offerEquip='';
    controls.append(equip,button('보유만 하기',()=>{equipOffer='';render();nav.querySelector('[aria-current=page]')?.focus();},'hc-btn'));
    box.append(controls);view.append(box);
  }
  function renderStatus() {
    const s=model.status;
    const hero=el('div','hc-profile');
    const title=el('div','hc-profile-top');
    title.append(el('span','hc-job',s.job),el('strong','',MASTERY[hunter].growth+' '+s.level));
    const xp=el('progress','hc-progress');
    xp.max=Math.max(1,Number(s.nextXp)||1);xp.value=s.xp;
    xp.setAttribute('aria-label','다음 레벨까지 경험치');
    hero.append(title,xp,el('small','hc-secondary','경험치 '+formatted(s.xp)+' / '+formatted(s.nextXp)));
    const numbers=el('dl','hc-metrics');
    numbers.append(metric('전투력',formatted(s.power)),metric('보유 골드',formatted(s.gold)+' G'));
    if(hunter==='jinwoo')numbers.append(metric('능력치 포인트',formatted(s.points)));
    else numbers.append(metric('헌터 등급',MASTERY[hunter].rank));
    numbers.append(metric('특성 포인트',formatted(s.talentPoints)));
    hero.append(numbers);
    if(s.refundedGold)hero.append(el('small','hc-secondary','이전 저장의 전용 패시브 투자금 환급 누계 · '+formatted(s.refundedGold)+' G'));
    view.append(hero);
    if(!options.readOnly)renderNextActions();
    const stats=el('dl','hc-stat-list');
    for(const [id,value] of Object.entries(s.stats||{})) {
      if(!STAT_NAMES[id] || !Number.isFinite(value) || (id==='shadow'&&hunter!=='jinwoo'))continue;
      const suffix=['crit','haste','shadow','leech','burn','bleed','poison'].includes(id)?'%':'';
      stats.append(metric(STAT_NAMES[id],formatted(value)+suffix));
    }
    view.append(el('h3','hc-subhead','전투 능력치'),stats);
    const attrs=model.sections.stats;
    if(attrs?.length) {
      view.append(el('h3','hc-subhead','능력치 배분'));
      view.append(cardList(attrs));
    }
  }
  function renderNextActions() {
    const list=el('div','hc-choice-list');
    const next=Math.min(profile.cleared+1,CHAPTERS[hunter].length);
    const story=CHAPTERS[hunter][next-1];
    list.append(button((profile.cleared<CHAPTERS[hunter].length?'다음 작전':'캠페인 다시 도전')+' · '+next+'장 '+story.title,()=>{
      mode='story';chapter=next;selectPage('gates');
    },'hc-btn'));
    if(profile.talentPoints)list.append(button('특성 투자 · '+profile.talentPoints+'점',()=>selectPage('talents'),'hc-btn'));
    const quests=model.sections.quests.filter(c=>c.actions?.some(a=>a.action==='quest'&&!a.disabled)).length;
    if(quests)list.append(button('퀘스트 보상 · '+quests+'개',()=>selectPage('quests'),'hc-btn'));
    const reserve=model.sections.skills.filter(c=>SKILL_BY_ID[c.id]&&c.actions?.some(a=>a.action==='equipSkill'&&!a.disabled)).length;
    if(reserve)list.append(button('장착 가능한 보유 기술 · '+reserve+'개',()=>{skillFilter='reserve';selectPage('skills');},'hc-btn'));
    if(model.status.nextTrial?.ready)list.append(button((hunter==='jinwoo'?'전직':'숙련')+' 시험 가능',()=>selectPage('promotion'),'hc-btn'));
    view.append(el('h3','hc-subhead','출격 준비'),list);
  }
  function renderCards(section) {
    let cards=[...(model.sections[section]||[])];
    if(options.onRewards)cards=cards.filter(c=>c.id!=='unclaimed-training');
    if(section==='equipment') {
      const eq=el('dl','hc-equipped');
      for(const [slot,title] of Object.entries(SLOTS)){
        const uid=profile.equipment?.[slot]??profile.gear?.[slot];
        const cur=cards.find(c=>c.id===uid||c.uid===uid);
        eq.append(metric(title,cur?.title||'빈 슬롯'));
      }
      view.append(eq);
    }
    if(section==='skills') {
      const rack=el('div','hc-skill-rack');
      for(const key of ['q','w','e','r']) {
        const slot=el('div','hc-slot');
        slot.dataset.slot=key;
        const entry=cards.find(c=>c.id===profile.loadout?.[key]);
        const skillId=profile.loadout?.[key];
        const spec=describeSkill(skillId,profile.skillLevels[skillId]||1,profile.evolved.includes(skillId),profile);
        const icon=el('img','hc-slot-art');icon.alt='';
        icon.src=skillIconURL(spec||{slot:key,pattern:'empty'},hunter);
        const binding=keyLabel(settings.bindings?.[key]||DEFAULT_BINDINGS[key]);
        slot.append(icon,el('kbd','',binding===key.toUpperCase()?binding:key.toUpperCase()+' 슬롯 · '+binding+' 키'),el('span','',entry?.title||'미장착'));
        rack.append(slot);
      }
      view.append(rack);
      const aux=el('dl','hc-aux-rack');
      for(const [slot,label] of [['auto','자동 공격'],['passive','패시브']]) {
        const active=profile.loadout?.[slot]||[];
        const names=active.map(id=>cards.find(c=>c.id===id)?.title||id);
        aux.append(metric(label+' '+active.length+'/'+slotsUnlocked(profile),names.join(' · ')||'빈 슬롯'));
      }
      view.append(aux);
      const skillCards=cards.filter(c=>SKILL_BY_ID[c.id]);
      const ownsFilter=el('select','');
      ownsFilter.dataset.focusKey='skill-ownership';
      for(const [id,label] of SKILL_FILTERS){
        const count=skillCards.filter(c=>skillStates(c)[id]).length;
        ownsFilter.append(option(id,label+' · '+count));
      }
      ownsFilter.value=skillFilter;
      ownsFilter.onchange=()=>{skillFilter=ownsFilter.value;groupFilter='';expandedSkill='';render(true);};
      view.append(labelledField('기술 목록',ownsFilter));
      cards=cards.filter(card=>!SKILL_BY_ID[card.id]||skillStates(card)[skillFilter]);
      cards.sort((a,b)=>(SKILL_BY_ID[a.id]?skillPriority(a):-1)-(SKILL_BY_ID[b.id]?skillPriority(b):-1));
    }
    if(section==='shop'||section==='equipment'||section==='shadows'){
      view.append(el('p','hc-wallet','보유 골드 '+formatted(model.status.gold)+' G　·　재료 '+formatted(model.status.materials)));
    }
    const groups=[...new Set(cards.map(c=>c.group).filter(Boolean))];
    if (groups.length>1) {
      const bar=choices([['','전체'],...groups.map(id=>[id,GROUP_TRANSLATIONS[id]||id])],groupFilter,
        id=>{groupFilter=id;render(true);},'항목 필터');
      view.append(bar);
    }
    if(groupFilter)cards=cards.filter(c=>c.group===groupFilter);
    if(section==='equipment'&&cards.length>1){
      const ordering=el('select','');
      ordering.append(option('grade','등급 높은 순'),option('name','이름순'));
      ordering.value=gearOrder;
      ordering.onchange=()=>{gearOrder=ordering.value;render(true)};
      view.append(labelledField('장비 정렬',ordering));
      cards.sort((a,b)=>gearOrder==='grade' ? (Number(b.grade)||0)-(Number(a.grade)||0) : a.title.localeCompare(b.title,'ko'));
    }
    if(cards.length)view.append(cardList(cards));
    else view.append(el('p','hc-empty',({
      equipment:'상점에서 장비를 마련하거나 게이트를 클리어해 전리품을 얻으세요.',
      shadows:'전직 퀘스트를 마치면 그림자를 추출하고 군단을 편성할 수 있습니다.',
      quests:'현재 수령할 수 있는 의뢰가 없습니다.',
      skills:'이 조건에 맞는 기술이 없습니다. 기술 목록에서 다른 범위를 선택하세요.'
    })[section]||'아직 표시할 항목이 없습니다.'));
  }
  function skillDetails(card) {
    const id=card.id,level=profile.skillLevels[id]||0,evolved=profile.evolved.includes(id);
    const skill=describeSkill(id,Math.max(1,level),evolved,profile);
    const next=level>0&&level<skill.maxLevel?describeSkill(id,level+1,evolved,profile):null;
    const section=el('div','hc-skill-details');
    const art=skillArtButton(id);
    if(art)section.append(art);
    const fields=el('dl','hc-detail-grid');
    if(skill.slot==='passive'){
      fields.append(metric('적용 조건','패시브 슬롯에 장착'),
        metric('장착 효과',skill.passiveBonusText||skill.description));
      if(next?.passiveBonusText)fields.append(metric('다음 강화',next.passiveBonusText));
    }else{
      const preview=el('div','hc-range-preview');
      const visual=rangeDiagram(skill);
      const caption=el('span','hc-preview-label');
      caption.append(el('strong','',skill.rangeText||'효과 범위'),el('small','',skill.aimLabel||skill.description));
      preview.append(visual,caption);section.append(preview);
      const manaSaving=profile.loadout.passive.includes('passive_mana')?profile.skillLevels.passive_mana||0:0;
      const leadCost=SHADOWS[profile.squad[0]]?.cost||0;
      const cost=skillResourceCost(skill,model.status.stats.mp,manaSaving,leadCost);
      const resource={jinwoo:'마나',haein:'검기',jongin:'마력',yoonho:'분노'}[hunter];
      fields.append(metric('피해',skill.damageText||'공격력의 '+percent(skill.coefficient)),
        metric('타격',skill.hitsText||skill.count+'회'),metric('재사용',formatted(skill.cooldown)+'초'),
        metric('소모',cost?resource+' '+cost:'없음'));
      if(skill.durationText)fields.append(metric('지속',skill.durationText));
      if(next){
        fields.append(metric('다음 강화 · 피해',next.damageText||'공격력의 '+percent(next.coefficient)),
          metric('다음 강화 · 재사용',formatted(next.cooldown)+'초'));
      }
    }
    const train=card.actions.find(a=>a.action==='trainSkill');
    fields.append(metric('강화 비용',train?.label.split(' · ').at(-1)||(level>=skill.maxLevel?'최대 강화':'—')));
    const slot=profile.loadout[skill.slot];
    if(slot && !Array.isArray(slot) && slot!==id){
      const old=describeSkill(slot,profile.skillLevels[slot],profile.evolved.includes(slot),profile);
      fields.append(metric('교체 대상',skill.slot.toUpperCase()+' · '+old.name));
    }
    section.append(fields);
    if(skill.requirementLabel||card.lock)section.append(el('p','hc-detail-note',card.lock||skill.requirementLabel));
    if(skill.evolution){
      const recipe=skill.evolution,partner=SKILL_BY_ID[recipe.partner];
      section.append(el('p','hc-detail-note',evolved?'진화 완료':'조합 진화 · '+recipe.name+' / '+skill.name+' Lv.'+recipe.level+'와 '+partner.name+' Lv.'+recipe.partnerLevel));
    }
    return section;
  }
  function cardList(cards) {
    const list=el('div','hc-cards');
    for(const card of cards) {
      const entry=el('article','hc-card');
      const skill=page==='skills'?SKILL_BY_ID[card.id]:null;
      entry.dataset.equipped=String(!!card.equipped);
      if(skill)entry.dataset.slot=skill.slot;
      const top=el('div','hc-card-top');
      const icon=skill?el('img','hc-item-icon hc-skill-icon'):image(card.icon,'hc-item-icon');
      if(skill){
        icon.alt='';
        icon.src=skillIconURL(describeSkill(card.id,profile.skillLevels[card.id]||1,profile.evolved.includes(card.id),profile),hunter);
      }
      if(icon)top.append(icon);
      const text=el('div','hc-card-text');
      text.append(el('h4','',card.title));
      if(skill){
        const level=profile.skillLevels[card.id]||0;
        const spec=describeSkill(card.id,Math.max(1,level),profile.evolved.includes(card.id),profile);
        const state=card.equipped?'장착 중':level?'보유':card.learnable?'미습득':'잠김';
        text.append(el('small','hc-skill-state',state+' · '+(GROUP_TRANSLATIONS[card.group]||card.group)+(level?' · Lv.'+level+'/5':'')),el('p','',spec.description));
      }else if(card.detail)text.append(el('p','',card.detail));
      top.append(text);entry.append(top);
      if(skill){
        const expanded=expandedSkill===card.id;
        const reveal=button(expanded?'상세 접기':'기술 상세',()=>{expandedSkill=expanded?'':card.id;render(true);},'hc-detail-toggle');
        reveal.setAttribute('aria-expanded',String(expanded));
        reveal.dataset.focusKey='detail:'+card.id;
        entry.append(reveal);
        if(expanded)entry.append(skillDetails(card));
      }
      if(!options.readOnly && card.actions?.length){
        const actions=el('div','hc-actions');
        for(const [i,action] of card.actions.entries()) {
          const b=button(action.label,()=>command(action),'hc-btn');
          if(skill&&action.action==='equipSkill'&&['q','w','e','r'].includes(skill.slot)){
            const previous=profile.loadout[skill.slot];
            const old=describeSkill(previous,profile.skillLevels[previous],profile.evolved.includes(previous),profile);
            b.textContent=skill.slot.toUpperCase()+' 장착'+(old?' · '+old.name+' 교체':'');
          }
          b.dataset.focusKey=page+':'+card.id+':'+action.action+':'+i;
          b.disabled=!!action.disabled;
          if(action.reason){
            b.title=action.reason;
            b.setAttribute('aria-label',action.label+' · '+action.reason);
          }
          actions.append(b);
        }
        entry.append(actions);
        const reasons=[...new Set(card.actions.filter(a=>a.disabled&&a.reason).map(a=>a.reason))];
        if(reasons.length)entry.append(el('small','hc-locked',reasons.join(' · ')));
      }
      list.append(entry);
    }
    return list;
  }
  function renderGates() {
    const gate = GATES.find(g => g.id === mode) || GATES[0];
    const encounter=buildEncounter({mode,hunter,chapter,floor,trialTier:Math.min(4,profile.promotion.tier+1)});
    const picture=mode==='random'?'urban_ruins':encounter.map;
    const gateTitle=mode==='trial'?MASTERY[hunter].trial:encounter.title;
    const mission=missionKeys(encounter.objective,settings.bindings);
    const banner = el('section', 'hc-gate-banner');
    const art = image('art/maps/' + picture + '.webp', 'hc-gate-art');
    if (art) banner.append(art);
    const copy = el('div','hc-gate-copy');
    copy.append(el('small','hc-kicker', gate.rank),
      el('h3','',gateTitle),el('p','',mission));
    banner.append(copy);
    view.append(banner);

    const fields = el('div', 'hc-fields');
    const selectGate = el('select');
    for (const g of GATES) selectGate.append(option(g.id,g.id==='trial'?MASTERY[hunter].trial:g.title));
    selectGate.value = mode;
    selectGate.dataset.focusKey = 'gate';
    selectGate.onchange = () => {mode = selectGate.value; render(true);};
    fields.append(labelledField('게이트', selectGate));

    if (mode === 'story') {
      const chapters = el('select');
      chapters.dataset.focusKey = 'chapter';
      for (const book of CHAPTERS[hunter]) {
        const locked = book.number > profile.cleared+1;
        const row = option(book.number, book.number+'장 · '+book.title+(locked?' · 잠김':''));
        row.disabled = locked;
        chapters.append(row);
      }
      chapters.value = String(chapter);
      chapters.onchange = () => {chapter=Number(chapters.value); render(true);};
      fields.append(labelledField('스토리 작전', chapters));
    } else if (mode === 'castle') {
      const floors = el('input');
      floors.type='number';floors.min='1';floors.max='100';floors.step='1';
      floors.value=String(floor);
      floors.onchange=()=>{floor=Math.max(1,Math.min(100,Math.trunc(Number(floors.value))||1));floors.value=String(floor);};
      fields.append(labelledField('공략 층',floors));
    }
    view.append(fields, el('h3', 'hc-subhead', '난이도'));
    const levels = el('div', 'hc-levels');
    for (const setting of Object.values(DIFFICULTIES)) {
      const b = button('',()=>{difficulty=setting.id;render(true);},'hc-level');
      b.dataset.focusKey='difficulty:'+setting.id;
      b.dataset.difficulty=setting.id;
      b.setAttribute('aria-pressed',String(difficulty===setting.id));
      b.append(el('small','',setting.id),el('b','',setting.name));
      levels.append(b);
    }
    const level = DIFFICULTIES[difficulty];
    view.append(levels,el('p','hc-note',level.description+' · 적 체력 '+percent(level.hp)+' · 획득 보상 '+percent(level.reward)));
    const intel=el('dl','hc-operation-intel');
    if(gate.purpose)intel.append(metric('작전 목적',gate.purpose));
    if(mode==='story'){
      const first=chapter>profile.cleared;
      intel.append(metric(first?'첫 클리어':'재도전',first?'다음 장 개방 · 첫 완료 경험치와 골드':'클리어 경험치 · 처치 골드 · 전리품'),
        metric('완료 조건',(encounter.stages||[]).map(stage=>missionKeys(stage.text||stage.label,settings.bindings)).join(' / ')||mission));
    }else{
      if(gate.rewards)intel.append(metric('주요 보상',gate.rewards));
      if(gate.finish)intel.append(metric('종료 조건',missionKeys(gate.finish,settings.bindings)));
      if(gate.storyLink)intel.append(metric('스토리 연계',gate.storyLink));
      if(gate.repeat)intel.append(metric('반복 공략',gate.repeat));
    }
    view.append(intel);
    const record = profile.records?.[[mode,mode==='story'?chapter:mode,difficulty].join(':')];
    const stats = el('dl','hc-gate-metrics');
    const recommended=mode==='story'?recommendedForChapter(chapter):mode==='trial'?(model.status.nextTrial?.requiredLevel||gate.recommendedLevel):gate.recommendedLevel;
    stats.append(metric('권장 레벨','Lv.'+recommended+' / 현재 '+profile.level),metric('예상 시간',gate.minutes));
    if(record?.clears) stats.append(metric('최고 등급',record.rank||'—'),metric('최소 받은 피해', formatted(record.damage)));
    if(mode==='endless' && record) stats.append(metric('최고 생존', Math.floor(record.survival/60)+'분 '+record.survival%60+'초'),metric('최다 처치',record.kills));
    view.append(stats);
    const start = button('이 작전 선택', ()=>setGate(), 'hc-primary');
    start.dataset.confirmGate='true';
    if(mode==='trial') {
      const trial = model.sections.promotion.flatMap(c=>c.actions||[]).find(a=>a.action==='startTrial');
      if(!trial || trial.disabled) {
        start.disabled=true;
        view.append(el('p','hc-locked',trial?.reason||'전직 메뉴에서 다음 전직 조건을 확인하세요.'));
      }
    }
    view.append(start);
  }
  function renderSettings() {
    const audio=el('section','hc-setting-section');
    audio.append(el('h3','hc-subhead','사운드'));
    function toggle(field, label, defaultValue) {
      const control=el('input');
      control.type='checkbox';
      control.checked=Boolean(settings[field]??defaultValue);
      control.addEventListener('change',()=>settingsPatch({[field]:control.checked}));
      const row=el('label','hc-toggle');
      row.append(el('span','',label),control);
      return row;
    }
    audio.append(toggle('muted','음소거',false));
    for(const [id,title] of [['musicVolume','배경음'],['sfxVolume','효과음']]) {
      const slider=el('input');
      slider.type='range';slider.min='0';slider.max='100';slider.step='1';
      slider.value=String(Math.round((settings[id]??0.8)*100));
      slider.setAttribute('aria-label',title+' 음량');
      const value=el('output','',slider.value+'%');
      const row=el('label','hc-volume');row.append(el('span','',title),slider,value);
      slider.oninput=()=>{value.textContent=slider.value+'%';settingsPatch({[id]:Number(slider.value)/100});};
      audio.append(row);
    }
    view.append(audio);
    const effects=el('section','hc-setting-section');
    effects.append(el('h3','hc-subhead','전투 연출'));
    for(const [id,title,initial] of [['reducedMotion','움직임 줄이기',false],['shake','화면 흔들림',true],['damageNumbers','피해 숫자',true],['particles','전투 파티클',true],['cutIns','궁극기 컷인',true]]) {
      effects.append(toggle(id,title,initial));
    }
    view.append(effects);

    const keys=el('section','hc-setting-section');
    const aim=el('select');
    aim.append(option('auto','자동 조준'),option('direction','이동 방향 조준'));
    aim.value=settings.aim==='direction'?'direction':'auto';
    aim.onchange=()=>settingsPatch({aim:aim.value});
    keys.append(el('h3','hc-subhead','조작'),labelledField('스킬 조준',aim),el('p','hc-note','자동 조준은 사거리 안의 유효한 적을 추적합니다. 이동 방향 조준은 정지 중에도 마지막 방향을 유지합니다.'),el('h4','hc-subhead','단축키'));
    keys.append(el('p','hc-note','바꿀 키를 선택한 뒤 새 키를 누르세요. 같은 키로 두 동작을 지정할 수 없습니다.'));
    const bindings={...DEFAULT_BINDINGS,...settings.bindings};
    const grid=el('div','hc-bindings');
    for(const [id,label] of Object.entries(ACTION_LABELS)){
      const row=el('div','hc-binding');
      const key=button(capture===id?'새 키 입력…':keyLabel(bindings[id]),()=>{capture=id;render(true);say('새 입력을 기다리는 중입니다.');},'hc-key');
      key.dataset.binding=id;key.dataset.focusKey='binding:'+id;
      key.setAttribute('aria-label',label+' 단축키 '+keyLabel(bindings[id]));
      key.setAttribute('aria-pressed',String(id===capture));
      row.append(el('span','',label),key);grid.append(row);
    }
    keys.append(grid,button('기본 키 복원',()=>{
      capture=null;
      settingsPatch({bindings:{...DEFAULT_BINDINGS}});render(true);say('기본 단축키로 복원했습니다.');
    },'hc-btn'));
    view.append(keys);
    if(!options.readOnly&&typeof options.onReset==='function') {
      const resetBox=el('div','hc-reset');
      const reset=button('개편판 진행 초기화',()=>{
        resetBox.replaceChildren(el('p','hc-note','개편판 헌터 4명의 성장과 장비를 모두 초기화합니다.'));
        const cancel=button('취소',()=>{render();},'hc-btn');
        resetBox.append(cancel,button('초기화 실행',()=>{dialog.close();options.onReset();},'hc-danger'));
        cancel.focus();
      },'hc-btn');
      resetBox.append(reset);view.append(resetBox);
    }
  }
  dialog.addEventListener('keydown', event => {
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    if(!capture){
      const box=event.target;
      if(event.key==='Enter'&&box.matches('input[type=checkbox]')){
        event.preventDefault();event.stopPropagation();
        if(!event.repeat)box.click();
      }
      return;
    }
    // Let Tab leave key capture; a click on another binding also switches the target.
    if(event.code==='Tab' && capture!=='info'){capture=null;render(true);return;}
    if(event.code==='Escape' && capture!=='pause'){
      event.preventDefault();event.stopImmediatePropagation();capture=null;render(true);say('키 변경을 취소했습니다.');return;
    }
    event.preventDefault();event.stopImmediatePropagation();
    if(event.repeat)return;
    const bindings={...DEFAULT_BINDINGS,...settings.bindings};
    const code=event.code;
    if(event.ctrlKey||event.altKey||event.metaKey||/^Digit[123]$/.test(code)||
       !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab|Escape|Enter|Backspace|Shift(Left|Right)|Bracket(Left|Right)|Semicolon|Comma|Period|Slash|Backquote|Minus|Equal)$/.test(code)){
      say('다른 단일 키를 지정하세요. 숫자 1~3은 강화 선택에 사용합니다.');return;
    }
    const conflict=Object.entries(bindings).find(([action,key])=>action!==capture&&key===code);
    if(conflict){say(ACTION_LABELS[conflict[0]]+'에 사용 중인 키입니다. 다른 키를 눌러주세요.');return;}
    const action=capture;
    capture=null;
    settingsPatch({bindings:{...bindings,[action]:code}});render(true);say(ACTION_LABELS[action]+' · '+keyLabel(code));
  },true);
  dialog.addEventListener('close',()=>{
    clearTimeout(lastStatusTimer);
    dialog.remove();
    const restore=opener?.isConnected?opener:opener?.id?document.getElementById(opener.id):null;
    if(restore && !restore.closest('[hidden]') && !document.querySelector('dialog[open]'))restore.focus({preventScroll:true});
  },{once:true});
  render();
  dialog.showModal();
  nav.querySelector('[aria-current=page]')?.focus({preventScroll:true});
  return dialog;
}
