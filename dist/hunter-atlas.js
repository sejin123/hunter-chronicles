import { ATLAS_ANCHORS } from './hunter-atlas-anchors.js';

// The Q, W, E and R rows follow the source atlases. Each layer is bound to the
// combat phase that gives it both a world point and a meaningful direction.
const rows = {
  jinwoo: [
    'hit:slash travel:lead active:ray active:cone field:lane',
    'travel:link active:ground active:cone field:ground active:burst',
    'active:summon travel:trail status:decoy travel:portal field:decoy',
    'active:summon active:ground active:summon status:mark active:fall',
  ],
  haein: [
    'active:ray active:ray active:cone active:ray travel:lead',
    'active:sweep active:burst status:body field:ground active:wall',
    'travel:trail active:counter status:body active:ray travel:trail',
    'active:sweep travel:lead active:pillar active:ray active:ray',
  ],
  yoonho: [
    'hit:slash active:ray active:burst travel:link hit:slash',
    'active:sweep status:body status:body active:ground field:ground',
    'travel:trail status:body active:burst active:burst travel:trail',
    'status:body active:sweep active:sweep active:burst travel:link',
  ],
  jongin: [
    'travel:lead,active:burst active:ray active:pillar travel:link travel:lead',
    'field:wall,active:wall status:body cast:mark,active:burst field:ground field:curtain',
    'active:ground active:burst active:ground active:cone travel:link',
    'active:fall active:ground travel:dragon active:flameLine active:focus',
  ],
};

const frames = new Map();
for(const [hunter, slots] of Object.entries(rows)) {
  slots.forEach((skills, row) => skills.split(' ').forEach((layers, col) => {
    const id=`${hunter}_${'qwer'[row]}${col+1}`;
    const modes=Object.fromEntries(layers.split(',').map(layer=>layer.split(':')));
    frames.set(id,{id,modes,anchor:ATLAS_ANCHORS[id]??[.5,.5]});
  }));
}

const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const lineModes=new Set(['ray','lane','wall','curtain','flameLine','focus','link','trail']);
const persistent=new Set(['field','status']);
const upright=new Set(['body','decoy','summon']);

export function atlasFrame(id, phase, geometry) {
  const frame=frames.get(id);
  const mode=frame?.modes[phase];
  if(!mode||mode==='summon'&&geometry.part!=='shadow')return null;
  if(mode==='focus'&&geometry.shape==='circle')return null;
  if(id==='jinwoo_r5'&&geometry.shape!=='strip')return null;
  if(id==='yoonho_r4'&&!geometry.innerImpact)return null;
  if(mode==='counter'&&!geometry.counter)return null;
  return {...frame,mode};
}

export function drawAtlasFrame(ctx, image, frame, geometry, phase, progress, reduced) {
  if(!image?.naturalWidth||!image.naturalHeight)return false;
  const {mode,anchor}=frame;
  const {at,from,to}=geometry;
  if(!at||!Number.isFinite(at.x)||!Number.isFinite(at.y))return false;
  const age=clamp(progress,0,1), radius=geometry.radius??18;
  const fade=persistent.has(phase)||geometry.projectile ? 1 : Math.min(1,(1-age)*3.4);
  if(fade<=0)return true;
  let sx=0,sy=0,sw=image.naturalWidth,sh=image.naturalHeight;
  let [ax,ay]=anchor;
  let width=0,height=0,x=at.x,y=at.y,angle=0;
  const facing=geometry.facing??0;
  const length=from&&to?Math.hypot(to.x-from.x,to.y-from.y):0;
  if(lineModes.has(mode)&&length>2){
    x=(from.x+to.x)*.5;y=(from.y+to.y)*.5;
    angle=Math.atan2(to.y-from.y,to.x-from.x);
    width=length;
    ax=.5;ay=.5;
    if(mode==='curtain'){
      sx=Math.floor(sw*.43);sw=Math.max(1,Math.floor(sw*.29));
      angle-=Math.PI/2;width=clamp(length*.29,27,58);height=clamp(length*.86,46,172);ay=.73;
    }else if(mode==='wall'||mode==='flameLine'){
      if(mode==='flameLine'){sy=Math.floor(sh*.68);sh-=sy;}
      height=clamp(width*sh/sw,16,67);ay=.83;
    }else if(mode==='link'){
      sx=Math.floor(sw*.29);sw=Math.floor(sw*.43);
      sy=Math.floor(sh*.39);sh=Math.max(1,Math.floor(sh*.23));
      height=clamp(geometry.width??length*.075,5,18);
    }else if(mode==='focus'){
      x=to.x;y=to.y;ax=anchor[0];ay=anchor[1];width=length/Math.max(.65,ax);
      height=clamp(width*sh/sw,15,63);
    }else{
      height=clamp(width*sh/sw,7,mode==='lane'?19:72);
      if(mode!=='lane')y-=11;
    }
  }else if(mode==='lead'||mode==='dragon'){
    if(mode==='dragon'){
      sy=0;sh=Math.max(1,Math.floor(sh*.34));ax=.94;ay=.45;
    }else if(frame.id==='jongin_q5'){
      sx=Math.floor(sw*.02);sw=Math.floor(sw*.26);
      sy=Math.floor(sh*.32);sh=Math.floor(sh*.41);ax=.60;ay=.50;
    }else{ax=clamp(ax,.55,.92);}
    angle=facing;
    width=mode==='dragon'?(reduced?37:64):(reduced?23:40);
    height=clamp(width*sh/sw,8,mode==='dragon'?33:24);
  }else if(mode==='cone'){
    angle=facing;
    width=clamp((geometry.length??radius*2)*.73,34,245);
    x+=(from?Math.cos(facing)*width*.20:0);y+=(from?Math.sin(facing)*width*.20:0)-10;
    ax=.53;ay=.5;
  }else if(mode==='ground'||mode==='sweep'){
    width=clamp(radius*1.95,32,324);ax=.5;
    if(mode==='sweep')y-=9;
  }else if(mode==='pillar'||mode==='fall'){
    if(mode==='fall'&&to&&geometry.shape==='strip'){x=to.x;y=to.y;}
    width=clamp(radius*1.28,40,170);ay=Math.max(.72,ay);
  }else if(mode==='portal'||mode==='shade'){
    x=to?.x??x;y=(to?.y??y)-7;width=clamp(radius*2.55,32,88);
  }else if(mode==='counter'&&length>2){
    x=(from.x+to.x)*.5;y=(from.y+to.y)*.5-12;
    angle=Math.atan2(to.y-from.y,to.x-from.x);ax=.5;ay=.5;width=Math.max(34,length);
  }else{
    if(mode==='summon'){sx=Math.floor(sw*.30);sw=Math.max(1,Math.floor(sw*.4));ax=.5;ay=.72;}
    const small=mode==='mark'||mode==='body'||mode==='decoy'||mode==='summon';
    width=clamp(radius*(small?2.8:1.8),mode==='mark'?19:26,small?65:175);
    if(mode==='slash')angle=facing;
    if(mode==='burst'&&geometry.shape==='strip')y-=9;
  }
  if(!(width>0))return false;
  height ||= clamp(width*sh/sw,8,mode==='pillar'||mode==='fall'?205:190);
  const opacity=phase==='field'?.76:phase==='status'?.77:.96;
  ctx.save();
  ctx.globalAlpha*=fade*opacity*(reduced?.78:1);
  ctx.translate(x,y);
  if(angle)ctx.rotate(angle);
  if(upright.has(mode)&&Math.cos(facing)<-.1)ctx.scale(-1,1);
  ctx.drawImage(image,sx,sy,sw,sh,-width*ax,-height*ay,width,height);
  ctx.restore();
  return true;
}
