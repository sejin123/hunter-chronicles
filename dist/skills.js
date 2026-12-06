import {REMASTER_CATALOG,remasterDelivery} from './remaster-catalog.js';
// Each row is a separate learnable technique. The delivery describes both its
// collision shape and its visible action. One catalogue drives the HUD and combat.
const techniques = {
  jinwoo: {
    q: ['난도|flurry', '단검 투척|bolt', '급소 찌르기|pierce', '그림자 참격|sweep|shadow'],
    w: ['지배자의 권능|pull', '살기|stun', '권능 방출|push', '군주의 영역|field|shadow'],
    e: ['그림자 소환|command', '질주|dash', '은신|stealth', '그림자 교환|swap|shadow'],
    r: ['그림자 군주의 강림|legion', '그림자 폭풍|storm|shadow', '그림자 대군|legion|shadow'],
    auto: ['단검 사출|bolt', '급소 추적|pierce', '회전 단검|orbit', '독날|bleed', '기사단 지휘|command|shadow', '영혼 칼날|chain|shadow'],
  },
  haein: {
    q: ['섬광 참격|flurry', '빛의 검격|pierce', '초승달 베기|sweep', '연속 참격|flurry'],
    w: ['검무|orbit', '검기 폭발|burst', '수호의 검|guard', '빛의 영역|field'],
    e: ['빛의 돌진|dash', '반격 자세|counter', '신속|haste', '환영 참격|flurry'],
    r: ['초월 검무|storm', '천검난무|volley', '빛의 심판|meteor'],
    auto: ['검기 방출|bolt', '유성 검|volley', '반월 검광|sweep', '백야 검환|orbit', '연쇄 검광|chain', '빛의 파문|burst'],
  },
  jongin: {
    q: ['화염구|fireball', '화염 창|pierce', '불기둥|burst', '불꽃 연쇄|chain'],
    w: ['화염벽|wall', '화염 보호막|guard', '화염 지뢰|mine', '용암 지대|field'],
    e: ['화염 회오리|vortex', '화염 폭발|ignite', '마력 충전|charge', '염룡의 숨결|sweep'],
    r: ['대재앙의 메테오|meteor', '지옥불|storm', '화염룡|volley'],
    auto: ['불씨|fireball', '소각 장판|field', '화염 작렬|burst', '화염 꼬리|bolt', '도약하는 불꽃|chain', '화염 위성|orbit'],
  },
  yoonho: {
    q: ['맹수의 발톱|bleed', '연속 할퀴기|flurry', '지면 강타|burst', '흡혈 공격|drain'],
    w: ['야수의 포효|roar', '강철 피부|guard', '사냥 본능|haste', '위압|pull'],
    e: ['맹수의 돌진|dash', '부분 야수화|transform', '분노 분출|push', '야수의 반격|counter'],
    r: ['완전 야수화|transform', '야수왕의 포효|roar', '파괴의 발톱|storm'],
    auto: ['쌍발톱|bleed', '맹수의 도약|bolt', '포식|drain', '파쇄 충격파|sweep', '야수의 기척|orbit', '철갑 파쇄|pierce'],
  },
};

const descriptions = {
  flurry:'전방의 적을 연달아 벤다', bolt:'조준한 방향으로 투사체를 날린다',
  pierce:'직선 경로의 적을 관통한다', sweep:'앞쪽 부채꼴 범위를 공격한다',
  pull:'주변 적을 한 지점으로 끌어당긴다', stun:'주변 일반 적을 경직시키고 보스의 다음 공격을 늦춘다',
  push:'적을 밀쳐 전열을 벌린다', field:'대상 지점에 지속 피해 지대를 만든다',
  command:'군단을 목표 지점에 소환하고 집중 공격을 지휘한다', dash:'전방으로 돌진하며 경로의 적을 공격한다',
  stealth:'잠시 피격을 피하고 다음 공격의 피해를 높인다', swap:'가장 먼 아군 그림자와 위치를 교환한다',
  legion:'군단을 집결시켜 연속 공격과 지휘를 강화한다', storm:'캐릭터 주위에서 여러 차례 광역 공격한다',
  orbit:'캐릭터 주변을 휩쓸어 공격한다', bleed:'공격한 적에게 출혈을 남긴다',
  chain:'첫 대상을 맞힌 뒤 인접한 다른 적에게 공격을 잇는다', burst:'선택한 지점의 적을 동시에 공격한다',
  guard:'잠시 받는 피해를 흡수하는 보호막을 만든다', counter:'방어 자세에서 다음 피격을 막고 반격한다',
  haste:'이동하고 공격하는 속도를 일시적으로 높인다', volley:'여러 방향으로 관통 공격을 펼친다',
  meteor:'목표 지점을 예고한 뒤 대형 폭발을 일으킨다', fireball:'화염구가 도달한 지점을 폭발시키고 화상을 남긴다',
  wall:'전방에 지속 피해를 주는 긴 화염벽을 설치한다', mine:'지정 위치에 잠시 뒤 폭발하는 지뢰를 놓는다',
  vortex:'불길로 적을 끌어모아 화상 중첩을 폭발시킨다', ignite:'대상 지점의 화상 중첩을 폭발시킨다',
  charge:'주변에 충격파를 일으키고 마력을 회복한다', drain:'근접 공격 피해의 일부를 체력으로 회복한다',
  roar:'주변 적을 경직시키고 잠시 방어력을 낮춘다', transform:'야수화하여 발톱 위력과 돌진 속도를 높인다',
};

const passiveList = [
  ['power','근력 강화','모든 공격의 위력'], ['haste','공격 속도 강화','자동 공격 속도'],
  ['critical','치명타 강화','치명타 확률'], ['impact','정밀 타격','치명타 피해'],
  ['vitality','생명력 강화','최대 체력'], ['armor','철벽','피해 감소'],
  ['reach','범위 확대','공격 범위'], ['movement','기동 강화','이동 속도'],
  ['dodge','회피 강화','회피 재사용 속도'], ['phantom','환영','회피 후 다음 공격의 위력'],
  ['mana','마력 순환','소모 자원 절약'], ['rage','자원 순환','고유 자원 회복'],
  ['firechain','연쇄 전도','연쇄 기술의 거리와 추가 타격'], ['command','군단 지휘','군단 지휘 시간과 피해'],
  ['magnet','마력 흡인','전리품 흡수 반경'], ['recovery','재생','전투 중 초당 회복량'],
];

const hunterIcons = {
  jinwoo:['dagger','command','extract','command'], haein:['combo','dodge','dagger','combo'],
  jongin:['burn','mana','burn','burn'], yoonho:['rage','hp','dodge','rage'],
};
// Shadow techniques follow their campaign events, independently of XP farming.
const shadowChapters={jinwoo_q4:5,jinwoo_w3:6,jinwoo_w4:9,jinwoo_e4:8,jinwoo_r2:7,jinwoo_r3:12,jinwoo_auto5:4,jinwoo_auto6:9};
const slotOrder = ['q','w','e','r','auto'];
const timings = {q:4.8,w:9,e:14,r:70,auto:3.7};
const coefficients = {q:1.50,w:1.75,e:2.05,r:4.5,auto:.65};
const ranges = {q:180,w:170,e:170,r:275,auto:230};
const costs = {q:.10,w:.19,e:.28,r:.55,auto:0};
const durations = {q:.5,w:3,e:3,r:5,auto:1.5};
const unlocks = {q:[1,3,8,15],w:[1,5,12,19],e:[1,7,14,22],r:[1,20,40],auto:[1,2,4,7,12,18]};
const passiveIcon = {critical:'dagger',reach:'command',movement:'dodge',dodge:'dodge',phantom:'dodge',mana:'mana',rage:'rage',firechain:'burn',command:'command',magnet:'xp',recovery:'hp',vitality:'hp',armor:'hp',impact:'dagger',power:'dagger',haste:'combo'};

function buildTechnique(hunter,slot,row,i) {
  const [name,pattern,requirement] = row.split('|');
  const needChapter=shadowChapters[hunter+'_'+slot+(i+1)]||0;
  const multi = ['flurry','volley','legion','storm','chain'].includes(pattern);
  return {
    id: hunter+'_'+slot+(i+1), hunter, character:hunter, name, slot, type:slot, pattern,
    description:descriptions[pattern], unlockLevel:unlocks[slot][i], requiresShadow:requirement==='shadow'||needChapter>0, needChapter,
    coefficient:coefficients[slot]*(1+i*.07), range:({jinwoo_q1:136,jinwoo_q2:230,yoonho_q1:134,haein_q2:222,jongin_q1:220}[hunter+'_'+slot+(i+1)]??ranges[slot]+i*9), count:multi?3:1,
    cooldown:timings[slot]*(1+i*.055), cost:costs[slot], duration:durations[slot]+i*.25,
    status:['bleed','roar','stun','fireball','vortex','ignite','stealth','counter','transform','haste','guard'].includes(pattern)?pattern:null,
    maxLevel:5, animation:hunter+'_'+(slot==='r'?'b':'a')+'_peak', sound:slot==='r'?'ultimate':'skill',
    icon:'art/icons/'+hunterIcons[hunter][Math.min(slotOrder.indexOf(slot),3)]+'.webp',
  };
}

export const SKILLS = Object.entries(techniques).flatMap(([hunter,slots]) =>
  Object.entries(slots).flatMap(([slot,rows]) => rows.map((row,i) => buildTechnique(hunter,slot,row,i))));
SKILLS.push(...passiveList.map(([stat,name,description],i) => ({
  id:'passive_'+stat, hunter:stat==='command'?'jinwoo':'common',character:stat==='command'?'jinwoo':'common',name, description:description+' 증가',
  requiresShadow:stat==='command',needChapter:stat==='command'?4:0,
  slot:'passive',type:'passive',pattern:stat, maxLevel:5,unlockLevel:1+Math.floor(i/4)*2,
  coefficient:0,range:0,count:0,cooldown:0,cost:0,duration:0,status:null,
  sound:'upgrade',animation:null,icon:'art/icons/'+passiveIcon[stat]+'.webp',
})));

for(const entry of REMASTER_CATALOG){
  const [hunter,code]=entry.id.split('_'),slot=code[0],index=Number(code.slice(1))-1;
  const base=buildTechnique(hunter,slot,entry.name+'|'+entry.pattern,index);
  SKILLS.push({...base,...entry,remastered:true});
}

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map(s=>[s.id,s]));
const combinations = [
  ['jinwoo_q2','passive_critical','단검 폭풍','volley'],
  ['jinwoo_e1','passive_command','그림자 대군','legion'],
  ['haein_w1','passive_haste','무한 검무','storm'],
  ['jongin_q1','passive_firechain','화염 지옥','vortex'],
  ['yoonho_r1','passive_rage','백호의 광폭화','transform'],
  ['passive_dodge','passive_phantom','환영 분신','dodge'],
];
export const EVOLUTIONS = combinations.map(([id,partner,name,pattern]) => ({id,partner,name,pattern,level:5,partnerLevel:2}));
for (const recipe of EVOLUTIONS) SKILL_BY_ID[recipe.id].evolution=recipe;
export function getStarterLoadout(hunter) {
  return {q:hunter+'_q1',w:hunter+'_w1',e:hunter+'_e1',r:hunter+'_r1',auto:[hunter+'_auto1'],passive:[]};
}
export function canLearnSkill(skill,profile={}) {
  const s=typeof skill==='string'?SKILL_BY_ID[skill]:skill;
  return !!s && (s.hunter==='common'||s.hunter===(profile.hunter||profile.id))
    && (profile.level||1)>=s.unlockLevel && (profile.cleared||0)>=(s.needChapter||0)
    && (!s.requiresShadow||profile.jobChange===true);
}
export function canEvolve(id,levels,evolved=[],profile={}) {
  const r=SKILL_BY_ID[id]?.evolution;
  return !!r && !evolved.includes(id) && (levels[id]||0)>=r.level && (levels[r.partner]||0)>=r.partnerLevel
    && (id!=='jinwoo_e1'||(profile.jobChange===true&&(profile.cleared||0)>=9));
}
export function getSkillStats(id,level=1,evolved=false) {
  const s=SKILL_BY_ID[id];
  if (!s) return null;
  const l=Math.max(1,Math.min(5,Math.floor(level)||1)), rank=l-1;
  const recipe=evolved?s.evolution:null;
  const count=s.remastered?s.count:id==='jinwoo_q2' ? [1,2,3,5,6][rank]+(recipe?2:0)
    : s.count+(s.slot==='passive'?0:Math.floor(l/2)+(recipe?2:0));
  return {...s,name:recipe?.name||s.name,pattern:recipe?.pattern||s.pattern,level:l,evolved:!!recipe,
    count,coefficient:s.coefficient*(1+.16*rank)*(recipe?1.32:1),range:Math.round(s.range*(1+.06*rank)*(recipe?1.2:1)),
    cooldown:Math.max(0,s.cooldown*(1-.035*rank)),duration:s.duration*(1+.10*rank),
    pierce:l>=3,homing:id==='jinwoo_q2'&&l>=5,bonusStatus:l>=4 && s.hunter==='jinwoo'?'bleed':s.status,
  };
}
export function skillResourceCost(skill,maxResource,manaPassiveLevel=0,summonCost=0) {
  if(skill.slot==='auto'||skill.slot==='passive')return 0;
  const minimum=skill.pattern==='command'?summonCost:0;
  return Math.max(1,Math.round(Math.max(maxResource*skill.cost,minimum)*(1-.04*manaPassiveLevel)));
}

const movementPatterns=new Set(['dash']);
const groundPatterns=new Set(['pull','vortex','field','ignite','mine','meteor','fireball','burst','chain','command','legion','domain']);
const selfPatterns=new Set(['stun','charge','haste','stealth','guard','counter','orbit','storm','roar','transform','push']);
const passiveBonus={
  power:l=>'공격력 +'+6*l+'%',haste:l=>'자동 공격 속도 +'+9*l+'%',critical:l=>'치명타 확률 +'+4*l+'%p',
  impact:l=>'치명타 배율 +'+(14*l)+'%p',vitality:l=>'최대 체력 +'+(6.5*l)+'%',armor:l=>'방어력 +'+4*l,
  reach:l=>'기본 공격 거리 +'+7*l+'% · 스킬 범위 +'+5*l+'%',movement:l=>'이동 속도 +'+3.5*l+'%',
  dodge:l=>'회피 대기시간 −'+(5.5*l)+'%',phantom:l=>'회피 후 다음 타격 배율 ×'+(1.55+.12*l).toFixed(2),
  mana:l=>'수동 기술 소모 −'+4*l+'%',rage:l=>'초당 고유 자원 +'+(1.2*l).toFixed(1),
  firechain:l=>'연쇄 기술만 · 도약 거리 +'+15*l+' · 추가 대상 '+Math.floor(l/2),
  command:l=>'그림자만 · 공격력 +'+7*l+'% · 지휘 시간 +'+(.45*l).toFixed(2)+'초',
  magnet:l=>'보석 수집 거리 +'+13*l+'%',recovery:l=>'초당 체력 +'+(.35*l).toFixed(2)
};

function delivery(skill,profile) {
  const {pattern,slot,level}=skill;
  const passive=profile.loadout?.passive||[];
  const passiveLevel=id=>passive.includes(id)?profile.skillLevels?.[id]||0:0;
  const reach=1+.05*passiveLevel('passive_reach');
  const long=skill.range*reach,shortRadius=(slot==='r'?156:66)*(1+.07*level)*reach;
  if(skill.remastered)return remasterDelivery(skill,long);
  const direction=movementPatterns.has(pattern)?'move':pattern==='swap'?'swap':groundPatterns.has(pattern)?'ground':selfPatterns.has(pattern)?'self':'angle';
  const aimLabel={move:'입력 방향 · 정지 시 마지막 이동 방향',swap:'범위 안 가장 먼 편성 그림자',ground:'표적 지점 · 없을 때 전방',self:'시전자 중심',angle:'표적 방향 · 없을 때 전방'}[direction];
  const shape=direction==='move'||['flurry','focus','bolt','volley','pierce','wall'].includes(pattern)?'strip':
    ['bleed','drain','sweep'].includes(pattern)?'cone':'circle';
  const beast=skill.hunter==='yoonho'&&profile.transformed;
  const len=direction==='move'?long*.82*(beast?1.16:1):shape==='cone'?long*.93*(beast?1.15:1):long;
  const radius=direction==='self'?long*.7:shortRadius;
  const width=['bolt','volley'].includes(pattern)?34:slot==='r'?86:skill.hunter==='haein'?40:54;
  let pulses=1,first=1,follow=0,finish=0,interval=0;
  if(pattern==='flurry'||pattern==='focus'){pulses=Math.max(2,skill.count);first=.7;follow=.45;interval=.11;}
  if(pattern==='storm'){pulses=1+skill.count;first=.8;follow=.54;finish=slot==='r'?1.15:.54;interval=.28;}
  if(pattern==='orbit'&&skill.hunter==='haein'&&slot==='w'){pulses=3;first=.68;follow=.44;interval=.19;}
  if(['field','wall','domain'].includes(pattern)){pulses=1+Math.ceil(skill.duration/.6);first=.65;follow=.35;interval=.6;}
  if(['pull','vortex'].includes(pattern)){pulses=1+Math.ceil(skill.duration);first=.8;follow=.36;interval=.55;}
  if(['mine','fireball','meteor'].includes(pattern)){pulses=1+Math.floor((skill.count-1)/2);first=pattern==='meteor'?1.45:1;follow=first;interval=.25;}
  if(['volley','bolt'].includes(pattern)){pulses=skill.count;first=1/(1+.37*(skill.count-1));follow=first;}
  if(pattern==='chain'){pulses=skill.count+Math.floor(passiveLevel('passive_firechain')/2);first=1;follow=.8;}
  if(['guard','counter','haste','stealth'].includes(pattern))pulses=0;
  if(pattern==='legion'){pulses=4+Math.min(6,profile.shadows?.length||0);first=.7;follow=.48;interval=.3;}
  if(pattern==='command'||pattern==='transform')first=.7;
  if(pattern==='charge')first=.67;
  if(pattern==='orbit'&&pulses===1)first=.8;
  const pct=mult=>Math.round(skill.coefficient*mult*100)+'%';
  const hitsText=pattern==='chain'?'최대 '+pulses+'명 연쇄':pulses?String(pulses)+'회'+(['bolt','volley'].includes(pattern)?' 발사':''):'직접 타격 없음';
  const damageText=pulses?'공격력 × '+pct(first)+(pulses>1&&follow!==first?' · 후속 '+pct(follow):'')+(finish&&finish!==follow?' · 마지막 '+pct(finish):''):
    pattern==='counter'?'반격 시 공격력 × 200%': '보조 효과';
  let durationText='';
  if(['counter','guard','haste','focus','transform','domain'].includes(pattern))durationText=skill.duration.toFixed(1)+'초';
  if(pattern==='stealth')durationText='무적 '+(1+.12*level).toFixed(2)+'초 · 기습 '+skill.duration.toFixed(1)+'초';
  if(pattern==='dash')durationText='돌진 무적 0.20초'+(skill.hunter==='haein'?' · 다음 타격 강화 1.7초':'');
  if(pattern==='swap')durationText='교환 무적 0.40초';
  if(pattern==='command'||pattern==='legion')durationText='집중 지휘 '+(skill.duration+1+passiveLevel('passive_command')*.45).toFixed(2)+'초';
  if(['field','wall'].includes(pattern))durationText='마지막 틱까지 '+(.45+interval*(pulses-2)).toFixed(2)+'초';
  if(['pull','vortex'].includes(pattern))durationText='마지막 틱까지 '+(.4+interval*(pulses-2)).toFixed(2)+'초';
  if(pattern==='roar'||pattern==='stun')durationText='일반 적 경직 0.75초'+(pattern==='roar'?' · 취약 2.5초':'');
  if(pattern==='bleed')durationText='출혈 2.8초';
  if(pattern==='meteor'||pattern==='mine')durationText='착탄 지연 '+(pattern==='meteor'?'.45':'.65')+'초';
  const size=shape==='circle'?radius:len;
  const rangeText=direction==='swap'?'교환 거리 '+Math.round(long): (size<145?'근거리':'중거리')+' · '+(shape==='circle'?'반경 '+Math.round(radius):'길이 '+Math.round(len)+(shape==='strip'?' · 폭 '+width:' · 부채꼴 103°'));
  return {direction,aimLabel,shape,length:len,width,radius,castRange:long,pulses,first,follow,finish,interval,hitsText,damageText,rangeText,durationText};
}

export function describeSkill(id,level=1,evolved=false,profile={}) {
  const s=getSkillStats(id,level,evolved);
  if(!s)return null;
  const chapter=profile.cleared||0,army=profile.jobChange===true&&chapter>=4;
  if(id==='jinwoo_w1'&&(!army||chapter<6))Object.assign(s,{name:'단검의 위압',pattern:'stun'});
  if(id==='jinwoo_e1'&&!army)Object.assign(s,{name:'은신 기습',pattern:'stealth'});
  if(id==='jinwoo_r1'&&!army)Object.assign(s,{name:'극한 집중',pattern:'focus',animation:'jinwoo_a_peak'});
  if(id==='jinwoo_r1'&&army&&chapter<9)Object.assign(s,{name:'기사단 협공',pattern:'command'});
  if(id==='jinwoo_w4')s.pattern='domain';
  if(s.pattern==='transform'&&s.slot==='r')s.duration+=5;
  const special={
    domain:'지정한 영역의 적에게 지속 피해를 주고 그 안의 그림자 공격력을 35% 높인다',
    focus:'방어막과 속도 증가를 얻고 전방을 연속으로 찌른다',
    swap:'사거리 안에서 가장 먼 편성 그림자와 위치를 바꾼 뒤 착지 지점을 공격한다'
  };
  s.description=special[s.pattern]||descriptions[s.pattern]||s.description;
  s.requirementLabel='Lv.'+s.unlockLevel+(s.requiresShadow?' · 성진우 첫 전직':'')+(s.needChapter?' · 스토리 '+s.needChapter+'장 완료':'')+(id==='jinwoo_r5'?' · 시전 시 베르 편성':'');
  if(s.slot==='passive'){
    s.passiveBonusText=passiveBonus[s.pattern](s.level);
    s.durationText='장착 중 지속';s.aimLabel='장착 중 발동';s.hitsText='지속 효과';s.damageText=s.passiveBonusText;s.rangeText='자신';
    return s;
  }
  Object.assign(s,delivery(s,profile));
  return s;
}
