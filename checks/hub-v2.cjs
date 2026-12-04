const assert = require('node:assert/strict');
const {launch, trackErrors} = require('./browser-support.cjs');

(async()=>{
  const runtime=await launch();
  try {
    const page=await runtime.browser.newPage({viewport:{width:1366,height:768}});
    const errors=trackErrors(page);
    await page.goto(runtime.url);
    await page.locator('[data-hub="status"]').click();
    const hub=page.locator('#hunterHub');
    const visit=tab=>hub.locator('[data-hub-tab="'+tab+'"]').click();
    assert.equal(await hub.locator('h2').innerText(),'헌터 상태');
    const tabs=await hub.locator('[data-hub-tab]').evaluateAll(nodes=>nodes.map(n=>n.dataset.hubTab));
    assert.equal(tabs.length,10);
    for(const tab of tabs) {
      await visit(tab);
      assert(await hub.locator('.hc-view').innerText());
    }
    await visit('skills');
    assert.equal(await hub.locator('.hc-slot').count(),4);
    assert.equal(await hub.locator('.hc-card').count(),37);
    await visit('shop');
    const priceBefore=await hub.locator('.hc-wallet').innerText();
    const armor=hub.locator('article').filter({has:page.getByRole('heading',{name:'헌터 방호복',exact:true})});
    await armor.locator('button:not(:disabled)').click();
    assert.notEqual(await hub.locator('.hc-wallet').innerText(),priceBefore);
    await visit('equipment');
    const bagArmor=hub.locator('article').filter({has:page.getByRole('heading',{name:'헌터 방호복',exact:true})});
    await bagArmor.getByRole('button',{name:'장착',exact:true}).click();
    assert.match(await hub.locator('.hc-equipped').innerText(),/헌터 방호복/);
    await visit('settings');
    await hub.locator('[data-binding=q]').click();
    await page.keyboard.press('w');
    assert.match(await hub.locator('.hc-notice').innerText(),/사용 중인 키/);
    await page.keyboard.press('t');
    assert.equal(await hub.locator('[data-binding=q]').innerText(),'T');
    await hub.getByRole('checkbox',{name:'음소거',exact:true}).check();
    await visit('gates');
    await hub.getByRole('combobox',{name:'게이트',exact:true}).selectOption('trial');
    assert(await hub.locator('[data-confirm-gate]').isDisabled());
    await hub.getByRole('combobox',{name:'게이트',exact:true}).selectOption('castle');
    await hub.getByLabel('공략 층').fill('3');
    await hub.locator('[data-difficulty=HARD]').click();
    await hub.locator('[data-confirm-gate]').click();
    const selected=await page.evaluate(()=>gameStatus());
    assert.equal(selected.mode,'castle');assert.equal(selected.floor,3);assert.equal(selected.difficulty,'HARD');
    await page.locator('[data-hunter=jongin]').click();
    await page.locator('[data-hub=status]').click();
    assert.equal(await hub.locator('[data-hub-tab=shadows]').count(),0);
    await visit('settings');
    assert(await hub.getByRole('checkbox',{name:'음소거',exact:true}).isChecked());
    await visit('gates');
    await hub.getByRole('combobox',{name:'게이트',exact:true}).selectOption('story');
    await hub.locator('[data-confirm-gate]').click();
    await page.locator('#launch').click();
    await page.keyboard.press('t');
    const action=await page.evaluate(()=>gameStatus());
    assert.equal(action.controls.q,1);
    await page.keyboard.press('Tab');
    assert(await hub.isVisible());
    assert.equal(await hub.locator('[data-hub-tab=shop]').count(),0);
    await visit('equipment');
    assert.equal(await hub.locator('.hc-actions').count(),0);
    await page.keyboard.press('Escape');
    await hub.waitFor({state:'detached',timeout:2500});
    await page.setViewportSize({width:390,height:844});
    await page.reload();
    await page.locator('[data-hub=status]').click();
    for(const tab of ['status','equipment','skills','gates','settings']) {
      await visit(tab);
      const overflow=await hub.evaluate(d=>({root:document.documentElement.scrollWidth>innerWidth,view:d.querySelector('.hc-view').scrollWidth>d.querySelector('.hc-view').clientWidth}));
      assert.deepEqual(overflow,{root:false,view:false});
    }
    assert.deepEqual(errors,[]);
    console.log('Hunter HUB: 10 tabs, 37 skills, inventory purchase/equip, key conflicts/rebind/effect, mute persistence, castle floor/difficulty, trial lock, read-only battle inspection, mobile layout passed.');
  }finally{await runtime.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
