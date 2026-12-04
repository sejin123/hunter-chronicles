const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');
const { launch, writeEvidence } = require('./browser-support.cjs');
const { BrowserDriver } = require('./browser-driver.cjs');
const { openGame, startRun, snapshot, eventuallyStatus } = require('./browser.cjs');

const requiredMs = 10 * 60 * 1000;
const playable = (state) => state.status === 'running';
const terminal = (state) => state.status === 'won' || state.status === 'lost';

function summarize(state) {
  return {
    status: state.status,
    hunter: state.hunter,
    chapter: state.chapter,
    time: state.time,
    player: { x: state.player?.x, y: state.player?.y, hp: state.player?.hp },
    controls: state.controls,
    objective: state.objective?.type,
  };
}

async function endurance(browser, url) {
  const { context, page, errors } = await openGame(browser, url);
  const driver = new BrowserDriver(page);
  const evidence = {
    status: 'incomplete',
    startedAt: null,
    requiredMs,
    checkpoints: [],
    actions: driver.actions,
    terminalStates: [],
  };
  let started = null;
  try {
    await startRun(page);
    const ready = await eventuallyStatus(page, (state) => playable(state) && state.time > 0.2);
    await driver.run(ready);
    const first = await eventuallyStatus(page, (state) => playable(state) &&
      state.time > ready.time && Math.hypot(state.player.x - ready.player.x, state.player.y - ready.player.y) > 8);
    started = performance.now();
    evidence.startedAt = new Date().toISOString();
    evidence.firstActiveState = summarize(first);
    let nextCheckpoint = 60_000;
    let cumulativeGameSeconds = 0;
    let lastGameSeconds = first.time;
    while (performance.now() - started < requiredMs) {
      const elapsed = performance.now() - started;
      const state = await snapshot(page);
      if (state.time >= lastGameSeconds) cumulativeGameSeconds += state.time - lastGameSeconds;
      lastGameSeconds = state.time;
      if (terminal(state)) {
        evidence.terminalStates.push({ elapsedMs: Math.round(elapsed), status: state.status, gameSeconds: state.time });
        await driver.retry();
        lastGameSeconds = 0;
      } else if (state.status === 'choosing') {
        await driver.choose();
      } else if (playable(state)) {
        await driver.run(state);
      } else {
        throw new Error('Unexpected state during continuous play: ' + JSON.stringify(summarize(state)));
      }
      if (elapsed >= nextCheckpoint) {
        evidence.checkpoints.push({
          elapsedMs: Math.round(elapsed),
          cumulativeGameSeconds: Number(cumulativeGameSeconds.toFixed(2)),
          actions: { ...driver.actions },
          completedRuns: evidence.terminalStates.length,
          consoleErrors: errors.length,
        });
        nextCheckpoint += 60_000;
        console.log(JSON.stringify(evidence.checkpoints.at(-1)));
        await writeEvidence('browser-endurance.json', evidence);
      }
      await delay(85);
    }
    const last = await snapshot(page);
    if (last.time >= lastGameSeconds) cumulativeGameSeconds += last.time - lastGameSeconds;
    evidence.finalState = summarize(last);
    evidence.cumulativeGameSeconds = Number(cumulativeGameSeconds.toFixed(2));
    assert(cumulativeGameSeconds >= 480, 'Simulation advanced for less than 8 of the 10 minutes');
    assert(driver.actions.movement >= 100, 'Continuous movement was not exercised');
    assert(evidence.terminalStates.length >= 3, 'Run transitions were not exercised throughout the session');
    assert.deepEqual(errors, []);
    evidence.status = 'pass';
  } catch (error) {
    evidence.status = 'fail';
    evidence.error = error.message;
  } finally {
    evidence.realElapsedMs = started === null ? 0 : Math.round(performance.now() - started);
    evidence.finishedAt = new Date().toISOString();
    evidence.consoleErrors = errors;
    if (evidence.status === 'pass') {
      evidence.checkpoints.push({
        elapsedMs: evidence.realElapsedMs,
        cumulativeGameSeconds: evidence.cumulativeGameSeconds,
        actions: { ...driver.actions },
        completedRuns: evidence.terminalStates.length,
        consoleErrors: errors.length,
      });
    }
    await driver.clear().catch(() => {});
    await context.close();
    await writeEvidence('browser-endurance.json', evidence);
  }
  return evidence;
}

if (require.main === module) {
  (async () => {
    const instance = await launch();
    try {
      const evidence = await endurance(instance.browser, process.env.BROWSER_TEST_URL || instance.url);
      console.log(JSON.stringify(evidence, null, 2));
      if (evidence.status !== 'pass') process.exitCode = 1;
    } finally {
      await instance.close();
    }
  })().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
