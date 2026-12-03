const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');
const { launch, trackErrors, writeEvidence } = require('./browser-support.cjs');
const { BrowserDriver } = require('./browser-driver.cjs');

const saveKey = 'gatechronicles.save.v1';
const settingsKey = 'gatechronicles.settings.v1';

async function snapshot(page) {
  return page.evaluate(() => window.gameStatus());
}

async function openGame(browser, url, viewport = { width: 1366, height: 768 }, initScript = null) {
  const context = await browser.newContext({ viewport });
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.gameStatus === 'function');
  return { context, page, errors };
}

async function startRun(page, hunter = 'jinwoo') {
  await page.locator(`[data-hunter="${hunter}"]`).click();
  await page.locator('#launch').click();
  await page.locator('#battleCanvas').waitFor({ state: 'visible' });
  await page.locator('#pauseBtn').waitFor({ state: 'visible' });
}

async function measureLayout(page) {
  const box = await page.locator('#battleCanvas').boundingBox();
  assert(box && box.width > 500 && box.height > 260, 'Playing area is unavailable');
  const viewport = page.viewportSize();
  assert(box.x >= -1 && box.y >= -1, 'Playing area extends beyond the viewport origin');
  assert(box.x + box.width <= viewport.width + 1, 'Playing area is clipped horizontally');
  assert(box.y + box.height <= viewport.height + 1, 'Playing area is clipped vertically');
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(horizontalOverflow, false, 'Page has horizontal overflow');
  return { viewport, canvas: box };
}

async function eventuallyStatus(page, predicate, timeout = 4000) {
  const deadline = performance.now() + timeout;
  let current;
  do {
    current = await snapshot(page);
    if (predicate(current)) return current;
    await delay(80);
  } while (performance.now() < deadline);
  throw new Error('Expected game state never appeared. Last snapshot: ' + JSON.stringify(current));
}

async function verifySaveRecovery(browser, url) {
  const { context, page, errors } = await openGame(browser, url);
  const recoveries = [];
  try {
    const cases = [
      { name: 'empty', value: '' },
      { name: 'invalid JSON', value: '{not valid JSON' },
      { name: 'incomplete schema', value: '{"broken":true}' },
    ];
    for (const entry of cases) {
      await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: saveKey, value: entry.value });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof window.gameStatus === 'function');
      await page.locator('#mainMenu').waitFor({ state: 'visible' });
      const hunters = await page.locator('[data-hunter]').count();
      assert.equal(hunters, 4);
      assert(await page.locator('#launch').isEnabled());
      recoveries.push({ input: entry.name, accessibleHunters: hunters, ready: true });
    }
    assert.deepEqual(errors, []);
    return recoveries;
  } finally {
    await context.close();
  }
}

async function verifySettings(browser, url) {
  const { context, page, errors } = await openGame(browser, url, undefined, () => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...outputs) {
      const connected = connect.call(this, destination, ...outputs);
      if (this instanceof GainNode && destination instanceof AudioDestinationNode) {
        window.qaMasterGain = () => this.gain.value;
      }
      return connected;
    };
  });
  const read = async () => page.evaluate((key) => ({
    data: JSON.parse(localStorage.getItem(key)),
    mute: document.querySelector('#muteBtn')?.getAttribute('aria-pressed'),
    motion: document.querySelector('#motionBtn')?.getAttribute('aria-pressed'),
    quickSound: document.querySelector('#quickSound')?.getAttribute('aria-pressed'),
    reducedMotionClass: document.body.classList.contains('no-motion'),
    masterGain: window.qaMasterGain?.(),
  }), settingsKey);
  try {
    await page.locator('[data-hunter="jinwoo"]').click();
    await page.waitForFunction(() => window.qaMasterGain?.() > 0);
    await page.locator('#settingsBtn').click();
    const before = await read();
    await page.locator('#muteBtn').click();
    const afterMute = await read();
    await page.locator('#motionBtn').click();
    const afterMotion = await read();
    assert.notDeepEqual(afterMute.data, before.data);
    assert.notDeepEqual(afterMotion.data, afterMute.data);
    assert.equal(afterMute.data.muted, before.mute !== 'true');
    assert.equal(afterMotion.data.reducedMotion, before.motion !== 'true');
    assert.equal(afterMute.mute, String(afterMute.data.muted));
    assert.equal(afterMute.quickSound, afterMute.mute);
    assert.equal(afterMute.masterGain, 0, 'Mute did not silence the Web Audio output');
    assert.equal(afterMotion.motion, String(afterMotion.data.reducedMotion));
    assert.equal(afterMotion.reducedMotionClass, afterMotion.data.reducedMotion);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.gameStatus === 'function');
    await page.locator('[data-hunter="jinwoo"]').click();
    await page.waitForFunction(() => window.qaMasterGain?.() === 0);
    await page.locator('#settingsBtn').click();
    const afterReload = await read();
    assert.deepEqual(afterReload, afterMotion);
    assert.deepEqual(errors, []);
    return { before, afterMute, afterMotion, afterReload };
  } finally {
    await context.close();
  }
}

const isPlaying = (state) => state.status === 'running';
const elapsed = (state) => state.time ?? 0;

async function verifyBossWarnings(browser, url) {
  const { context, page, errors } = await openGame(browser, url);
  try {
    await startRun(page);
    const initial = await snapshot(page);
    const boss = initial.enemies.find(({ boss: isBoss }) => isBoss);
    assert.equal(boss?.kind, 'stone_idol', 'The first chapter did not spawn its boss');
    const seen = new Set();
    let damagedAfterWarning = false;
    const deadline = performance.now() + 18_000;
    while (performance.now() < deadline) {
      const state = await snapshot(page);
      for (const warning of state.telegraphs.filter(({ source }) => source === boss.id)) {
        if (warning.remaining > 0 && warning.duration > 0) seen.add(warning.shape);
      }
      if (seen.size && state.player.hp < initial.player.hp) damagedAfterWarning = true;
      if (seen.has('circle') && seen.has('strip') && damagedAfterWarning) break;
      if (state.status === 'choosing') await page.locator('[data-choose="0"]').click();
      await delay(75);
    }
    assert(seen.has('circle') && seen.has('strip'), 'Boss did not telegraph both opening attack shapes');
    assert(damagedAfterWarning, 'Stationary hunter never took damage after a boss telegraph');
    assert.deepEqual(errors, []);
    return { boss: boss.kind, telegraphShapes: [...seen], damagedAfterWarning };
  } finally {
    await context.close();
  }
}

async function verifyPauseAndFocus(browser, url) {
  const { context, page, errors } = await openGame(browser, url);
  try {
    await startRun(page);
    await eventuallyStatus(page, (state) => isPlaying(state) && elapsed(state) > 0.2);
    await page.locator('#pauseBtn').click();
    await page.locator('#resumeBtn').waitFor({ state: 'visible' });
    const paused = await snapshot(page);
    await delay(400);
    assert.equal(elapsed(await snapshot(page)), elapsed(paused), 'Simulated time advanced during pause');
    await page.locator('#resumeBtn').click();
    await eventuallyStatus(page, (state) => isPlaying(state) && elapsed(state) > elapsed(paused));

    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
    await page.evaluate(() => {
      window.qaFocusEvents = [];
      window.addEventListener('blur', (event) => window.qaFocusEvents.push({ type: 'blur', trusted: event.isTrusted }));
      window.addEventListener('focus', (event) => window.qaFocusEvents.push({ type: 'focus', trusted: event.isTrusted }));
    });
    await page.keyboard.down('d');
    const scratch = await context.newPage();
    await scratch.bringToFront();
    await delay(250);
    await page.bringToFront();
    await delay(100);
    await scratch.close();
    const focusEvents = await page.evaluate(() => window.qaFocusEvents);
    assert(focusEvents.some(({ type, trusted }) => type === 'blur' && trusted), 'Chromium did not dispatch native blur');
    assert(focusEvents.some(({ type, trusted }) => type === 'focus' && trusted), 'Chromium did not dispatch native focus');
    if (await page.locator('#resumeBtn').isVisible()) await page.locator('#resumeBtn').click();
    const afterFocus = await snapshot(page);
    const afterResume = await eventuallyStatus(page, (state) => isPlaying(state) && elapsed(state) > elapsed(afterFocus) + 0.1);
    await page.keyboard.up('d');
    assert(Math.abs(afterFocus.player.x - afterResume.player.x) < 2, 'Movement stayed stuck after switching tabs');
    assert.deepEqual(errors, []);
    return { pausedElapsed: elapsed(paused), resumed: true, focusEvents, movementCleared: true };
  } finally {
    await context.close();
  }
}

async function verifyRapidInput(browser, url) {
  const { context, page, errors } = await openGame(browser, url);
  try {
    await startRun(page);
    await eventuallyStatus(page, (state) => isPlaying(state) && elapsed(state) > 0.2);
    const prior = await snapshot(page);
    await page.evaluate(() => {
      window.qaInputEvents = [];
      window.addEventListener('keydown', (event) => {
        if (event.isTrusted) window.qaInputEvents.push({ key: event.key, at: performance.now() });
      });
    });
    const keys = ['d', 'w', 'a', 's', 'd', 'w', 'a', 's', 'd', 'w'];
    for (const key of keys) {
      await page.keyboard.press(key, { delay: 30 });
      await delay(15);
    }
    const events = await page.evaluate(() => window.qaInputEvents);
    assert.deepEqual(events.map(({ key }) => key), keys);
    const durationMs = events.at(-1).at - events[0].at;
    assert(durationMs <= 1000, 'Ten trusted input events took longer than one second');
    const after = await snapshot(page);
    assert(isPlaying(after));
    assert(elapsed(after) > elapsed(prior));
    const applied = after.controls.movement - prior.controls.movement;
    assert.equal(applied, keys.length, 'Apply each movement input exactly once');
    assert.deepEqual(errors, []);
    return { count: events.length, applied, durationMs, before: elapsed(prior), after: elapsed(after) };
  } finally {
    await context.close();
  }
}

async function seekOutcome(page, driver, shouldWin) {
  const deadline = performance.now() + 55_000;
  while (performance.now() < deadline) {
    const state = await snapshot(page);
    if (state.status === 'won' || state.status === 'lost') return state;
    if (state.status === 'choosing') await driver.choose();
    else if (shouldWin && state.status === 'running') await driver.run(state);
    await delay(100);
  }
  throw new Error('No result after 55 seconds of real time');
}

async function verifyResultsAndSavedProgress(browser, url) {
  const { context, page, errors } = await openGame(browser, url);
  const driver = new BrowserDriver(page);
  const readSave = () => page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  }, saveKey);
  try {
    await startRun(page);
    const before = await snapshot(page);
    const loss = await seekOutcome(page, driver, false);
    assert.equal(loss.status, 'lost', 'Stationary first attempt did not lose');
    assert.equal(loss.player.hp, 0);
    const afterLoss = await readSave();
    await driver.retry();
    const lossRestart = await eventuallyStatus(page, isPlaying);
    assert.equal(lossRestart.chapter, before.chapter);
    assert.equal(lossRestart.hunter, before.hunter);
    assert.equal(lossRestart.player.hp, lossRestart.player.maxHp);
    assert(lossRestart.time < 1 && lossRestart.player.level === 1);
    const win = await seekOutcome(page, driver, true);
    assert.equal(win.status, 'won', 'Active play did not reach victory');
    assert(await page.locator('#nextBtn').isVisible(), 'Victory did not offer the next stage');
    const afterWin = await readSave();
    assert(afterWin, 'Victory did not create a save');
    assert.notDeepEqual(afterWin, afterLoss, 'Victory did not update the save');
    await driver.retry();
    const winRestart = await eventuallyStatus(page, isPlaying);
    assert.equal(winRestart.chapter, before.chapter);
    assert.equal(winRestart.hunter, before.hunter);
    assert.equal(winRestart.player.hp, winRestart.player.maxHp);
    assert(winRestart.time < 1 && winRestart.player.level === 1);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.gameStatus === 'function');
    await page.locator('#mainMenu').waitFor({ state: 'visible' });
    const afterReload = await readSave();
    assert.deepEqual(afterReload, afterWin);
    assert.equal(afterReload.profiles.jinwoo.cleared, 1, 'Victory did not persist the cleared chapter');
    assert.equal((await snapshot(page)).chapter, 2, 'Reload did not select the unlocked chapter');
    assert.deepEqual(errors, []);
    return {
      loss: { time: loss.time, hp: loss.player.hp, retryTime: lossRestart.time },
      win: { time: win.time, hp: win.player.hp, retryTime: winRestart.time },
      changedSave: true,
      reloadedSave: afterReload,
      actions: driver.actions,
    };
  } finally {
    await driver.clear().catch(() => {});
    await context.close();
  }
}

async function runChecks(browser, url) {
  const evidence = { checkedAt: new Date().toISOString(), checks: [] };
  async function check(name, action) {
    try {
      evidence.checks.push({ name, status: 'pass', result: await action() });
    } catch (error) {
      const description = error.message.replace(/(?:file:\/\/|\/(?:workspace|opt|usr|home|tmp|mnt)\/)[^\s"'<>]*/g, '[redacted local path]');
      evidence.checks.push({ name, status: 'fail', error: description });
    }
  }
  await check('Responsive layout at 1366×768 and 1920×1080, then resize', async () => {
    const { context, page, errors } = await openGame(browser, url);
    try {
      await startRun(page);
      const before = await measureLayout(page);
      await page.setViewportSize({ width: 1920, height: 1080 });
      await delay(300);
      const large = await measureLayout(page);
      await page.setViewportSize({ width: 1366, height: 768 });
      await delay(300);
      const restored = await measureLayout(page);
      assert.deepEqual(errors, []);
      return { before, large, restored };
    } finally {
      await context.close();
    }
  });
  await check('Manual pause, resume and native window focus changes', () => verifyPauseAndFocus(browser, url));
  await check('Ten trusted keyboard inputs within one second', () => verifyRapidInput(browser, url));
  await check('Empty and malformed save recovery', () => verifySaveRecovery(browser, url));
  await check('Sound and reduced-motion settings survive reload', () => verifySettings(browser, url));
  await check('Boss encounter produces circle and strip warnings', () => verifyBossWarnings(browser, url));
  await check('Real loss and victory, retry, and persisted winning save', () => verifyResultsAndSavedProgress(browser, url));
  return evidence;
}

if (require.main === module) {
  (async () => {
    const instance = await launch();
    try {
      const evidence = await runChecks(instance.browser, process.env.BROWSER_TEST_URL || instance.url);
      await writeEvidence('browser.json', evidence);
      console.log(JSON.stringify(evidence, null, 2));
      if (evidence.checks.some(({ status }) => status !== 'pass')) process.exitCode = 1;
    } finally {
      await instance.close();
    }
  })().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { openGame, startRun, snapshot, eventuallyStatus, runChecks };
