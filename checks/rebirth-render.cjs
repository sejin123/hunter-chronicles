const { launch, trackErrors, writeEvidence } = require('./browser-support.cjs');
const path = require('node:path');

async function metrics(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(metrics.filter(m => ['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents'].includes(m.name)).map(m => [m.name, m.value]));
}

// One rAF sample covers both an uncapped enemy fixture and normal rendering.
// Frames from asset warm-up are excluded from the timing statistics.
async function measure(page, classic, stress) {
  return page.evaluate(async ({ classic, stress }) => {
    const { Renderer } = await import('./renderer.js');
    const Run = classic ? (await import('./engine.js')).Run : (await import('./adventure-run.js')).AdventureRun;
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:960px;height:540px';
    document.body.replaceChildren(canvas);
    const renderer = new Renderer(canvas);
    const events = {};
    const profile = { level:80, jobChange:true, cleared:12, promotion:{tier:3,path:0}, shadows:['igris','tank','beru'], squad:['igris','tank','beru'], equipped:'igris' };
    if (!classic) {
      const rpg = await import('./progression.js');
      const p = rpg.createSave().profiles.jinwoo;
      const skills = await import('./skills.js');
      Object.assign(p,profile);
      p.loadout = skills.getStarterLoadout('jinwoo');
      for (const slot of ['q','w','e','r']) p.skillLevels[p.loadout[slot]]=1;
      Object.assign(profile, rpg.battleProfile(p));
    }
    const newRun = () => new Run({ hunter:'jinwoo', chapter:stress?10:1, mode:'story', seed:43, difficultyId:'NORMAL',
        profile:stress?profile:{}, onEvent:e=>{events[e.type]=(events[e.type]||0)+1;renderer.onBattleEvent?.(e);} });
    let run = newRun(), frames = 0, resets = 0, peak = 0, minStress = Infinity, shadows=0, simultaneous=false;
    const deltas=[], cpu=[];
    const peakFx={damageNumbers:0,bursts:0,warnings:0,zones:0,overlapFrames:0};
    const poolTotals = {};
    function collectPools() {
      if (!run.pools) return;
      for (const [name, pool] of Object.entries(run.pools)) {
        const row = poolTotals[name] ??= {created:0, reused:0, idleAtSample:0, limit:pool.limit};
        row.created += pool.created;
        row.reused += pool.reused;
        row.idleAtSample = pool.free.length;
      }
    }
    let previous, started, observed, lastState={};
    await new Promise((resolve,reject)=>{
      function frame(now) {
        try {
          if (started===undefined) {started=previous=now; requestAnimationFrame(frame);return;}
          const delta=now-previous;previous=now;
          if (now-started>=9500) {resolve();return;}
          const workStart=performance.now();
          if (run.result) {collectPools();run=newRun();resets++;}
          if (run.status==='choosing') run.choose(0);
          if(stress) {
            // Seed a dense workload through the production spawner; no offensive
            // or defensive bonus is added to the player and no damage is skipped.
            let guard=0;
            while(run.enemies.length<140 && guard++<145) {
              const i=run.enemies.length, offset=(i%14)/14;
              const item=run.spawnEnemy('goblin',{x:44+(i%14)*65,y:45+Math.floor(i/14)*45+offset*9});
              if(!item)break;
            }
            minStress=Math.min(minStress,run.enemies.length);
            if(!classic && !events.ultimate){
              const r=run.skillSlots?.find(s=>s.key==='r');
              if(r?.ready) {
                const hadSquad=run.shadows.length>0 && run.enemies.length>=140;
                if(run.action('r') && hadSquad) simultaneous=true;
              }
            }else if(classic && frames===3)run.action('skill');
          }
          peak=Math.max(peak,run.enemies.length);shadows=Math.max(shadows,run.shadows.length);
          run.step(Math.min(.1,delta/1000),{x:Math.cos((now-started)/2500),y:Math.sin((now-started)/2500)});
          renderer.draw(run,{reducedMotion:false});
          peakFx.damageNumbers=Math.max(peakFx.damageNumbers,renderer.damage?.length||0);
          peakFx.bursts=Math.max(peakFx.bursts,renderer.bursts?.length||0);
          peakFx.warnings=Math.max(peakFx.warnings,run.telegraphs.length);
          peakFx.zones=Math.max(peakFx.zones,run.effects.length);
          if(stress&&run.shadows.length>=3&&run.telegraphs.length&&run.effects.length&&renderer.damage?.length)peakFx.overlapFrames++;
          lastState={time:run.time,status:run.status,hp:run.player.hp};
          if(now-started>=1500){
            if(observed===undefined)observed=now;
            else if(delta>0){deltas.push(delta);cpu.push(performance.now()-workStart);}
          }
          frames++; requestAnimationFrame(frame);
        } catch(error){reject(error);}
      }
      requestAnimationFrame(frame);
    });
    collectPools();
    renderer.destroy();
    if(!deltas.length) throw Error('No animation samples');
    const quant=(xs,frac)=>xs.slice().sort((a,b)=>a-b)[Math.min(xs.length-1,Math.ceil(xs.length*frac)-1)];
    const sum=deltas.reduce((s,v)=>s+v,0);
    return { fixture:stress?'140-enemy seeded arena':'normal chapter 1',width:960,height:540, frames:deltas.length,
      sampleMs:Math.round(sum),fpsMean:+(1000*deltas.length/sum).toFixed(2),
      fpsMinimumFrame:+(1000/Math.max(...deltas)).toFixed(2),fps1PercentLow:+(1000/quant(deltas,.99)).toFixed(2),
      frameMsP95:+quant(deltas,.95).toFixed(2),cpuMsP95:+quant(cpu,.95).toFixed(2),peakEnemies:peak,minEnemiesBeforeStep:stress?minStress:null,
      pools:poolTotals,peakShadows:shadows,ultimateWith140AndShadows:classic?null:simultaneous,resets,lastState,events,peakFx };
  }, {classic,stress});
}
(async()=>{
  const classic=process.argv.includes('--classic');
  const reference=process.argv.includes('--reference');
  const directoryOption=classic?'--classic':reference?'--reference':null;
  const launcher=directoryOption ? require(path.resolve(process.argv[process.argv.indexOf(directoryOption)+1], 'checks/browser-support.cjs')) : {launch};
  const instance=await launcher.launch();
  try {
    const p=await instance.browser.newPage({viewport:{width:1366,height:768}});
    await p.route('**/__render_probe.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><title>Render probe</title><body></body>'}));
    const errors=trackErrors(p);
    await p.goto(instance.url+'/__render_probe.html');
    const c=await p.context().newCDPSession(p);await c.send('Performance.enable');
    const before=await metrics(c),normal=await measure(p,classic,false),stress=await measure(p,classic,true),after=await metrics(c);
    if(process.env.HUNTER_RENDER_FRAME)await p.locator('canvas').screenshot({path:process.env.HUNTER_RENDER_FRAME});
    const evidence={checkedAt:new Date().toISOString(),build:classic?'classic':'rebirth',browser:await instance.browser.version(),method:'Headless Chromium, 960×540 Canvas, DPR 1. 1.5 s warm-up plus 8 s sampling per scene. Dense scene seeds actual enemies through spawnEnemy and uses an unlocked shadow profile; no invulnerability or test damage modifiers. Heap delta includes decoded assets and can fluctuate with GC.',before,normal,stress,after,errors};
    const name=process.argv.includes('--before-integration')?'before-integration-render':process.argv.includes('--integration')?'integration-render':(classic?'classic-':'')+'render';
    if(process.argv.includes('--before-integration'))evidence.source='9f6100e911b3b8c8927e5c1de55112f3f3f4430f';
    await writeEvidence('rebirth-'+name+'.json',evidence);
    console.log(JSON.stringify({normalFPS:normal.fpsMean,stressFPS:stress.fpsMean,peak:stress.peakEnemies,squad:stress.peakShadows,ultimate:stress.ultimateWith140AndShadows,errors},null,2));
    if(errors.length || stress.peakEnemies<140 || (!classic && (!stress.ultimateWith140AndShadows || !stress.pools.enemies?.reused || !stress.pools.effects?.reused))) process.exitCode=1;
  }finally{await instance.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
