import * as T from './three.module.min.js';
import {createWorld,placeOutlaw} from './world3d.js';
import {createDraw} from './draw3d.js';
import {createCards} from './cards3d.js';
import {createRaven} from './raven3d.js';
import {mouthLevel} from './sound.js';

const $=id=>document.getElementById(id);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const clamp=T.MathUtils.clamp;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

// The rig reaches eye level at .50 and the hammer lands at .68. Give
// the player a long, unbroken view down the barrel without slowing the
// pickup, the recoil or any of the rivals' movements.
function shotTime(progress,strike){
  if(progress<.30)return progress*.50/.30;
  if(progress<strike)return .50+.18*(progress-.30)/(strike-.30);
  return .68+.32*(progress-strike)/(1-strike);
}

export function turntable(canvas,art){
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)return;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.autoClear=false;
  const stage=$('game'),room=$('room'),prop=$('prop');
  const world=createWorld(),{scene,camera,table,gun,cast,saloon,lantern,fill,moon}=world;
  const draw=createDraw(world),cards=createCards(art,table);
  // Keep the boots, chair and desk registered in world space even when
  // switching between an embedded portrait board and fullscreen.
  let raven,landedAt;
  function playerSeat(out){
    stage.toggleAttribute('data-observer',out);
    if(out&&!raven){
      const root=createRaven(),shade=table.shadow(2.48,1.68,.94);
      root.scale.setScalar(.9);root.position.set(-.62,.001,3.18);
      scene.add(root);shade.position.set(root.position.x,.005,root.position.z);
      const floorShadow=table.shadow(3.6,2.84,.94);
      floorShadow.position.set(root.position.x,-2.378,4.91);
      raven={root,shade,floorShadow};
    }
    if(raven)raven.root.visible=raven.shade.visible=raven.floorShadow.visible=out;
  }
  function observerCamera(now){
    const {width:w,height:h}=view,{left,top,width,height}=layout;
    const elapsed=landedAt&&!view.still?(now-landedAt)/1000:2;
    // During the cut the elbows are still bending. Roll the shoulders
    // around the spine, keeping the lower body planted in the chair.
    const arc=.37*(1-smooth(elapsed,0,.48))+.031*Math.sin(Math.PI*smooth(elapsed,.48,.71));
    const shoulders=raven.root.children[0],pivot=.87;
    shoulders.rotation.x=arc;
    shoulders.position.set(0,Math.sin(arc)*pivot,(1-Math.cos(arc))*pivot);
    const back=1-smooth(elapsed,.02,1.18);
    const focal=Math.min(width*1.09,height*1.015)*(1+.038*back);
    view.focal=focal;
    camera.position.set(3.17+pan*.1-.22*back,4.26+tilt*.06-.19*back,9.24-.12*back);
    camera.rotation.set(-.51-tilt*.006,.355+pan*.011-.015*back,0,'YXZ');
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*focal)));
    camera.setViewOffset(w,h,w*.5-left-width*.5,h*.5-top-height*.463,w,h);
    camera.updateMatrixWorld(true);
  }
  const opening=new T.Scene();
  opening.add(lantern.clone(),moon.clone(),fill.clone());
  const view={center:new T.Vector2(),width:1,height:1,short:1,focal:1,still:false};
  let ready=false,lost=false,lastFrame=0,dirty=true,pan=0,tilt=0,wantX=0,wantY=0;
  let mode='rest',aim,start=0,duration=0,seated=[],turn=0,stock=0;
  let layout,firstPaint=true;
  const ray=(x,y)=>V(x*2/view.width-1,1-y*2/view.height,.5).unproject(camera).sub(camera.position).normalize();
  view.ray=ray;
  function project(p){
    const v=p.clone().project(camera);
    return {x:(1+v.x)*view.width/2,y:(1-v.y)*view.height/2};
  }
  function size(){
    const rect=stage.getBoundingClientRect(),box=room.getBoundingClientRect();
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h||!box.height)return;
    const density=Math.min(Math.max(devicePixelRatio,1.4),2,Math.sqrt(2400000/(w*h)));
    if(w!==view.width||h!==view.height||renderer.getPixelRatio()!==density){
      renderer.setPixelRatio(density);renderer.setSize(w,h,false);
    }
    view.width=w;view.height=h;view.short=Math.min(w,h);
    view.center.set(w/2,h/2);
    layout={left:box.left-rect.left,top:box.top-rect.top,width:box.width,height:box.height};
    // On very short landscape screens the fixed-height HUD takes up more
    // of the table. Keep the risk readout below the opponent labels.
    layout.minOdds=$('desk').getBoundingClientRect().top-box.top+$('odds').offsetHeight/2+2;
    cards.resize(rect,view);
    dirty=false;
  }
  function frameCamera(fire,t,now){
    if(view.out.has(0))return observerCamera(now);
    const {width:w,height:h}=view,{left,top,width,height}=layout;
    const focal=Math.min(width*1.065,height*1.87);
    view.focal=focal;
    const active=fire&&!aim.self&&!view.still;
    const lean=active?smooth(t,.06,.56)*(1-smooth(t,.71,.97)):0;
    const key=cast[turn];
    const cx=left+width*.5-(key?key.root.position.x:0)*lean*focal*.033;
    const cy=top+height*.566-focal*Math.tan(Math.atan2(3.08,8.42)-.29);
    const focus=active?1+lean*.134:1;
    // The optical axis may fall outside the central strip. Render the rest
    // of the room behind the cards and the HUD as continuous geometry.
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*focal*focus)));
    const hit=fire&&aim.self&&aim.live&&!aim.dodge&&!view.still;
    const drop=hit?smooth(t,.707,.866):0;
    camera.position.set(pan*.17-.32*drop,3.1+tilt*.065-2.29*drop,6.8-2.25*drop);
    camera.rotation.set(-.29-tilt*.004+.142*drop,pan*.018,.23*drop,'YXZ');
    camera.setViewOffset(w,h,w*.5-cx,h*.5-cy,w,h);
    camera.updateMatrixWorld(true);
  }
  function alignNameplates(time,firing,t){
    const watch=firing&&!view.still;
    const follow=watch&&turn?smooth(t,.06,.32)*(1-smooth(t,.78,1)):0;
    const startle=watch?smooth(t,.68,.74)*(1-smooth(t,.76,.98)):0;
    for(const seat of seated){
      const {actor,node,id}=seat,active=turn===id;
      const count=mode==='deal'?parseInt(seat.counter.textContent,10):seat.count;
      const fall=seat.pose.gone?1:active&&firing&&aim.live&&!aim.dodge?clamp((t-.722)/.27,0,1):0;
      actor.update(time,{...seat.pose,active,fall,aim:active&&firing?t:0,dodge:active&&firing&&aim.dodge,
        glance:follow*Math.sign(turn-id)*actor.root.scale.x,startle:active?0:startle,
        count:count||0,still:view.still,talk:mouthLevel(id)});
      actor.root.updateMatrixWorld();
      // Keep DOM labels as semantic controls over projected positions. The
      // exposed hit area is the actual projected head, not a second picture.
      const eye=actor.face.clone().applyMatrix4(actor.root.matrixWorld);
      // From the elevated side view all names can sit by the hands. On
      // short screens spread the tags without moving the projected faces.
      const raised=view.out.has(0)?0:fall;
      const p=project(eye),base=project(actor.root.position.clone().add(V(0,.045+raised*1.79,.87-.46*raised)));
      const side=1.92*view.focal/camera.position.distanceTo(eye);
      const heading=seat.node.style;
      heading.width=side+'px';
      heading.height=side+'px';
      heading.left=(p.x-layout.left-side/2)+'px';
      heading.top=(p.y-layout.top-side/2)+'px';
      node.style.setProperty('--feet',(base.y-p.y+side/2)+'px');
      if(view.out.has(0)){
        const spacing=Math.min(82,layout.width*.255);
        const center=layout.left+layout.width*.5+view.focal*.073;
        const offset=id===1?Math.min(0,center-spacing-p.x):id===3?Math.max(0,center+spacing-p.x):0;
        heading.setProperty('--spread',offset+'px');
      }
      actor.shade.position.set(actor.root.position.x,.007,actor.root.position.z+.65+fall*.64);
      actor.shade.scale.y=1+fall*1.54;
    }
  }
  function setDeck(){
    const z=.965;
    const x=Math.min(3.05,layout.width*.359*6.4/view.focal);
    const h=table.arrangeDeck(x,z,stock);
    const p=project(V(x,h,z));
    const rect=$('supply').style;
    rect.left=p.x-layout.left+'px';rect.top=p.y-layout.top+'px';
    rect.width=(view.focal*.132)+'px';rect.height=(view.focal*.107)+'px';
    const odds=$('readout').style;
    const watch=view.out.has(0);
    odds.left=(watch?layout.width*.15:layout.width-(p.x-layout.left))+'px';
    odds.top=(watch?layout.height*.164:Math.max(layout.minOdds,p.y-layout.top))+'px';
    odds.width=Math.max(74,view.focal*.213)+'px';
  }
  function update(){
    const playing=view.out&&!view.out.has(0);
    view.out=new Set(document.body.dataset.out.split(',').filter(Boolean).map(Number));
    if(playing&&view.out.has(0))landedAt=performance.now();
    if(!view.out.has(0))landedAt=0;
    playerSeat(view.out.has(0));
    turn=Number(document.body.dataset.turn)||0;stock=Number($('deck').dataset.left)||0;
    const nodes=[...$('seats').children];
    for(const actor of cast.slice(1))actor.root.visible=actor.shade.visible=false;
    seated=nodes.map((node,index)=>{
      const id=Number(node.dataset.seat),actor=cast[id];
      actor.root.visible=actor.shade.visible=true;
      placeOutlaw(actor,index,nodes.length);
      const counter=node.querySelector('.count');
      const pose={pose:Number(node.className.match(/pose(\d)/)?.[1]||0),gone:node.classList.contains('gone'),champion:node.classList.contains('champion')};
      return {node,id,actor,pose,counter,count:parseInt(counter.textContent,10)||0};
    });
    dirty=true;
  }
  function paint(now){
    if(!ready||lost||document.hidden)return;
    const firing=mode==='fire',intro=mode==='intro';
    const moving=firing||intro||mode==='deal'||mode==='spin';
    if(!dirty&&!moving&&now-lastFrame<(view.still?240:31))return;
    lastFrame=now;
    view.still=reduced.matches;
    if(dirty)size();
    if(!layout)return;
    const progress=duration?clamp((now-start)/duration,0,1):1;
    const t=firing&&!duration ? .59 : firing&&aim.self?shotTime(progress,aim.strike):progress;
    const part=(a,b)=>smooth(t,a,b);
    const time=now/1000;
    const pull=gun.animate(mode,t,part,aim,view.width/view.height);
    renderer.clear();
    if(intro){
      renderer.render(opening,gun.introduction);
    }else{
      pan+=(wantX-pan)*.09;tilt+=(wantY-tilt)*.09;
      if(view.still)pan=tilt=0;
      frameCamera(firing,t,now);
      saloon.update(time,view.still);
      alignNameplates(time,firing,t);
      setDeck();
      draw.update(turn,time,firing,t,part,aim,pull,view);
      const tension=firing&&aim.self?part(.22,.56)*(1-part(.82,1)):0;
      const hush=tension*part(.51,.655);
      fill.intensity=1.09-.60*tension-.22*hush;
      lantern.intensity=2.08-.58*tension-.39*hush;
      moon.intensity=2.35-1.51*tension-.45*hush;
      cards.update(time,mode,t,view,world);
      renderer.render(scene,camera);
      cards.paint(renderer);
      if(mode==='spin'&&t===1)mode='rest';
    }
    if(firstPaint){
      prop.classList.add('ready');firstPaint=false;
    }
  }
  function play(type='rest',ms=0,offset=0,target){
    aim=target;start=performance.now()-offset;duration=ms;mode=type;
    if(type==='intro'){
      opening.add(gun.root,gun.glow);draw.reset();
    }else if(gun.root.parent!==scene)scene.add(gun.root,gun.glow);
    dirty=true;
  }
  play.update=update;
  const changed=()=>{dirty=true};
  const observer=new ResizeObserver(changed);
  observer.observe(room);observer.observe(stage);observer.observe($('foreground'));
  window.addEventListener('resize',changed);
  stage.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||reduced.matches)return;
    const r=stage.getBoundingClientRect();
    wantX=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);
    wantY=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);
  });
  stage.addEventListener('pointerleave',()=>{wantX=wantY=0});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;delete stage.dataset.table;
    prop.classList.remove('ready');cards.detach();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;stage.dataset.table='3d';firstPaint=dirty=true;
  });
  canvas.id='view3d';stage.prepend(canvas);stage.dataset.table='3d';
  update();ready=true;
  size();
  if(layout){frameCamera(false,0);setDeck()}
  renderer.setAnimationLoop(paint);
  return play;
}
