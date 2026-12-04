import {HUNTERS, ART} from './data.js';
import {SKILLS,SKILL_BY_ID,EVOLUTIONS} from './skills.js';
import {TALENTS,JOBS,GEAR,GRADES,SLOTS,SHADOWS,STAT_NAMES} from './rpg-data.js';
import {DIFFICULTIES,GATES,BOSS_TACTICS} from './gates.js';
import {ENEMY_ROLES} from './enemy-tactics.js';
const el=(type,txt)=>Object.assign(document.createElement(type),{textContent:txt??''});
function section(title,columns,rows){
  const box=el('details'),summary=el('summary',title+' · '+rows.length),wrap=el('div'),table=el('table');
  wrap.className='table';const head=el('tr');columns.forEach(x=>head.append(el('th',x)));table.append(head);
  for(const row of rows){const tr=el('tr');for(const value of row)tr.append(el('td',value));table.append(tr);}
  wrap.append(table);box.append(summary,wrap);document.querySelector('#catalog').append(box);
}
const who=id=>HUNTERS[id]?.name||'공통';
for(const id of [...Object.keys(HUNTERS),'common']){
 const rows=SKILLS.filter(s=>s.hunter===id).map(s=>[s.slot.toUpperCase(),s.name, 'Lv.'+s.unlockLevel+(s.requiresShadow?' · 전직 및 스토리 '+s.needChapter+'장':''), s.description]);
 section(who(id)+' 스킬',['슬롯','이름','습득 조건','효과'],rows);
}
section('조합 진화',['기본 기술 Lv.5','함께 습득할 기술','진화'],EVOLUTIONS.map(e=>[SKILL_BY_ID[e.id].name,SKILL_BY_ID[e.partner].name+' Lv.'+e.partnerLevel,e.name]));
section('전직 경로',['헌터','레벨 1 → 20 → 40 → 60 → 80'],Object.entries(JOBS).flatMap(([id,paths])=>paths.map(path=>[who(id),path.join(' → ')])));
section('특성 트리',['헌터','이름','단계당 효과','단계당 비용','선행 특성','최대 단계'],
 Object.entries(TALENTS).flatMap(([id,nodes])=>nodes.map(node=>[
   who(id),node.title,STAT_NAMES[node.stat]+' +'+node.amount,node.cost+'점',
   node.requires?nodes.find(other=>other.id===node.requires).title+' Lv.2':'바로 투자 가능',node.max
 ])));
section('성진우 그림자 군단',['이름','스토리 해금','능력','소환 비용','사거리'],Object.values(SHADOWS).map(s=>[s.name,s.chapter+'장',s.ability,s.cost,s.range]));
section('장비',['부위','등급','장비','획득처'],Object.values(GEAR).map(i=>[SLOTS[i.slot],GRADES[i.grade],i.name,i.source]));
section('게이트',['이름','권장 레벨','목표 시간','임무'],GATES.map(g=>[g.name,g.recommendedLevel,g.minutes,g.description]));
section('난이도 배율',['난이도','일반 HP','공격력','스폰 빈도','속도','보스 HP','보상'],Object.values(DIFFICULTIES).map(d=>[d.name,d.hp,d.damage,d.spawn,d.speed,d.bossHp,d.reward]));
const encounterPatterns = {
 ant_queen:['소환','연쇄 원형 공격','독 지대'], giant:['타격','돌진','연쇄 원형 공격'],
 frost_monarch:['빙결 지대','연쇄 원형 공격','십자 공격'], beast_monarch:['돌진','갈래 공격','연속 돌진'],
 plague_monarch:['독 지대','소환','연쇄 원형 공격'], cerberus:['돌진','화염 지대','갈래 공격'],
 vulcan:['타격','화염 지대','연쇄 원형 공격'], metus:['소환','독 지대','십자 공격'],
 hwang_dongsuk:['정면 방어','돌진','갈래 공격'],
 igris:['타격','돌진','연쇄 원형 공격'], beru:['타격','돌진','연쇄 원형 공격']
};
const additionalBosses=Object.entries(encounterPatterns).map(([id,patterns])=>{
 const asset=ART.find(item=>item.id===id&&(item.category==='bosses'||item.category==='shadows'));
 return [asset.label,...patterns];
});
section('보스 공격 패턴',['보스','처음부터','2단계에서 추가','3단계에서 추가'],[...Object.values(BOSS_TACTICS),...additionalBosses]);
const aliases={pursue:'추적',detonate:'자폭',flank:'포위',charge:'돌진',ranged:'원거리',shield:'방패',assassin:'암살',support:'지원',summon:'소환',suicide:'자폭',chase:'추적',brute:'강공',summoner:'소환',bomber:'자폭',charger:'돌진',ranger:'원거리'};
section('몬스터 행동',['몬스터','기본 역할'],Object.entries(ENEMY_ROLES).map(([id,role])=>[ART.find(x=>x.id===id&&x.category==='enemies')?.label||id,aliases[role]||role]));
section('이미지 목록',['분류','이름','경로'],ART.map(a=>[a.category,a.label,a.src]));
