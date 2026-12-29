import {guests,curve} from './salon-model.js';
import {drawTool} from './toolkit.js';

const atlas=new Image(), joy=new Image();
atlas.src='guests.webp';
export async function ready(){
  await atlas.decode();
  joy.src='reactions.webp';
  joy.decode().catch(()=>{}); // The neutral portrait remains usable offline.
}

function strand(c,h) {
  const {x,y,dx,dy,bend,width,alpha,tone}=h;
  c.fillStyle=tone;
  c.globalAlpha=alpha;
  const m=Math.hypot(dx,dy)||1, cross=-dy*width/m, up=dx*width/m;
  const a=x+.46*dx, b=y+.46*dy-bend;
  c.beginPath();
  c.moveTo(x,y);
  c.quadraticCurveTo(a+cross,b+up,x+dx,y+dy);
  c.quadraticCurveTo(a-cross,b-up,x,y);
  c.fill();
}

export function face(c,id,list,happy=false) {
  const img=happy && joy.naturalWidth ? joy : atlas;
  c.drawImage(img,(id%3)*512+1,Math.floor(id/3)*512+1,510,510,0,0,512,512);
  for(const h of list)strand(c,h);
  c.globalAlpha=1;
}

function outlines(c,id,k) {
  c.save();
  c.lineJoin=c.lineCap='round';
  c.setLineDash([4/k,4/k]);
  for(const side of [-1,1]){
    c.beginPath();
    for(const edge of [1,-1])for(let j=0;j<=60;j++){
      const a=curve(id,edge===1?j/60:1-j/60);
      c.lineTo(256+side*a.x,a.y+edge*(a.depth+2)-2);
    }
    c.closePath();
    c.strokeStyle='#56201888'; c.lineWidth=2.8/k; c.stroke();
    c.strokeStyle='#fff3dbea'; c.lineWidth=1.48/k; c.stroke();
  }
  c.restore();
}

function spread(c,points,radius,pending) {
  c.save();
  c.lineJoin=c.lineCap='round';
  c.beginPath();
  c.moveTo(points[0].x-.05,points[0].y);
  points.forEach(p=>c.lineTo(p.x,p.y));
  for(const [color,w] of [['#92320999',2*radius+2],['#ef9607c9',2*radius],['#ffdd66af',radius*1.65],['#fffbce7f',radius*.45]]){
    c.strokeStyle=color; c.lineWidth=w; c.stroke();
  }
  if(pending){
    c.strokeStyle='#fff1caaa'; c.lineWidth=2*radius+8; c.stroke();
    const end=points.at(-1);
    c.translate(end.x,end.y);
    c.fillStyle='#fff9ee'; c.shadowColor='#66271088'; c.shadowBlur=6;
    c.beginPath();c.moveTo(0,-radius-2);c.lineTo(radius+9,-radius-2);c.lineTo(radius+9,radius+2);c.closePath();c.fill();
    c.strokeStyle='#9a5a245e';c.lineWidth=.9;c.stroke();
  }
  c.restore();
}

// A layer is cached between edits. Moving a pointer never redraws 1,000 hairs.
export function mirror(canvas) {
  const layer=document.createElement('canvas'),ctx=canvas.getContext('2d');
  layer.width=layer.height=1280;
  const base=layer.getContext('2d');
  base.scale(2.5,2.5);
  let prev, id, box;
  function resize(side,index) {
    const {width:w,height:h}=canvas.getBoundingClientRect();
    if(!w || !h)return;
    const dpr=Math.max(1,Math.min(2.5,devicePixelRatio,1800/w,1800/h));
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const k=Math.max(w/512,h/512,Math.min(w/(side?187:386),h/(side?134:216)));
    const cx=256+side*97,cy=guests[index].y+Math.min(side?24:56,Math.max(5,h/k*.5-86));
    const x=Math.max(0,Math.min(512-w/k,cx-w/k/2));
    const y=Math.max(0,Math.min(512-h/k,cy-h/k/2));
    box={x,y,w,h,k,dpr};
    canvas.dataset.bridgeX=(256-x)*k/w;
    canvas.dataset.bridgeY=(guests[index].y-y)*k/h;
  }
  function world(px,py) {
    const r=canvas.getBoundingClientRect();
    return {x:box.x+(px-r.left)/box.k,y:box.y+(py-r.top)/box.k};
  }
  function draw(index,list,options) {
    if(!box)return;
    const {guide,tool,pen,wax,pending,effect,hint,grip,loupe,action}=options;
    const {x,y,k,w,h,dpr}=box;
    const c=ctx;
    if(prev!==list || id!==index){
      prev=list;id=index;
      face(base,id,list);
    }
    c.setTransform(dpr,0,0,dpr,0,0);
    c.save();
    c.scale(k,k);c.translate(-x,-y);
    c.drawImage(layer,0,0,512,512);
    if(guide)outlines(c,index,k);
    if(wax?.length)spread(c,wax,18,pending);
    if(hint){
      c.save();c.translate(hint.x,hint.y);
      const wide=tool==='wax';
      c.beginPath();
      if(wide)c.roundRect(-31,-15,62,30,15);
      else c.arc(0,0,13/k,0,2*Math.PI);
      c.fillStyle='#ffdb473f';c.fill();c.strokeStyle='#ab2649';c.lineWidth=3.5/k;c.stroke();
      c.strokeStyle='#fffbea';c.lineWidth=1.9/k;c.stroke();
      if(wide){
        c.beginPath();c.moveTo(-17,0);c.lineTo(17,0);c.lineTo(10,-6);c.moveTo(17,0);c.lineTo(10,6);
        c.lineJoin=c.lineCap='round';c.strokeStyle='#75202f';c.lineWidth=4/k;c.stroke();
        c.strokeStyle='#fff8e6';c.lineWidth=2/k;c.stroke();
      }
      c.restore();
    }
    if(action?.held){
      const a=action.held;
      c.lineWidth=1.8;c.strokeStyle=a.tone;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(pen.x,pen.y);c.stroke();
    }
    if(effect){
      const {p,kind,strands,points,t}=effect;
      c.save();c.globalAlpha=Math.min(1,(1-t)*3);
      if(kind==='peel'){
        c.translate(p.x,p.y);
        c.rotate(.38*t);c.translate(-p.x,-p.y-68*t);
        spread(c,points,18,true);
        for(const hair of strands)strand(c,hair);
      } else if(kind==='pluck'||kind==='trim'||kind==='razor'){
        c.translate(-10*t,kind==='pluck' ? -35*t : 43*t*t);
        for(const hair of strands.slice(0,36))strand(c,hair);
      }
      c.restore();
      if(kind!=='miss'){
        for(let n=0;n<4;n++){
          const a=n*1.73;
          const r=(17+17*t)/k;
          const q=6*(1-t)/k;
          c.save();c.translate(p.x+r*Math.cos(a),p.y+r*Math.sin(a));
          c.fillStyle=n%2?'#fff3ad':'white';c.beginPath();
          c.moveTo(-q,0);c.lineTo(-.18*q,-.18*q);c.lineTo(0,-1.5*q);c.lineTo(.18*q,-.18*q);
          c.lineTo(q,0);c.lineTo(.18*q,.18*q);c.lineTo(0,1.5*q);c.lineTo(-.18*q,.18*q);c.fill();c.restore();
        }
      }
    }
    c.restore();
    const pos=pen;
    if(!pos)return;
    const px=(pos.x-x)*k,py=(pos.y-y)*k;
    c.beginPath();c.arc(px,py,tool==='razor'?9*k:5,0,Math.PI*2);
    c.strokeStyle='#fff9df';c.lineWidth=2;c.stroke();
    const size=Math.min(1.25,w/331,h/235);
    drawTool(c,tool,px,py,{scale:size,flip:px>w*.60,grip,peel:pending,hair:effect?.kind==='pluck',angle:py<65 ? (px>w*.6?-1.2:1.2):0});
    if(loupe){
      // Move the inspection lens opposite the finger instead of obscuring the tip.
      const r=Math.min(47,h*.19,w*.15), mid=px>w/2?r+12:w-r-12;
      const cy=r+12,unit=r/(k*2.1);
      c.save();
      c.beginPath();c.arc(mid,cy,r,0,Math.PI*2);c.clip();
      c.drawImage(layer,(pos.x-unit)*2.5,(pos.y-unit)*2.5,unit*5,unit*5,mid-r,cy-r,r*2,r*2);
      drawTool(c,tool,mid,cy,{scale:.93,grip,peel:pending});
      c.restore();c.lineWidth=3;c.strokeStyle='#fff8ec';c.stroke();
    }
  }
  return {resize,world,draw,scale:()=>box?.k||1};
}

export function portrait(canvas,id,hairs,happy=false){
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/512,0,0,canvas.height/512,0,0);
  face(c,id,hairs,happy);
}

export function styledCard(id,before,after,caption,note,zh,happy) {
  const card=document.createElement('canvas');
  card.width=1440;card.height=1010;
  const c=card.getContext('2d');
  c.fillStyle='#fff3ed';c.fillRect(0,0,1440,1010);
  c.fillStyle='#59223e';c.font='italic bold 60px Georgia,serif';c.fillText('Brow Studio',48,88);
  c.textAlign='right';c.font='600 32px system-ui';c.fillText('tappzo.com',1392,85);
  for(let i=0;i<2;i++){
    const left=48+682*i;
    c.save();c.beginPath();c.roundRect(left,130,662,662,36);c.clip();
    c.translate(left,130);c.scale(662/512,662/512);
    face(c,id,i?after:before,i && happy);
    c.restore();
    c.font='bold 25px system-ui';c.textAlign='center';c.fillStyle='#491634';
    c.fillText(zh?['修眉前','修眉后'][i]:['BEFORE','AFTER'][i],left+331,838);
  }
  c.font='bold 43px system-ui';c.fillStyle='#a62053';c.fillText(caption,720,915,1310);
  c.font='500 29px system-ui';c.fillStyle='#5f3248';c.fillText(note,720,970,1330);
  return card;
}
