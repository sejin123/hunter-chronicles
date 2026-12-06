const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {earlyResult} = require('./integration-keyboard.cjs');

async function verifyPublished(gameUrl, expectedCommit) {
  assert.match(expectedCommit, /^[a-f0-9]{40}$|^[a-f0-9]{64}$/);
  const game = new URL(gameUrl);
  assert.equal(game.protocol, 'https:');
  assert(game.pathname.endsWith('/'));
  const browser = await chromium.launch({
    executablePath:process.env.BROWSER_BIN || '/usr/bin/chromium',
    args:['--no-sandbox']
  });
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', entry => { if (entry.type() === 'error') errors.push(entry.text()); });
    const classic = new URL('../',game);
    for (const url of [classic,game]) {
      const response = await page.goto(url.href,{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200,url.href);
      const launchButton = page.locator('#launch');
      if (url === game) {
        await launchButton.waitFor();
        for (let steps = 0; steps < 80; steps++) {
          if (await launchButton.evaluate(button => button === document.activeElement)) break;
          await page.keyboard.press('Tab');
        }
        assert(await launchButton.evaluate(button => button === document.activeElement),'Keyboard can reach launch');
        await page.keyboard.press('Enter');
      } else {
        await launchButton.click();
      }
      await page.waitForFunction(() => window.gameStatus?.().time > .2);
      assert.equal(await page.evaluate(() => gameStatus().hunter),'jinwoo');
      if (url === game) {
        for (const key of ['q','w','e','r']) await page.keyboard.press(key);
        const inputs = await page.evaluate(() => gameStatus().controls);
        for (const key of ['q','w','e','r']) assert.equal(inputs[key],1,key);
      }
    }
    const report = new URL('submission.html',game);
    assert.equal((await page.goto(report.href)).status(),200);
    const metadata = await page.request.get(new URL('release.json',game).href);
    assert.equal(metadata.status(),200);
    const release = await metadata.json();
    assert.equal(release.source,expectedCommit);
    const source = new URL(release.sourceUrl,game);
    const githubCommit=release.githubSource??expectedCommit;
    await page.waitForFunction(url => document.getElementById('source')?.href === url, source.href);
    assert.equal(await page.locator('#github').getAttribute('href'), 'https://github.com/sejin123/hunter-chronicles/commit/' + githubCommit);
    await page.locator('#results').getByText(/연속 플레이.*10분.*통과/).waitFor();
    if(release.githubSource){
      assert.equal(source.href,'https://github.com/sejin123/hunter-chronicles/tree/'+githubCommit);
      const commit=await page.request.get('https://api.github.com/repos/sejin123/hunter-chronicles/commits/'+githubCommit);
      assert.equal(commit.status(),200);
      assert.equal((await commit.json()).sha,githubCommit);
    }else{
      assert.equal((await page.goto(source.href)).status(),200);
      assert.equal((await page.locator('code.hash').innerText()).trim(),expectedCommit);
      const refs=await page.request.get(new URL('repo.git/info/refs',source).href);
      assert.equal(refs.status(),200);
      assert((await refs.text()).includes(expectedCommit+'\trefs/heads/main'));
    }
    assert.equal(errors.length,0,JSON.stringify(errors));
    const route = await earlyResult({browser, url:game.href});
    console.log(JSON.stringify({classic:classic.href,game:game.href,source:source.href,errors:errors.length,
      hunter:route.menu.hunter,earnedChoices:route.choicesClaimed,nextChapter:route.nextChapter,
      pointerInputs:route.pointerCount,saveRestored:route.persistentAfterReload}));
  } finally {
    await browser.close();
  }
}

verifyPublished(process.argv[2],process.argv[3]).catch(error => {
  console.error(error.message);
  process.exitCode=1;
});
