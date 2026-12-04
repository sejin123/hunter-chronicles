import {HUNTERS} from './data.js';
import {applyCommand, trainingOffers} from './progression.js';
import {describeSkill} from './skills.js';

function element(tag,className,text){
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text)node.textContent=text;
  return node;
}

function actionButton(action,label,handler,primary=false){
  const button=element('button',primary?'growth-action primary':'growth-action',label);
  button.type='button';
  button.dataset.rewardAction=action;
  button.onclick=event=>{if(event.detail<2)handler();};
  return button;
}

function createDialog(onBack){
  const existing=document.getElementById('growthRewards');
  if(existing?.open)return null;
  const focusBefore=document.activeElement;
  const dialog=element('dialog','growth-dialog');
  dialog.id='growthRewards';
  dialog.setAttribute('aria-labelledby','growthTitle');
  document.body.append(dialog);
  let disposed=false, back=onBack;
  const close=callback=>{
    if(disposed)return;
    disposed=true;
    dialog.close();
    dialog.remove();
    if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
    callback?.();
  };
  dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
  dialog.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    const code=event.code;
    if(event.repeat&&(['Enter','NumpadEnter','Space'].includes(code)||/^(Digit|Numpad)[123]$/.test(code))){
      event.preventDefault();event.stopPropagation();return;
    }
    if(code==='Escape'){event.preventDefault();event.stopPropagation();back();return;}
    if(/^(Digit|Numpad)[123]$/.test(code)){
      const button=dialog.querySelector('[data-reward-index="'+(Number(code.slice(-1))-1)+'"]');
      event.preventDefault();event.stopPropagation();button?.click();return;
    }
  });
  dialog.showModal();
  return {dialog,close,setBack:fn=>{back=fn;}};
}

function page(dialog,title,meta,description){
  const h=element('h2','',title);h.id='growthTitle';
  const header=element('header','growth-heading');
  header.append(element('span','growth-meta',meta),h);
  if(description)header.append(element('p','',description));
  dialog.replaceChildren(header);
}

function equipPage(ui,{name,slot,currentName,onChoose,onBack}){
  const slotName=slot.toUpperCase();
  page(ui.dialog,'장착할까요?',slotName+' 슬롯 · 새 액티브 스킬',name+'을 배웁니다. 현재 '+slotName+'에는 '+(currentName||'다른 스킬')+'이 장착되어 있습니다.');
  const actions=element('div','growth-actions');
  actions.append(actionButton('own','획득만 하기',()=>onChoose(false)),
    actionButton('equip',slotName+'에 '+name+' 장착',()=>onChoose(true),true),
    actionButton('back','이전 선택으로',onBack));
  ui.setBack(onBack);ui.dialog.append(actions);actions.firstElementChild.focus();
}

export function openSkillEquipChoice(options){
  let ui;
  const back=()=>ui.close(options.onBack);
  ui=createDialog(back);
  if(!ui)return;
  equipPage(ui,{...options,onChoose:equip=>ui.close(()=>options.onChoose(equip)),onBack:back});
}

export function openGrowthRewards(profile,options={}){
  let ui,lastReceipt='',lastClaim=-Infinity;
  const back=()=>ui.close(options.onBack);
  ui=createDialog(back);
  if(!ui)return;
  const name=HUNTERS[profile.hunter].name;
  function showQueue(){
    ui.setBack(back);
    const offers=trainingOffers(profile);
    const outstanding=profile.pendingTraining.length;
    if(!offers.length){
      page(ui.dialog,'성장 보상 수령 완료',name,lastReceipt||'모든 성장 선택을 마쳤습니다.');
      const done=actionButton('continue',options.continueLabel||'본부로 돌아가기',()=>ui.close(options.onComplete),true);
      ui.dialog.append(done);done.focus();
      return;
    }
    const earnedLevel=offers[0].args.earnedLevel;
    page(ui.dialog,'성장 보상 선택',name+' · Lv.'+earnedLevel+' 달성 · 남은 보상 '+outstanding+'개','1 · 2 · 3으로 하나를 선택하세요. 방향키로 살펴본 뒤 Enter로 확정할 수도 있습니다.');
    const cards=element('div','growth-cards');
    const receipt=element('p','growth-notice',lastReceipt);
    receipt.setAttribute('role','status');
    function selectReward(offer){
      // The previous token may already have been consumed by another key or pointer event.
      if(profile.pendingTraining[0]?.level!==earnedLevel||performance.now()-lastClaim<270)return;
      const commit=equip=>{
        const snapshot=structuredClone(profile);
        const result=applyCommand(profile,'claimTraining',{...offer.args,equip});
        if(!result.ok){lastReceipt=result.message;showQueue();return;}
        if(options.onSave?.()===false){
          Object.assign(profile,snapshot);
          lastReceipt='저장할 수 없습니다. 다른 탭의 진행 또는 브라우저 저장 공간을 확인하세요.';
          showQueue();return;
        }
        lastClaim=performance.now();
        lastReceipt=offer.name+' '+(equip?offer.slot+' 장착 완료':'수령 완료');
        showQueue();
      };
      if(offer.manual&&offer.currentLevel===0){
        const slot=offer.slot.toLowerCase(),active=profile.loadout[slot];
        equipPage(ui,{name:offer.name,slot,currentName:describeSkill(active,profile.skillLevels[active]||1,profile.evolved.includes(active),profile)?.name,
          onChoose:commit,onBack:showQueue});
      }else commit(false);
    }
    for(const [index,offer] of offers.entries()){
      const card=element('button','growth-card');
      card.type='button';card.dataset.rewardIndex=index;
      const title=element('span','growth-card-title');
      if(offer.icon){
        const icon=element('img');icon.src=offer.icon.startsWith('./')?offer.icon:'./'+offer.icon;icon.alt='';title.append(icon);
      }
      title.append(element('strong','',offer.name));
      card.append(element('span','growth-type',(index+1)+' · '+offer.kind+' · '+offer.slot),title,
        element('span','growth-effect',offer.effect),element('b','growth-delta',offer.delta),element('span','growth-loadout',offer.loadout));
      if(offer.detail)card.append(element('span','growth-detail',offer.detail));
      card.onclick=event=>{if(event.detail<2)selectReward(offer);};
      cards.append(card);
    }
    const footer=element('div','growth-actions');
    footer.append(actionButton('back','이전 화면으로',back));
    if(options.onDefer)footer.append(actionButton('defer',options.deferLabel||'보상 보류하고 출격',()=>ui.close(options.onDefer)));
    ui.dialog.append(cards,element('p','growth-rule','스킬은 최대 Lv.5입니다. 최대 강화된 스킬은 조합 진화 조건을 충족할 때 다시 등장합니다.'),receipt,footer);
    cards.firstElementChild.focus({preventScroll:true});
  }
  showQueue();
}
