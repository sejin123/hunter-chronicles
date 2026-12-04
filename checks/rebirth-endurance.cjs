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
const evidenceFile = minutes === 10 ? 'rebirth-endurance-release-10min.json' :
  process.argv.includes('--pooled') ? 'rebirth-endurance-pooled.json' : 'rebirth-endurance.json';
const keys = { a:'ArrowLeft', d:'ArrowRight', w:'ArrowUp', s:'ArrowDown' };
const clock = x => Math.round(x * 100) / 100;
const hp = v => v ? [clock(v.hp),clock(v.maxHp)] : null;

async function configureEndless(page) {
  await page.locator('[data-hunter="haein"]').click();
  await page.locator('#chapterList').click();
  const dialog = page.locator('#hunterHub');
  await dialog.waitFor({state:'visible'});
  const select = dialog.locator('select').filter({has:page.locator('option[value="endless"]')});
  if (await select.count()) await select.first().selectOption('endless');
  else await dialog.getByRole('button',{name:/무한 던전/}).first().click();
  const confirm = dialog.locator('[data-confirm-gate], [data-gate-confirm], #hubConfirmGate');
  if (await confirm.count()) await confirm.first().click();
  else await dialog.getByRole('button',{name:/출격 준비|임무 지정|게이트 선택 확정|이 게이트 선택|출격지|게이트 설정 적용|출격 설정|임무 선택|선택 적용|선택 확정/}).last().click();
  await page.locator('#launch').click();
  await page.waitForFunction(()=>window.gameStatus?.().mode === 'endless' && window.gameStatus().time > .3);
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
    if(p.hp<p.maxHp*.5) {
      const point = await this.page.evaluate(() => {
        const button = document.querySelector('[data-battle-action="potion"],[data-action="potion"]');
        if (!button || button.disabled || !button.checkVisibility()) return null;
        const bounds = button.getBoundingClientRect();
        return {x:bounds.x + bounds.width / 2, y:bounds.y + bounds.height / 2};
      });
      // A level-up or defeat can disable the toolbar between snapshot and click.
      // Send a single real pointer input and let the current UI handle the race.
      if (point) {
        await this.page.mouse.click(point.x, point.y);
        this.actions.potion++;
      }
    }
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
  for(const f of files)h.update(f).update(await fs.readFile(path.join(dir,f)));
  return h.digest('hex');
}
async function runTest(){
  const instance=await launch();
  const context=await instance.browser.newContext({viewport:{width:1366,height:768}});
  const page=await context.newPage(),errors=trackErrors(page),driver=new RebirthDriver(page);
  const cdp=await context.newCDPSession(page);
  const stats={status:'incomplete',method:minutes+' real minutes, Chromium, normal UI, new profile, default graphics, normal endless mode, movement and skill keyboard inputs, upgrades and retries. Post-GC heap sampled at checkpoints; retries are recorded. No altered game clocks, immunity or stat bonuses.',buildAtStart:await fingerprints(),requiredMs:duration,checkpoints:[],terminals:[],actions:driver.actions,errors};
  let start,previous=0,accum=0,longest=0,peakEnemies=0;
  try{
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
      else if(s.status==='choosing'){await driver.clear();await page.keyboard.press('1');driver.actions.growth++;}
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
    if (s.status === 'choosing') {
      await driver.clear();
      await page.keyboard.press('1');
      driver.actions.growth++;
    } else if (s.status === 'won' || s.status === 'lost') {
      stats.terminals.push({realSeconds:clock((performance.now()-start)/1000),time:clock(s.time),kills:s.kills,status:s.status});
      await driver.retry();
    }
    s=await snapshot(page);
    stats.playableFinal=s.status==='running'&&s.mode==='endless';stats.longestRun=clock(longest);stats.peakEnemies=peakEnemies;
    stats.simulatedSeconds=clock(accum);stats.heapAtEnd=await measuredHeap(cdp);
    stats.buildAtEnd=await fingerprints();stats.sameOnDiskBuild=stats.buildAtStart===stats.buildAtEnd;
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
