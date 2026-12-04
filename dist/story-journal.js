import { ART, CHAPTERS, HUNTERS } from './data.js';

const artById = new Map(ART.map(asset => [asset.category + '/' + asset.id, asset]));
const stylesheet = new URL('./story-journal.css', import.meta.url);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function assetImage(asset, className, alt) {
  const image = element('img', className);
  image.src = new URL('./' + asset.src, import.meta.url);
  image.alt = alt;
  image.decoding = 'async';
  return image;
}

function artFigure(asset) {
  const figure = element('figure', 'story-journal-art');
  figure.append(assetImage(asset, '', asset.label));
  return figure;
}

function dialogueList(lines = []) {
  const list = element('ul', 'story-journal-lines');
  for (const line of lines) {
    const row = element('li', 'story-journal-line');
    const portrait = artById.get('portraits/' + line.portrait);
    if (portrait) row.append(assetImage(portrait, 'story-journal-portrait', ''));
    const copy = element('div', 'story-journal-line-copy');
    copy.append(
      element('strong', '', line.speaker),
      element('p', '', line.text),
    );
    row.append(copy);
    list.append(row);
  }
  return list;
}

function renderBriefing(chapter, introArt) {
  const section = element('section', 'story-journal-section');
  const illustration = introArt || artById.get('maps/' + chapter.map);
  section.append(
    element('h3', '', '작전 전 기록'),
    element('p', 'story-journal-copy', chapter.objective),
  );
  const sequence=element('ol','story-mission-sequence');
  for(const stage of chapter.stages){
    const text=stage.text||stage.label;
    const target=stage.seconds ? stage.seconds+'초' : stage.target>1 ? stage.target+'회' : '';
    const extra=stage.requiredAction ? '장착한 '+({e:'전술기',w:'광역기',dodge:'회피'}[stage.requiredAction]||'기술')+' 1회 사용' : stage.burnBurst ? '화상 폭발 1회' : '';
    const condition=target && !text.includes(String(stage.seconds||stage.target)) ? ' · '+target : '';
    sequence.append(element('li','',text+condition+(extra?' · '+extra:'')));
  }
  section.append(sequence);
  if (illustration) section.append(artFigure(illustration));
  if (chapter.dialogue?.length) section.append(dialogueList(chapter.dialogue));
  return section;
}

function renderOutcome(chapter, hunter, isFinal, introArt) {
  const section = element('section', 'story-journal-section');
  const outcomeArt = artById.get('story/' + chapter.resultStory);
  const illustration = outcomeArt !== introArt && outcomeArt;
  section.append(element('h3', '', isFinal ? '엔딩' : '작전 후 기록'));
  if (illustration) section.append(artFigure(illustration));
  if (isFinal) section.append(element('p', 'story-journal-copy', HUNTERS[hunter].name + '의 캠페인을 완주했습니다.'));
  if (chapter.resultDialogue?.length) {
    section.append(dialogueList(chapter.resultDialogue));
  } else if (!isFinal && !illustration) {
    section.append(element('p', 'story-journal-copy', '작전을 완료했습니다.'));
  }
  return section;
}

function renderRewards(chapter, hunter, result) {
  const section = element('section', 'story-journal-section');
  section.append(element('h3', '', '최초 클리어 보상'));
  const rewards = element('ul', 'story-journal-rewards');
  const unlock = result?.unlocks || chapter.unlock || {};
  const add = label => rewards.append(element('li', '', label));

  add('첫 클리어 경험치와 골드');
  if (unlock.jobChange) add('그림자 추출 기록 · 전직 시험 완료 후 군단 편성');
  for (const [category, ids] of [['shadows', unlock.shadows], ['items', unlock.items]]) {
    for (const id of ids || []) add(artById.get(category + '/' + id)?.label || id);
  }
  section.append(rewards);
  return section;
}

function createDialog() {
  if (!document.getElementById('storyJournalStyles')) {
    const link = element('link');
    link.id = 'storyJournalStyles';
    link.rel = 'stylesheet';
    link.href = stylesheet;
    document.head.append(link);
  }

  const dialog = element('dialog', 'story-journal');
  dialog.id = 'storyJournalDialog';
  dialog.setAttribute('aria-labelledby', 'storyJournalTitle');
  document.body.append(dialog);
  return dialog;
}

export function openStoryJournal(hunter, chapter, options = {}) {
  const campaign = Object.hasOwn(CHAPTERS, hunter) && CHAPTERS[hunter];
  const entry = campaign && Number.isInteger(chapter) && campaign[chapter - 1];
  if (!entry) return false;

  const dialog = document.getElementById('storyJournalDialog') || createDialog();
  const opener = document.activeElement;
  const title = element('h2', '', chapter + '장 · ' + entry.title);
  title.id = 'storyJournalTitle';
  const close = element('button', 'story-journal-close', '닫기');
  close.type = 'button';
  close.autofocus = true;
  close.addEventListener('click', () => dialog.close());

  const heading = element('div', 'story-journal-heading');
  heading.append(element('p', '', HUNTERS[hunter].name+'의 작전 기록 · '+(hunter==='jinwoo'?'원작 사건을 재구성한 캠페인':'원작 배경의 헌터별 게임용 작전')), title);
  const header = element('header', 'story-journal-header');
  header.append(heading, close);

  const content = element('div', 'story-journal-body');
  const isFinal = chapter === campaign.length;
  const introArt = isFinal && entry.story === entry.resultStory
    ? undefined
    : artById.get('story/' + entry.story);
  content.append(renderBriefing(entry, introArt));
  const cleared = options.clear === true;
  if (cleared) {
    content.append(
      renderOutcome(entry, hunter, isFinal, introArt),
      renderRewards(entry, hunter, options.result),
    );
  } else {
    content.append(element('p', 'story-journal-locked', '작전을 클리어하면 이후 기록과 보상을 볼 수 있습니다.'));
  }
  dialog.replaceChildren(header, content);

  if (!dialog.open) {
    dialog.addEventListener('close', () => {
      if (!dialog.open && opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    }, { once: true });
    dialog.showModal();
  }
  close.focus();
  return true;
}
