import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { AdventureRun } from '../dist/adventure-run.js';
import { createSave } from '../dist/progression.js';
import { exercise, strategies } from './rebirth-qa.mjs';

const hunter = 'jinwoo';
const chapter = 1;
const difficulty = 'NORMAL';
const seeds = [37, 43, 79, 113, 173, 229, 311, 433, 577, 701];
const beforeValue = 1;
const settings = { hunter, chapter, difficultyId: difficulty };
const afterValue = new AdventureRun(settings).bossDamage;
const adjacentChapterValue = new AdventureRun({ ...settings, chapter: 2 }).bossDamage;
assert.notEqual(afterValue, beforeValue, 'The two settings must use different boss damage values.');
assert.equal(adjacentChapterValue, beforeValue, 'The adjacent chapter keeps the baseline boss damage.');

const rows = seeds.flatMap((seed, variant) => [
  ['before', beforeValue], ['after', undefined],
].map(([group, bossDamage]) => {
  // The after group deliberately omits the override and uses the shipped default.
  const play = exercise({ profile: createSave().profiles[hunter], chapter, seed, difficulty,
    style: strategies.qwe, variant, bossDamage });
  return {
    group, seed, bossDamage: bossDamage ?? afterValue, won: play.won,
    grade: play.rank, kills: play.kills, seconds: play.time, failureReason: play.won ? null : play.reason,
    damageTaken: play.damageTaken, endHp: play.hp, maxHp: play.maxHP,
  };
}));

function summarizeRange(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const midpoint = Math.floor(sorted.length / 2);
  const median = (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[midpoint]) / 2;
  return { min: sorted[0], median: Number(median.toFixed(2)), max: sorted.at(-1) };
}

function summarize(group) {
  const runs = rows.filter(row => row.group === group);
  const wins = runs.filter(row => row.won).length;
  return {
    count: runs.length, wins, failures: runs.length - wins,
    grades: Object.fromEntries(['S', 'A', 'B'].map(grade => [grade, runs.filter(run => run.grade === grade).length])),
    seconds: summarizeRange(runs.map(run => run.seconds)),
    damageTaken: summarizeRange(runs.map(run => run.damageTaken)),
    endHp: summarizeRange(runs.map(run => run.endHp)),
    kills: summarizeRange(runs.map(run => run.kills)),
  };
}

const before = summarize('before');
const after = summarize('after');
assert.equal(before.count, 10);
assert.equal(after.count, 10);
assert.equal(after.wins, before.wins, 'The selected value preserves the baseline clear count.');
assert.equal(after.seconds.median, before.seconds.median, 'The selected value preserves median play duration.');
assert(after.damageTaken.median > before.damageTaken.median, 'The selected value increases median damage taken.');
assert(rows.every(row => row.won ? ['S', 'A', 'B'].includes(row.grade) : row.failureReason), 'Record the actual game grade or reason on every run.');

const report = {
  rubric: '카드 3 · C18–C21',
  testedAt: new Date().toISOString(),
  scenario: { hunter, chapter, title: '이중 던전', mode: 'story', difficulty,
    profile: '매 시도 신규 성진우 저장 데이터 및 기본 장비·기술', seeds,
    input: '같은 시드와 조작 규칙을 맞춘 자동 플레이. 초당 30회 입력하며 이동, 회피, Q/W/E, 포션을 사용한다.' },
  parameter: { key: 'bossDamage', name: '보스 공격 피해 배율', before: beforeValue, after: afterValue,
    afterUsesShippedDefault: true, adjacentChapterValue },
  scoring: '게임은 S/A/B 결과 등급을 표시한다. 처치 수는 별도 수치로 기록했다.',
  before, after, rows,
  selection: {
    value: afterValue,
    rationale: `누적 피격 중앙값이 ${before.damageTaken.median.toFixed(2)}에서 ${after.damageTaken.median.toFixed(2)}로 높아졌다. ` +
      `두 조건 모두 ${after.wins}/${after.count}회 클리어했고 플레이 시간 중앙값은 ${after.seconds.median.toFixed(2)}초로 같았다. ` +
      `조정 후 가장 낮은 종료 체력은 ${after.endHp.min.toFixed(2)}였다.`,
  },
};

await writeFile(new URL('../dist/evidence/rebirth-t02-difficulty.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(report.selection.rationale);
