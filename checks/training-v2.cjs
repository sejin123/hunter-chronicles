const {launch,trackErrors,writeEvidence}=require('./browser-support.cjs');
const assert=require('node:assert/strict');
async function scenario(s,defer){
 const context=await s.browser.newContext({viewport:{width:1366,height:768}}),page=await context.newPage(),errors=trackErrors(page);
 await page.goto(s.url);await page.waitForFunction(()=>!!window.gameStatus);
 await page.evaluate(async()=>{const m=await import('./progression.js');const data=m.createSave();data.profiles.jinwoo.xp=m.xpNeeded(1)-1;m.writeSave(data)});
 await page.reload();await page.locator('#launch').click();
 let seen,stage;
 for(let i=0;i<230;i++){
  const state=await page.evaluate(()=>({status:gameStatus().status,level:gameStatus().player?.level,objective:gameStatus().objective?.type}));
  if(state.status==='choosing'){seen=await page.locator('[data-choose] b').allInnerTexts();stage=state;break;}
  if(state.status==='lost'){await page.locator('#retryBtn').click();continue;}
  await page.keyboard.press(['q','w','e','r'][i%4]);
  if(i%8===0)await page.keyboard.press('Space');
  await page.keyboard.down(['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'][Math.floor(i/7)%4]);await page.waitForTimeout(60);await page.keyboard.up(['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'][Math.floor(i/7)%4]);
 }
 assert(seen?.length===3,'A first-chapter combat XP pickup must show the three-choice overlay');
 const tokens=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo.pendingTraining);
 assert(tokens.length>0,'A level-up must synchronously record the unclaimed level');
 assert.equal(tokens[0].choices.length,3,'The actual overlay choices are persisted');
 if(defer){
  assert.match(await page.locator('#skipBtn').innerText(),/보류/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>gameStatus().status==='running');
  const deferred=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo.pendingTraining);
  assert.deepEqual(deferred,tokens,'An explicit battle defer must retain permanent XP credits and identical candidates');
 }
 await page.reload();await page.locator('[data-hub="skills"]').first().click();
 const claim=page.locator('#hunterHub [data-claim-rewards]');
 await claim.focus();await page.keyboard.press('Enter');
 const rewards=page.locator('#growthRewards');
 await rewards.waitFor();
 const picks=await rewards.locator('[data-reward-index] strong').allInnerTexts();
 assert.equal(picks.length,3);
 const normalized=seen.map(label=>label.split('\n')[0].replace(/^[\d.\s]+/,'').trim());
 for(let i=0;i<3;i++)assert(picks[i].includes(normalized[i]),JSON.stringify({seen,picks}));
 await page.keyboard.press('Escape');
 assert(await claim.evaluate(b=>document.activeElement===b),'Esc restores hub focus to reward entry');
 await page.keyboard.press('Enter');await rewards.waitFor();
 const selected=tokens[0].choices[0];
 const previous=await page.evaluate(id=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo.skillLevels[id]||0,selected);
 await page.keyboard.press('1');
 if(await rewards.locator('[data-reward-action=own]').count())await page.keyboard.press('Enter');
 const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo);
 assert.equal(after.pendingTraining.length,tokens.length-1);
 assert.equal(after.skillLevels[selected],previous+1);
 if(!after.pendingTraining.length){
  await rewards.getByRole('heading',{name:'성장 보상 수령 완료'}).waitFor();
  await page.keyboard.press('Enter');
  assert(await page.locator('#hunterHub').isVisible());
  assert(await page.locator('#hunterHub [aria-current=page]').evaluate(b=>document.activeElement===b));
 }
 await page.reload();await page.locator('[data-hub="skills"]').first().click();
 assert.equal(await claim.count(),0);
 const checked=await page.evaluate(id=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo.skillLevels[id],selected);
 assert.equal(checked,after.skillLevels[selected]);
 assert.equal(errors.length,0);
 const report={status:'pass',fixture:'Empty isolated profile one XP short of reaching level two; ordinary first-chapter keyboard inputs and a real XP pickup',transition:defer?'Esc defer, resume, reload, later claim':'Reload while choosing, later claim',stage,offered:tokens[0].choices,hub:picks,remaining:after.pendingTraining.length,reopenDuplicateAvailable:false,selected,levelBefore:previous,levelAfterReload:checked,errors};
 await context.close();return report;
}
(async()=>{const s=await launch();try{
 const reload=await scenario(s,false),deferred=await scenario(s,true);
 await writeEvidence('rebirth-integration-training.json',{...reload,explicitBattleDeferral:deferred});
 console.log('Reload during choice and Esc-defer/reload/reclaim passed');
}finally{await s.close()}})().catch(e=>{console.error(e);process.exitCode=1})
