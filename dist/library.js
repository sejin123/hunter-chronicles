import { ART, CHAPTERS, FREE_GATE, HUNTERS } from './data.js';
import { buildEncounter } from './gates.js';
import { DEFAULT_BINDINGS, keyLabel, missionKeys } from './hub.js';

const TITLES = {
  campaign: '캠페인',
  archive: '에셋 도감',
  guide: '조작 가이드',
  settings: '설정',
};

const CATEGORIES = {
  hunters: '헌터 모션',
  portraits: '인물 초상',
  enemies: '몬스터',
  bosses: '보스',
  shadows: '그림자 군단',
  maps: '전장',
  props: '전장 기물',
  items: '아이템',
  story: '스토리 장면',
  icons: '스킬·상태 아이콘',
  ui: '화면 요소',
  vfx: '전투 이펙트',
};

const ASSET_GROUPS = new Map(
  Object.keys(CATEGORIES).map(category => [category, ART.filter(item => item.category === category)])
);
const ASSET_LOOKUP = new Map(ART.map(asset => [asset.src, asset]));
const STORY_CHAPTERS = [...Object.values(CHAPTERS).flat(), FREE_GATE];

const CONTROL_GROUPS = [
  ['이동',['up','left','down','right']], ['전투 기술',['q','w','e']], ['궁극기',['r']],
  ['회피',['dodge']], ['포션 사용',['potion']], ['상호작용',['interact']], ['능력치 정보',['info']], ['일시정지 · 재개',['pause']],
];

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content != null) node.textContent = content;
  return node;
}

function button(className, label) {
  const node = element('button', className, label);
  node.type = 'button';
  return node;
}

function entryImage(src, className) {
  const image = element('img', className);
  image.src = src;
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  return image;
}

function chapterCover(chapter) {
  for (const [category, id] of [['story', chapter.story], ['maps', chapter.map]]) {
    const asset = ASSET_LOOKUP.get(`art/${category}/${id}.webp`);
    if (asset) return entryImage(asset.src, 'library-chapter-image');
  }
  return null;
}

function renderCampaign(body, dialog, options) {
  const id = typeof options.hunter === 'string' ? options.hunter : options.hunter?.id;
  const hunter = HUNTERS[id] ?? Object.values(HUNTERS)[0];
  const profile = options.save?.profiles?.[hunter.id];
  const chapters = CHAPTERS[hunter.id] ?? [];
  const cleared = Math.min(chapters.length, Math.max(0, Number(profile?.cleared) || 0));
  const summary = element('div', 'library-summary');
  summary.style.setProperty('--hunter-color', hunter.color);
  summary.append(
    element('strong', 'library-hunter-name', hunter.name),
    element('span', 'library-hunter-title', hunter.title),
    element('span', 'library-summary-count', `${cleared} / ${chapters.length}장 완료`),
  );
  body.append(summary);

  const list = element('ul', 'library-chapters');
  for (const chapter of [...chapters, FREE_GATE]) {
    const free = chapter.number === 0;
    const locked = !free && chapter.number > cleared + 1;
    const completed = !free && chapter.number <= cleared;
    const title = free ? '자유 임무' : `${chapter.number}장`;
    const row = element('li', 'library-chapter');
    const target = button('library-chapter-button');
    const cover = chapterCover(chapter);
    const copy = element('span', 'library-chapter-copy');
    const heading = element('span', 'library-chapter-heading');
    const status = locked ? '잠김' : completed ? '완료' : '선택 가능';
    heading.append(
      element('span', 'library-chapter-number', title),
      element('strong', 'library-chapter-name', chapter.title),
      element('span', `library-status${completed ? ' is-completed' : ''}`, status),
    );
    const mission=free?chapter:buildEncounter({mode:'story',hunter:hunter.id,chapter:chapter.number});
    copy.append(heading,element('span','library-chapter-objective',missionKeys(mission.objective,options.settings?.bindings)));
    const personal = options.save?.profiles?.[id]?.records?.['story:'+chapter.number+':'+(options.difficulty || 'NORMAL')];
    if(personal?.clears)copy.append(element('span','library-locked-reason','최고 '+personal.rank+' · 최소 피해 '+personal.damage+' · 최단 '+Math.round(personal.time)+'초'));
    if (locked) copy.append(element('span', 'library-locked-reason', `${chapter.number - 1}장 완료 후 해금`));
    if (cover) target.append(cover);
    target.append(copy);
    target.disabled = locked;
    target.dataset.chapter = String(chapter.number);
    target.addEventListener('click', () => {
      dialog.close();
      options.onChapter?.(chapter.number);
    });
    row.append(target);
    list.append(row);
  }
  body.append(list);
}

function usedInChapter(asset, chapter) {
  switch (asset.category) {
    case 'maps':
      return chapter.map === asset.id || chapter.secondaryMap === asset.id;
    case 'story':
      return chapter.story === asset.id || chapter.resultStory === asset.id;
    case 'bosses':
      return chapter.boss === asset.id || chapter.bosses?.includes(asset.id);
    case 'props':
    case 'enemies':
    case 'items':
    case 'shadows':
      return chapter[asset.category]?.includes(asset.id) || chapter.unlock?.[asset.category]?.includes(asset.id);
    case 'portraits':
      return [...(chapter.dialogue ?? []), ...(chapter.resultDialogue ?? [])].some(line => line.portrait === asset.id);
    default:
      return false;
  }
}

function archiveUse(asset) {
  const matches = STORY_CHAPTERS.filter(chapter => usedInChapter(asset, chapter));
  if (matches.length === STORY_CHAPTERS.length) return '모든 캠페인 · 자유 임무';
  if (matches.length) {
    const use = matches.slice(0, 2).map(chapter => chapter.number === 0
      ? '자유 임무'
      : `${HUNTERS[chapter.hunter].name} ${chapter.number}장`);
    const more = matches.length - use.length;
    return more > 0 ? `${use.join(' · ')} 외 ${more}` : use.join(' · ');
  }
  const hunter = Object.values(HUNTERS).find(record => asset.id.startsWith(record.id) || asset.id === record.skillIcon);
  if (hunter) return `${hunter.name} · 공용`;
  if (asset.category === 'hunters' && asset.id.startsWith('beast_')) return '백윤호 · 야수화';
  if (['ui', 'icons', 'vfx'].includes(asset.category)) return '전투 공용';
  return '관련 챕터 정보 없음';
}

let selectedCategory = 'hunters';

function renderArchive(body) {
  const tabs = element('div', 'library-category-list');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', '에셋 분류');
  const summary = element('p', 'library-archive-count');
  summary.setAttribute('aria-live', 'polite');
  const gallery = element('ul', 'library-gallery');
  const categoryButtons = new Map();

  function showCategory(category) {
    selectedCategory = category;
    const assets = ASSET_GROUPS.get(category);
    summary.textContent = `${CATEGORIES[category]} ${assets.length}개 · 전체 ${ART.length}개`;
    for (const [key, control] of categoryButtons) {
      control.setAttribute('aria-pressed', String(key === category));
    }
    const cards = assets.map(asset => {
      const card=element('li','library-asset');
      card.tabIndex=0;
      const imageFrame = element('div', 'library-asset-frame');
      imageFrame.dataset.category = asset.category;
      imageFrame.append(entryImage(asset.src, 'library-asset-image'));
      const caption = element('div', 'library-asset-caption');
      const use = archiveUse(asset);
      caption.append(
        element('strong', 'library-asset-name', asset.label),
        element('span', 'library-asset-meta', use),
        element('span', 'library-asset-source', '출처 · 게임 아트 키트'),
      );
      card.append(imageFrame, caption);
      return card;
    });
    gallery.replaceChildren(...cards);
    body.scrollTop = 0;
  }

  for (const [key, label] of Object.entries(CATEGORIES)) {
    const items = ASSET_GROUPS.get(key);
    if (!items.length) continue;
    const control = button('library-category', `${label} ${items.length}`);
    control.addEventListener('click', () => showCategory(key));
    tabs.append(control);
    categoryButtons.set(key, control);
  }
  body.append(tabs, summary, gallery);
  showCategory(selectedCategory);
}

function renderGuide(body, options) {
  const bindings={...DEFAULT_BINDINGS,...options.settings?.bindings};
  const rows=CONTROL_GROUPS.map(([label,actions])=>[label,actions.map(action=>keyLabel(bindings[action]))]);
  rows.push(['성장 보상 선택',['1','2','3']],['메뉴 이동 및 선택',['↑','↓','←','→','Enter']],['다음 · 이전 항목',['Tab','Shift+Tab']],['이전 화면',['Esc']]);
  const list = element('dl', 'library-controls');
  for (const [action, ...groups] of rows) {
    const row = element('div', 'library-control-row');
    const name = element('dt', '', action);
    const keys = element('dd', 'library-control-keys');
    for (const [index, group] of groups.entries()) {
      if (index > 0) keys.append(element('span', 'library-key-alternative', '또는'));
      const set = element('span', 'library-key-set');
      for (const key of group) set.append(element('kbd', '', key));
      keys.append(set);
    }
    row.append(name, keys);
    list.append(row);
  }
  const hint = element('p', 'library-guide-note', '기본 공격은 자동입니다. 전장 목표를 모두 달성하면 승리합니다. 체력이 0이 되거나 보호 대상을 잃으면 실패합니다. 공격 예고를 피하고, 문이나 추출 대상에 가까이 가서 상호작용하세요. 터치 화면에서는 패드로 이동하고 기술 버튼을 누릅니다.');
  const aim=element('p','library-guide-note',options.settings?.aim==='direction'
    ? '이동 방향 조준 중입니다. 정지하면 마지막 이동 방향으로 기술을 사용합니다.'
    : '자동 조준 중입니다. 공격할 수 있는 적은 전장에 표식이 생깁니다. 회피와 돌진은 입력 중인 이동 방향을 따르며, 정지 중에는 마지막 방향을 사용합니다.');
  body.append(list,hint,aim);
}

function renderSettings(body, dialog, options) {
  const list = element('div', 'library-settings');
  for (const { key, id, label, info } of [
    { key: 'muted', id: 'muteBtn', label: '음소거', info: '배경음악과 효과음 재생을 끕니다.' },
    { key: 'reducedMotion', id: 'motionBtn', label: '움직임 줄이기', info: '화면 흔들림과 강한 전투 연출을 줄입니다.' },
  ]) {
    let checked = Boolean(options.settings?.[key]);
    const row = element('div', 'library-setting');
    const text = element('div', 'library-setting-copy');
    const detail = element('p', '', info);
    detail.id = `${id}Info`;
    text.append(element('strong', '', label), detail);
    const toggle = button('library-toggle');
    toggle.id = id;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-describedby', detail.id);
    const apply = () => {
      toggle.setAttribute('aria-pressed', String(checked));
      toggle.textContent = checked ? '켜짐' : '꺼짐';
    };
    apply();
    toggle.addEventListener('click', () => {
      checked = !checked;
      apply();
      options.onSetting?.(key, checked);
    });
    row.append(text, toggle);
    list.append(row);
  }

  const resetRow = element('div', 'library-setting library-setting-danger');
  const text = element('div', 'library-setting-copy');
  text.append(element('strong', '', '기록 초기화'), element('p', '', '모든 헌터의 캠페인 진행, 레벨, 해금 기록을 지웁니다.'));
  const reset = button('library-danger', '기록 초기화');
  reset.id = 'resetProgressBtn';
  reset.addEventListener('click', () => {
    if (!window.confirm('모든 헌터의 진행 기록을 초기화할까요?')) return;
    options.onReset?.();
    if (dialog.open) dialog.close();
  });
  resetRow.append(text, reset);
  list.append(resetRow);
  body.append(list);
}

export function openPanel(kind, options = {}) {
  const dialog = document.querySelector('#panelDialog');
  if (!dialog || !Object.hasOwn(TITLES, kind)) return;
  const opener=document.activeElement;
  dialog.classList.add('library-dialog');
  dialog.dataset.panel = kind;
  dialog.setAttribute('aria-labelledby', 'libraryPanelTitle');

  const header = element('header', 'library-header');
  const heading = element('h2', 'library-title', TITLES[kind]);
  heading.id = 'libraryPanelTitle';
  const close = button('library-close', '닫기');
  close.autofocus = true;
  close.addEventListener('click', () => dialog.close());
  header.append(heading, close);
  const body = element('div', 'library-body');
  dialog.replaceChildren(header, body);

  const render = {
    campaign: () => renderCampaign(body, dialog, options),
    archive: () => renderArchive(body),
    guide: () => renderGuide(body, options),
    settings: () => renderSettings(body, dialog, options),
  };
  render[kind]();
  if(!dialog.open){
    dialog.addEventListener('close',()=>{
      if(opener?.isConnected&&!opener.closest('[hidden]')&&!document.querySelector('dialog[open]'))opener.focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
  }
  const initial=kind==='campaign'?body.querySelector('button[data-chapter]:not(:disabled):not(:has(.is-completed))'):
    kind==='archive'?body.querySelector('[aria-pressed=true]'):null;
  (initial||close).focus();
}
