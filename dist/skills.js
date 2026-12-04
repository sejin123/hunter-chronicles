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
  ['mana','마력 순환','소모 자원 절약'], ['rage','분노 강화','고유 자원 회복'],
  ['firechain','불꽃 연쇄','연쇄 거리와 추가 타격'], ['command','군단 지휘','군단 지휘 시간과 피해'],
  ['magnet','마력 흡인','전리품 흡수 반경'], ['recovery','재생','전투 중 초당 회복량'],
];

const hunterIcons = {
  jinwoo:['dagger','command','extract','command'], haein:['combo','dodge','dagger','combo'],
  jongin:['burn','mana','burn','burn'], yoonho:['rage','hp','dodge','rage'],
};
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
  const multi = ['flurry','volley','legion','storm','chain'].includes(pattern);
  return {
    id: hunter+'_'+slot+(i+1), hunter, character:hunter, name, slot, type:slot, pattern,
    description:descriptions[pattern], unlockLevel:unlocks[slot][i], requiresShadow:requirement==='shadow',
    coefficient:coefficients[slot]*(1+i*.07), range:ranges[slot]+i*9, count:multi?3:1,
    cooldown:timings[slot]*(1+i*.055), cost:costs[slot], duration:durations[slot]+i*.25,
    status:['bleed','roar','stun','fireball','vortex','ignite','stealth','counter','transform','haste','guard'].includes(pattern)?pattern:null,
    maxLevel:5, animation:hunter+'_'+(slot==='r'?'b':'a')+'_peak', sound:slot==='r'?'ultimate':'skill',
    icon:'art/icons/'+hunterIcons[hunter][Math.min(slotOrder.indexOf(slot),3)]+'.webp',
  };
}

export const SKILLS = Object.entries(techniques).flatMap(([hunter,slots]) =>
  Object.entries(slots).flatMap(([slot,rows]) => rows.map((row,i) => buildTechnique(hunter,slot,row,i))));
SKILLS.push(...passiveList.map(([stat,name,description],i) => ({
  id:'passive_'+stat, hunter:'common',character:'common',name, description:description+' 증가',
  slot:'passive',type:'passive',pattern:stat, maxLevel:5,unlockLevel:1+Math.floor(i/4)*2,
  coefficient:0,range:0,count:0,cooldown:0,cost:0,duration:0,status:null,
  sound:'upgrade',animation:null,icon:'art/icons/'+passiveIcon[stat]+'.webp',
})));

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
    && (profile.level||1)>=s.unlockLevel && (!s.requiresShadow||profile.jobChange===true);
}
export function canEvolve(id,levels,evolved=[],profile={}) {
  const r=SKILL_BY_ID[id]?.evolution;
  return !!r && !evolved.includes(id) && (levels[id]||0)>=r.level && (levels[r.partner]||0)>=r.partnerLevel
    && (id!=='jinwoo_e1'||profile.jobChange===true);
}
export function getSkillStats(id,level=1,evolved=false) {
  const s=SKILL_BY_ID[id];
  if (!s) return null;
  const l=Math.max(1,Math.min(5,Math.floor(level)||1)), rank=l-1;
  const recipe=evolved?s.evolution:null;
  const count=id==='jinwoo_q2' ? [1,2,3,5,6][rank]+(recipe?2:0)
    : s.count+(s.slot==='passive'?0:Math.floor(l/2)+(recipe?2:0));
  return {...s,name:recipe?.name||s.name,pattern:recipe?.pattern||s.pattern,level:l,evolved:!!recipe,
    count,coefficient:s.coefficient*(1+.16*rank)*(recipe?1.32:1),range:Math.round(s.range*(1+.06*rank)*(recipe?1.2:1)),
    cooldown:Math.max(0,s.cooldown*(1-.035*rank)),duration:s.duration*(1+.10*rank),
    pierce:l>=3,homing:id==='jinwoo_q2'&&l>=5,bonusStatus:l>=4 && s.hunter==='jinwoo'?'bleed':s.status,
  };
}
export function describeSkill(id,level=1,evolved=false,profile={}) {
  const s=getSkillStats(id,level,evolved);
  if(!s) return null;
  if(!profile.jobChange && id==='jinwoo_w1') return {...s,name:'단검의 위압',pattern:'stun',description:descriptions.stun};
  if(!profile.jobChange && id==='jinwoo_e1') return {...s,name:'은신 기습',pattern:'stealth',description:descriptions.stealth};
  if(!profile.jobChange && id==='jinwoo_r1') return {...s,name:'극한 집중',pattern:'focus',description:'감각을 집중해 방어태세를 갖추고 빠른 참격을 이어간다'};
  return s;
}
