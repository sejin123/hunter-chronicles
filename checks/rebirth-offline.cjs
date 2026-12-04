const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {writeEvidence} = require('./browser-support.cjs');

async function testOffline() {
  const input = path.resolve(process.argv[2] || path.join(__dirname, '..','dist','offline','hunter-chronicles.html'));
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(),'hunter-rebirth-offline-'));
  const copy = path.join(scratch, '리버스 단독 파일.html');
  let browser;
  try {
    await fs.copyFile(input,copy);
    const direct = process.env.FILE_TEST === '1';
    const doc = direct ? pathToFileURL(copy).href : 'http://127.0.0.1:3089/renamed-game.html';
    browser=await chromium.launch({executablePath:process.env.BROWSER_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
    const ctx=await browser.newContext({offline:true,viewport:{width:1366,height:768}});
    if (!direct) {
      // The managed browser disallows file://. Serve only the nominated document
      // from an in-memory route; the network stays off for every game request.
      await ctx.route(doc,r=>r.fulfill({path:copy,contentType:'text/html; charset=utf-8'}));
    }
    const p=await ctx.newPage();
    const unexpected=[];
    p.on('pageerror',err=>unexpected.push(err.message.split('\n')[0]));
    p.on('console',message=>{
      if (message.type()==='error') unexpected.push(message.text().slice(0,130));
    });
    p.on('request',r=>{
      if (r.url()!==doc && !/^(?:blob:|data:)/.test(r.url())) unexpected.push(new URL(r.url()).pathname);
    });
    p.setDefaultTimeout(12000);
    await p.goto(doc);
    await p.waitForFunction(()=>window.gameStatus?.().status==='lobby');
    assert.equal(await p.evaluate(()=>navigator.onLine),false);
    assert.equal(await p.locator('[data-hunter]').count(),4);
    assert.equal(await p.locator('link[rel=stylesheet]').count(),0);
    assert.match(await p.locator('#briefMap').evaluate(el=>getComputedStyle(el).backgroundImage),/blob:/);
    assert.match(await p.locator('#featured').evaluate(el=>el.style.getPropertyValue('--portrait')),/blob:/);

    await p.locator('[data-hunter="jongin"]').click();
    await p.locator('[data-hub="skills"]').click();
    await p.locator('#hunterHub[open]').waitFor();
    assert.match(await p.locator('#hunterHub .hc-view').innerText(),/화염구/);
    await p.locator('#hunterHub [data-hub-tab="equipment"]').click();
    assert.match(await p.locator('#hubPageTitle').innerText(),/장비/);
    await p.locator('#hunterHub [data-hub-tab="gates"]').click();
    assert.match(await p.locator('#hunterHub .hc-view').innerText(),/난이도/);
    await p.waitForFunction(()=>document.querySelector('#hunterHub .hc-portrait')?.naturalWidth>0);
    await p.keyboard.press('Escape');

    await p.locator('#storyBtn').click();
    await p.locator('#storyJournalDialog[open]').waitFor();
    await p.waitForFunction(()=>[...document.querySelectorAll('#storyJournalDialog img')].every(i=>i.src.startsWith('blob:')&&i.naturalWidth));
    await p.keyboard.press('Escape');

    await p.locator('nav [data-panel="archive"]').click();
    assert.match(await p.locator('.library-archive-count').innerText(),/전체 222개/);
    await p.locator('.library-category').last().click();
    await p.waitForFunction(()=>document.querySelector('#panelDialog img')?.naturalWidth>0);
    await p.keyboard.press('Escape');

    const art=await p.evaluate(async()=>{
      const {ART}=await import('hunter-offline/data.js');
      for(let i=0;i<ART.length;i+=8) {
        await Promise.all(ART.slice(i,i+8).map(async a=>{
          const img=new Image(); img.src=hunterOfflineAsset(a.src);
          if (!img.src.startsWith('blob:')) throw Error('Unresolved art '+a.src);
          await img.decode();
        }));
      }
      const reveal=new Image();
      reveal.src=hunterOfflineAsset('art/story/arise_igris.webp');
      await reveal.decode();
      return {images:ART.length,firstShadowWidth:reveal.naturalWidth};
    });
    assert.equal(art.images,222);
    await p.locator('#launch').click();
    await p.waitForFunction(()=>window.gameStatus().status==='running' && document.querySelectorAll('.battle-rack img').length===4 &&
      [...document.querySelectorAll('.battle-rack img')].every(img=>img.naturalWidth>0 && img.src.startsWith('blob:')));
    await p.keyboard.press('r');
    await p.waitForFunction(()=>gameStatus().skillSlots.find(s=>s.key==='r').remaining>0);
    const ultimate=await p.locator('.signal-line').innerText();
    assert.match(ultimate,/메테오/);
    await p.waitForFunction(()=>document.querySelector('.signal-portrait').naturalWidth>0);
    await p.keyboard.press('q');
    await p.waitForFunction(()=>gameStatus().skillSlots.find(s=>s.key==='q').remaining>0);
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>gameStatus().status),'paused');
    await p.locator('#lobbyBtn').click();
    await p.reload();
    await p.waitForFunction(()=>window.gameStatus?.().status==='lobby');
    assert.equal(await p.locator('#hunterName').innerText(),'최종인');
    assert.deepEqual(unexpected,[]);
    const evidence={status:'pass',method:direct?'direct file URL in an offline browser':'single renamed HTML document in an offline browser context; in-memory document route only',
      networkOnline:false,singleFileSize:(await fs.stat(copy)).size,art,roster:4,
      checked:['lobby art','skill inventory','equipment','gate selection','chapter journal','art catalog','Q and R keyboard casts','ultimate portrait','pause','saved hunter after reload'],
      ultimate,errors:unexpected};
    await writeEvidence('rebirth-offline.json',evidence);
    console.log(JSON.stringify(evidence));
    await ctx.close();
  } finally {
    await browser?.close();
    await fs.rm(scratch,{recursive:true,force:true});
  }
}
testOffline().catch(error=>{console.error(error.message.split('\n').slice(0,3).join('\n'));process.exitCode=1});
