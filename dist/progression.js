import { DIFFICULTIES } from './gates.js';
import {HUNTERS, CHAPTERS} from './data.js';
import {SKILLS, SKILL_BY_ID, getStarterLoadout, canLearnSkill, describeSkill, canEvolve, skillResourceCost} from './skills.js';
import {MASTERY, MASTERY_TECHNIQUES, HUNTER_IDS, SLOTS, GRADES, JOBS, LEVEL_CAP, PROMOTION_LEVELS, ATTRIBUTES, STAT_NAMES, TALENTS, GEAR, SHADOWS, TRIAL_NAMES} from './rpg-data.js';

export {GEAR, TALENTS, JOBS, SHADOWS, PROMOTION_LEVELS, ATTRIBUTES, SLOTS};
export const SAVE_KEY='gatechronicles.save.v2';
export const BACKUP_KEY=SAVE_KEY+'.backup';
export const LEGACY_KEY='gatechronicles.save.v1';
const allowed=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const dict=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const integer=(v,min=0,max=1000000)=>Number.isFinite(v)?Math.max(min,Math.min(max,Math.floor(v))):min;
const uid=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function today(){
 const date=new Date();
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
const clone=v=>structuredClone(v);
const ok=message=>({ok:true,message});
const fail=message=>({ok:false,message});
const skillById=id=>allowed(SKILL_BY_ID,id)?SKILL_BY_ID[id]:undefined;
const base={jinwoo:{hp:100,mp:100,attack:25,speed:190},haein:{hp:112,mp:100,attack:29,speed:183},jongin:{hp:93,mp:100,attack:25,speed:174},yoonho:{hp:133,mp:100,attack:30,speed:178}};
const diffReward = Object.fromEntries(Object.entries(DIFFICULTIES).map(([key, value]) => [key, value.reward]));
const rankValue={S:3,A:2,B:1};
export const xpNeeded=level=>Math.floor(22+7*level+0.28*level*level);
export const slotsUnlocked=p=>Math.min(6,1+Math.floor((p.level-1)/12));
const equippedItems=()=>Object.fromEntries(Object.keys(SLOTS).map(k=>[k,null]));
export const jobTitle=p=>p.hunter==='jinwoo'&&p.promotion.tier===0&&p.cleared>=1?'시스템 플레이어':JOBS[p.hunter][p.promotion.path][p.promotion.tier];

function xpGain(p,amount){
 const before=p.level;
 p.xp+=integer(amount,0,500000);
 while(p.level<LEVEL_CAP&&p.xp>=xpNeeded(p.level)){
  p.xp-=xpNeeded(p.level);
  p.level++;
  p.pendingTraining.push({level:p.level,choices:[]});
  if(p.hunter==='jinwoo')p.points+=2;
  p.talentPoints++;
 }
 if(p.level===LEVEL_CAP)p.xp=0;
 return p.level-before;
}
function fromDefault(hunter){
 const loadout=clone(getStarterLoadout(hunter));
 return {hunter,level:1,xp:0,cleared:0,points:0,talentPoints:0,gold:65,materials:0,best:0,
  attributes:Object.fromEntries(Object.keys(ATTRIBUTES).map(k=>[k,0])),stats:{attack:0,vitality:0,speed:0},talents:{},
  pendingTraining:[],skillLevels:Object.fromEntries(Object.values(loadout).flat().filter(Boolean).map(id=>[id,1])),evolved:[],loadout,
  inventory:[{uid:'starter',id:'training',plus:0}],gear:{...equippedItems(),weapon:'starter'},items:[],
  promotion:{tier:0,path:0},masteryLessons:0,jobChange:false,shadows:[],equipped:'',shadowLevels:{},squad:[],
  totals:{runs:0,clears:0,kills:0,bosses:0},quests:[],daily:{date:today(),kills:0,claimed:false},records:{},activeRun:null,
  refundedGold:0,revision:0};
}
export function createSave(){return {version:2,lastHunter:'jinwoo',profiles:Object.fromEntries(HUNTER_IDS.map(h=>[h,fromDefault(h)]))};}
function unlockStory(p,{autoForm=false}={}){
 const cleared=CHAPTERS[p.hunter].slice(0,p.cleared);
 p.items=[...new Set(cleared.flatMap(c=>c.unlock?.items||[]))];
 if(p.hunter!=='jinwoo')return;
 // The fourth story operation is the original extraction. Further promotions require trials.
 p.jobChange=p.cleared>=4&&p.promotion.tier>=1;
 p.shadows=p.jobChange?[...new Set(cleared.flatMap(c=>c.unlock?.shadows||[]).filter(id=>allowed(SHADOWS,id)))]:[];
 p.squad=p.squad.filter(id=>p.shadows.includes(id)).slice(0,3);
 if(autoForm&&p.jobChange&&!p.squad.length)p.squad=p.shadows.slice(0,1);
 p.equipped=p.squad[0]||'';
 for(const id of p.shadows)p.shadowLevels[id]=integer(p.shadowLevels[id],1,10);
}
function normalizeProfile(hunter,rawValue,legacy=false){
 const raw=dict(rawValue),p=fromDefault(hunter);
 p.cleared=integer(raw.cleared,0,CHAPTERS[hunter].length);
 p.level=integer(raw.level??1+p.cleared,1,LEVEL_CAP);
 p.xp=integer(raw.xp,0,p.level===LEVEL_CAP?0:xpNeeded(p.level)-1);
 // Previous saves did not record which choices had already been taken.
 // Start tracking future levels without granting the same historic choices again.
 if(!legacy&&Array.isArray(raw.pendingTraining)){
  const seen=new Set();
  for(const token of raw.pendingTraining.slice(0,LEVEL_CAP)){
   if(!Number.isInteger(token?.level)||token.level<2||token.level>p.level||seen.has(token.level))continue;
   seen.add(token.level);
   p.pendingTraining.push({level:token.level,choices:cleanTrainingIds(token.choices,hunter)});
  }
  p.pendingTraining.sort((a,b)=>a.level-b.level);
 }
 for(const key of ['points','best','talentPoints','materials','revision'])p[key]=integer(raw[key],0,99999999);
 p.gold=integer(raw.gold??65,0,99999999);
 p.refundedGold=integer(raw.refundedGold,0,99999999);
 // Earlier builds offered army command to every hunter although only Jinwoo has soldiers.
 // Cover the full historical training value, including levels earned for free.
 if(hunter!=='jinwoo'&&Number.isInteger(raw.skillLevels?.passive_command)){
  const levels=integer(raw.skillLevels.passive_command,0,5);
  const refund=levels*30+12*levels*(levels-1);
  p.gold=Math.min(99999999,p.gold+refund);
  p.refundedGold=Math.min(99999999,p.refundedGold+refund);
 }
 for(const key of Object.keys(p.stats))p.stats[key]=integer(raw.stats?.[key],0,300);
 for(const key of Object.keys(ATTRIBUTES))p.attributes[key]=integer(raw.attributes?.[key],0,200);
 for(const n of TALENTS[hunter])p.talents[n.id]=integer(raw.talents?.[n.id],0,n.max);
 p.promotion={tier:integer(raw.promotion?.tier,0,4),path:hunter==='jinwoo'?0:integer(raw.promotion?.path,0,1)};
 // Classic players keep earned story progress and the historical stat investment.
 if(legacy&&hunter==='jinwoo'&&p.cleared>=4)p.promotion.tier=1;
 for(const [id,n] of Object.entries(dict(raw.skillLevels))){
  const skill=skillById(id);
  if(skill&&belongsTo(skill,hunter)&&Number.isInteger(n)&&n>0)p.skillLevels[id]=integer(n,1,5);
 }
 p.evolved=Array.isArray(raw.evolved)?[...new Set(raw.evolved.filter(id=>skillById(id)?.evolution&&p.skillLevels[id]===5&&p.skillLevels[skillById(id).evolution.partner]>=skillById(id).evolution.partnerLevel))]:[];
 for(const key of ['q','w','e','r']){
  const id=raw.loadout?.[key];
  if(p.skillLevels[id]&&slotOf(skillById(id))===key)p.loadout[key]=id;
 }
 for(const key of ['auto','passive']){
  if(Array.isArray(raw.loadout?.[key]))p.loadout[key]=[...new Set(raw.loadout[key].filter(id=>p.skillLevels[id]&&slotOf(skillById(id))===key))].slice(0,slotsUnlocked(p));
 }
 if(!legacy&&Array.isArray(raw.inventory)){
  const used=new Set();
  p.inventory=raw.inventory.slice(0,256).filter(v=>v&&allowed(GEAR,v.id)&&typeof v.uid==='string'&&v.uid.length<=80&&v.uid&&!used.has(v.uid)&&used.add(v.uid)).map(v=>({id:v.id,uid:v.uid,plus:integer(v.plus,0,10)}));
  p.gear=equippedItems();
  for(const [slot,key] of Object.entries(dict(raw.gear))){
   const gear=p.inventory.find(v=>v.uid===key);
   if(allowed(SLOTS,slot)&&gear&&GEAR[gear.id].slot===slot&&(!GEAR[gear.id].hunter||GEAR[gear.id].hunter===hunter))p.gear[slot]=key;
  }
 }
 for(const key of Object.keys(p.totals))p.totals[key]=integer(raw.totals?.[key],0,99999999);
 p.daily=raw.daily?.date===today()?{date:today(),kills:integer(raw.daily.kills),claimed:!!raw.daily.claimed}:p.daily;
 p.quests=Array.isArray(raw.quests)?[...new Set(raw.quests.filter(s=>typeof s==='string'&&/^(first|veteran|champion|trial-[1-4])$/.test(s)))]:[];
 p.squad=Array.isArray(raw.squad)?[...new Set(raw.squad)]:typeof raw.equipped==='string'?[raw.equipped]:[];
 if(hunter==='jinwoo')for(const id of Object.keys(SHADOWS))p.shadowLevels[id]=integer(raw.shadowLevels?.[id],0,10);
 unlockStory(p,{autoForm:!Array.isArray(raw.squad)});
 p.masteryLessons=integer(raw.masteryLessons,0,p.promotion.tier);
 // Apply newly introduced specialty lessons once for previously promoted hunters.
 if(hunter!=='jinwoo')while(p.masteryLessons<p.promotion.tier)grantMasteryLesson(p,p.masteryLessons+1);
 for(const [key,r] of Object.entries(dict(raw.records)).slice(-250)){
  if(!/^[a-zA-Z0-9_:.\-]{1,80}$/.test(key)||key==='__proto__'||!r||typeof r!=='object')continue;
  p.records[key]={clears:integer(r.clears),rank:allowed(rankValue,r.rank)?r.rank:'',damage:integer(r.damage),time:Number.isFinite(r.time)?Math.max(0,r.time):0,survival:integer(r.survival),kills:integer(r.kills)};
 }
 if(raw.activeRun&&typeof raw.activeRun.id==='string'&&raw.activeRun.id.length<=80){
  const a=raw.activeRun;p.activeRun={id:a.id,...runSettings(p,a),entryLevel:integer(a.entryLevel??(p.level-integer(a.earnedLevels)),1,p.level),xp:integer(a.xp),earnedLevels:integer(a.earnedLevels,0,100),settled:!!a.settled};
 }
 return p;
}
function defaultStorage(){try{return globalThis.localStorage}catch{return null}}
function readKey(storage,key){try{return JSON.parse(storage?.getItem(key)||'null')}catch{return null}}
const compatible=(s,v)=>s?.version===v&&typeof s.profiles==='object'&&s.profiles!==null&&!Array.isArray(s.profiles)&&HUNTER_IDS.some(h=>s.profiles[h]&&typeof s.profiles[h]==='object');
function remember(save){
 Object.defineProperty(save,'_base',{value:Object.fromEntries(HUNTER_IDS.map(h=>[h,save.profiles[h].revision])),writable:true,configurable:true});
 return save;
}
export function readSave(storage=defaultStorage()){
 let raw=readKey(storage,SAVE_KEY);
 if(!compatible(raw,2))raw=readKey(storage,BACKUP_KEY);
 if(!compatible(raw,2))raw=readKey(storage,LEGACY_KEY);
 if(!compatible(raw,1)&&!compatible(raw,2))return remember(createSave());
 const save={version:2,lastHunter:HUNTER_IDS.includes(raw.lastHunter)?raw.lastHunter:'jinwoo',profiles:{}};
 for(const h of HUNTER_IDS)save.profiles[h]=normalizeProfile(h,raw.profiles[h],raw.version===1);
 return remember(save);
}
export function writeSave(save,storage=defaultStorage()){
 if(!storage||!compatible(save,2))return false;
 try{
  const stored=readKey(storage,SAVE_KEY);
  if(compatible(stored,2)&&save._base){
   // Merge untouched hunters from other tabs; reject conflicting writes on the active hunter.
   for(const h of HUNTER_IDS){
    const latest=stored.profiles[h]?.revision??0;
    if(latest===save._base[h])continue;
    if(save.profiles[h].revision!==save._base[h])return false;
    save.profiles[h]=normalizeProfile(h,stored.profiles[h]);
   }
  }
  const encoded=JSON.stringify(save);
  if(compatible(stored,2))storage.setItem(BACKUP_KEY,JSON.stringify(stored));
  storage.setItem(SAVE_KEY,encoded);
  if(!compatible(stored,2))storage.setItem(BACKUP_KEY,encoded);
  remember(save);return true;
 }catch{return false}
}
function changed(p){p.revision++}
function runSettings(p,o={}){
 const mode=typeof o.mode==='string'?o.mode:'story';
 const tier=p.promotion.tier+1;
 return {mode,chapter:mode==='story'?integer(o.chapter??p.cleared+1,1,CHAPTERS[p.hunter].length):0,difficulty:allowed(diffReward,o.difficulty)?o.difficulty:'NORMAL',gateId:typeof o.gateId==='string'?o.gateId.slice(0,45):'',
  trialTier:integer(o.trialTier??(mode==='trial'?tier:0),0,4)};
}
export function beginExpedition(p,o={}){
 const settings=runSettings(p,o);
 p.activeRun={...settings,id:uid(),entryLevel:p.level,xp:0,earnedLevels:0,settled:false};
 changed(p);return p.activeRun.id;
}
export function awardBattleXp(p,id,amount){
 const a=p.activeRun;
 if(!a||a.id!==id||a.settled||a.mode!=='story')return {xp:0,levelUps:0,level:p.level};
 const xp=integer(amount,0,10000);
 if(!xp)return {xp:0,levelUps:0,level:p.level};
 const levelUps=xpGain(p,xp);
 a.xp+=xp;a.earnedLevels+=levelUps;changed(p);
 return {xp,levelUps,level:p.level};
}
function nextTrial(p){
 const tier=p.promotion.tier+1;
 const requiredLevel=PROMOTION_LEVELS[tier];
 const storyRequirement=p.hunter==='jinwoo'?[0,4,6,9,12][tier]:0;
 const ready=tier<=4&&p.level>=requiredLevel&&p.cleared>=storyRequirement;
 const mastery=MASTERY[p.hunter];
 return {tier,requiredLevel,storyRequirement,ready,name:TRIAL_NAMES[p.hunter],text:tier>4?mastery.final:'Lv.'+requiredLevel+(storyRequirement?' · 스토리 '+storyRequirement+'장 완료':'')+' · '+mastery.trial+' 승리'};
}
export function gearStats(instance){
 const type=GEAR[instance.id], multiplier=1+0.15*integer(instance.plus,0,10);
 return Object.fromEntries(Object.entries(type.stats).map(([k,v])=>[k,Math.round(v*multiplier*10)/10]));
}
function inventoryAdd(p,id){
 if(!allowed(GEAR,id))return null;
 if(p.inventory.length>=250){p.materials+=2+GEAR[id].grade;return null}
 const item={uid:uid(),id,plus:0};p.inventory.push(item);return item;
}
function rng(seed){
 let s=integer(seed,0,0xffffffff)||1;
 return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296};
}
function lootFor(p,a,result,first){
 const roll=rng(result.seed??p.totals.runs);
 const loot=[],bosses=integer(result.bosses,0,100),elites=integer(result.elites,0,200);
 const count=Math.min(4,(result.won?1:0)+Math.min(2,bosses)+Math.floor(elites/4)+(result.won&&elites&&roll()<0.4?1:0));
 for(let i=0;i<count;i++){
  const level=a.mode==='story'?a.chapter:Math.max(2,integer(result.floor,0,25),Object.keys(diffReward).indexOf(a.difficulty)*2);
  const quality=roll();
  let grade=quality<0.38?0:1;
  if((bosses||level>=5)&&quality>0.65)grade=2;
  if((level>=8||['HARD','HELL'].includes(a.difficulty))&&quality>0.90)grade=3;
  let id;
  if(first&&p.hunter==='jinwoo'&&a.chapter===2&&i===0)id='fang';
  if(first&&p.hunter==='jinwoo'&&a.chapter===8&&i===0)id='demon';
  const choices=Object.values(GEAR).filter(g=>g.grade===grade&&(!g.hunter||g.hunter===p.hunter));
  id=id||choices[Math.floor(roll()*choices.length)].id;
  const item=inventoryAdd(p,id);
  if(item)loot.push(item);
 }
 return loot;
}
function recordFor(p,a,result){
 const key=[a.mode,a.mode==='story'?a.chapter:a.gateId||a.mode,a.difficulty].join(':');
 const r=p.records[key]||{clears:0,rank:'',damage:0,time:0,survival:0,kills:0};
 r.survival=Math.max(r.survival,integer(result.time));r.kills=Math.max(r.kills,integer(result.kills));
 if(result.won){
  const dmg=integer(result.damageTaken),time=Math.max(0,Number(result.time)||0);
  r.damage=r.clears?Math.min(r.damage,dmg):dmg;r.time=r.clears?Math.min(r.time,time):time;r.clears++;
  if((rankValue[result.rank]||0)>(rankValue[r.rank]||0))r.rank=result.rank;
 }
 p.records[key]=r;return r;
}
function masteryLesson(p,tier){
 const id=MASTERY_TECHNIQUES[p.hunter]?.[p.promotion.path]?.[tier-1];
 if(!id)return null;
 const current=p.skillLevels[id]||0,skill=skillById(id);
 const name=describeSkill(id,Math.max(1,current),false,p).name;
 const label=current===5?name+' 최대 강화 · 대신 강화 재료 3개':name+' '+(current?'Lv.'+current+' → '+(current+1):'신규 습득')+' · '+slotOf(skill).toUpperCase()+' 슬롯';
 return {id,current,label};
}
function grantMasteryLesson(p,tier){
 const lesson=masteryLesson(p,tier);
 if(!lesson||p.masteryLessons>=tier)return '';
 if(lesson.current===5)p.materials+=3;
 else p.skillLevels[lesson.id]=lesson.current+1;
 p.masteryLessons=tier;
 return lesson.label;
}
export function finishExpedition(p,id,result={}){
 const a=p.activeRun;
 if(!a||a.id!==id||a.settled||typeof result.won!=='boolean')return {applied:false,gold:0,xp:0,bonusXp:0,materials:0,explorationMaterials:0,loot:[],first:false,trial:false,levelUps:0};
 a.settled=true;
 const story=a.mode==='story', won=result.won, kills=integer(result.kills),bosses=integer(result.bosses);
 const first=won&&story&&a.chapter===p.cleared+1;
 const record=recordFor(p,a,result);
 p.totals.runs++;p.totals.clears+=Number(won);p.totals.kills+=kills;p.totals.bosses+=bosses;
 if(p.daily.date!==today())p.daily={date:today(),kills:0,claimed:false};
 p.daily.kills+=kills;
 if(first)p.cleared=a.chapter;
 const tier=nextTrial(p),materialsBefore=p.materials;
 let trial=false,masteryReward='';
 if(a.mode==='trial'&&won&&tier.ready&&a.trialTier===tier.tier){
  p.promotion.tier=tier.tier;p.quests.push('trial-'+tier.tier);p.talentPoints+=2;trial=true;
  masteryReward=grantMasteryLesson(p,tier.tier);
 }
 unlockStory(p,{autoForm:!p.jobChange});
 const multi=diffReward[a.difficulty];
 const gold=Math.floor((kills*1.2+bosses*18+(won?24:0)+(first?35:0))*multi);
 // First clears accelerate story progression. Replay gates earn their XP through combat.
 const storyBonus=first?Math.round((a.chapter===1?1.25:3.6)*xpNeeded(Math.min(LEVEL_CAP,2+4*a.chapter))):0;
 const xp=Math.floor((storyBonus+(won?45+bosses*13:0)+(story?0:kills*3))*multi);
 const levelUps=xpGain(p,xp);
 p.gold=Math.min(99999999,p.gold+gold);p.best=Math.max(p.best,kills);
 const explorationMaterials=won&&(a.mode==='free'||/^gate-[edcbas]$/.test(a.mode))&&result.exploration?.state==='claimed'&&result.exploration?.materialBonus===3?3:0;
 p.materials+=explorationMaterials;
 const loot=lootFor(p,a,result,first);changed(p);
 return {applied:true,gold,xp,masteryReward,bonusXp:Math.floor(storyBonus*multi),materials:p.materials-materialsBefore,explorationMaterials,loot,first,trial,levelUps,record,overflowMaterials:p.inventory.length>=250};
}

function addStats(stats,bonus,mult=1){for(const [k,n] of Object.entries(bonus))stats[k]=(stats[k]||0)+n*mult}
export function combatStats(p){
 const l=p.level-1,t=p.promotion.tier,a=p.attributes;
 const s={...base[p.hunter],defense:0,crit:4,haste:0,range:0,burn:0,bleed:0,shadow:0,regen:0,leech:0,poison:0};
 const growth=p.hunter==='jinwoo'?1.33:1;
 addStats(s,{attack:l*.72*growth+t*3+a.strength*1.4+a.intellect*(p.hunter==='jongin'?1.5:0),
  hp:l*2.4+a.vitality*4+t*7,mp:l*.42+a.intellect*2.3,defense:l*.11+a.vitality*.4,
  speed:a.agility*.65,haste:a.agility*.8,crit:a.sense*.55});
 addStats(s,{attack:p.stats.attack,hp:p.stats.vitality,speed:p.stats.speed});
 for(const n of TALENTS[p.hunter])if(p.talents[n.id])addStats(s,{[n.stat]:n.amount},p.talents[n.id]);
 for(const instanceId of Object.values(p.gear)){
  const item=p.inventory.find(i=>i.uid===instanceId);
  if(item)addStats(s,gearStats(item));
 }
 if(t>0){
  const alternatives={haein:[{haste:3,crit:2},{range:8,attack:2}],jongin:[{range:6,attack:3},{burn:10,mp:4}],yoonho:[{leech:1,attack:3},{defense:3,hp:10}],jinwoo:[{crit:2,shadow:7}]};
  addStats(s,alternatives[p.hunter][p.promotion.path],t);
 }
 const caps={speed:350,haste:100,crit:65,leech:12,regen:4,defense:65};
 return Object.fromEntries(Object.entries(s).map(([key,value])=>[key,Math.round(Math.min(value,caps[key]??2000)*10)/10]));
}
export function battleProfile(p){
 const c=combatStats(p), b=base[p.hunter];
 return {...clone(p),combat:c,stats:{attack:c.attack-b.attack,vitality:c.hp-b.hp,speed:c.speed-b.speed},formation:[...p.squad],equipped:p.squad[0]||''};
}
function slotOf(s){return String(s?.slot??s?.key??s?.type??'').toLowerCase()}
function belongsTo(s,h){return s.id==='passive_command'?h==='jinwoo':['common',h].includes(s.hunter)}
function learnable(p,s){return !!s&&belongsTo(s,p.hunter)&&canLearnSkill(s,p)}
function acquire(p,id,level,evolve=false){
 const s=skillById(id);
 if(!learnable(p,s))return fail('획득 조건을 먼저 충족하세요.');
 const current=p.skillLevels[id]||0;
 if(evolve){
  if(!canEvolve(id,p.skillLevels,p.evolved,p))return fail('진화 재료 또는 전직 조건을 확인하세요.');
  p.evolved.push(id);return ok((s.name||id)+' 진화');
 }
 const next=integer(level??current+1,0,5);
 if(next!==current+1)return fail('이미 받았거나 유효하지 않은 스킬 레벨입니다.');
 p.skillLevels[id]=next;
 const slot=slotOf(s);
 if(!current&&['auto','passive'].includes(slot)&&p.loadout[slot].length<slotsUnlocked(p)&&!p.loadout[slot].includes(id))p.loadout[slot].push(id);
 return ok(describeSkill(id,next,false,p).name+' Lv.'+next);
}
const questDefs=[
 {id:'first',title:'첫 작전 귀환',goal:1,key:'clears',reward:65},
 {id:'veteran',title:'협회 파견 헌터',goal:12,key:'clears',reward:280},
 {id:'champion',title:'게이트 토벌대',goal:200,key:'kills',reward:420}
];
function action(p,command,args){
 const {id}=args, gear=p.inventory.find(i=>i.uid===id), spec=gear&&GEAR[gear.id];
 switch(command){
 case 'skillReward':{
  const token=battleToken(p,args.runId,args.earnedLevel);
  if(!token)return fail('이미 처리했거나 활성 출격에 속하지 않는 강화입니다.');
  const result=acquire(p,id,args.level,!!(args.evolved||args.evolve));
  if(result.ok)removeTraining(p,token);
  return result;
 }
 case 'consumeBattleTraining':{
  const token=battleToken(p,args.runId,args.earnedLevel);
  if(!token)return fail('이미 처리한 강화 선택입니다.');
  removeTraining(p,token);return ok('이번 강화 선택을 마쳤습니다.');
 }
 case 'claimTraining':return claimTraining(p,args);
 case 'trainSkill':{
  const s=skillById(id),current=p.skillLevels[id]||0,price=30+current*24;
  if(!learnable(p,s)||current>=5||p.gold<price)return fail('해금 조건 또는 골드를 확인하세요.');
  const result=acquire(p,id,current+1);if(result.ok)p.gold-=price;return result;
 }
 case 'equipSkill':{
  const s=skillById(id),slot=slotOf(s);
  if(!p.skillLevels[id]||!learnable(p,s))return fail('보유한 스킬만 장착할 수 있습니다.');
  if(['auto','passive'].includes(slot)){
   if(p.loadout[slot].includes(id)||p.loadout[slot].length>=slotsUnlocked(p))return fail('사용 가능한 슬롯을 확인하세요.');
   p.loadout[slot].push(id);
  }else if(['q','w','e','r'].includes(slot))p.loadout[slot]=id;
  else return fail('장착할 슬롯이 없습니다.');
  return ok('스킬을 장착했습니다.');
 }
 case 'removeSkill':{
  const slot=slotOf(skillById(id));
  if(!['auto','passive'].includes(slot)||!p.loadout[slot].includes(id))return fail('장착된 자동 또는 패시브 스킬을 선택하세요.');
  p.loadout[slot]=p.loadout[slot].filter(i=>i!==id);return ok('슬롯을 비웠습니다.');
 }
 case 'stat':
  if(p.hunter!=='jinwoo')return fail('수동 능력치 분배는 성진우의 시스템에서 사용할 수 있습니다.');
  if(!allowed(ATTRIBUTES,id)||p.points<1||p.attributes[id]>=200)return fail('분배 가능한 포인트를 확인하세요.');
  p.points--;p.attributes[id]++;return ok(ATTRIBUTES[id]+' +1');
 case 'talent':{
  const n=TALENTS[p.hunter].find(t=>t.id===id);
  if(!n||(p.talents[id]||0)>=n.max||p.talentPoints<n.cost||(n.requires&&(p.talents[n.requires]||0)<2))return fail('특성 선행 조건과 포인트를 확인하세요.');
  p.talentPoints-=n.cost;p.talents[id]=(p.talents[id]||0)+1;return ok(n.title+' 강화');
 }
 case 'path':
  if(p.promotion.tier||p.hunter==='jinwoo'||![0,1].includes(args.path))return fail('기본 직업에서 전직 경로를 선택하세요.');
  p.promotion.path=args.path;return ok('전직 경로를 선택했습니다.');
 case 'buy':{
  const type=allowed(GEAR,id)?GEAR[id]:null;
  if(!type||type.grade>1||p.gold<type.price||p.inventory.length>=250)return fail('소지 골드 또는 인벤토리 공간을 확인하세요.');
  p.gold-=type.price;inventoryAdd(p,id);return ok(type.name+' 구입');
 }
 case 'equipGear':
  if(!gear||spec.hunter&&spec.hunter!==p.hunter)return fail('이 헌터가 사용할 수 없는 장비입니다.');
  p.gear[spec.slot]=gear.uid;return ok(spec.name+' 장착');
 case 'removeGear':
  if(!gear||p.gear[spec.slot]!==gear.uid)return fail('사용 중인 장비를 선택하세요.');
  p.gear[spec.slot]=null;return ok('장비를 해제했습니다.');
 case 'upgradeGear':{
  if(!gear||gear.plus>=10)return fail('강화할 수 없는 장비입니다.');
  const price=20+gear.plus*12+spec.grade*8,materials=gear.plus<2?0:1+Math.floor(gear.plus/2);
  if(p.gold<price||p.materials<materials)return fail('강화 재료 또는 골드가 부족합니다.');
  p.gold-=price;p.materials-=materials;gear.plus++;return ok(spec.name+' +'+gear.plus);
 }
 case 'sell':case 'dismantle':
  if(!gear||p.gear[spec.slot]===gear.uid)return fail('먼저 장비를 해제하세요.');
  p.inventory=p.inventory.filter(i=>i.uid!==gear.uid);
  if(command==='sell'){const gold=Math.floor(spec.price*.32)+gear.plus*3;p.gold+=gold;return ok(gold+' 골드 획득')}
  p.materials+=2+spec.grade+gear.plus;return ok('강화 재료 획득');
 case 'shadowEquip':case 'shadowRemove':case 'shadowUpgrade':{
  if(!p.jobChange||!p.shadows.includes(id))return fail('전직과 스토리 해금 조건을 확인하세요.');
  const n=p.shadowLevels[id]||1;
  if(command==='shadowUpgrade'){
   const price=40+n*30;
   if(n>=10||p.gold<price)return fail('골드 또는 그림자 레벨을 확인하세요.');
   p.gold-=price;p.shadowLevels[id]=n+1;return ok(SHADOWS[id].name+' Lv.'+(n+1));
  }
  if(command==='shadowEquip'){
   if(p.squad.includes(id)){p.squad=[id,...p.squad.filter(s=>s!==id)]}
   else if(p.squad.length<3)p.squad.push(id);
   else return fail('편성은 최대 세 기입니다. 먼저 한 기를 빼세요.');
  }else p.squad=p.squad.filter(s=>s!==id);
  p.equipped=p.squad[0]||'';return ok('군단 편성을 변경했습니다.');
 }
 case 'quest':{
  if(id==='daily'&&p.hunter==='jinwoo'){
   if(p.daily.date!==today()||p.daily.claimed||p.daily.kills<20)return fail('오늘의 시스템 퀘스트 조건을 확인하세요.');
   p.daily.claimed=true;p.points+=2;p.gold+=60;return ok('일일 보상 · 60 골드 · 능력치 2점');
  }
  const q=questDefs.find(q=>q.id===id);
  if(!q||p.quests.includes(id)||p.totals[q.key]<q.goal)return fail('퀘스트 보상 조건을 확인하세요.');
  p.quests.push(id);p.gold+=q.reward;p.talentPoints++;return ok(q.reward+' 골드 · 특성 1점');
 }
 default:return fail('알 수 없는 성장 명령입니다.');
 }
}
export function applyCommand(p,command,args={}){
 if(command==='skillReward'&&(!p.activeRun||p.activeRun.settled||p.activeRun.mode!=='story'))return fail('스토리 출격 중에만 영구 스킬 보상을 받을 수 있습니다.');
 const result=action(p,command,args||{});
 if(result.ok)changed(p);
 return result;
}

const statEffects={
 strength:'공격력 +1.4', agility:'이동 속도 +0.65 · 공격 속도 +0.8%',
 vitality:'최대 체력 +4 · 방어력 +0.4', intellect:'최대 자원 +2.3', sense:'치명타 확률 +0.55%'
};
const actionView=(label,action,args,reason='')=>({label,action,args,disabled:Boolean(reason),reason});
const bonuses=values=>Object.entries(values).map(([key,value])=>STAT_NAMES[key]+' '+(value>=0?'+':'')+Number(value.toFixed(1))).join(' · ');

const resourceNames={jinwoo:'마나',haein:'검기',jongin:'마력',yoonho:'분노'};
const manualSlots=['q','w','e','r'];
const numberLabel=value=>Number(value.toFixed(1));

export function describeReward(p,id,level,evolved=false,stats=null){
 const skill=skillById(id);
 if(!skill)return null;
 const slot=slotOf(skill),currentLevel=p.skillLevels[id]||0;
 const current=describeSkill(id,Math.max(1,currentLevel),p.evolved.includes(id),p);
 const next=describeSkill(id,level,evolved,p);
 const manual=manualSlots.includes(slot);
 const equipped=manual?p.loadout[slot]===id:p.loadout[slot].includes(id);
 const kind=slot==='passive'?'패시브':slot==='auto'?'자동 공격':slot==='r'?'궁극기':'액티브';
 const slotLabel=manual?slot.toUpperCase():slot==='passive'?'패시브 슬롯':'자동 슬롯';
 const delta=evolved&&!p.evolved.includes(id)?'Lv.5 조합 진화':currentLevel?'Lv.'+currentLevel+' → Lv.'+level:'신규 습득 · Lv.'+level;
 const changes=[];
 const combat=stats||p.combat||combatStats(p);
 let loadout;
 if(manual){
  const active=p.loadout[slot];
  const oldName=describeSkill(active,p.skillLevels[active]||1,p.evolved.includes(active),p)?.name||'빈 슬롯';
  loadout=equipped?'현재 '+slotLabel+'에 장착 · 강화 즉시 적용':slotLabel+' 장착 시 '+oldName+' 교체';
 }else if(equipped)loadout='현재 장착 · 강화 즉시 적용';
 else if(!currentLevel&&p.loadout[slot].length<slotsUnlocked(p))loadout='빈 '+slotLabel+'에 자동 장착';
 else loadout='보유 후 '+slotLabel+'에 편성하면 효과 적용';
 if(slot==='passive'){
  if(id==='passive_power'){
   const oldRank=equipped?currentLevel:0;
   changes.push('장착 시 공격력 '+numberLabel(combat.attack*(1+.06*oldRank))+' → '+numberLabel(combat.attack*(1+.06*level)));
  }
  if(next.passiveBonusText){
   changes.push(currentLevel&&currentLevel!==level?current.passiveBonusText+' → '+next.passiveBonusText:next.passiveBonusText);
  }
 }else{
  if(next.damageText)changes.push(currentLevel&&current.damageText!==next.damageText?current.damageText+' → '+next.damageText:next.damageText);
  if(currentLevel&&current.cooldown!==next.cooldown)changes.push('재사용 '+numberLabel(current.cooldown)+'초 → '+numberLabel(next.cooldown)+'초');
 }
 const detail=[next.aimLabel,next.hitsText,next.rangeText].filter(Boolean);
 if(slot!=='passive'){
  detail.push('기본 재사용 '+numberLabel(next.cooldown)+'초');
  if(next.cost){
   const manaLevel=p.loadout.passive.includes('passive_mana')?p.skillLevels.passive_mana||0:0;
   const cost=skillResourceCost(next,combat.mp,manaLevel,SHADOWS[p.squad[0]]?.cost);
   detail.push('소모 '+resourceNames[p.hunter]+' '+cost);
  }
  if(next.pulses>1&&next.interval>0)detail.push('후속 타격 간격 '+numberLabel(next.interval)+'초');
 }
 const limit=skill.evolution?'Lv.5와 조합 조건 충족 시 진화 · 최대 후 일반 보상에서 제외':'최대 Lv.5 · 최대 강화 후 보상에서 제외';
 return {id,name:next.name,kind,slot:slotLabel,effect:next.description,delta:[delta,...changes].join(' · '),detail:detail.join(' · '),loadout,limit,manual,equipped,currentLevel,icon:skill.icon};
}

function skillCard(p,skill,stats){
 const id=skill.id,level=p.skillLevels[id]||0,slot=slotOf(skill),evolved=p.evolved.includes(id);
 const current=describeSkill(id,Math.max(1,level),evolved,p);
 const collection=Array.isArray(p.loadout[slot]);
 const equipped=collection?p.loadout[slot].includes(id):p.loadout[slot]===id;
 const learn=learnable(p,skill),cost=30+24*level;
 const lock=learn?'':(current.requirementLabel||('Lv.'+skill.unlockLevel))+' 필요';
 const actions=[];
 if(level<5)actions.push(actionView((level?'강화':'습득')+' · '+cost+' G','trainSkill',{id},lock||(p.gold<cost?'골드 부족':'')));
 if(level){
  if(collection&&equipped)actions.push(actionView('슬롯에서 해제','removeSkill',{id}));
  else if(!equipped)actions.push(actionView('장착','equipSkill',{id},lock||(collection&&p.loadout[slot].length>=slotsUnlocked(p)?'먼저 장착 슬롯을 비우세요':'')));
 }
 const preview=describeReward(p,id,Math.min(5,level+1),evolved,stats);
 const detail=[(level?'Lv.'+level+'/5':'미습득')+(equipped?' · 장착 중':''),current.description,current.aimLabel,current.damageText,current.passiveBonusText,current.hitsText,current.rangeText].filter(Boolean);
 if(level<5)detail.push(preview.delta);
 if(level===5)detail.push('최대 강화');
 if(lock)detail.push(lock);
 if(skill.evolution){
  const recipe=skill.evolution,partner=skillById(recipe.partner);
  detail.push(evolved?'진화 완료':'진화 '+recipe.name+' · 이 스킬 Lv.5 및 '+partner.name+' Lv.'+recipe.partnerLevel+' 필요');
 }
 return {id,title:current.name,group:slot.toUpperCase(),icon:skill.icon,detail:detail.join(' / '),actions,equipped,owned:level>0,learnable:learn,affordable:learn&&level<5&&p.gold>=cost,maxed:level>=5,lock};
}

function equipmentCard(p,item){
 const spec=GEAR[item.id],slot=spec.slot,active=p.gear[slot]===item.uid;
 const current=p.inventory.find(i=>i.uid===p.gear[slot]);
 const next=gearStats(item);
 const detail=[GRADES[spec.grade]+' '+SLOTS[slot]+(active?' · 장착 중':''),bonuses(next),'획득처 '+spec.source];
 if(current&&!active){
  const previous=gearStats(current),diff={};
  for(const key of new Set([...Object.keys(previous),...Object.keys(next)])){
   const delta=(next[key]||0)-(previous[key]||0);
   if(delta)diff[key]=delta;
  }
  detail.push('장착 시 변화 '+(bonuses(diff)||'동일'));
 }
 const upgradeCost=20+item.plus*12+spec.grade*8,materials=item.plus<2?0:1+Math.floor(item.plus/2);
 if(item.plus<10){
  const upgraded=gearStats({...item,plus:item.plus+1});
  const improvement=Object.fromEntries(Object.keys(upgraded).map(key=>[key,upgraded[key]-(next[key]||0)]));
  detail.push('다음 강화 '+bonuses(improvement));
 }
 const unequipReason=active?'장착 중 · 먼저 장비를 해제하세요':'';
 return {id:item.uid,title:spec.name+(item.plus?' +'+item.plus:''),group:slot,grade:spec.grade,icon:spec.icon,detail:detail.join(' / '),
  actions:[
   actionView(active?'장착 해제':'장착',active?'removeGear':'equipGear',{id:item.uid},spec.hunter&&spec.hunter!==p.hunter?'전용 헌터 장비':''),
   actionView('강화 · '+upgradeCost+' G'+(materials?' · 재료 '+materials:''),'upgradeGear',{id:item.uid},item.plus>=10?'최대 강화':p.gold<upgradeCost||p.materials<materials?'골드 또는 재료 부족':''),
   actionView('판매 · '+(Math.floor(spec.price*.32)+item.plus*3)+' G','sell',{id:item.uid},unequipReason),
   actionView('분해 · 재료 '+(2+spec.grade+item.plus),'dismantle',{id:item.uid},unequipReason)
  ]};
}

function promotionCards(p){
 const trial=nextTrial(p);
 const lists=JOBS[p.hunter];
 const paths=lists.map((jobs,path)=>({id:'path-'+path,title:jobs[1]+' 계열',detail:jobs.join(' → '),
  actions:lists.length>1?[actionView(p.promotion.path===path?'선택한 경로':'경로 선택','path',{path},p.promotion.path===path?'사용 중':p.promotion.tier?'전직 후 경로 고정':'')]:[]}));
 const mastery=MASTERY[p.hunter],chosen=lists[p.promotion.path];
 const changes={
  jinwoo:['4장 추출한 이그리트 편성 · E 군단 소환','그림자 화력과 치명타 증가 · 획득한 병사로 편성 변경','그림자 화력과 치명타 추가 증가','군단 화력과 치명타 최종 강화'],
  haein:p.promotion.path===0?'공격 속도 +3% · 치명타 확률 +2%p':'공격 사거리 보정 +8% · 공격력 +2',
  jongin:p.promotion.path===0?'공격 사거리 보정 +6% · 공격력 +3':'화상 피해 +10% · 최대 마력 +4',
  yoonho:p.promotion.path===0?'흡혈 +1% · 공격력 +3':'방어력 +3 · 최대 체력 +10'
 };
 if(trial.tier<=4){
  const reward=p.hunter==='jinwoo'?changes.jinwoo[trial.tier-1]:changes[p.hunter]+' / '+masteryLesson(p,trial.tier).label;
  paths.unshift({id:'trial',title:trial.name,detail:mastery.growth+' · '+jobTitle(p)+' → '+chosen[trial.tier]+' / '+trial.text+' / '+reward+' · 특성 2점',
   actions:[actionView(mastery.trial+' 선택','startTrial',{tier:trial.tier},trial.ready?'':trial.text)]});
 }else paths.unshift({id:'awakened',title:jobTitle(p),detail:mastery.final,actions:[]});
 return paths;
}
function shadowCards(p){
 if(p.hunter!=='jinwoo')return [];
 return Object.values(SHADOWS).map(s=>{
  const have=p.shadows.includes(s.id),lev=p.shadowLevels[s.id]||1,group=have?'보유':'미획득';
  const on=p.squad.includes(s.id),lead=p.squad[0]===s.id,cost=40+30*lev;
  const reason=!p.jobChange?'전직과 4장 추출 필요':!have?'스토리 '+s.chapter+'장 완료 필요':'';
  return {id:s.id,title:s.name,group,icon:'art/shadows/'+s.id+'.webp',detail:[s.ability,'등급 '+s.grade,'사거리 '+s.range,'소환 비용 '+s.cost,have?'Lv.'+lev:'스토리 '+s.chapter+'장',lead?'지휘 대상':on?'편성 중':''].filter(Boolean).join(' · '),
   actions:[actionView(on?'편성 해제':'편성',on?'shadowRemove':'shadowEquip',{id:s.id},reason||(!on&&p.squad.length>=3?'편성 한도 3기':'')),
    ...(on&&!lead?[actionView('지휘 대상 지정','shadowEquip',{id:s.id})]:[]),
    actionView('강화 · '+cost+' G','shadowUpgrade',{id:s.id},reason||(lev>=10?'최대 강화':p.gold<cost?'골드 부족':''))]};
 });
}
function questCards(p){
 const quests=questDefs.map(q=>({id:q.id,title:q.title,detail:(q.key==='kills'?'마물 처치':'작전 성공')+' '+Math.min(p.totals[q.key],q.goal)+' / '+q.goal+' · '+q.reward+' G · 특성 1점',
 actions:[actionView('보상 받기','quest',{id:q.id},p.quests.includes(q.id)?'수령 완료':p.totals[q.key]<q.goal?'진행 중':'')]}));
 if(p.hunter==='jinwoo'){
  const current=p.daily.date===today(),kills=current?p.daily.kills:0;
  quests.unshift({id:'daily',title:'시스템 일일 퀘스트',detail:'오늘의 마물 처치 '+Math.min(kills,20)+' / 20 · 60 G · 능력치 2점',
   actions:[actionView('일일 보상 받기','quest',{id:'daily'},current&&p.daily.claimed?'수령 완료':kills<20?'진행 중':'')]});
 }
 return quests;
}

export function hubModel(p){
 const s=combatStats(p),trial=nextTrial(p);
 const stats=p.hunter!=='jinwoo'?[]:Object.entries(ATTRIBUTES).map(([id,title])=>({id,title:title+' '+p.attributes[id],detail:statEffects[id]+(id==='intellect'&&p.hunter==='jongin'?' · 공격력 +1.5':''),
  actions:[actionView('1점 분배','stat',{id},p.attributes[id]>=200?'최대 투자':p.points<1?'능력치 포인트 부족':'')]}));
 const talents=TALENTS[p.hunter].map(n=>{
  const level=p.talents[n.id]||0;
  const previous=TALENTS[p.hunter].find(t=>t.id===n.requires);
  const reason=level>=n.max?'최대 등급':previous&&(p.talents[n.requires]||0)<2?previous.title+' Lv.2 필요':p.talentPoints<n.cost?'특성 포인트 부족':'';
  return {id:n.id,title:n.title+' '+level+'/'+n.max,group:n.branch,detail:STAT_NAMES[n.stat]+' +'+n.amount+' / 단계',
   actions:[actionView(n.cost+'점 투자','talent',{id:n.id},reason)]};
 });
 const unclaimed=trainingCard(p);
 const skills=SKILLS.filter(skill=>belongsTo(skill,p.hunter)).map(skill=>skillCard(p,skill,s));
 const quests=questCards(p);
 if(unclaimed){skills.unshift(unclaimed);quests.unshift(unclaimed);}
 const shop=Object.values(GEAR).filter(g=>g.grade<=1&&(!g.hunter||g.hunter===p.hunter)).map(g=>({
  id:g.id,title:g.name,group:g.slot,grade:g.grade,icon:g.icon,detail:GRADES[g.grade]+' · '+SLOTS[g.slot]+' · '+bonuses(g.stats),
  actions:[actionView('구입 · '+g.price+' G','buy',{id:g.id},p.inventory.length>=250?'가방이 가득 찼습니다':p.gold<g.price?'골드 부족':'')]}));
 return {status:{name:HUNTERS[p.hunter].name,level:p.level,xp:p.xp,nextXp:xpNeeded(p.level),job:jobTitle(p),mastery:MASTERY[p.hunter],refundedGold:p.refundedGold,nextTrial:trial,
  power:Math.round(s.attack*(1+s.haste/100)*(1+s.crit/100)+s.hp/4+s.defense*2),stats:s,gold:p.gold,materials:p.materials,points:p.points,talentPoints:p.talentPoints,pendingTraining:p.pendingTraining.length},
  sections:{stats,skills,talents,promotion:promotionCards(p),equipment:p.inventory.map(i=>equipmentCard(p,i)),
   shadows:shadowCards(p),quests,shop}};
}

// One token per permanent level. A token can be consumed by the originating
// story level-up, or by the hub after an interrupted run or results payout.
const trainingReserves = [
 {id:'reserve_gold',name:'보급 골드 30',give:p=>{p.gold+=30;}},
 {id:'reserve_material',name:'강화 재료 2개',give:p=>{p.materials+=2;}},
 {id:'reserve_talent',name:'특성 포인트 1점',give:p=>{p.talentPoints++;}}
];
function cleanTrainingIds(choices,hunter){
 if(!Array.isArray(choices))return [];
 return [...new Set(choices.map(c=>typeof c==='string'?c:c?.id).filter(id=>{
  const skill=skillById(id);
  return skill&&belongsTo(skill,hunter);
 }))].slice(0,3);
}
function battleToken(p,runId,level){
 const active=p.activeRun;
 if(!active||active.settled||active.mode!=='story'||(runId!==undefined&&runId!==active.id))return null;
 return p.pendingTraining.find(token=>token.level>active.entryLevel&&token.level<=active.entryLevel+active.earnedLevels&&
  (level===undefined||token.level===level));
}
export function rememberTrainingChoices(p,runId,earnedLevel,offers){
 const token=battleToken(p,runId,earnedLevel);
 if(!token)return false;
 token.choices=cleanTrainingIds(offers,p.hunter);
 changed(p);
 return true;
}
function removeTraining(p,token){
 p.pendingTraining.splice(p.pendingTraining.indexOf(token),1);
}
function trainingPicks(p,token){
 const unlocks={...p,level:token.level};
 const candidates=SKILLS.filter(skill=>canLearnSkill(skill,unlocks)).flatMap(skill=>{
  const level=p.skillLevels[skill.id]||0;
  const evolve=canEvolve(skill.id,p.skillLevels,p.evolved,p);
  if(level>=5&&!evolve)return [];
  const next=evolve?5:level+1;
  const spec=describeSkill(skill.id,next,evolve,p);
  return [{id:skill.id,level:next,evolve,name:spec.name+' · '+(evolve?'진화':'Lv.'+next)}];
 });
 const byId=new Map(candidates.map(choice=>[choice.id,choice]));
 const picks=token.choices.map(id=>byId.get(id)).filter(Boolean);
 // Settlement choices stay stable across render/reload. Rotate through legal
 // options to avoid offering the same starter skills at every successive level.
 const start=candidates.length?(token.level*11+HUNTER_IDS.indexOf(p.hunter)*3)%candidates.length:0;
 for(let i=0;picks.length<3&&i<candidates.length;i++){
  const choice=candidates[(start+i)%candidates.length];
  if(!picks.includes(choice))picks.push(choice);
 }
 for(const reward of trainingReserves){
  if(picks.length===3)break;
  picks.push(reward);
 }
 return picks;
}
export function trainingOffers(p){
 const token=p.pendingTraining[0];
 if(!token)return [];
 return trainingPicks(p,token).map(pick=>{
  const info=pick.give?{name:pick.name,kind:'보급',slot:'즉시 지급',effect:'남은 습득 후보가 적어 보급 물자를 선택할 수 있습니다.',delta:pick.name,loadout:'헌터의 영구 보유량에 추가',detail:'',limit:'선택권 1개 사용',manual:false,currentLevel:0}:describeReward(p,pick.id,pick.level,pick.evolve);
  return {...info,args:{hunter:p.hunter,earnedLevel:token.level,id:pick.id,level:pick.level,evolve:!!pick.evolve}};
 });
}
function claimTraining(p,args){
 const token=p.pendingTraining[0];
 if((args.hunter&&args.hunter!==p.hunter)||!token||token.level!==args.earnedLevel)return fail('이미 수령했거나 갱신된 훈련 보상입니다.');
 const choice=trainingPicks(p,token).find(choice=>choice.id===args.id);
 if(!choice||choice.level!==args.level||Boolean(choice.evolve)!==Boolean(args.evolve))return fail('현재의 훈련 선택지를 다시 확인하세요.');
 let result;
 if(choice.give){choice.give(p);result=ok(choice.name+' 획득');}
 else {
  result=acquire(p,choice.id,choice.level,choice.evolve);
  if(result.ok&&args.equip===true){
   const slot=slotOf(skillById(choice.id));
   if(['q','w','e','r'].includes(slot))p.loadout[slot]=choice.id;
  }
 }
 if(result.ok)removeTraining(p,token);
 return result;
}
function trainingCard(p){
 const token=p.pendingTraining[0];
 if(!token)return null;
 return {id:'unclaimed-training',title:'미수령 레벨업 훈련 · '+p.pendingTraining.length+'회',
  detail:'Lv.'+token.level+' 달성 보상입니다. 세 가지 중 하나를 골라 영구 적용하세요.',
  actions:trainingPicks(p,token).map(pick=>actionView(pick.name,'claimTraining',{
   earnedLevel:token.level,id:pick.id,level:pick.level,evolve:Boolean(pick.evolve)
  }))};
}
