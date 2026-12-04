// Keep a physical key press in the screen where it began.
const down = new Set();
const blocked = new Set();
export function releaseScreenKeys() {
  for (const code of down) blocked.add(code);
}
function stop(e) {
  e.preventDefault();
  e.stopImmediatePropagation();
}
const selector = 'button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), summary, [tabindex="0"]';
function visibleControls(scope) {
  return [...scope.querySelectorAll(selector)].filter(el =>
    el.tabIndex >= 0 && el.getClientRects().length && !el.closest('[hidden],[inert]') &&
    getComputedStyle(el).visibility !== 'hidden');
}
function moveFocus(el) {
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
}
function neighbor(active, controls, arrow) {
  if (!controls.includes(active)) return controls[0];
  const horizontal = arrow==='ArrowRight' || arrow==='ArrowLeft';
  const positive = arrow==='ArrowRight' || arrow==='ArrowDown';
  const a = active.getBoundingClientRect();
  const ranked = [];
  for (const el of controls) {
    if (el===active) continue;
    const b=el.getBoundingClientRect();
    const dx=(b.left+b.right-a.left-a.right)/2, dy=(b.top+b.bottom-a.top-a.bottom)/2;
    const forward=(positive?1:-1)*(horizontal?dx:dy);
    if (forward < 2) continue;
    const cross=Math.abs(horizontal?dy:dx);
    const gap=horizontal?Math.max(0,a.top-b.bottom,b.top-a.bottom):Math.max(0,a.left-b.right,b.left-a.right);
    const overlap=gap===0;
    ranked.push({el,score: (overlap?0:300) + forward + cross*.9 + gap*3});
  }
  ranked.sort((a,b)=>a.score-b.score);
  return ranked[0]?.el;
}
export function installMenuKeyboard(menuScope) {
  window.addEventListener('keydown',e=>{
    if(e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const repeated=e.repeat || down.has(e.code);
    down.add(e.code);
    const active=document.activeElement;
    const modal=active?.closest('dialog[open]')||[...document.querySelectorAll('dialog[open]')].at(-1);
    const scope=modal||menuScope();
    if(blocked.has(e.code)) {stop(e);return;}
    if(!scope) return;
    if(modal?.dataset.bindingCapture==='true')return;
    if(repeated && ['Enter','NumpadEnter','Space','Digit1','Digit2','Digit3','Escape'].includes(e.code)) {stop(e);return;}
    if(modal?.dataset.ownArrows==='true' && e.code.startsWith('Arrow'))return;
    const editing=active?.matches('select,textarea,input:not([type="checkbox"]):not([type="button"]),[contenteditable="true"]');
    if(editing && e.code.startsWith('Arrow'))return;
    if(e.code==='Tab' && scope.id==='overlay'){
      const controls=visibleControls(scope), i=controls.indexOf(active);
      if(controls.length){stop(e);moveFocus(controls[(i+(e.shiftKey?-1:1)+controls.length)%controls.length]);}
    }
    if(!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.code))return;
    const target=neighbor(active,visibleControls(scope),e.code);
    stop(e);
    if(target)moveFocus(target);
  },true);
  window.addEventListener('keyup',e=>{
    down.delete(e.code);
    if(blocked.delete(e.code))stop(e);
  },true);
  window.addEventListener('blur',()=>{down.clear();blocked.clear();});
  // Opening or closing a native dialog can switch targets before the key is released.
  const observer=new MutationObserver(changes=>{
    if(changes.some(change=>change.target.tagName==='DIALOG'||
      [...change.removedNodes].some(node=>node.nodeName==='DIALOG')))releaseScreenKeys();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
}
