const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');
const { launch, writeEvidence, trackErrors } = require('./browser-support.cjs');
const { BrowserDriver } = require('./browser-driver.cjs');
const { snapshot } = require('./browser.cjs');

const minutes = process.argv.includes('--ten-minutes') ? 10 : 30;
const duration = minutes * 60 * 1000;
const evidenceFile = 'rebirth-integration-'+minutes+'min.json';
const keys = { a:'ArrowLeft', d:'ArrowRight', w:'ArrowUp', s:'ArrowDown' };
const clock = x => Math.round(x * 100) / 100;
const hp = v => v ? [clock(v.hp),clock(v.maxHp)] : null;

async function focusWithTab(page, target){
  await target.waitFor({state:'visible',timeout:5000});
  for(let i=0;i<180;i++){
    if(await target.evaluate(el=>el===document.activeElement))return;
    await page.keyboard.press('Tab');
  }
  throw Error('Unreachable by keyboard: '+await target.textContent());
}
async function activate(page,target){
  await focusWithTab(page,target);await page.keyboard.press('Enter');
}
async function configureEndless(page){
  await activate(page,page.locator('[data-hunter="haein"]'));
  await activate(page,page.locator('#chapterList'));
  const dialog=page.locator('#hunterHub[open]');
  const select=dialog.locator('[data-focus-key="gate"]');
  await focusWithTab(page,select);
  const count=await select.locator('option').count();
  for(let i=0;i<count&&await select.inputValue()!=='endless';i++)await page.keyboard.press('ArrowDown');
  assert.equal(await select.inputValue(),'endless');
  await activate(page,dialog.locator('[data-difficulty="NORMAL"]'));
  await activate(page,dialog.locator('[data-confirm-gate]'));
  await activate(page,page.locator('#launch'));
  await page.waitForFunction(()=>window.gameStatus?.().mode==='endless'&&gameStatus().time>.3);
}

class RebirthDriver extends BrowserDriver {
  constructor(page) { super(page); this.step = 0; this.actions.casts={q:0,w:0,e:0,r:0}; this.actions.potion=0; }
  movement(state) {
    if (state.objective?.type !== 'endless') return super.movement(state).map(key => keys[key]);
    const {player, enemies=[]} = state;
    const pads = [{x:740,y:388},{x:740,y:139},{x:233,y:139},{x:233,y:388}];
    let target=pads[this.waypoint];
    if(Math.hypot(player.x-target.x,player.y-target.y)<45) {this.waypoint=(this.waypoint+1)%pads.length;target=pads[this.waypoint];}
    const dx=target.x-player.x,dy=target.y-player.y;
    const out=[];
    if(Math.abs(dx)>17)out.push(dx<0?'ArrowLeft':'ArrowRight');
    if(Math.abs(dy)>17)out.push(dy<0?'ArrowUp':'ArrowDown');
    return out;
  }
  async run(state) {
    const intents=this.movement(state);
    for(const key of this.pressed) if(!intents.includes(key)) {await this.page.keyboard.up(key);this.pressed.delete(key);}
    for(const key of intents) if(!this.pressed.has(key)) {await this.page.keyboard.down(key);this.pressed.add(key);this.actions.movement++;}
    const {player:p,enemies=[],telegraphs=[],skillSlots=[]}=state;
    if(this.step++%2)return;
    const near=enemies.some(e=>Math.hypot(p.x-e.x,p.y-e.y)<p.range+90);
    if(!p.dodgeCooldown && telegraphs.some(t=>t.remaining<.4)){await this.page.keyboard.press('Space');this.actions.evade++;}
    if(near) {
      const slot=['r','w','q','e'].map(id=>skillSlots.find(s=>s.key===id)).find(s=>s?.ready);
      if(slot){await this.page.keyboard.press(slot.key);this.actions.casts[slot.key]++;}
    }
    if(p.hp<p.maxHp*.5){
      const ready=await this.page.locator('.battle-tool[data-action="potion"]').getAttribute('data-available')==='true';
      if(ready){await this.page.keyboard.press('c');this.actions.potion++;}
    }
  }
  async choose(){
    await this.clear();
    await this.page.keyboard.press('1');this.actions.growth++;
    const equip=this.page.locator('#growthRewards[open] [data-reward-action="equip"]');
    if(await equip.isVisible()){
      await activate(this.page,equip);
      this.actions.equips=(this.actions.equips||0)+1;
    }
  }
  async retry(){
    await this.clear();
    await activate(this.page,this.page.locator('#retryBtn'));
    const defer=this.page.locator('#growthRewards[open] [data-reward-action="defer"]');
    if(await defer.isVisible()){
      await activate(this.page,defer);
      this.actions.deferrals=(this.actions.deferrals||0)+1;
    }
    await this.page.waitForFunction(()=>gameStatus().status==='running'&&gameStatus().mode==='endless');
    this.waypoint=0;this.actions.restarts++;
  }
}

async function measuredHeap(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const {metrics}=await cdp.send('Performance.getMetrics');
  const select = name => metrics.find(m=>m.name===name)?.value;
  return {heapBytes:select('JSHeapUsedSize'),nodes:select('Nodes'),documents:select('Documents')};
}
async function fingerprints() {
  const dir=path.resolve(__dirname,'../dist');
  const files=(await fs.readdir(dir)).filter(f=>/\.(js|css)$/.test(f)||f==='index.html').sort();
  const h=createHash('sha256');
  const records={};
  for(const f of files){
    const bytes=await fs.readFile(path.join(dir,f));
    records[f]=createHash('sha256').update(bytes).digest('hex');
    h.update(f).update(bytes);
  }
  return {sha:h.digest('hex'),records};
}
async function runTest(){
  const instance=await launch();
  const context=await instance.browser.newContext({viewport:{width:1366,height:768}});
  const page=await context.newPage(),errors=trackErrors(page),driver=new RebirthDriver(page);
  const cdp=await context.newCDPSession(page);
  const initial=await fingerprints();
  const stats={status:'incomplete',method:minutes+' real minutes, Chromium, keyboard only, new profile, default graphics, normal endless mode. Hunter and gate selection, movement, QWER, Space, C, numbered choices, equipment decisions and retries all use the keyboard. Post-GC heap sampled at checkpoints; retries are recorded. No altered game clocks, immunity or stat bonuses.',buildAtStart:initial.sha,requiredMs:duration,checkpoints:[],terminals:[],actions:driver.actions,errors};
  let start,previous=0,accum=0,longest=0,peakEnemies=0;
  try{
    await page.addInitScript(()=>{window.pointerCount=0;document.addEventListener('pointerdown',()=>window.pointerCount++,true);});
    await cdp.send('Performance.enable');await cdp.send('HeapProfiler.enable');
    await page.goto(instance.url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof window.gameStatus==='function');
    await configureEndless(page);
    stats.browser=await instance.browser.version();stats.startedAt=new Date().toISOString();
    await page.evaluate(()=>{window.qaFrames={n:0,start:performance.now(),maxMs:0,last:null};function frame(t){const o=window.qaFrames;if(o.last!=null)o.maxMs=Math.max(o.maxMs,t-o.last);o.last=t;o.n++;requestAnimationFrame(frame);}requestAnimationFrame(frame);});
    start=performance.now();let next=60000;
    while(performance.now()-start<duration) {
      const s=await snapshot(page);if(s.time>=previous)accum+=s.time-previous;previous=s.time;
      longest=Math.max(longest,s.time||0);peakEnemies=Math.max(peakEnemies,s.enemies?.length||0);
      if(s.status==='running') await driver.run(s);
      else if(s.status==='choosing')await driver.choose();
      else if(s.status==='lost'||s.status==='won'){
        stats.terminals.push({realSeconds:clock((performance.now()-start)/1000),time:clock(s.time),kills:s.kills,status:s.status});
        await driver.retry();previous=0;
      }else throw Error('Unexpected status '+s.status);
      if(performance.now()-start>=next){
        const elapsed=performance.now()-start;
        const frames=await page.evaluate(()=>({...window.qaFrames,elapsed:performance.now()-window.qaFrames.start}));
        stats.checkpoints.push({wallSeconds:clock(elapsed/1000),gameSeconds:clock(accum),heap:await measuredHeap(cdp),fpsMean:clock(frames.n*1000/frames.elapsed),worstFrameMs:clock(frames.maxMs),hp:hp(s.player),enemies:s.enemies?.length||0,errors:errors.length});
        next+=60000;console.log(JSON.stringify(stats.checkpoints.at(-1)));
        await writeEvidence(evidenceFile,stats);
      }
      await delay(135);
    }
    let s=await snapshot(page);
    for(let i=0;i<8&&s.status!=='running';i++){
      if(s.status==='choosing')await driver.choose();
      else if(s.status==='lost'||s.status==='won'){
        stats.terminals.push({realSeconds:clock((performance.now()-start)/1000),time:clock(s.time),kills:s.kills,status:s.status});await driver.retry();
      }
      s=await snapshot(page);
    }
    s=await snapshot(page);
    stats.playableFinal=s.status==='running'&&s.mode==='endless';stats.longestRun=clock(longest);stats.peakEnemies=peakEnemies;
    stats.simulatedSeconds=clock(accum);stats.heapAtEnd=await measuredHeap(cdp);
    const final=await fingerprints();stats.buildAtEnd=final.sha;stats.sameOnDiskBuild=stats.buildAtStart===stats.buildAtEnd;
    stats.changedResources=Object.keys({...initial.records,...final.records}).filter(f=>initial.records[f]!==final.records[f]);
    stats.pointerCount=await page.evaluate(()=>window.pointerCount);
    assert.equal(stats.pointerCount,0,'Pointer interaction detected');
    assert(accum>=duration/1000*.75,'Insufficient actively simulated time');
    assert(driver.actions.movement>=100,'Movement input rarely changed');
    assert(Object.values(driver.actions.casts).reduce((a,b)=>a+b,0)>30,'Too few skill uses');
    assert(stats.playableFinal,'Final state no longer playable');assert.deepEqual(errors,[]);
    stats.status='pass';
  }catch(error){stats.status='fail';stats.failure=error.message.replaceAll(instance.url,'[local test origin]');}
  finally {
    stats.realElapsedMs=start?Math.round(performance.now()-start):0;stats.finishedAt=new Date().toISOString();
    for(const err of errors){if(err.url)err.url=err.url.replace(instance.url,'[local test origin]');}
    await driver.clear().catch(()=>{});await context.close();await instance.close();
    await writeEvidence(evidenceFile,stats);console.log(stats.status,stats.failure||'',stats.realElapsedMs);if(stats.status!=='pass')process.exitCode=1;
  }
}
runTest().catch(e=>{console.error(e.message);process.exitCode=1});
