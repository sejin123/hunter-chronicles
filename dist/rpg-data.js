import { ART, CHAPTERS } from './data.js';

export const HUNTER_IDS = Object.keys(CHAPTERS);
export const SLOTS = {weapon:'무기', armor:'방어구', ring:'반지', necklace:'목걸이', rune:'룬'};
export const GRADES = ['일반', '희귀', '영웅', '전설'];
export const LEVEL_CAP = 100;
export const PROMOTION_LEVELS = [1,20,40,60,80];
export const JOBS = {
  jinwoo:[['E급 헌터','네크로맨서','그림자 지휘자','그림자 군주','완전한 그림자 군주']],
  haein:[['S급 검사','섬광 검사','검무의 달인','초월 검성','섬광의 검성'],['S급 검사','빛의 검사','광휘의 기사','빛의 검성','찬란한 심판자']],
  jongin:[['S급 화염 마법사','폭염 마법사','화염술사','대마법사','재앙의 화염술사'],['S급 화염 마법사','화상술사','지옥불 마법사','염룡술사','불멸의 화염왕']],
  yoonho:[['S급 야수형 헌터','맹수 전사','광전사','백호의 화신','광폭의 야수왕'],['S급 야수형 헌터','야수 수호자','철벽의 맹수','백호 수호왕','불멸의 백호']]
};
export const MASTERY = {
 jinwoo:{rank:'헌터 / 시스템 플레이어',growth:'시스템 성장',stage:'전직',trial:'전직 시험',final:'최종 전직 완료'},
 haein:{rank:'협회 S급',growth:'검술 숙련',stage:'검술 전문화',trial:'검술 숙련 시험',final:'검술 숙련 완성'},
 jongin:{rank:'협회 S급',growth:'화염·마력 숙련',stage:'화염술 전문화',trial:'화력 제어 시험',final:'화염 제어 완성'},
 yoonho:{rank:'협회 S급',growth:'야수화 숙련',stage:'야수화 전문화',trial:'야수 제어 시험',final:'야수 제어 완성'}
};
// Each specialty develops a different active technique at each mastery trial.
export const MASTERY_TECHNIQUES = {
 haein:[['haein_q2','haein_w1','haein_e1','haein_r2'],['haein_e2','haein_w3','haein_w4','haein_r3']],
 jongin:[['jongin_q2','jongin_w4','jongin_e4','jongin_r2'],['jongin_w3','jongin_e2','jongin_q4','jongin_r3']],
 yoonho:[['yoonho_q4','yoonho_e2','yoonho_e3','yoonho_r3'],['yoonho_w2','yoonho_e4','yoonho_w4','yoonho_r2']]
};
export const TRIAL_NAMES={jinwoo:'기사단의 전직 시험',haein:'검성의 분신 시험',jongin:'불꽃의 마력 시험',yoonho:'백호의 분노 시험'};
export const ATTRIBUTES={strength:'근력',agility:'민첩',vitality:'체력',intellect:'지능',sense:'감각'};
export const STAT_NAMES={hp:'최대 체력',mp:'최대 자원',attack:'공격력',defense:'방어력',speed:'이동 속도',haste:'공격 속도',crit:'치명타 확률',range:'공격 범위',shadow:'그림자 위력',leech:'흡혈',burn:'화상 피해',regen:'재생',bleed:'출혈',poison:'독 피해'};
const tree = {
  jinwoo:[['암살','attack','crit'],['그림자 군단','mp','shadow'],['권능','range','haste']],
  haein:[['치명타','crit','attack'],['검기','range','attack'],['기동성','speed','haste']],
  jongin:[['폭발','range','crit'],['화상','burn','attack'],['마력','mp','haste']],
  yoonho:[['광폭화','haste','bleed'],['생존','hp','defense'],['흡혈','leech','regen']]
};
const increment={attack:2,crit:2,mp:7,shadow:7,range:4,haste:3,speed:4,burn:9,bleed:7,hp:10,defense:2,leech:1,regen:0.35};
export const TALENTS = Object.fromEntries(Object.entries(tree).map(([hunter,branches])=>[hunter,branches.flatMap(([branch,first,second],i)=>[
  {id:'branch'+i+'a',branch,title:branch+' 수련',stat:first,amount:increment[first],cost:1,max:5},
  {id:'branch'+i+'b',branch,title:branch+' 숙련',stat:second,amount:increment[second],cost:2,max:5,requires:'branch'+i+'a'}
])]));
const gear=[
 ['training','훈련용 무기','weapon',0,'ice_dagger',{attack:3},'협회 보급소'],
 ['leather','헌터 방호복','armor',0,'shadow_rune',{hp:12,defense:1},'협회 보급소'],
 ['bronze','수련의 반지','ring',0,'system_key',{crit:2},'협회 보급소'],
 ['pendant','마력 펜던트','necklace',0,'mana_potion',{mp:9},'협회 보급소'],
 ['ward','수호의 룬','rune',0,'shadow_rune',{defense:2},'협회 보급소'],
 ['fang','카사카의 독니','weapon',1,'kasaka_fang',{attack:7,poison:5},'인스턴스 던전 / 정예 전리품'],
 ['guard','기사의 갑주','armor',1,'shadow_rune',{hp:24,defense:4},'정예 기사 / 게이트 클리어'],
 ['swift','질풍의 반지','ring',1,'system_key',{haste:6,speed:6},'게이트 클리어'],
 ['ember','화염술사의 부적','necklace',1,'greed_orb',{mp:12,burn:9},'레드 게이트 / 정예 전리품'],
 ['relic','연격의 룬','rune',1,'shadow_rune',{haste:6,attack:3},'게이트 클리어'],
 ['demon','악마왕의 단검','weapon',2,'ice_dagger',{attack:14,haste:8},'악마성 / 보스 전리품','jinwoo'],
 ['light','빛의 검','weapon',2,'ice_dagger',{attack:12,range:14},'상위 게이트 / 보스 전리품','haein'],
 ['orb','탐욕의 구슬','weapon',2,'greed_orb',{attack:13,burn:15},'상위 게이트 / 보스 전리품','jongin'],
 ['claw','야수왕의 발톱','weapon',2,'kasaka_fang',{attack:11,bleed:12,leech:2},'상위 게이트 / 보스 전리품','yoonho'],
 ['citadel','성채의 갑주','armor',2,'shadow_rune',{hp:46,defense:7},'레이드 / 보스 전리품'],
 ['monarch','그림자 군주의 반지','ring',3,'system_key',{mp:22,shadow:26},'상위 레이드 / 보스 전리품','jinwoo'],
 ['star','새벽별 목걸이','necklace',3,'greed_orb',{crit:9,attack:11},'상위 레이드 / 보스 전리품'],
 ['crown','군주의 각인','rune',3,'shadow_rune',{hp:25,haste:10,range:9},'상위 레이드 / 보스 전리품']
];
export const GEAR=Object.fromEntries(gear.map(([id,name,slot,grade,icon,stats,source,hunter])=>[id,{id,name,slot,grade,icon:'art/items/'+icon+'.webp',stats,source,hunter:hunter||null,price:[45,120,350,900][grade]}]));
const shadowTable = [
 ['igris','검의 돌진',3,35,110],['iron','철벽 도발',2,22,78],['tank','돌진과 넉백',2,24,80],
 ['tusk','주술 포격',3,34,190],['kaisel','공중 지원',3,27,160],['beru','고속 추격',4,41,125],
 ['bellion','군단 지휘',5,50,140],['shadow_knight','근접 지원',1,16,72],['shadow_mage','원거리 지원',2,22,155],
 ['shadow_infantry','진형 유지',1,14,64],['jima','수호 공격',2,24,84],['greed','암습',3,30,94]
];
export const SHADOWS=Object.fromEntries(shadowTable.map(([id,ability,grade,cost,range])=>[id,{
 id,name:ART.find(a=>a.category==='shadows'&&a.id===id)?.label||id,ability,grade,cost,range,
 chapter:CHAPTERS.jinwoo.find(c=>c.unlock?.shadows?.includes(id))?.number||13
}]));
