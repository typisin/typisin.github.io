import { arch, colors } from './brows.js';

const atlas = document.getElementById('clients');
const layer = document.createElement('canvas');
layer.width = 1440;
layer.height = 720;
const ink = layer.getContext('2d');
ink.scale(2,2);
const noise = i => Math.abs(Math.sin(i*143.7)*413.1)%1;
const tint = dye => colors[dye] || '#593129';

function outline(shape, margin) {
  const path = new Path2D();
  for (const edge of [-1,1]) {
    for (let i=0; i<=90; i++) {
      const {x,y,half} = arch(shape,edge===-1 ? i/90 : 1-i/90);
      path.lineTo(x,y+edge*(half+margin));
    }
  }
  path.closePath();
  return path;
}

// Two curved edges meet at the hair tip. Varying the lift and the length keeps
// the inner hairs upright while the tail feathers out along the arch.
function strand(c,x,y,dx,dy,lift,weight) {
  c.beginPath();
  c.moveTo(x,y);
  c.quadraticCurveTo(x+dx*.38-weight,y+dy*.52-lift,x+dx,y+dy);
  c.quadraticCurveTo(x+dx*.38+weight,y+dy*.52-lift+weight,x,y);
  c.fill();
}

function brow(c,shape,color) {
  const fade=c.createLinearGradient(57,0,292,0);
  fade.addColorStop(0,color+'3f');
  fade.addColorStop(.22,color+'df');
  fade.addColorStop(.7,color+'fa');
  fade.addColorStop(1,color+'b8');
  c.fillStyle=fade;
  c.fill(outline(shape,0));
  for (let i=0; i<580; i++) {
    const u=noise(i+118)*.99, a=arch(shape,u);
    const v=Math.min(1,u+.018+(.025+noise(i+5)*.14)*Math.min(1,u*6));
    const b=arch(shape,v), h=noise(i+23)*2-1;
    const start=a.y+h*a.half, end=b.y+Math.max(-1,h-.97*(1-u))*b.half;
    c.fillStyle=i%9===0 ? '#ffc19840' : (i%4===0 ? '#1a091b61' : color+'ac');
    strand(c,a.x,start,b.x-a.x,end-start,1+noise(i+113)*5,1+noise(i+7)*1.6);
  }
}

function problem(c,p,color) {
  c.save();
  c.translate(p.x,p.y);
  c.scale(p.side,1);
  if (p.tool==='fill') {
    // Sparse spots are cut from the brow layer only, never from the face.
    c.globalCompositeOperation='destination-out';
    const gap=c.createRadialGradient(0,0,5,0,0,16);
    gap.addColorStop(0,'#000');
    gap.addColorStop(1,'transparent');
    c.scale(1,Math.max(.8,p.half/11));
    c.fillStyle=gap;
    c.fillRect(-16,-16,32,32);
  } else {
    c.fillStyle=color+'db';
    for (let i=0; i<10; i++) {
      const x=(noise(i+6)*2-1)*11, y=noise(i+57)*10;
      if (p.tool==='trim') strand(c,x,16,4+noise(i+10)*12,-24-y,4,2.3);
      else strand(c,x-4,y-1,6+noise(i+61)*9,-5-noise(i+15)*9,3,1.9);
    }
  }
  c.restore();
}

function dab(c,{x,y},erase,color) {
  if (erase) {
    c.fillStyle="#000";
    c.globalCompositeOperation='destination-out';
    c.beginPath(); c.arc(x,y,14,0,Math.PI*2); c.fill();
    c.globalCompositeOperation='source-over';
    return;
  }
  c.fillStyle=color+'ac';
  for (let i=0; i<12; i++) {
    const a=noise(i+7)*2-1, b=noise(i+11)*2-1;
    strand(c,x+a*6-5,y+b*6+6,7+noise(i+68)*6,-10-b*3,3,1.9);
  }
}

export function paintStroke(stroke,points=stroke.points) {
  ink.save();
  for (const mirror of [false,true]) {
    if (mirror && !stroke.mirror) break;
    ink.setTransform(mirror ? -2 : 2,0,0,2,mirror ? 1440 : 0,0);
    for (const point of points) dab(ink,point,stroke.erase,tint(stroke.dye));
  }
  ink.restore();
}

// Rebuild on actual changes, not on pointer movement, zoom or cursor key presses.
export function compose({shape,dye,tasks,done,strokes}) {
  ink.clearRect(0,0,720,360);
  if (shape!==null) for (const side of [-1,1]) {
    ink.save();
    ink.translate(360,0);
    ink.scale(side,1);
    brow(ink,shape,tint(dye));
    ink.restore();
  }
  tasks.forEach((p,i) => { if (!done.has(i)) problem(ink,p,tint(dye)); });
  strokes.forEach(stroke => paintStroke(stroke));
}

export function draw(canvas,index,box,guide=false,cursor=null) {
  const c=canvas.getContext('2d');
  const scale=canvas.width/box.w;
  c.setTransform(scale,0,0,scale,-box.x*scale,-box.y*scale);
  if (atlas.naturalWidth) {
    c.drawImage(atlas,(index%2)*887+3,index<2 ? 3 : 446,881,435,0,0,720,360);
  } else {
    c.fillStyle=['#efb08c','#995546','#ffd2af','#bc7555'][index];
    c.fillRect(0,0,720,360);
  }
  c.drawImage(layer,0,0,720,360);
  if (guide) for (const side of [-1,1]) {
    c.save();
    c.translate(360,0);
    c.scale(side,1);
    const path=outline(index,5);
    c.lineCap='round';
    c.setLineDash([6,7]);
    c.lineWidth=4.5; c.strokeStyle='#45192475'; c.stroke(path);
    c.lineWidth=2.5; c.strokeStyle='#fff9df'; c.stroke(path);
    c.restore();
  }
  if (cursor) {
    c.beginPath(); c.arc(cursor.x,cursor.y,cursor.radius,0,Math.PI*2);
    c.lineWidth=3; c.strokeStyle='#4d1737'; c.stroke();
    c.lineWidth=1.6; c.strokeStyle='white'; c.stroke();
  }
}
