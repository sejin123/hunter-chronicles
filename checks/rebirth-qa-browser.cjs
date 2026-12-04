const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {setTimeout:delay}=require('node:timers/promises');
const { launch, trackErrors, writeEvidence }=require('./browser-support.cjs');
const { BrowserDriver }=require('./browser-driver.cjs');
const {activate}=require('./integration-keyboard.cjs');
const arrows={w:'ArrowUp',s:'ArrowDown',a:'ArrowLeft',d:'ArrowRight'};
const world = p=>p.evaluate(()=>window.gameStatus());
const ready = p=>p.waitForFunction(()=>typeof window.gameStatus==='function');
const running = p=>p.waitForFunction(()=>window.gameStatus?.().status==='running' && window.gameStatus().time>.08);
const empty = async (browser, url, options) => {
 const ctx=await browser.newContext(options),page=await ctx.newPage(),errors=trackErrors(page);
 await page.goto(url);await ready(page);return {ctx,page,errors};
};
async function selectBattleOffer(page){
  const keep=page.locator('#growthRewards[open] [data-reward-action="own"]');
  if(await keep.isVisible()){await keep.click();return;}
  await page.keyboard.press('1');
  if(await keep.isVisible())await keep.click();
}
async function monitorLayout(p) {
 return p.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
  const controls=[...document.querySelectorAll('.battle-skillbar [data-action], .battle-skill-rack [data-action], #stick, .battle-controls [data-action]')].filter(e=>e.offsetWidth).map(e=>[e.id||e.dataset.action,rect(e)]);
  return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,canvas:rect(document.querySelector('canvas')),controls};
 });
}
async function pc({browser,url}) {
 const {ctx,page,errors}=await empty(browser,url,{viewport:{width:1366,height:768}});let record={};
 try {
  await page.locator('#settingsBtn').click();const hub=page.locator('#hunterHub');await hub.locator('[data-binding="q"]').click();await page.keyboard.press('z');
  assert.equal(await hub.locator('[data-binding="q"]').innerText(),'Z');
  await hub.getByRole('checkbox',{name:'음소거',exact:true}).check();
  await hub.getByRole('checkbox',{name:'움직임 줄이기',exact:true}).check();
  await page.keyboard.press('Escape');
  await page.reload();await ready(page);await page.locator('#launch').click();await running(page);
  const initial=await world(page);assert.equal(initial.skillSlots.length,4);assert(initial.enemies.find(e=>e.boss));
  await page.keyboard.press('q');const unused=await world(page);
  await page.keyboard.press('z');const q=await world(page);
  assert.equal(unused.controls.q,0);assert.equal(q.controls.q,1);assert(q.skillSlots.find(x=>x.key==='q').remaining>0);assert(q.player.resource<initial.player.resource);
  await page.keyboard.press('z');const blocked=await world(page);
  assert(blocked.skillSlots.find(x=>x.key==='q').remaining<=q.skillSlots.find(x=>x.key==='q').remaining+.02);
  const beforeRapid=blocked.controls.movement,at=performance.now();
  for (const k of ['ArrowRight','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ArrowUp']) await page.keyboard.press(k,{delay:15});
  const rapidMs=performance.now()-at,rapid=(await world(page)).controls.movement-beforeRapid;
  assert.equal(rapid,10);assert(rapidMs<=1000);
  await page.keyboard.press('Escape');const frozen=await world(page);
  assert.equal(frozen.status,'paused');const focus=await page.evaluate(()=>document.activeElement.id);
  assert.equal(focus,'resumeBtn');await delay(220);
  const then=await world(page);assert.equal(frozen.time,then.time);assert.deepEqual(frozen.skillSlots.map(s=>s.remaining),then.skillSlots.map(s=>s.remaining));
  await page.keyboard.press('Escape');await running(page);const layouts=[];
  for(const viewport of [{width:1366,height:768},{width:1920,height:1080},{width:1366,height:768}]){
    await page.setViewportSize(viewport);await delay(80);const l=await monitorLayout(page);
    assert.equal(l.overflow,0);assert(l.canvas.width>=500&&l.canvas.bottom<=l.height+1);layouts.push(l);
  }
  const toggles=[],toggleStart=performance.now();
  for(let i=0;i<10;i++){
   await page.keyboard.press('Escape');
   const now=(await world(page)).status;
   assert.equal(now,i%2===0?'paused':'running');toggles.push(now);
  }
  const toggleMs=Math.round(performance.now()-toggleStart);assert(toggleMs<=1000);
  record={rapidPause:{states:toggles,ms:toggleMs},keyboard:{rebound:'Q→Z',attempts:blocked.controls.q,rapid,rapidMs:Math.round(rapidMs)},pause:{focus,time:then.time,allCooldownsFrozen:true},layouts};
  await page.keyboard.press('Tab');await page.waitForSelector('#hunterHub[open]');
  assert.equal((await world(page)).status,'paused');await page.keyboard.press('Escape');
  await page.locator('#lobbyBtn').click();assert.equal((await world(page)).status,'lobby');
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.settings.v2')));
  assert.equal(save.muted,true);assert.equal(save.reducedMotion,true);assert.equal(save.bindings.q,'KeyZ');
  record.settingsPersisted=true;assert.deepEqual(errors,[]);return record;
 } finally{await ctx.close();}
}
async function focusAndDefeat({browser,url}){
 const {ctx,page,errors}=await empty(browser,url,{viewport:{width:1366,height:768}});
 try {
  await page.locator('#launch').click();await running(page);
  const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
  await page.evaluate(()=>{window.qaFocus=[];for(const e of ['blur','focus'])window.addEventListener(e,x=>window.qaFocus.push([x.type,x.isTrusted]));});
  await page.keyboard.down('ArrowRight');
  const second=await ctx.newPage();await second.goto(url+'/submission.html');await second.bringToFront();
  await delay(200);
  const frozen=await world(page);assert.equal(frozen.status,'paused');await delay(250);assert.equal((await world(page)).time,frozen.time);
  await page.bringToFront();await page.keyboard.up('ArrowRight');await second.close();
  const events=await page.evaluate(()=>window.qaFocus);assert(events.some(([type,trusted])=>type==='blur'&&trusted));
  await page.locator('#resumeBtn').click();await running(page);
  const initial=await world(page);await delay(200);const stable=await world(page);
  assert(Math.abs(initial.player.x-stable.player.x)<.1,'A direction remained held after focus loss');
  const stop=performance.now()+60000;let terminal;
  while(performance.now()<stop){const s=await world(page);
   if(s.status==='lost'){terminal=s;break;}
   if(s.status==='choosing')await selectBattleOffer(page);
   await delay(100);
  }
  assert(terminal,'A stationary first-chapter hunter did not reach a defeat screen');
  assert.equal(terminal.player.hp,0);
  await activate(page,page.locator('#retryBtn'));
  const defer=page.locator('#growthRewards[open] [data-reward-action=defer]');if(await defer.isVisible())await activate(page,defer);
  await running(page);const restarted=await world(page);
  assert(restarted.time<1&&restarted.player.hp===restarted.player.maxHp&&restarted.kills===0);
  assert.deepEqual(errors,[]);
  return {focusEvents:events,pauseSeconds:frozen.time,keyboardRetry:true,defeatSeconds:terminal.time,restartSeconds:restarted.time,restoredHP:restarted.player.hp};
 }finally{await ctx.close();}
}
async function legacy({browser,url}){
 const ctx=await browser.newContext();
 const page=await ctx.newPage(),errors=trackErrors(page);
 try{
  await ctx.addInitScript(()=>{if(!localStorage.getItem('gatechronicles.save.v1'))localStorage.setItem('gatechronicles.save.v1',JSON.stringify({version:1,lastHunter:'haein',profiles:{haein:{level:4,cleared:3,stats:{attack:3,vitality:6}}}}));});
  await page.goto(url);await ready(page);assert.equal((await world(page)).hunter,'haein');
  assert.equal((await world(page)).chapter,4);
  await page.locator('[data-hunter="jongin"]').click();assert.equal((await world(page)).chapter,1);
  await page.reload();await ready(page);assert.equal((await world(page)).hunter,'jongin');
  await page.locator('[data-hunter="haein"]').click();assert.equal((await world(page)).chapter,4);
  const untouched=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.save.v1')).lastHunter);
  assert.equal(untouched,'haein');assert.deepEqual(errors,[]);return {importedHunter:'haein',nextChapter:4,otherNextChapter:1,originalV1Intact:true};
 }finally{await ctx.close();}
}
class MissionPilot extends BrowserDriver{
 movement(s){return super.movement(s).map(k=>arrows[k]);}
 async run(s){
  if(s.status!=='running')return;
  await super.run(s);
  if(s.enemies.some(e=>Math.hypot(e.x-s.player.x,e.y-s.player.y)<260)){
   for(const key of ['r','w','q'])if(s.skillSlots.find(v=>v.key===key)?.ready)await this.page.keyboard.press(key);
  }
 }
}
async function completeStory({browser,url}){
 const {ctx,page,errors}=await empty(browser,url,{viewport:{width:1366,height:768}});
 const pilot=new MissionPilot(page);try{
  await page.locator('#chapterList').click();await page.locator('#hunterHub [data-difficulty="EASY"]').click();await page.locator('#hunterHub [data-confirm-gate]').click();
  await page.locator('#launch').click();await running(page);
  let wins=0,losses=0,upgrades=0,persisted;
  const deadline=performance.now()+180000;
  while(performance.now()<deadline){const s=await world(page);
   if(s.status==='choosing'){await pilot.clear();await selectBattleOffer(page);upgrades++;}
   else if(s.status==='lost'){losses++;await pilot.retry();}
   else if(s.status==='won'){wins++;persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo);break;}
   else await pilot.run(s);
   await delay(80);
  }
  assert.equal(wins,1,'Could not finish first story mission within 3 minutes');
  assert.equal(persisted.cleared,1);assert(persisted.level>1);assert(persisted.inventory.length>=1);
  const nextAction=page.locator(persisted.pendingTraining.length?'#deferNextBtn':'#nextBtn');
  await nextAction.click();const next=await world(page);assert.equal(next.chapter,2);assert.equal(next.player.level,persisted.level);assert.equal(next.player.xp,persisted.xp);
  await page.reload();await ready(page);assert.equal((await world(page)).chapter,2);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo);
  assert.equal(saved.level,persisted.level);assert.equal(saved.gold,persisted.gold);
  assert.deepEqual(errors,[]);return {wins,losses,upgrades,deferredAfterClear:persisted.pendingTraining.length,interactInputs:pilot.actions.interact,nextChapter:next.chapter,level:saved.level,xp:saved.xp,gold:saved.gold,inventory:saved.inventory.length};
 }finally{await pilot.clear().catch(()=>{});await ctx.close();}
}
async function mobile({browser,url}){
 const {ctx,page,errors}=await empty(browser,url,{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 try {
  await page.locator('[data-hunter="yoonho"]').tap();await page.locator('#launch').tap();await running(page);
  const portrait=await monitorLayout(page);assert.equal(portrait.overflow,0);
  await page.locator('#pauseBtn').tap();const frozen=await world(page);
  await page.setViewportSize({width:844,height:390});await delay(100);
  await page.locator('#resumeBtn').tap();await running(page);
  const read=await page.evaluate(()=>{
   const selectors=['#stick','[data-action="q"]','[data-action="w"]','[data-action="e"]','[data-action="r"]','[data-action="dodge"]'];
   return selectors.map(k=>{const b=[...document.querySelectorAll(k)].find(e=>e.getBoundingClientRect().width>0);if(!b)return {k,missing:true};const r=b.getBoundingClientRect();return {k,x:r.x,y:r.y,w:r.width,h:r.height,within:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};});});
  assert(read.every(x=>x.within),'All combat inputs must remain visible in landscape: '+JSON.stringify(read));
  const q=page.locator('[data-action="q"]:visible').first();await q.tap();const after=await world(page);assert.equal(after.controls.q,1);
  assert.equal(frozen.status,'paused');assert.deepEqual(errors,[]);return {landscape:read,portraitCanvas:portrait.canvas,landscapeTapCasts:after.controls.q};
 }finally{await ctx.close();}
}
async function run(){
 const instance=await launch(),results={timestamp:new Date().toISOString(),checks:[]};
 try{
  for(const [name,check] of [['Desktop input and settings',pc],['Legacy migration, reload and isolation',legacy],['Focus loss, defeat and retry',focusAndDefeat],['Mobile orientation and skills',mobile],['Story settlement and next chapter',completeStory]]){
    try{results.checks.push({name,status:'pass',result:await check(instance)});}catch(e){results.checks.push({name,status:'fail',message:e.message.split(instance.url).join('[test origin]').slice(0,350)});}
    console.log(name,results.checks.at(-1).status,results.checks.at(-1).message||'');
    await writeEvidence(process.argv.includes('--integration')?'rebirth-integration-browser.json':'rebirth-browser.json',results);
  }
 }finally{await instance.close();}
 if(results.checks.some(c=>c.status!=='pass'))process.exitCode=1;
}
run().catch(e=>{console.error(e);process.exitCode=1});
