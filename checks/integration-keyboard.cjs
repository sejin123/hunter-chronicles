const assert=require('node:assert/strict');
const {BrowserDriver}=require('./browser-driver.cjs');
const {launch,trackErrors,writeEvidence}=require('./browser-support.cjs');

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const state=page=>page.evaluate(()=>window.gameStatus());
const saved=(page,hunter)=>page.evaluate(h=>JSON.parse(localStorage.getItem('gatechronicles.save.v2')).profiles[h],hunter);
const ready=page=>page.waitForFunction(()=>typeof window.gameStatus==='function');
async function tabTo(page,locator){
  await locator.waitFor({state:'visible',timeout:5000});
  let first=null;
  for(let i=0;i<300;i++){
    if(await locator.evaluate(el=>el===document.activeElement))return;
    const focus=await page.evaluate(()=>{
      const s=document.activeElement;
      return Array.from(document.querySelectorAll('body,button,a,input,select,summary,[tabindex]')).indexOf(s);
    });
    if(i===1)first=focus;
    else if(i>2&&first===focus)break;
    await page.keyboard.press('Tab');
  }
  throw Error('Keyboard tab chain cannot reach '+(await locator.textContent())?.slice(0,60));
}
async function activate(page,locator,key='Enter'){
  await tabTo(page,locator);
  await page.keyboard.press(key);
}
async function fresh(instance){
  const context=await instance.browser.newContext({viewport:{width:1366,height:768}});
  const page=await context.newPage(),errors=trackErrors(page);
  await page.addInitScript(()=>{window.pointerCount=0;document.addEventListener('pointerdown',()=>window.pointerCount++,true);});
  await page.goto(instance.url);await ready(page);
  return {page,errors,context};
}
async function stationaryTraining(page) {
  let cards=0;
  const deadline=Date.now()+55000;
  while(Date.now()<deadline){
    const s=await state(page);
    if(s.status==='won')return {time:s.time,kills:s.kills,cards};
    if(s.status==='lost')throw Error('Stationary training failed: '+JSON.stringify({time:s.time,kills:s.kills}));
    if(s.status==='choosing'){await page.keyboard.press('1');cards++;}
    else {
      const near=s.enemies.some(e=>!e.invincible&&Math.hypot(e.x-s.player.x,e.y-s.player.y)<230);
      if(near)for(const key of ['r','e','q','w'])await page.keyboard.press(key);
      if(s.telegraphs.some(t=>t.remaining<.3)||s.player.hp<s.player.maxHp*.5)await page.keyboard.press('Space');
    }
    await delay(150);
  }
  throw Error('Training timed out: '+JSON.stringify((await state(page)).objective));
}
async function baseline(instance){
  const {page,errors,context}=await fresh(instance);
  try{
    await activate(page,page.locator('[data-hunter="haein"]'));
    await activate(page,page.locator('#launch'));
    const played=await stationaryTraining(page),profile=await saved(page,'haein');
    const result=await page.locator('#overlay').innerText();
    assert(profile.pendingTraining.length>0);
    await activate(page,page.locator('#nextBtn'));
    const next=await state(page),after=await saved(page,'haein');
    assert.equal(next.chapter,2);
    assert.equal(next.status,'running');
    assert.equal(next.player.level,profile.level);
    assert.deepEqual(after.pendingTraining,profile.pendingTraining);
    const pointerCount=await page.evaluate(()=>window.pointerCount);
    assert.equal(pointerCount,0);assert.deepEqual(errors,[]);
    return {source:'9f6100e911b3b8c8927e5c1de55112f3f3f4430f',method:'Fresh normal Haein, keyboard tab navigation, QWER in range and Space evasion, no fixture or modified timer. Enter on the old next chapter button.',played,result,level:profile.level,pendingBefore:profile.pendingTraining.length,nextChapter:next.chapter,nextState:next.status,nextLevel:next.player.level,pendingAfter:after.pendingTraining.length,pointerCount,errors};
  }finally{await context.close();}
}

const reward=page=>page.locator('#growthRewards[open]');
const button=(scope,action)=>scope.locator('[data-reward-action="'+action+'"]');
const tab=async(page,id)=>activate(page,page.locator('#hunterHub [data-hub-tab="'+id+'"]'));
const release=async(page,key)=>{await page.keyboard.up(key);await delay(20);};
async function returnToLobby(page){
  await page.keyboard.press('Escape');
  await activate(page,page.locator('#lobbyBtn'));
  assert.equal((await state(page)).status,'lobby');
}
async function finishHaein(page){
  let previous='',heldEnter=false,dodges=0,potions=0;
  const deadline=Date.now()+90000;
  while(Date.now()<deadline){
    const s=await state(page);
    if(s.status==='won'){
      if(heldEnter){
        await page.keyboard.down('Enter');
        await delay(80);
        await release(page,'Enter');
      }
      assert.equal((await state(page)).status,'won','Held Enter must not confirm on the result screen');
      return {time:s.time,kills:s.kills,controls:s.controls,heldEnter,dodges,potions};
    }
    if(s.status==='lost')throw Error('Haein first training failed at '+s.time);
    if(s.status==='choosing'){
      if(heldEnter){await release(page,'Enter');heldEnter=false;}
      await page.keyboard.press('2');
      if(await button(reward(page),'own').isVisible())await activate(page,button(reward(page),'own'));
      continue;
    }
    if(previous!==s.status){previous=s.status;assert.equal(s.status,'running');}
    const near=s.enemies.some(e=>!e.invincible&&Math.hypot(e.x-s.player.x,e.y-s.player.y)<230);
    if(near){
      for(const key of ['e','q','w','r'])await page.keyboard.press(key);
    }
    if(s.player.hp<s.player.maxHp-.1){
      const healing=page.locator('.battle-tools [data-action="potion"],[data-action="potion"][data-available=true]').first();
      if(await healing.count()){await page.keyboard.press('c');potions++;}
    }
    if(s.telegraphs.some(t=>t.remaining<.32)||s.player.hp<s.player.maxHp*.59){await page.keyboard.press('Space');dodges++;}
    if(s.kills>=4&&!heldEnter){await page.keyboard.down('Enter');heldEnter=true;}
    await delay(125);
  }
  throw Error('Training timed out: '+JSON.stringify((await state(page)).objective));
}
async function setUpHunter(page){
  const roster=page.locator('#roster [data-hunter]');
  assert.equal(await roster.count(),4);
  await tabTo(page,roster.filter({hasText:'성진우'}));
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.hunter),'haein','Roster uses horizontal arrow selection');
  await page.keyboard.press('Enter');
  assert.equal((await state(page)).hunter,'haein');
  await activate(page,page.locator('[data-hub="skills"]').first());
  const h=page.locator('#hunterHub');
  await activate(page,h.locator('[data-focus-key="detail:haein_q1"]'));
  assert.equal(await h.locator('[data-focus-key="detail:haein_q1"]').getAttribute('aria-expanded'),'true');
  await tab(page,'shop');
  await activate(page,h.locator('[data-focus-key^="shop:leather:buy"]'));
  await tab(page,'equipment');
  const armorCard=h.locator('article').filter({has:page.getByRole('heading',{name:'헌터 방호복',exact:true})});
  await activate(page,armorCard.getByRole('button',{name:'장착',exact:true}));
  const p=await saved(page,'haein');
  assert.equal(p.inventory.find(item=>item.uid===p.gear.armor).id,'leather');
  await tab(page,'talents');assert(await h.locator('article').count()>0);
  await tab(page,'promotion');assert.match(await h.innerText(),/숙련/);
  assert.equal(await h.locator('[data-hub-tab="shadows"]').count(),0);
  await tab(page,'settings');
  assert.equal(await h.locator('[data-binding="potion"]').innerText(),'C');
  const muted=h.getByRole('checkbox',{name:'음소거',exact:true});
  await activate(page,muted,'Space');
  assert(await muted.isChecked());
  await tab(page,'gates');
  await activate(page,h.locator('[data-difficulty="NORMAL"]'));
  await activate(page,h.locator('[data-confirm-gate]'));
  assert.equal((await state(page)).difficulty,'NORMAL');
  return {hunter:'haein',equipment:'leather',skillsDetail:true,settingsMute:true,gateDifficulty:'NORMAL',menus:['skills','shop','equipment','talents','promotion','settings','gates']};
}
async function earlyResult(instance){
  const {page,errors,context}=await fresh(instance);
  try{
    const menu=await setUpHunter(page);
    await activate(page,page.locator('#launch'));
    await page.waitForFunction(()=>gameStatus().status==='running');
    await page.keyboard.down('ArrowRight');await delay(110);await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Tab');await page.locator('#hunterHub[open]').waitFor();
    const frozen=await state(page);
    await page.keyboard.press('q');await delay(140);
    const after=await state(page);assert.equal(after.time,frozen.time);assert.equal(after.controls.q,frozen.controls.q);
    await page.keyboard.press('Escape');
    if((await state(page)).status==='paused')await activate(page,page.locator('#resumeBtn'));
    const battle=await finishHaein(page),p=await saved(page,'haein');
    assert(p.pendingTraining.length>=2,'First normal clear should offer several earned choices');
    const result=await page.locator('#overlay').innerText();
    const next=page.locator('#nextBtn');assert.match(await next.innerText(),/성장 보상/);
    await activate(page,next);
    const modal=reward(page);await modal.waitFor();
    assert.equal((await state(page)).status,'won');
    assert.equal(await modal.locator('[data-reward-index]').count(),3);
    await tabTo(page,modal.locator('[data-reward-index="0"]'));
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.rewardIndex),'1');
    const before=p.pendingTraining.length;
    await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.down('Enter');await release(page,'Enter');
    if(await button(modal,'own').isVisible())await activate(page,button(modal,'own'));
    const first=await saved(page,'haein');assert.equal(first.pendingTraining.length,before-1);
    let count=1;
    while((await saved(page,'haein')).pendingTraining.length){
      const prev=await saved(page,'haein');await delay(300);await page.keyboard.press('1');
      if(await button(modal,'own').isVisible())await activate(page,button(modal,'own'));
      assert.equal((await saved(page,'haein')).pendingTraining.length,prev.pendingTraining.length-1);
      count++;assert(count<=before);
    }
    await activate(page,button(modal,'continue'));
    await page.waitForFunction(()=>gameStatus().chapter===2&&gameStatus().status==='running');
    const nextState=await state(page),n=await saved(page,'haein');
    assert.equal(nextState.player.level,p.level);assert.equal(n.cleared,1);
    assert.equal(n.gear.armor,p.gear.armor);
    await page.keyboard.press('Escape');
    await activate(page,page.locator('#retryBtn'));
    await page.waitForFunction(()=>gameStatus().status==='running');
    const retry=await state(page);assert(retry.time<1&&retry.chapter===2&&retry.kills===0&&retry.player.hp===retry.player.maxHp);
    await returnToLobby(page);
    await activate(page,page.locator('[data-hub="equipment"]').first());
    await tab(page,'quests');
    const quest=page.locator('#hunterHub [data-focus-key^="quests:first:quest"]');
    await activate(page,quest);assert((await saved(page,'haein')).quests.includes('first'));
    await tab(page,'equipment');
    const upgrade=page.locator('#hunterHub [data-focus-key*=":upgradeGear:"]:enabled').first();
    assert(await upgrade.count(),'Earned quest gold must allow a gear upgrade');
    await activate(page,upgrade);
    const prepared=await saved(page,'haein');
    await page.keyboard.press('Escape');
    const beforeReloadPointer=await page.evaluate(()=>window.pointerCount);
    await page.reload();await ready(page);
    assert.deepEqual((await saved(page,'haein')).skillLevels,prepared.skillLevels);
    const upgraded=prepared.inventory.some(item=>item.plus>0);assert(upgraded);
    const pointerCount=beforeReloadPointer+await page.evaluate(()=>window.pointerCount);
    assert.equal(pointerCount,0);assert.deepEqual(errors,[]);
    return {method:'Fresh normal save, keyboard-only DOM navigation and real-time combat; no clock, combat-state or character fixture.',menu,battle,result,startingLevel:1,endingLevel:p.level,pendingAtResult:before,choicesClaimed:count,nextChapter:nextState.chapter,keyboardRetry:true,remaining:n.pendingTraining.length,questClaimed:true,upgradedEquipment:upgraded,heldEnterConsumedExactlyOne:true,persistentAfterReload:true,pointerCount,errors};
  }finally{await context.close();}
}

async function fixtureChoices(instance,equip=false){
  const {page,errors,context}=await fresh(instance);
  try{
    await page.evaluate(async()=>{
      const {createSave,beginExpedition,awardBattleXp,rememberTrainingChoices,writeSave,xpNeeded}=await import('./progression.js');
      const s=createSave(),p=s.profiles.haein;
      s.lastHunter='haein';p.level=2;
      const run=beginExpedition(p,{mode:'story',chapter:1,difficulty:'NORMAL'});
      awardBattleXp(p,run,xpNeeded(2)+xpNeeded(3)+xpNeeded(4));
      for(const token of p.pendingTraining)rememberTrainingChoices(p,run,token.level,['haein_q2','haein_q1','passive_power']);
      writeSave(s);
      localStorage.setItem('gatechronicles.settings.v2',JSON.stringify({aim:'pointer',bindings:{q:'KeyC',r:'KeyX'}}));
    });
    await page.reload();await ready(page);
    let prior=await saved(page,'haein');
    await activate(page,page.locator('#launch'));
    const modal=reward(page);
    await modal.waitFor();
    const options=await modal.locator('[data-reward-index]').allInnerTexts();
    assert.equal(options.length,3);assert(!options.some(o=>o.includes('군단')));
    const cardIndex=options.findIndex(text=>text.includes('빛의 검격'));
    assert(cardIndex>=0,JSON.stringify(options));
    await page.keyboard.press(String(cardIndex+1));
    await activate(page,button(modal,equip?'equip':'own'));
    let acquired=await saved(page,'haein');assert.equal(acquired.skillLevels.haein_q2,1);
    assert.equal(acquired.loadout.q,equip?'haein_q2':prior.loadout.q);
    assert.equal(acquired.pendingTraining.length,prior.pendingTraining.length-1);
    await activate(page,button(modal,'defer'));
    await page.waitForFunction(()=>gameStatus().status==='running');
    const launched=await state(page),slot=launched.skillSlots.find(x=>x.key==='q');
    assert.equal(slot.id,acquired.loadout.q);
    await page.keyboard.press('c');await delay(100);
    const cast=await state(page);
    assert(cast.skillSlots.find(x=>x.key==='q').remaining>0,'Selected Q must actually cast');
    assert(cast.player.resource<launched.player.resource,'Q consumed resources');
    await returnToLobby(page);
    const box=page.locator('#readyRewards');assert.match(await box.innerText(),new RegExp(String(acquired.pendingTraining.length)));
    await activate(page,page.locator('[data-hub="skills"]').first());
    await activate(page,page.locator('#hunterHub [data-claim-rewards]'));
    assert.equal(await modal.locator('[data-reward-index]').count(),3);
    await page.reload();await ready(page);
    assert.equal((await saved(page,'haein')).pendingTraining.length,acquired.pendingTraining.length);
    await activate(page,page.locator('#settingsBtn'));
    const aim=page.locator('#hunterHub select').filter({has:page.locator('option[value="auto"]')});
    assert.equal(await aim.inputValue(),'auto');
    assert.equal(await aim.locator('option[value="pointer"]').count(),0);
    const migrated={};
    for(const action of ['q','r','potion'])migrated[action]=await page.locator('#hunterHub [data-binding="'+action+'"]').innerText();
    assert.deepEqual(migrated,{q:'C',r:'X',potion:'V'});
    await page.keyboard.press('Escape');
    const pointerCount=await page.evaluate(()=>window.pointerCount);
    assert.equal(pointerCount,0);assert.deepEqual(errors,[]);
    return {fixture:'Fresh Haein plus XP from the save module sufficient for three pending levels; stored v2 pointer aim.',pendingAtStart:prior.pendingTraining.length,acquiredSkillLevel:acquired.skillLevels.haein_q2,decision:equip?'equip':'own',actualCast:slot.id,resourceAfter:cast.player.resource,previousQ:prior.loadout.q,afterQ:acquired.loadout.q,pendingAfterDeferAndReload:acquired.pendingTraining.length,aimAfterMigration:'auto',bindingsAfterMigration:migrated,pointerCount,errors};
  }finally{await context.close();}
}
async function keyboardArmy(instance){
  const {page,context,errors}=await fresh(instance);
  try{
    await page.evaluate(async()=>{
      const {createSave,writeSave}=await import('./progression.js');
      const data=createSave(),p=data.profiles.jinwoo;
      p.cleared=9;p.level=45;p.gold=650;p.talentPoints=4;p.promotion.tier=1;
      writeSave(data);
    });
    await page.reload();await ready(page);
    await activate(page,page.locator('[data-hub="status"]').first());
    const h=page.locator('#hunterHub');
    assert(await h.getByRole('heading',{name:'헌터 상태',exact:true}).isVisible());
    await tab(page,'talents');
    const invest=h.locator('[data-focus-key*=":talent:"]:enabled').first();
    await activate(page,invest);
    const talent=await saved(page,'jinwoo');assert(talent.talentPoints<4);
    await tab(page,'shadows');
    const equip=h.locator('[data-focus-key^="shadows:igris:shadowEquip"]:enabled');
    if(await equip.count())await activate(page,equip);
    const igris=await saved(page,'jinwoo');assert(igris.squad.includes('igris'));
    const remove=h.locator('[data-focus-key^="shadows:igris:shadowRemove"]:enabled');
    await activate(page,remove);assert(!(await saved(page,'jinwoo')).squad.includes('igris'));
    await activate(page,equip);assert((await saved(page,'jinwoo')).squad.includes('igris'));
    await tab(page,'promotion');
    assert((await h.innerText()).includes('전직'));
    await page.keyboard.press('Escape');
    await page.reload();await ready(page);
    const profile=await saved(page,'jinwoo');
    assert.deepEqual(profile.talents,talent.talents);assert(profile.squad.includes('igris'));
    assert.equal(await page.evaluate(()=>window.pointerCount),0);assert.deepEqual(errors,[]);
    return {fixture:'Chapter nine and the first promotion trial already completed, level 45, four talent points, original save module. Story-derived shadow unlocks are normalized on load.',investedPoints:4-profile.talentPoints,igrisRemovedAndReequipped:true,squad:profile.squad,postReload:true,errors};
  }finally{await context.close();}
}
async function keyboardPrologue(instance){
  const {page,errors,context}=await fresh(instance);
  const arrows={w:'ArrowUp',s:'ArrowDown',a:'ArrowLeft',d:'ArrowRight'};
  class Pilot extends BrowserDriver{
    movement(world){return super.movement(world).map(key=>arrows[key]);}
  }
  const pilot=new Pilot(page);
  try{
    await activate(page,page.locator('#chapterList'));
    await activate(page,page.locator('#hunterHub [data-difficulty=EASY]'));
    await activate(page,page.locator('#hunterHub [data-confirm-gate]'));
    await activate(page,page.locator('#launch'));
    let potionUsed=null,goalText='',won=null;
    const cutoff=Date.now()+150000;
    while(Date.now()<cutoff){
      const w=await state(page);
      if(w.status==='won'){won=w;break;}
      if(w.status==='lost')throw Error('Keyboard-only prologue defeat: '+w.time);
      if(w.status==='choosing'){
        await pilot.clear();
        const own=button(reward(page),'own');
        if(await own.isVisible())await activate(page,own);else await page.keyboard.press('1');
        continue;
      }
      if(w.player.hp<w.player.maxHp-4&&!potionUsed){
        const label=page.locator('.battle-tool[data-action=potion],.battle-consumable[data-action=potion],[data-action=potion]').first();
        const before=await label.innerText();
        await page.keyboard.press('c');
        const healed=await state(page);
        if(healed.player.hp>w.player.hp)potionUsed={hpBefore:w.player.hp,hpAfter:healed.player.hp,hudBefore:before,input:'C'};
      }
      if(w.objective.type==='interact')goalText=await page.locator('#goalNow').innerText();
      await pilot.run(w);
      if(w.enemies.some(e=>!e.invincible&&Math.hypot(e.x-w.player.x,e.y-w.player.y)<250)){
        for(const key of ['q','w','r'])if(w.skillSlots.find(s=>s.key===key)?.ready)await page.keyboard.press(key);
      }
      await delay(75);
    }
    assert(won,'Survival and altar confirmation did not finish');
    assert(potionUsed,'C must heal a real incoming hit');
    assert(pilot.actions.interact>0);assert.match(goalText,/제단|시스템/);
    const profile=await saved(page,'jinwoo');
    const next=page.locator(profile.pendingTraining.length?'#deferNextBtn':'#nextBtn');
    await activate(page,next);
    await page.waitForFunction(()=>gameStatus().chapter===2&&gameStatus().status==='running');
    assert.equal((await saved(page,'jinwoo')).pendingTraining.length,profile.pendingTraining.length);
    assert.equal(await page.evaluate(()=>window.pointerCount),0);assert.deepEqual(errors,[]);
    return {method:'Fresh easy Sung Jinwoo, keyboard-only menus, actual 62-second survival followed by the altar and F confirmation.',time:won.time,controls:won.controls,altarText:goalText,potionUsed,nextChapter:2,explicitlyDeferred:profile.pendingTraining.length,errors};
  }finally{await pilot.clear().catch(()=>{});await context.close();}
}
async function main(){
  const instance=await launch(),legacy=process.argv.includes('--baseline');
  try{
    if(legacy){
      const row=await baseline(instance);await writeEvidence('rebirth-before-integration-route.json',row);console.log(JSON.stringify(row));return;
    }
    const tests=[['keyboard-only fresh campaign',earlyResult],['defer, acquisition only and migration',fixtureChoices],['equip acquired Q, cast and defer',s=>fixtureChoices(s,true)],['keyboard-only prologue and potion',keyboardPrologue],['keyboard-only talents and shadow squad',keyboardArmy]];
    const results=[];
    for(const [name,test] of tests){
      try{results.push({name,status:'pass',result:await test(instance)});}
      catch(e){results.push({name,status:'fail',message:e.message.replaceAll(instance.url,'[test origin]').slice(0,500)});}
      console.log(name,results.at(-1).status,results.at(-1).message||'');
    }
    await writeEvidence('rebirth-integration-keyboard.json',{checkedAt:new Date().toISOString(),results});
    if(results.some(r=>r.status!=='pass'))process.exitCode=1;
  }finally{await instance.close();}
}
module.exports={activate,earlyResult};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
