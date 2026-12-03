const assert = require('node:assert/strict');
const { launch, trackErrors, writeEvidence } = require('./browser-support.cjs');

const viewport = { width: 390, height: 844 };
const touchSelectors = ['#stick', '[data-action="dodge"]', '[data-action="skill"]', '[data-action="interact"]'];

async function run() {
  const runtime = await launch();
  try {
    const context = await runtime.browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
    await context.addInitScript(() => {
      // Fixture opens a chapter with actual interaction objectives in an isolated browser context.
      if (!localStorage.getItem('gatechronicles.save.v1')) {
        localStorage.setItem('gatechronicles.save.v1', JSON.stringify({
          version: 1, lastHunter: 'jinwoo', profiles: { jongin: { cleared: 3 } },
        }));
      }
      window.touchEvidence = {};
      document.addEventListener('pointerdown', event => {
        if (!event.isTrusted || event.pointerType !== 'touch') return;
        const control = event.target.closest('#stick, #pauseBtn, #resumeBtn, [data-action], [data-hunter], #launch');
        if (!control) return;
        const key = control.id || control.dataset.action || control.dataset.hunter;
        window.touchEvidence[key] = (window.touchEvidence[key] || 0) + 1;
      }, true);
    });
    const page = await context.newPage();
    const issues = trackErrors(page);
    const client = await context.newCDPSession(page);
    await page.clock.install();
    await page.goto(runtime.url);
    await page.waitForFunction(() => typeof window.gameStatus === 'function');
    const snapshot = () => page.evaluate(() => window.gameStatus());
    const dimensions = () => page.evaluate(() => ({
      innerWidth, scrollWidth: document.documentElement.scrollWidth, innerHeight,
      maxTouchPoints: navigator.maxTouchPoints, coarsePointer: matchMedia('(pointer: coarse)').matches,
    }));
    const lobby = await dimensions();
    assert.equal(lobby.innerWidth, viewport.width);
    assert.equal(lobby.scrollWidth, lobby.innerWidth);
    assert(lobby.maxTouchPoints > 0 && lobby.coarsePointer);
    assert.equal((await snapshot()).hunter, 'jinwoo');
    await page.locator('[data-hunter="jongin"]').tap();
    assert.equal((await snapshot()).hunter, 'jongin');
    await page.locator('#launch').tap();
    const first = await snapshot();
    assert.equal(first.chapter, 4);
    assert.equal(first.objective.type, 'checkpoint');
    const battle = await dimensions();
    assert.equal(battle.scrollWidth, battle.innerWidth);
    for (const selector of touchSelectors) {
      assert(await page.locator(selector).isVisible(), `${selector} missing`);
      const box = await page.locator(selector).boundingBox();
      assert(box.x >= 0 && box.x + box.width <= viewport.width);
    }

    await page.locator('[data-action="skill"]').tap();
    const skilled = await snapshot();
    assert.equal(skilled.controls.skill, 1);
    assert(skilled.player.resource < first.player.resource - 25);
    await page.locator('[data-action="dodge"]').tap();
    const dodged = await snapshot();
    assert.equal(dodged.controls.dodge, 1);
    assert(dodged.player.dodgeCooldown > 0);

    async function joystick(x, y, duration) {
      const { x: left, y: top, width, height } = await page.locator('#stick').boundingBox();
      const centerX = left + width / 2;
      const centerY = top + height / 2;
      const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
      if (centerY > viewport.height) throw new Error('Virtual pad is outside the touch viewport.');
      await send('touchStart', [{ x: centerX, y: centerY }]);
      await send('touchMove', [{ x: centerX + x * 23, y: centerY + y * 23 }]);
      await page.clock.runFor(duration);
      await send('touchEnd', []);
    }

    await page.clock.runFor(280);
    const beforeMove = await snapshot();
    await joystick(-1, 0, 240);
    const afterMove = await snapshot();
    const movement = Math.hypot(afterMove.player.x - beforeMove.player.x, afterMove.player.y - beforeMove.player.y);
    assert(movement >= 20, `Virtual pad moved only ${movement} game units`);

    await page.locator('#pauseBtn').tap();
    const paused = await snapshot();
    assert.equal(paused.status, 'paused');
    await page.clock.runFor(440);
    assert.equal((await snapshot()).time, paused.time);
    await page.locator('#resumeBtn').tap();
    await page.clock.runFor(100);
    const resumed = await snapshot();
    assert.equal(resumed.status, 'running');
    assert(resumed.time > paused.time);

    async function approach(objective) {
      for (let attempt = 0; attempt < 14; attempt++) {
        const state = await snapshot();
        if (state.objective.type !== objective) return state;
        const dx = state.objective.x - state.player.x;
        const dy = state.objective.y - state.player.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 48 && objective === 'interact') return state;
        await joystick(dx / distance, dy / distance, Math.min(330, Math.max(130, (distance - 23) * 1000 / state.player.speed)));
      }
      throw new Error(`Could not approach ${objective} using the touch control`);
    }

    await approach('checkpoint');
    const atGoal = await approach('interact');
    assert.equal(atGoal.objective.progress, 0);
    await page.locator('[data-action="interact"]').tap();
    const interacted = await snapshot();
    assert.equal(interacted.controls.interact, 1);
    assert.equal(interacted.objective.progress, 1);
    const trustedTouchPresses = await page.evaluate(() => window.touchEvidence);
    for (const id of ['jongin', 'launch', 'stick', 'dodge', 'skill', 'interact', 'pauseBtn', 'resumeBtn']) {
      assert(trustedTouchPresses[id] > 0, `${id} did not receive any trusted touch pointerdown`);
    }
    assert.deepEqual(issues, []);
    const evidence = {
      method: 'Chromium mobile emulation, headless, 390×844 CSS px, DPR 3, trusted touchscreen events and a CDP touch drag. Isolated save fixture unlocks Jongin Chapter 4 for a real interaction objective.',
      lobby, battle,
      horizontalOverflowPixels: { lobby: lobby.scrollWidth - lobby.innerWidth, battle: battle.scrollWidth - battle.innerWidth },
      characterSelection: { from: 'jinwoo', to: 'jongin' },
      visibleControls: touchSelectors,
      movementGameUnits: Number(movement.toFixed(2)),
      skill: { castCount: skilled.controls.skill, manaBefore: Math.round(first.player.resource), manaAfter: Math.round(skilled.player.resource) },
      dodge: { pressed: dodged.controls.dodge, cooldownActive: dodged.player.dodgeCooldown > 0 },
      interact: { presses: interacted.controls.interact, before: atGoal.objective.progress, after: interacted.objective.progress },
      pauseAndResume: { paused: paused.status, resumed: resumed.status, timeDidNotAdvanceDuringPause: true },
      trustedTouchPresses,
      issues,
    };
    await writeEvidence('touch.json', evidence);
    console.log(JSON.stringify(evidence, null, 2));
  } finally {
    await runtime.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
