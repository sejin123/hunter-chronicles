import { CHAPTERS, FREE_GATE } from './data.js';

export const DIFFICULTIES = Object.fromEntries([
  ['EASY','쉬움','이야기와 기본 조작에 집중',.8,.7,.8,.9,.8,1],
  ['NORMAL','보통','권장 레벨의 전술 전투',1,1,1,1,1,1],
  ['HARD','어려움','정예 지원병과 추가 공격',1.4,1.35,1.4,1.15,1.5,1.3],
  ['HELL','지옥','복합 예고와 기습조 출현',1.8,1.65,1.65,1.25,2,1.6],
].map(([id,name,description,hp,damage,spawn,speed,bossHp,reward],index)=>[id,{id,name,description,hp,damage,spawn,speed,bossHp,reward,index}]));

export const ENCOUNTER_RULES = Object.freeze({
  hp:1.30,damage:1.25,speed:1.50,spawn:1.50,eliteChance:.32,
  bossHp:2,bossDamage:1.4,bossFrequency:1.30,healingDrop:.06,
  cap:140,bossRoomCap:22,guaranteedPotionKills:28,potionLimit:4,dodgeInterval:2.65,
});
export const BOSS_TACTICS = {
  stone_idol:['신상의 심판','선고의 광선','시선 고정','수호석상 소집'],
  kasaka:['카사카','독니 돌진','독 웅덩이','쌍독니 돌진'],
  igris_crimson:['핏빛 기사 이그리트','붉은 검기','가드 반격','삼연속 검격'],
  baruka:['바루카','빙결 검격','얼음 감옥','서리 분신'],
  kargalgan:['카르갈간','저주 마법진','권속의 축복','연환 주술'],
  baran:['바란','낙뢰','비룡 부대','뇌룡의 숨결'],
  ant_king:['개미왕','고속 습격','친위대 소집','연속 매복'],
  architect:['설계자','심판의 선','석상 소환','회전 심판벽'],
  antares:['안타레스','용의 숨결','용린 변신','파괴의 포효'],
};
const rows = [
  ['story','스토리 캠페인','STORY',1,'챕터별','헌터의 고유 캠페인과 원작 사건을 진행합니다.'],
  ['free','역류하는 배수장','E',1,'1~3분','배수 밸브를 열고 갑각수를 처치합니다.'],
  ...['E','D','C','B','A','S'].map((rank,i)=>['gate-'+rank.toLowerCase(),rank+'급 일반 게이트',rank,1+i*9,'8~12분','여섯 구간의 마물 공세에서 중간 보스와 게이트 주인을 공략합니다.']),
  ['red','붉은 설원의 고립','RED',24,'10~15분','빙결 전장에서 동료와 구조 지점을 방어한 뒤 바루카를 쓰러뜨립니다.'],
  ['castle','악마성 층별 공략','층계',30,'3~8분','층마다 달라지는 경비대와 문지기를 처치합니다.'],
  ['endless','무한 던전','생존',1,'무제한','시간이 지날수록 공세가 강해집니다. 60초 후 귀환하거나 계속 싸우세요.'],
  ['boss-rush','보스 러시','연전',32,'3보스 연전','제한된 회복으로 세 보스를 차례로 격파합니다.'],
  ['random','불안정한 게이트','변칙',12,'2~5분','입장할 때마다 지형과 적 조합, 전장 효과가 바뀝니다.'],
  ['challenge','정예 섬멸 시험','도전',22,'90초 제한','제한 시간 안에 정예 부대와 지휘관을 쓰러뜨리세요.'],
  ['jeju','제주도 합동 레이드','RAID',50,'15~20분','해안을 확보하고 방어선을 지킨 뒤 여왕과 개미왕을 상대합니다.'],
  ['trial','전직 시험','전직',20,'5~10분','헌터 전용 시험과 관문 보스를 클리어합니다.'],
];
export const GATES = rows.map(([id,title,rank,recommendedLevel,minutes,description])=>({id,name:title,title,rank,recommendedLevel,minutes,description}));
export const getGate = id => GATES.find(gate=>gate.id===id);
export const recommendedForChapter = chapter => Math.max(1, 1 + (chapter-1)*6);
const threats = [
  ['subway','kasaka','subway_spider','wolf'],['mine','hwang_dongsuk','goblin','raider_blade'],
  ['red_gate','baruka','ice_elf','ice_bear'],['orc_sanctum','kargalgan','high_orc','orc_axeman'],
  ['demon_castle','baran','demon_sentry','knight'],['insect_hive','ant_king','soldier_ant','ant_guard'],
];
const phase = (type,text,amount,boss) => ({type,text,label:text,...(type==='survive'||type==='defend'?{seconds:amount}:{target:amount||1}),...(boss?{boss}:{} )});
const boss = id => phase('boss',(BOSS_TACTICS[id]?.[0]||({cerberus:'켈베로스',vulcan:'탐욕의 벌칸',metus:'언데드 군주 메투스',ant_queen:'여왕개미',beast_monarch:'야수의 군주',hwang_dongsuk:'황동석'}[id])||'전장 지휘관')+' 격파',1,id);
const waves = (n,text='출현한 마물을 처치') => phase('wave',text,n);
const defend = sec => phase('defend',sec+'초간 방어 거점 보호',sec);
const survive = sec => phase('survive',sec+'초간 공세에서 생존',sec);
const interact = n => phase('interact','봉인 장치 작동 · F',n);
export function buildEncounter({mode,hunter,chapter,seed=1,floor=1,trialTier=1}){
  if(mode==='story'){
    const source=CHAPTERS[hunter]?.[chapter-1];
    if(!source) throw new RangeError('Unknown story chapter');
    if (hunter === 'jinwoo' && chapter === 1) {
      const text = '62초 동안 석상의 공세에서 동료 엄호';
      const offer = '신전 제단에서 시스템 제안 수락 · F';
      return {...source, goal:'interact', objective:'동료들의 탈출을 엄호한 뒤 제단에서 시스템의 제안을 수락하세요.',
        stages:[{...source.stages[0],text,label:text,seconds:62,duration:62}, {type:'interact',label:offer,text:offer,target:1,altar:true}]};
    }
    return source;
  }
  if(mode==='free')return FREE_GATE;
  const gate=getGate(mode);
  if(!gate)throw new RangeError('Unknown gate: '+mode);
  const rank=Math.max(0,'edcbas'.indexOf(mode.split('-')[1]||'e'));
  let theme=threats[Math.min(rank,5)];
  let stages, affix='', deadline=0;
  if(mode.startsWith('gate-')){
    stages=[survive(60),waves(28+rank*4),survive(95),boss(theme[1]),survive(160),survive(140),boss(theme[1])];
  }else switch(mode){
    case 'red': theme=threats[2]; stages=[survive(130),interact(2),defend(105),survive(220),defend(100),boss('baruka')];affix='빙결';break;
    case 'castle': {
      const level=Math.min(100,Math.max(1,Math.trunc(floor)||1));
      theme=['demon_castle',['cerberus','vulcan','metus','baran'][(level-1)%4],'demon_sentry','knight'];
      stages=[survive(85),waves(15+level),interact(1),defend(75),boss(theme[1])];break;
    }
    case 'endless': theme=threats[1];stages=[{type:'endless',text:'생존 기록 갱신 · 60초 이후 귀환 가능'}];break;
    case 'boss-rush':theme=threats[4];stages=['kasaka','igris_crimson','baran'].map(boss);break;
    case 'random': {let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
      theme=threats[h%threats.length];affix=['마력 누출','빙결','피의 계약'][Math.floor(h/7)%3];stages=[h%2?interact(3):waves(22),survive(65),boss(theme[1])];break;}
    case 'challenge':theme=threats[3];stages=[waves(12,'정예 기습조 격파'),boss(theme[1])];deadline=90;break;
    case 'jeju':theme=threats[5];stages=[survive(160),phase('checkpoint','상륙 지원 지점 도착'),defend(190),survive(220),boss('ant_queen'),defend(195),survive(100),boss('ant_king')];break;
    case 'trial': {
      const tier=Math.min(4,Math.max(1,Math.trunc(trialTier)||1));
      const training={jinwoo:['throne_room','igris_crimson','knight','stone_guard','기사단의 공세 돌파'],haein:['guild_training','igris','knight','raider_blade','검격 분신을 상대로 참격 적중'],jongin:['demon_castle','vulcan','demon_sentry','wolf','화염 기술로 마력 통제'],yoonho:['beast_cavern','beast_monarch','wolf','ice_bear','분노를 모아 야수화']}[hunter];
      theme=training;stages=[phase('trial',training[4],10+tier*3),survive(130+tier*18),interact(1),defend(112+tier*14),waves(20+tier*4),{...boss(training[1]),...(training[1]==='igris'?{bossCategory:'shadows'}:{})}];break;
    }
    default: throw new RangeError('Unknown gate: '+mode);
  }
  return {id:mode,hunter,number:0,title:gate.name+(mode==='castle'?' · '+floor+'층':''),map:theme[0],enemies:theme.slice(2,4),boss:theme[1],goal:stages[0].type,objective:gate.description,affix,deadline,stages,props:['blue_gate','rescue_beacon','pillar'],items:[],shadows:[],dialogue:[],resultDialogue:[]};
}
