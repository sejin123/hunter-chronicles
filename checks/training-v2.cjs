const {launch,trackErrors,writeEvidence}=require('./browser-support.cjs');
const assert=require('node:assert/strict');
(async()=>{const s=await launch();try{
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
 await page.reload();await page.locator('[data-hub="skills"]').first().click();
 const card=page.locator('article.hc-card').filter({has:page.getByRole('heading',{name:/미수령 레벨업 훈련/})});
 const picks=await card.getByRole('button').allInnerTexts();assert.equal(picks.length,3);
 const normalized=seen.map(label=>label.split('\n')[0].replace(/^[\d.\s]+/,'').trim());
 for(let i=0;i<3;i++)assert(picks[i].includes(normalized[i]),JSON.stringify({seen,picks}));
 const selected=tokens[0].choices[0];
 const previous=await page.evaluate(id=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo.skillLevels[id]||0,selected);
 await card.getByRole('button').first().click();
 const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo);
 assert.equal(after.pendingTraining.length,tokens.length-1);
 assert.equal(after.skillLevels[selected],previous+1);
 await page.reload();await page.locator('[data-hub="skills"]').first().click();
 assert.equal(await page.getByRole('heading',{name:/미수령 레벨업 훈련/}).count(),0);
 const checked=await page.evaluate(id=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles.jinwoo.skillLevels[id],selected);
 assert.equal(checked,after.skillLevels[selected]);
 assert.equal(errors.length,0);
 const report={status:'pass',fixture:'Empty isolated profile one XP short of reaching level two; ordinary first-chapter keyboard inputs, real pickup and manual reload at choosing',stage,offered:tokens[0].choices,hub:picks,remaining:after.pendingTraining.length,reopenDuplicateAvailable:false,selected,levelBefore:previous,levelAfterReload:checked,errors};
 await writeEvidence('rebirth-training.json',report);console.log(JSON.stringify(report));
 await context.close();
}finally{await s.close()}})().catch(e=>{console.error(e);process.exitCode=1})
