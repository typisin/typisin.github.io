import * as T from './three.module.min.js';
import {createPlayerHands} from './hands3d.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth=T.MathUtils.smoothstep;
const serif='Georgia,"Songti SC",serif';

// Read the localized lettering and atlas coordinates from the accessible
// buttons. The same cards, crops and descriptions appear in the rulebook.
function print(face,art,compact){
  const style=getComputedStyle(face);
  const value=key=>style.getPropertyValue('--'+key).trim();
  const percent=key=>parseFloat(value(key))/100;
  const sheet=Object.values(art).find(img=>value('sheet').includes(img.src));
  if(!sheet)return;
  const canvas=document.createElement('canvas');
  canvas.width=400;canvas.height=560;
  const ctx=canvas.getContext('2d'),tone=value('tone');
  const english=face.matches(':lang(en)');
  const top=compact&&!english?98:86;
  const h=compact?234:244;
  const w=sheet.width/(percent('columns')||3);
  const sh=percent('rows')?sheet.height/percent('rows'):w*h/400;
  const paper=ctx.createLinearGradient(0,200,390,550);
  paper.addColorStop(0,'#e7c08b');paper.addColorStop(.53,'#fff5cf');paper.addColorStop(1,'#e9bd82');
  function box(x,y,w,h,r,fill,edge,weight){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(edge){ctx.lineWidth=weight;ctx.strokeStyle=edge;ctx.stroke()}
  }
  ctx.textAlign='center';ctx.textBaseline='middle';
  box(0,0,400,560,16,paper);
  ctx.fillStyle=tone;ctx.fillRect(0,0,400,top+1);
  ctx.drawImage(sheet,(sheet.width-w)*percent('x'),(sheet.height-sh)*percent('row'),w,sh,0,top,400,h);
  ctx.fillStyle='#ffd48b';ctx.fillRect(0,top-2,400,3);
  ctx.font='bold '+(compact&&!english?68:59)+'px '+serif;
  ctx.fillStyle='#fff4cf';ctx.shadowColor='#250d04';ctx.shadowBlur=5;ctx.shadowOffsetY=4;
  ctx.fillText(face.querySelector('strong').textContent,200,top*.55,355);
  ctx.shadowBlur=ctx.shadowOffsetY=0;
  const badge=face.querySelector('b').textContent;
  const badgeSize=compact?(english?39:43):35;
  ctx.font='bold '+badgeSize+'px '+serif;
  const width=Math.min(362,ctx.measureText(badge).width+78);
  box(200-width/2,top+h-badgeSize*.74,width,badgeSize*1.45,11,tone,'#ffde8a',4);
  ctx.fillStyle='#fff5d4';ctx.fillText(badge,200,top+h+2,width-28);

  const body=face.querySelector(compact?'em':':scope > span').textContent;
  const words=english?body.split(' '):Array.from(body);
  let size=compact?49:english?32:35,lines;
  for(;size>=21;size--){
    ctx.font='bold '+size+'px "PingFang SC", system-ui, sans-serif';
    lines=[''];
    for(const word of words){
      const row=lines.at(-1),next=row+(row&&english?' ':'')+word;
      if(row&&ctx.measureText(next).width>355&&!/^[，。、；！？]/.test(word))lines.push(word);
      else lines[lines.length-1]=next;
    }
    if(lines.length*size*1.16<=160)break;
  }
  ctx.fillStyle='#381b11';
  lines.forEach((line,n)=>ctx.fillText(line,200,451+(n-(lines.length-1)/2)*size*1.16,357));
  box(4,4,392,552,14,null,'#ffd78a',9);
  box(10,10,380,540,11,null,'#9a5d25',4);
  box(15,15,370,530,9,null,'#f5bf70',2);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;
  return texture;
}

export function createCards(art,table){
  const hand=document.getElementById('hand'),deal=document.getElementById('deal');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,50);
  const border=new T.MeshBasicMaterial({color:0xb47132});
  const back=new T.MeshBasicMaterial({map:table.flying[0].material[4].map});
  const card=new T.BoxGeometry(1,1.4,.021);
  const stock=[],textures=new Map();
  const gloves=createPlayerHands(scene);
  let slots=[],focal=1,showHands=false;
  function create(){
    const face=new T.MeshBasicMaterial();
    const mesh=new T.Mesh(card,[border,border,border,border,face,back]);
    mesh.name='Skill card';scene.add(mesh);
    const shadow=new T.Mesh(new T.PlaneGeometry(1.02,1.42),
      new T.MeshBasicMaterial({color:0x140403,transparent:true,opacity:.46,depthWrite:false}));
    scene.add(shadow);return {mesh,face,shadow};
  }
  function resize(stage,view){
    const {width,height}=view;
    // A second perspective camera keeps the player's hand readable while
    // the main camera follows a rival. Projection matches DOM hit targets.
    focal=Math.max(width,height)*1.65;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*focal)));
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const area=hand.getBoundingClientRect();
    gloves.resize(stage,area,document.getElementById('room').getBoundingClientRect());
    const keep=new Set();
    for(const {mesh,shadow} of stock)mesh.visible=shadow.visible=false;
    slots=[...hand.querySelectorAll('.skill')].map((button,i)=>{
      const face=button.querySelector('.face');
      const compact=getComputedStyle(face.querySelector('em')).display!=='none';
      const key=[button.dataset.val,document.documentElement.lang,compact].join('/');
      const tilt=parseFloat(getComputedStyle(button).rotate)||0;
      const x=area.left-stage.left+button.offsetLeft+button.offsetWidth/2;
      const y=area.top-stage.top+button.offsetTop+button.offsetHeight/2;
      const item=stock[i]??(stock[i]=create());
      item.mesh.visible=item.shadow.visible=false;
      keep.add(key);
      return {...item,button,key,compact,node:face,x,y,w:button.offsetWidth,angle:-tilt*Math.PI/180,hover:0,
        usable:button.classList.contains('usable'),dim:button.classList.contains('reserve')&&hand.querySelector('.reserved')};
    });
    for(const [k,tex] of textures)if(!keep.has(k)){tex.dispose();textures.delete(k)}
  }
  function fly(view,world){
    let index=0;
    for(const el of deal.children){
      const arc=el.getAnimations()[0];
      const p=arc?.effect.getComputedTiming().progress;
      if(!p||p>=1||index===table.flying.length)continue;
      const mesh=table.flying[index++],id=Number(el.dataset.seat);
      const dest=slots.find(slot=>slot.button.dataset.val===el.dataset.key);
      if(!id&&!dest)continue;
      const end=id?world.cast[id].root.localToWorld(V(0,.35,.78)):
        world.camera.position.clone().addScaledVector(view.ray(dest.x,dest.y),2.45);
      mesh.position.copy(table.deck.position);mesh.position.y=.24;
      mesh.position.lerp(end,p);mesh.position.y+=Math.sin(Math.PI*p)*(id?.66:.47);
      const scale=id?.6:dest.w*2.45/(view.focal*.66);
      mesh.scale.setScalar(1+(scale-1)*p);
      mesh.rotation.set(-Math.PI*.5*(1-p)-.16*p,id?0:1.56*smooth(p,.74,1),-.21+.31*Math.sin(5*p));
      mesh.visible=true;
    }
  }
  function update(time,mode,t,view,world){
    for(const mesh of table.flying)mesh.visible=false;
    if(mode==='deal')fly(view,world);
    const hide=mode==='fire'&&document.body.dataset.turn==='0'?smooth(t,.01,.17)*(1-smooth(t,.87,1)):0;
    for(const slot of slots){
      const {button,node,mesh,face,shadow,key,angle,x,w,compact}=slot;
      const visible=hide<1&&button.style.opacity!=='0'&&w>0;
      mesh.visible=shadow.visible=false;
      if(!visible)continue;
      // Let the original transfer animation carry a stolen card across the
      // table. Once it lands the matching 3D card takes its exact place.
      if(button.classList.contains('gained')&&node.parentNode.getAnimations().length){
        delete button.dataset.mesh;continue;
      }
      const tex=textures.get(key)||print(node,art,compact);
      if(!tex)continue;
      if(!textures.has(key))textures.set(key,tex);
      if(face.map!==tex){face.map=tex;face.needsUpdate=true}
      if(!button.hasAttribute('data-mesh'))button.dataset.mesh='';
      const hot=button.matches(':hover,:focus-visible,.reserved,.gained')&&!button.disabled;
      slot.hover+=((hot?1:0)-slot.hover)*(view.still?1:.44);
      const over=slot.hover;
      const depth=4-over*.35;
      const unit=depth/focal;
      const y=slot.y+hide*(view.height-slot.y+w)-over*6;
      mesh.position.set((x-view.width/2)*unit,(view.height/2-y)*unit,-depth);
      mesh.scale.setScalar(w*unit);
      const flip=mode==='deal'?button.getAnimations()[0]?.effect.getComputedTiming().progress:null;
      mesh.rotation.set(-.035-over*.06,flip!=null?-1.55*(1-flip):angle*.44,angle);
      const light=slot.usable||button.classList.contains('gained')?1:slot.dim?.46:.73;
      face.color.setScalar(light+over*.16);
      mesh.visible=true;
      shadow.position.copy(mesh.position);shadow.position.y-=(4+over*4)*unit;shadow.position.z-=.012;
      shadow.rotation.copy(mesh.rotation);shadow.scale.copy(mesh.scale);shadow.visible=true;
    }
    showHands=gloves.update(time,mode,t,view,focal,slots,hide);
  }
  function paint(renderer){
    if(!slots.length&&!showHands)return;
    renderer.clearDepth();renderer.render(scene,camera);
  }
  function detach(){
    for(const {button} of slots)delete button.dataset.mesh;
  }
  return {resize,update,paint,detach};
}
