const assert = require('node:assert/strict');
const {chromium} = require('playwright');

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
      await page.locator('#launch').click();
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
    const source = new URL('source/'+expectedCommit+'/',game);
    await page.waitForFunction(url => document.getElementById('source')?.href === url, source.href);
    await page.locator('#results').getByText(/연속 플레이.*30분 통과/).waitFor();
    assert.equal((await page.goto(source.href)).status(),200);
    assert.equal((await page.locator('code.hash').innerText()).trim(),expectedCommit);
    const request = page.context().request;
    const release = await (await request.get(new URL('release.json',game).href)).json();
    assert.equal(release.source,expectedCommit);
    const refs = await request.get(new URL('repo.git/info/refs',source).href);
    assert.equal(refs.status(),200);
    assert((await refs.text()).includes(expectedCommit+'\trefs/heads/main'));
    assert.equal(errors.length,0,JSON.stringify(errors));
    console.log(JSON.stringify({classic:classic.href,game:game.href,source:source.href,errors:errors.length}));
  } finally {
    await browser.close();
  }
}

verifyPublished(process.argv[2],process.argv[3]).catch(error => {
  console.error(error.message);
  process.exitCode=1;
});
