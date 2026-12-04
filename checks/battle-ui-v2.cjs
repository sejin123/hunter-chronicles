const assert = require('node:assert/strict');
const {launch,trackErrors,writeEvidence} = require('./browser-support.cjs');

const keyButtons = ['q','w','e','r','dodge','interact','potion','stats'];

async function bounds(page) {
  return page.evaluate(keys=>{
    const box = selector => {
      const b = document.querySelector(selector).getBoundingClientRect();
      return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,w:b.width,h:b.height};
    };
    return {width:innerWidth,height:innerHeight,scroll:scrollY,arena:box('#arena'),stick:box('#stick'),
      buttons:Object.fromEntries(keys.map(k=>[k,box('[data-action="'+k+'"]')]))};
  },keyButtons);
}

function allInViewport(view) {
  for (const [key,rect] of Object.entries({...view.buttons,stick:view.stick})) {
    assert(rect.x>=0 && rect.y>=0 && rect.right<=view.width+1 && rect.bottom<=view.height+1,key+' is within viewport');
    assert(rect.h>=44 && rect.w>=44,key+' has a 44px touch target');
  }
  assert.equal(view.scroll,0);
}

async function soundBuses(page) {
  return page.evaluate(async()=>{
    const {GameAudio}=await import('./audio.js');
    const synth=new GameAudio();
    try {
      synth.setVolumes(.25,.75);
      await synth.unlock();
      const state=()=>({bgm:synth.score.output.gain.value,sfx:synth.effects.gain.value,master:synth.master.gain.value});
      const initial=state();
      synth.setVolumes(0,1);
      const fxOnly=state();
      synth.setVolumes(1,0);
      const bgmOnly=state();
      synth.setVolumes(1,1);
      synth.play({type:'ultimate',hunter:'jongin',key:'r'});
      const ultimate=synth.activeEffects.size;
      synth.play({type:'ultimate',hunter:'jongin',key:'r'});
      const repeated=synth.activeEffects.size;
      synth.setMuted(true);
      return {initial,fxOnly,bgmOnly,ultimate,repeated,muted:synth.master.gain.value};
    } finally {synth.dispose();}
  });
}

async function desktopBounds(browser,url) {
  const results=[];
  for (const viewport of [{width:1366,height:768},{width:1920,height:1080}]) {
    const page=await browser.newPage({viewport});
    try {
      await page.goto(url);
      await page.locator('#launch').click();
      await page.waitForFunction(()=>window.gameStatus?.().status==='running'&&document.querySelector('.battle-skill-title')?.textContent);
      const view=await page.evaluate(()=>({
        width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,
        controls:[...document.querySelectorAll('.battle-skill,.battle-skill-state,.battle-tools button:not([hidden])')].map(el=>{
          const b=el.getBoundingClientRect();
          return {name:el.getAttribute('aria-label')||el.textContent,x:b.x,y:b.y,right:b.right,bottom:b.bottom};
        })
      }));
      assert(view.scrollWidth<=view.width && view.scrollHeight<=view.height);
      assert(view.controls.length>=11);
      for (const b of view.controls) assert(b.x>=0 && b.right<=view.width && b.y>=0 && b.bottom<=view.height,b.name);
      results.push(view);
    } finally {await page.close();}
  }
  return results;
}

async function main(){
  const runtime=await launch();
  try {
    const c=await runtime.browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
    const page=await c.newPage();
    const issues=trackErrors(page);
    await page.goto(runtime.url);
    await page.locator('[data-hunter="jongin"]').tap();
    await page.locator('#launch').tap();
    await page.waitForFunction(()=>window.gameStatus?.().status==='running'&&document.querySelector('.battle-skill-title')?.textContent);
    const portrait=await bounds(page);
    allInViewport(portrait);
    await page.locator('#pauseBtn').tap();
    await page.setViewportSize({width:844,height:390});
    await page.locator('#resumeBtn').tap();
    const landscape=await bounds(page);
    allInViewport(landscape);
    const before=await page.evaluate(()=>gameStatus());
    await page.locator('[data-action="r"]').tap();
    await page.waitForFunction(()=>gameStatus().skillSlots.find(s=>s.key==='r').remaining>0);
    const ultimate=await page.evaluate(()=>({state:document.querySelector('.battle-signal').hidden,
      portrait:document.querySelector('.signal-portrait').getAttribute('src'),
      announcement:document.querySelector('.signal-line').textContent,resource:gameStatus().player.resource,
      remaining:gameStatus().skillSlots.find(s=>s.key==='r').remaining}));
    assert.equal(ultimate.state,false);
    assert(ultimate.portrait.includes('jongin.webp') && ultimate.announcement.length>1);
    assert(ultimate.remaining>50 && ultimate.resource<before.player.resource);
    await page.locator('[data-action="dodge"]').tap();
    await page.waitForFunction(()=>gameStatus().player.dodgeCooldown>0);
    await page.locator('#pauseBtn').tap();
    const t=await page.evaluate(()=>gameStatus().time);
    await page.waitForTimeout(130);
    assert.equal(await page.evaluate(()=>gameStatus().time),t);
    const audio=await soundBuses(page);
    assert(Math.abs(audio.initial.bgm-.29*.25)<1e-5 && Math.abs(audio.initial.sfx-.68*.75)<1e-5);
    assert.equal(audio.fxOnly.bgm,0); assert(audio.fxOnly.sfx>0);
    assert.equal(audio.bgmOnly.sfx,0); assert(audio.bgmOnly.bgm>0);
    assert(audio.ultimate>0 && audio.repeated===audio.ultimate && audio.muted===0);
    assert.deepEqual(issues,[]);
    const desktop=await desktopBounds(runtime.browser,runtime.url);
    const evidence={result:'pass',method:'Headless Chromium; real tap, pause, rotate, resume, ultimate and dodge; independent Web Audio level probe.',
      desktop,portrait,landscape,ultimate,audio,errors:issues};
    await writeEvidence('rebirth-battle.json',evidence);
    console.log(JSON.stringify({status:'pass',desktop:desktop.length,portraitTargets:Object.keys(portrait.buttons).length,landscapeTargets:Object.keys(landscape.buttons).length,ultimate:ultimate.announcement,errors:issues.length}));
    await c.close();
  }finally{await runtime.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
