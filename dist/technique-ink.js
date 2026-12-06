// The form is keyed by the equipped technique. The simulation supplies the footprint,
// timing, direction and cast pattern (including promotion and evolution changes).
const forms = {
  jinwoo: {
    q:['crosscut','throwingKnife','puncture',null,'tripwire'],
    w:['gravity','menace','repulse','domain','daggerGuard'],
    e:['soldier','slip','veil','exchange','decoy'],
    r:['marshal','shadowStorm','legion','execution','hunt'],
  },
  haein: {
    q:['silkCut','rapier','crescent','cadence','retrace'],
    w:['swordDance','starburst','swordGuard','sunfield','lattice'],
    e:['sunDash',null,'quickstep','mirrorCuts','sidestep'],
    r:['corona','swordRain','judgment','triangle','fallingPetal'],
  },
  yoonho: {
    q:['claw','doubleClaw',null,'drain','uppercut'],
    w:['roar','ironSkin','track','herd','territory'],
    e:['ram','forearms','fury','riposte','pounce'],
    r:['whiteTiger','kingRoar','rend','landing','bloodTrail'],
  },
  jongin: {
    q:['fireball','fireLance','pillar','firechain','fork'],
    w:['firewall','fireGuard','mine','magma','refraction'],
    e:['cyclone','detonate','recharge','breath','returnEmbers'],
    r:[null,'inferno','dragon','firebreak','whiteFocus'],
  },
};
const byId = new Map();
for (const [hunter, slots] of Object.entries(forms)) {
  for (const [slot, entries] of Object.entries(slots)) {
    entries.forEach((form, index) => {
      if (form) byId.set(hunter+'_'+slot+(index+1), {hunter,slot,form,rank:index+1});
    });
  }
}
const colors = {
  shadow: ['#7457b7','#bd9afb','#eee9ff'],
  steel: ['#557590','#b1d6e6','#eff9ff'],
  haein: ['#ac7043','#ebbb6d','#fff2cd'],
  yoonho: ['#716956','#bfba9c','#f3e6bc'],
  jongin: ['#a84535','#ed8452','#ffe1a0'],
};
const shadowForms = new Set(['gravity','domain','soldier','exchange','decoy','marshal','shadowStorm','legion','hunt']);
const selfForms = new Set(['daggerGuard','swordGuard','ironSkin','fireGuard','riposte','refraction','veil','track','quickstep','forearms','whiteTiger','recharge']);
const facingForms = new Set(['roar','kingRoar','drain','returnEmbers','ram']);
const fullTurn = Math.PI*2;
const cap = (n,min,max)=>Math.max(min,Math.min(n,max));

// Coordinates within each motif are fractions of its local half-width and half-height.
// Convert to world units before stroking so a long, thin hitbox keeps a crisp line.
function line(g,points,color,width=1.4){
  const {ctx,x,y}=g;
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  ctx.moveTo(points[0]*x,points[1]*y);
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i]*x,points[i+1]*y);
  ctx.stroke();
}
function polygon(g,points,color){
  const {ctx,x,y}=g;
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(points[0]*x,points[1]*y);
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i]*x,points[i+1]*y);
  ctx.closePath();ctx.fill();
}
function arc(g,cx,cy,rx,ry,start,end,color,width=1.5){
  const {ctx,x,y}=g;
  ctx.beginPath();ctx.ellipse(cx*x,cy*y,rx*x,ry*y,0,start,end);
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function curve(g,points,color,width=1.8){
  const {ctx,x,y}=g;
  ctx.beginPath();ctx.moveTo(points[0]*x,points[1]*y);
  ctx.quadraticCurveTo(points[2]*x,points[3]*y,points[4]*x,points[5]*y);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
// Tapering, laminated face with one specular edge instead of a full bright fill.
function blade(g,ax,ay,bx,by,bulge){
  const {ctx,x,y,shade,mid,edge}=g;
  const mx=(ax+bx)*.5, my=(ay+by)*.5+bulge;
  ctx.beginPath();ctx.moveTo(ax*x,ay*y);ctx.quadraticCurveTo(mx*x,my*y,bx*x,by*y);
  ctx.quadraticCurveTo((mx-.07)*x,(my+Math.sign(bulge||1)*.16)*y,ax*x,ay*y);
  ctx.fillStyle=shade;ctx.fill();
  curve(g,[ax,ay,mx,my,bx,by],mid,g.strong?2.5:1.7);
  curve(g,[mx,(ay+by+my*2)/4,(mx+bx)*.5,(my+by)*.5,bx,by],edge,1);
}
function gem(g,x,y,r,color){
  const {ctx}=g;
  const px=x*g.x,py=y*g.y,s=cap(r*Math.min(g.x,g.y),2,12);
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(px,py-s);
  ctx.lineTo(px+s*.56,py);ctx.lineTo(px,py+s);ctx.lineTo(px-s*.56,py);ctx.closePath();ctx.fill();
}
function edges(g,n,r,phase=0){
  for(let j=0;j<n;j++){
    const a=phase+fullTurn*j/n;
    arc(g,0,0,r,r*.78,a,a+fullTurn/(n*2.8),j%2?g.mid:g.edge,j%2?1.8:1.15);
  }
}
function talons(g,n,up=1,warm=false){
  const offset=g.time*.16;
  for(let i=0;i<n;i++){
    const y=.18*i-.19*(n-1)/2;
    blade(g,-.78+offset,y+up*.49,.42+i*.15+offset,y-up*.48,-up*(.35+i*.055));
  }
  if(warm)line(g,[.08,.18,.22,.05,.37,-.02],'#efaf78',1.2);
}
function fanOfBlades(g,n,bent=0){
  const turn=g.time*.18;
  for(let j=0;j<n;j++){
    const a=(j-(n-1)/2)*.48+turn;
    const y=Math.sin(a)*.85;
    blade(g,-.8,-y*.2,.84-Math.abs(y)*.25,y,bent+(j%2?.08:-.08));
  }
}
function gust(g,count,spread,origin=-.55){
  for(let j=0;j<count;j++){
    const r=.24+spread*((g.time+j/count)%1);
    arc(g,origin,0,r,r*.65,-.97,1.02,j===0?g.edge:g.mid,j===0?1.3:2.35);
  }
}
function fragments(g,n,color){
  const t=g.time;
  for(let j=0;j<n;j++){
    const a=j*2.39996+.52, d=.29+t*.54+(j%3)*.041;
    const x=Math.cos(a)*d,y=Math.sin(a)*d*.56-t*(1-t)*.53;
    polygon(g,[x-.06,y+.032,x+.012,y-.065,x+.072,y-.043,x+.04,y+.045],j%3===0?g.edge:color);
  }
}
function sigil(g,n,seated=false){
  const {time,mid,edge,shade}=g;
  for(let j=0;j<n;j++){
    const cx=(j-(n-1)/2)*.32,dy=(j%2)*.09+time*.06;
    polygon(g,[cx-.09,.23+dy,cx-.065,-.02+dy,cx,-.38+dy,cx+.07,-.02+dy,cx+.13,.23+dy,cx,.13+dy],shade);
    line(g,[cx-.07,.01+dy,cx,-.38+dy,cx+.038,-.12+dy],mid);
    gem(g,cx,-.42+dy,.07,edge);
  }
  if(seated)arc(g,0,.20,.67,.29,.12,3.03,mid);
}
function facets(g,n,kind){
  const {mid,edge,shade}=g;
  if(kind==='parry'){
    blade(g,-.65,.21,.46,-.32,-.36);line(g,[.3,-.25,.47,-.38,.6,-.32],edge);
    return;
  }
  if(kind==='skin'){
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*.29,y=-.15+Math.abs(x)*.36;
      polygon(g,[x-.17,y-.15,x,y-.26,x+.17,y-.08,x+.1,y+.19,x-.06,y+.25,x-.18,y+.04],shade);
      line(g,[x-.15,y-.14,x,y-.23,x+.12,y-.09],edge,1.7);
    }return;
  }
  const outer=kind==='heat'?.73:.58;
  arc(g,0,0,outer,.68,-2.72,-.45,mid,2.4);arc(g,0,0,outer,.68,.40,2.58,mid,2.4);
  if(kind==='heat') {arc(g,0,0,.58,.51,2.8,4.95,edge);arc(g,0,0,.54,.47,-.24,1.65,edge);}
  else{line(g,[-.40,-.33,-.24,-.47,.23,-.47,.40,-.33],edge);gem(g,0,.33,.10,mid);}
}
function motion(g,form){
  for(let j=0;j<3;j++){
    const cy=(j-1)*.24;
    const x=g.time*.28+(j%2)*.1;
    if(form==='sidestep'||form==='pounce')curve(g,[-.85+x,cy+.34,-.16,-.44,.77,cy-.25],j===1?g.edge:g.mid,j===1?2.2:1.25);
    else blade(g,-.94+x,cy,.80-(j%2)*.19,cy-.11,.09);
  }
  if(form==='ram')arc(g,.43,0,.27,.65,-1.43,1.43,g.edge,2.9);
}
function ground(g,form){
  const {mid,edge,shade,time}=g;
  if(form==='tripwire'||form==='lattice'||form==='firebreak'||form==='firewall'){
    const lanes=form==='lattice'?3:2;
    for(let i=0;i<lanes;i++){
      const y=(i-(lanes-1)/2)*.53;
      line(g,[-.87,y,.86,y],i?mid:edge,i?1.6:2);
      for(let j=0;j<(g.detail?5:3);j++){
        const x=-.69+j*(g.detail?.33:.68),h=.11+.17*Math.sin((j+1)*1.73+time*1.32);
        if(form==='firewall'||form==='firebreak')blade(g,x,y+.10,x+.10,y-.21-h,-.13);
        else line(g,[x-.13,y+.12,x+.09,y-.12],mid);
      }
    }return;
  }
  if(form==='magma'){
    line(g,[-.77,.28,-.54,.09,-.25,.13,.05,-.07,.28,-.02,.54,-.26,.78,-.30],mid,2.15);
    line(g,[-.25,.13,-.18,.33,-.33,.46],edge);
    line(g,[.28,-.02,.32,.22,.52,.32],edge);return;
  }
  if(form==='mine'){
    polygon(g,[-.22,.10,0,-.36,.24,.10,0,.30],shade);gem(g,0,-time*.13,.21,edge);
    edges(g,3,.47+time*.13,.65);return;
  }
  if(form==='decoy'){
    sigil(g,1,true);arc(g,0,.20,.39,.21,3.18,5.9,edge);return;
  }
  edges(g,form==='territory'?5:form==='domain'?4:6,.68+time*.12,.35);
  if(form==='domain'||form==='sunfield') {
    for(let i=0;i<4;i++){const a=i*Math.PI/2;gem(g,.52*Math.cos(a),.43*Math.sin(a),.1,g.edge);}
  }else{
    for(let i=-1;i<2;i++)blade(g,-.12+i*.19,.23,.02+i*.19,-.12,-.16);
  }
}
function spiral(g,count,flame=false,reverse=false){
  for(let j=0;j<count;j++){
    const a=fullTurn*j/count+(reverse?-1:1)*g.time*.94;
    const lead=a+1.68,rx=.71,ry=.57;
    const bx=Math.cos(lead)*rx,by=Math.sin(lead)*ry;
    curve(g,[Math.cos(a)*.24,Math.sin(a)*.23,Math.cos(a+.54)*1.0,Math.sin(a+.54)*.80,bx,by],j%2?g.mid:g.edge,j%2?2.35:1.4);
    if(flame)gem(g,bx,by,.09,g.mid);
  }
}
function cinders(g,n,lift){
  for(let j=0;j<n;j++){
    const x=(j-(n-1)/2)*(.9/n)+.06*Math.sin(j*1.9+g.time);
    const base=.49-.16*(j%2),top=base-(.48+.24*(j%3)+lift);
    blade(g,x-.14,base,x+.08,top,.25);
    if(g.detail)gem(g,x+.11,top-.08,.043,g.edge);
  }
}
function prepare(g){
  const {directional,time,mid,edge,form}=g;
  if(directional){
    const reach=-.43+time*.91;
    line(g,[-.84,.07,reach,.07],mid,1.2);line(g,[reach-.13,-.045,reach,.07,reach-.13,.18],edge,1);
  }else if(form==='mine'||form==='tripwire'||form==='lattice'){ground(g,form);}
  else {edges(g,3,.40+(1-time)*.32,.2);gem(g,0,0,.07,mid);}
}
function drawForm(g){
  const {form,time,mid,edge,shade}=g,rich=g.detail, n=rich?4:2;
  switch(form){
    case 'crosscut':case 'doubleClaw':case 'mirrorCuts':case 'execution':case 'rend':
      talons(g,form==='doubleClaw'?2:1,1);talons(g,form==='rend'&&rich?3:1,-1,form==='rend');
      if(form==='mirrorCuts')blade(g,-.75,.18,.40,-.45,-.32);
      if(form==='execution')gem(g,.33,.02,.15,edge);
      break;
    case 'throwingKnife':case 'rapier':case 'puncture':case 'fireLance':case 'fallingPetal':
      blade(g,-.93,.13,.83,-.03,form==='fallingPetal'?-.23:-.07);
      if(form==='throwingKnife')polygon(g,[.40,-.19,.80,-.04,.40,.12,.47,-.025],mid);
      if(form==='puncture')line(g,[.55,-.19,.67,0,.56,.19,.46,0,.55,-.19],edge,1.25);
      if(form==='fireLance')blade(g,-.65,.15,.49,-.03,.53);
      if(form==='fallingPetal'){gem(g,-.34,-.39,.11,mid);gem(g,-.49,.03,.09,mid);}
      break;
    case 'claw':case 'silkCut':case 'crescent':case 'cadence':case 'retrace':case 'uppercut':case 'breath':case 'fork':
      if(form==='claw')talons(g,rich?3:2,1,true);
      else if(form==='uppercut'){
        for(let j=0;j<2;j++)blade(g,-.47+j*.24,.65,.27+j*.16,-.72,-.34);
      }else if(form==='breath'||form==='fork')fanOfBlades(g,form==='breath'&&rich?5:3,.20);
      else if(form==='crescent'){blade(g,-.81,.45,.74,-.30,-1.14);curve(g,[-.60,.49,-.04,-.57,.71,-.28],mid);}
      else if(form==='retrace'){blade(g,-.85,.26,.77,-.20,-.12);blade(g,.60,-.04,-.55,.13,.34);}
      else if(form==='cadence')for(let j=0;j<3;j++)blade(g,-.67+j*.11,.49-j*.22,.57+j*.07,-.11-j*.19,-.22);
      else blade(g,-.85,.41,.77,-.12,-.85);
      break;
    case 'daggerGuard':case 'riposte':facets(g,1,'parry');if(form==='riposte')gem(g,.48,-.29,.12,mid);break;
    case 'swordGuard':facets(g,3,'shield');break;
    case 'ironSkin':facets(g,3,'skin');break;
    case 'fireGuard':facets(g,2,'heat');break;
    case 'refraction':
      curve(g,[-.69,.50,-.03,-.34,.63,-.47],mid,2);curve(g,[-.57,.58,.12,-.12,.73,-.36],edge);break;
    case 'veil':
      for(let j=0;j<3;j++)arc(g,0,.10,.23+j*.16,.43+j*.07,-2.9+j*.4,-1.1+j*.31,j===1?edge:mid);break;
    case 'track':case 'quickstep':
      for(let j=0;j<3;j++){
        const x=(j-1)*.34,y=(j%2?-.13:.10);
        if(form==='track'){gem(g,x,y,.105,mid);gem(g,x+.06,y-.14,.045,edge);}
        else blade(g,x-.28,y+.15,x+.23,y-.04,-.11);
      }break;
    case 'tripwire':case 'lattice':case 'territory':case 'domain':case 'sunfield':case 'firewall':case 'firebreak':case 'mine':case 'decoy':case 'magma':
      ground(g,form);break;
    case 'slip':case 'sunDash':case 'sidestep':case 'pounce':case 'ram':
      motion(g,form);
      if(form==='sunDash')line(g,[-.65,0,.76,0],edge,2.0);
      break;
    case 'exchange':
      for(const side of [-1,1]){arc(g,side*.30,0,.25,.49,side<0?1.6:4.8,side<0?4.7:7.75,mid,2);gem(g,side*.32,0,.10,edge);}break;
    case 'gravity':case 'herd':
      for(const side of [-1,1]){
        const x=side*(.76-.22*time);
        curve(g,[x,-.43,side*.82,.24,side*.12,.12],mid,2);
        if(form==='herd')blade(g,x,.3,side*.15,.13,-.3);
      }gem(g,0,.12,.10,edge);break;
    case 'menace':case 'repulse':case 'roar':case 'kingRoar':case 'fury':
      if(form==='roar'||form==='kingRoar')gust(g,form==='kingRoar'&&rich?3:2,1.12);
      else{edges(g,form==='menace'?3:5,.32+.50*time,time*.24);
        if(form==='fury')fragments(g,n,mid);
        if(form==='menace'){line(g,[-.38,-.05,-.12,.09,-.02,.025],edge);line(g,[.38,-.05,.12,.09,.02,.025],edge);}
      }break;
    case 'soldier':case 'marshal':case 'legion':
      sigil(g,form==='soldier'?1:form==='marshal'?3:rich?5:3,true);break;
    case 'swordDance':case 'shadowStorm':case 'corona':case 'inferno':case 'cyclone':
      spiral(g,form==='cyclone'?3:form==='swordDance'?2:n,form==='inferno'||form==='cyclone',form==='shadowStorm');
      if(form==='corona')edges(g,4,.83,-time*.18);
      break;
    case 'starburst':case 'judgment':case 'landing':case 'detonate':case 'fireball':
      if(form==='judgment'){polygon(g,[-.09,-.76,.08,-.80,.045,.27,0,.42,-.04,.26],mid);line(g,[.005,-.77,0,.31],edge,2);}
      else if(form==='fireball')cinders(g,3,.04);
      else if(form==='landing'){for(const side of [-1,1])line(g,[side*.08,.04,side*.29,.20,side*.41,.16,side*.70,.34],mid,2);}
      else if(form==='starburst'){for(let j=0;j<n;j++){const a=fullTurn*j/n+.45;line(g,[.15*Math.cos(a),.15*Math.sin(a),.69*Math.cos(a),.55*Math.sin(a)],edge,1.7);}}
      else{cinders(g,2,.05);fragments(g,n,mid);}
      arc(g,0,.22,.25+.43*time,.12+.23*time,.10,2.98,mid,1.7);break;
    case 'drain':case 'returnEmbers':case 'recharge':
      if(form==='recharge'){edges(g,4,.49-.2*time,time*.25);gem(g,0,0,.15,edge);}
      else{for(let j=0;j<(rich?3:2);j++)curve(g,[.73-j*.05,-.29+j*.19,.08,-.46+j*.22,-.60,.10+j*.07],form==='drain'?'#c67c78':mid,1.6);
        if(form==='returnEmbers')gem(g,-.60,.17,.10,edge);
      }break;
    case 'forearms':
      for(const side of [-1,1]){blade(g,side*.16,.22,side*.63,-.37,-.24);blade(g,side*.29,.23,side*.71,-.23,-.16);}break;
    case 'whiteTiger':
      polygon(g,[-.55,-.45,-.27,-.34,0,-.41,.28,-.34,.55,-.45,.47,.10,.21,.33,0,.50,-.22,.33,-.47,.10],shade);
      line(g,[-.44,-.25,-.16,-.11,-.07,.015],edge,2);line(g,[.44,-.25,.16,-.11,.07,.015],edge,2);gem(g,0,.19,.08,mid);break;
    case 'firechain':case 'triangle':case 'bloodTrail':case 'hunt':
      if(form==='triangle')line(g,[-.69,.28,-.02,-.47,.64,.27,-.60,.28],mid,1.65);
      else{
        line(g,[-.81,.25,-.32,-.19,.14,.06,.71,-.32],form==='bloodTrail'?'#cc8381':mid,1.6);
        if(form==='hunt'){gem(g,.70,-.32,.16,edge);edges(g,3,.52,.21);}
        else{gem(g,-.32,-.19,.07,edge);gem(g,.14,.06,.07,edge);}
      }break;
    case 'pillar':cinders(g,rich?4:3,.25);break;
    case 'dragon':
      curve(g,[-.88,.21,-.12,-.41,.43,.04],mid,2.8);
      polygon(g,[.37,.03,.26,-.32,.46,-.19,.71,-.09,.64,.04,.86,.08,.56,.19],mid);
      gem(g,.57,-.015,.045,edge);break;
    case 'swordRain':
      for(let j=0;j<(rich?5:3);j++){
        const x=-.72+j*(rich?.30:.52);blade(g,x-.11,-.54+(j%2)*.15,x+.13,.46-(j%3)*.09,-.13);
      }break;
    case 'whiteFocus':
      arc(g,0,0,.28+.08*(1-time),.30,0,fullTurn,mid,1.6);gem(g,0,0,.22,edge);
      for(let j=0;j<4;j++){const a=j*Math.PI/2;line(g,[.39*Math.cos(a),.39*Math.sin(a),.63*Math.cos(a),.63*Math.sin(a)],mid,1.05);}break;
    case 'focus':
      blade(g,-.89,0,.86,0,-.06);line(g,[-.47,-.22,.25,-.22],mid);line(g,[-.26,.20,.35,.20],edge);break;
  }
}

function effectiveForm(entry,pattern) {
  if(entry.hunter==='jinwoo'){
    if(entry.form==='gravity'&&pattern==='stun')return 'menace';
    if(entry.form==='soldier'&&pattern==='stealth')return 'veil';
    if(entry.form==='marshal'&&pattern==='focus')return 'focus';
    if(entry.form==='throwingKnife'&&pattern==='volley')return 'swordRain';
    if(entry.form==='soldier'&&pattern==='legion')return 'legion';
  }
  if(entry.form==='fireball'&&pattern==='vortex')return 'cyclone';
  if(entry.form==='swordDance'&&pattern==='storm')return 'corona';
  return entry.form;
}

/** Paint one manual cast. Returning false leaves the existing renderer in charge. */
export function drawTechniqueInk(ctx,effect,run,phase,reducedMotion=false,lowDetail=false,shapePath=null){
  const entry=effect.source==='manual'&&byId.get(effect.skillId);
  if(!entry||!effect.shape||!Number.isFinite(effect.x)||!Number.isFinite(effect.y))return false;
  const form=effectiveForm(entry,effect.pattern);
  const shadow=entry.hunter==='jinwoo'&&run.jobChanged!==false&&shadowForms.has(form);
  const palette=colors[entry.hunter==='jinwoo'?(shadow?'shadow':'steel'):entry.hunter];
  const directional=effect.shape==='strip'||effect.shape==='cone'||effect.shape==='line';
  const phaseValue=cap(Number.isFinite(phase)?phase:0,0,1);
  const t=reducedMotion?.5:phaseValue;
  const radius=cap(effect.r??effect.radius??24,3,220);
  const reach=cap(effect.length??effect.range??radius,4,360);
  const defensive=selfForms.has(form);
  const halfX=directional?reach*.45:Math.min(radius*.9,defensive?48:165);
  const halfY=directional?(effect.shape==='cone'?reach*.42:(effect.width??30)*.43):halfX;
  const g={ctx,form,time:t,x:halfX,y:Math.max(2,halfY),directional,
    shade:palette[0],mid:palette[1],edge:palette[2],detail:!lowDetail&&!reducedMotion,strong:entry.slot==='r'};
  ctx.save();
  if(shapePath){shapePath(ctx,effect);ctx.clip();}
  ctx.globalAlpha=(effect.windup?.74:.92)*Math.min(1,(1-phaseValue)*4)*(reducedMotion?.81:1);
  ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash([]);
  ctx.translate(effect.x,effect.y);
  // Planar circles are centered on their actual impact, not on the player's new position.
  const dx=effect.x-run.player.x,dy=effect.y-run.player.y;
  const angle=directional?effect.angle:Math.hypot(dx,dy)>1?Math.atan2(dy,dx):run.player.attackAngle;
  if(directional||facingForms.has(form))ctx.rotate(Number.isFinite(angle)?angle:0);
  if(directional)ctx.translate(reach*.50,0);
  if(effect.windup&&!defensive)prepare(g);else drawForm(g);
  ctx.restore();
  return true;
}
