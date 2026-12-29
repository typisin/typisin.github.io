import { makeSerpentAudio } from './audio.js';
import { initial, dailyInitial, isDay, openPath, spawnFood, validRun } from './state.js?v=daily1';
import { drawScoreCard } from './score-card.js';

const root=document.getElementById('jelly-serpent'), $=s=>root.querySelector(s);


 const art=(content,box='0 0 64 64')=>'<svg aria-hidden="true" viewBox="'+box+'">'+content+'</svg>';
 const star=art('<path fill="#ffb52f" d="M32 2 42 20 63 25 49 41 51 62 32 53 13 62 15 41 1 25 22 20Z"/><path fill="#ffef84" d="M32 2 42 20 63 25 46 36 51 55 32 45 13 55 18 36 1 25 22 20Z"/><path fill="#fffdda" d="M32 2 32 29 1 25 22 20Z"/>');
 const head=art('<path d="M32 22Q15 20 15 5Q30 3 32 17Q35 0 51 4Q48 17 32 22" fill="#4edc8c" stroke="#173e45" stroke-width="2.3"/><path d="M32 19Q37 6 49 5Q43 13 32 19M17 6Q29 6 30 16" fill="#beff80"/><rect x="4" y="16" width="56" height="49" rx="20" fill="#5fbe4c" stroke="#e5ffb6" stroke-width="2.3"/><rect x="5" y="16" width="54" height="44" rx="19" fill="#bdff59"/><path d="M12 51Q31 42 53 51L50 57Q32 65 15 57Z" fill="#ecffa7"/><path d="M12 30Q15 22 25 22" fill="none" stroke="#f9ffcc" stroke-width="4" stroke-linecap="round"/><g fill="#ff9790"><ellipse cx="14" cy="46" rx="5" ry="3.2"/><ellipse cx="51" cy="46" rx="5" ry="3.2"/></g><g class="eyes"><rect x="16" y="31" width="9" height="14" rx="4.5" fill="#142541"/><rect x="40" y="31" width="9" height="14" rx="4.5" fill="#142541"/><circle cx="19.5" cy="35" r="2.2" fill="#fff"/><circle cx="43.5" cy="35" r="2.2" fill="#fff"/></g><path d="M27 47Q32 51 38 47Q33 62 27 47" fill="#57263d" stroke="#57263d" stroke-linejoin="round" stroke-width="2"/><path d="M30 53Q33 50 36 53Q33 57 30 53" fill="#ff8399"/>','0 0 64 67');
 const abilities=[
  ['Chain Blast','#ffaf71','Each merge clears spikes in the eight cells around your head.',art('<path fill="#ff623e" stroke="#ffbd68" stroke-width="2" d="M30 2 38 19 58 6 51 27 63 33 48 40 56 58 37 49 27 63 21 48 3 53 12 34 1 19 23 22Z"/><path fill="#ffdd48" d="M32 14 38 28 49 20 43 33 52 44 38 40 30 53 25 39 13 42 22 33 14 26 29 28Z"/><path fill="#fffbd3" d="m33 23 2 9 8 3-8 2-5 8-2-9-6-3 8-1Z"/>')],
  ['Match Magnet','#66f4f1','Pull in one matching jelly within two open steps, now and after each move.',art('<g transform="rotate(34 32 32)"><path fill="#21b1db" stroke="#86fdff" stroke-width="2" d="M9 12H25V38A7 7 0 0 0 39 38V12H55V38A23 23 0 0 1 9 38Z"/><path d="M14 22V39A18 18 0 0 0 32 56" stroke="#99fcff" fill="none" stroke-width="4"/><path fill="#fff9e9" d="M8 10H26V24H8ZM38 10H56V24H38Z"/><path fill="#ff617c" d="M38 10H56V20H38Z"/></g><path d="m12 8 5 5 6-6-4 10-3-2-7 3Z" fill="#fff083"/>')],
  ['Bubble Shield','#bfd1ff','Block one crash. Make six more merges to recharge.',art('<path d="M32 3Q43 11 56 12V31Q53 51 32 61Q11 51 8 31V12Q21 11 32 3Z" fill="#90dcff" stroke="#e2f9ff" stroke-width="3"/><path d="M32 10Q42 17 50 17V30Q48 46 32 54Q16 46 14 30V17Q22 17 32 10Z" fill="#6273fc"/><path d="M32 10 32 54Q16 46 14 30V17Q22 17 32 10Z" fill="#8da4ff"/><path d="M32 16 36 28 46 31 36 34 32 46 28 34 18 31 28 28Z" fill="#fff"/>')]
 ];
 const palette={2:['#7ed2ff','#407acc','#103976'],4:['#6df2c5','#1d9e94','#064942'],8:['#ffe16e','#c97d34','#633604'],16:['#ff9a65','#d8523b','#691e23'],32:['#ff83bc','#d34e96','#641841'],64:['#c5a1ff','#885add','#3d196f'],128:['#a6ff7a','#4c9e62','#22441d'],256:['#ffabeb','#9845a3','#43143e'],512:['#75fbf2','#17a4c6','#053456'],1024:['#ffac70','#b84e53','#542236'],2048:['#fff391','#f4901b','#5a2b13']};
 const dirs=[[-1,0],[0,-1],[0,1],[1,0]];
const field=$('.field'),board=$('#js-board'),steer=$('.steer'),veil=$('.veil'),dialog=$('.dialog'),audio=makeSerpentAudio();

const query=new URLSearchParams(location.search),date=query.get('daily'),goal=query.get('score');
const today=new Date().toISOString().slice(0,10);
const day=date==='today'?today:isDay(date)&&date>='2026-12-27'&&date<=today?date:null;
const target=day&&date===day&&/^(0|[1-9]\d{0,8})$/.test(goal)?Number(goal):null;
const fresh=()=>day?dailyInitial(day):initial();
const dayLabel=day&&new Date(day).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
if(day){
 root.dataset.day=day;
 $('.mark').innerHTML='<b>DAILY <i>'+dayLabel+'</i></b><small></small>';
}
let s=fresh(),sound=true,music=false,lite=matchMedia('(prefers-reduced-motion: reduce)').matches;
let busy=false,drag=null,steps=[],pauseNext=false,pointer=null,clock=0,action=null,lastDraw=-200,visible=true;
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1],near=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],has=(points,p)=>points.some(t=>same(t,p));
const dist=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const wall=p=>p[0]<0||p[0]>=9||p[1]<0||p[1]>=10;
const headPos=()=>s.trail[0],moveTo=i=>add(headPos(),dirs[i]);
const noGo=p=>wall(p)||has(s.spikes,p)||has(s.trail,p);
const reverse=i=>same(moveTo(i),s.trail[1]);
const tone=(t,n=1)=>audio.play(t,n);
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=t=>1-(1-clamp(t))**3;
const lerp=(a,b,t)=>a+(b-a)*t,between=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
const anim=(el,frames,d,opts={})=>{if(!lite&&el)el.animate(frames,{duration:d,easing:'ease-out',...opts})};
const config={radius:12,glow:'#bcff56',sparkles:true};
const pi=Math.PI,W=432,H=480,C=48,xy=p=>[24+C*p[0],24+C*p[1]];
const zones=[['#203469','#0d1941','#44eae9','#9981ff'],['#134853','#092337','#23fdb3','#44caff'],['#533068','#271843','#ff9d88','#e37fff']];
const zone=()=>s.peak<128?0:s.peak<512?1:2;
let c=board.getContext('2d'),ratio=2,background=null,oldZone=-1;
function resize(){
 ratio=Math.max(1.5,Math.min(2.5,(devicePixelRatio||1)*board.getBoundingClientRect().width/W));
 board.width=Math.round(W*ratio);board.height=Math.round(H*ratio);
 c.setTransform(board.width/W,0,0,board.height/H,0,0);
 background=null;lastDraw=-500;if(s.mode!=='play')draw(clock);
}
const fill=f=>{c.fillStyle=f;c.fill()};
function rect(x,y,w,h,r,f){c.beginPath();c.roundRect(x,y,w,h,r);fill(f)}
function oval(x,y,w,h,f,angle=0){c.beginPath();c.ellipse(x,y,w,h,angle,0,2*pi);fill(f)}
function line(pts,col,width){
 c.beginPath();c.lineCap=c.lineJoin='round';
 pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.lineWidth=width;c.strokeStyle=col;c.stroke();
}
function ring(x,y,r,color,width=1){c.beginPath();c.arc(x,y,Math.max(.1,r),0,2*pi);c.lineWidth=width;c.strokeStyle=color;c.stroke()}
function shade(y,h,...cols){
 const g=c.createLinearGradient(0,y,0,y+h);cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g;
}
function glow(x,y,r,col,alpha=.45){
 if(r<1||alpha<=0)return;
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
 c.save();c.globalAlpha*=clamp(alpha);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function glint(x,y,r,color){
 c.beginPath();c.moveTo(x-r,y);
 c.quadraticCurveTo(x,y,x,y-r*1.34);c.quadraticCurveTo(x,y,x+r,y);
 c.quadraticCurveTo(x,y,x,y+r*1.34);c.quadraticCurveTo(x,y,x-r,y);fill(color)
}
function text(str,x,y,size,color,weight=900){
 c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+size+'px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';c.fillStyle=color;c.fillText(str,x,y)
}
function scenery(){
 background=document.createElement('canvas');background.width=board.width;background.height=board.height;
 const main=c;c=background.getContext('2d');c.setTransform(board.width/W,0,0,board.height/H,0,0);
 oldZone=zone();
 const [top,low,mist,berry]=zones[oldZone];
 rect(0,0,W,H,0,shade(0,H,low,top,low));
 glow(40,8,175,mist,.29);glow(408,442,179,berry,.31);glow(66,482,123,'#7079ef',.32);
 for(let i=0;i<92;i++){
  const x=(i*173+38)%W,y=(i*283+59)%H;
  oval(x,y,.63,.63,'#6abbff3f');
 }
 for(let y=0;y<H;y+=C)for(let x=0;x<W;x+=C){
  rect(x+1,y+1,46,46,7,(x+y)%96?'#8eaaff08':'#03091e15');
  oval(x,y,1.6,1.6,'#a3c2ff4a')
 }
 // Curving fronds at the edge of the pool.
 for(let i=0;i<4;i++){
  c.save();c.translate(i%2?W:0,i>1?H:0);c.scale(i%2?-1:1,i>1?-1:1);
  for(let j=0;j<10;j++){
   c.save();c.translate(j%2?j*6-7:2,j%2?-2:j*7-3);
   c.rotate((j%2?.86:.02)+Math.cos(i+j)*.49);
   const r=13+(j*13+i*9)%20;
   c.scale(r/28,r/28);
   c.beginPath();c.moveTo(0,0);c.bezierCurveTo(5,-5,22,-5,28,7);c.bezierCurveTo(19,11,5,12,0,0);
   fill(shade(-5,14,'#162456',i%2?'#6566af':'#318798','#122754'));
   line([[2,0],[18,4]],'#a5f8ff4a',1.3);c.restore()
  }
  for(let j=1;j<=3;j++){const x=8+7*j,y=16-4*j;glow(x,y,12,berry,.55);oval(x,y,3,3,berry);oval(x-1,y-1,1.4,1,'#fff6bf')}
  c.restore()
 }
 c=main;
}
function atmosphere(t){
 if(!background||zone()!==oldZone)scenery();
 c.drawImage(background,0,0,W,H);
 if(!config.sparkles)return;
 for(let i=0;i<36;i++){
   const x=(i*113+21)%W+5*Math.sin(t/1520+i*13),y=((i*273+67)-t*(.002+i%3*.002)%H+H)%H;
   const v=.5+.5*Math.cos(t*.0021+i*3.41);
   c.globalAlpha=.16+.63*v;
   if(i%4===0)glint(x,y,1+v*3.4,'#b0faff');
   else oval(x,y,1+v*.6,1+v*.6,i%2?'#7beaff':'#ffeaae');
 }
 c.globalAlpha=1;
}
function jelly(x,y,n,own,k=1,stretch=1){
 const [hue,rim,ink]=palette[n]||palette[2048],r=own?21.5:17.8;
 const cor=Math.min(r,config.radius*(own?1:.84));
 c.save();c.translate(x,y);c.scale(k*stretch,k/stretch);
 rect(-r,4-r,2*r,2*r,cor,'#080d336e');
 if(own){
   rect(-r-2.3,-r-2.3,r*2+4.6,r*2+5.6,cor+2.3,'#8df7bf');
   rect(-r-1.7,-r-1.7,r*2+3.4,r*2+3.4,cor+1.7,'#f8ffef');
 }
 rect(-r,-r,2*r,2*r,cor,rim);
 rect(-r,-r,2*r,2*r-3,cor,shade(-r,2*r,'#ffffff',hue,hue));
 rect(1-r,1.5-r,2*r-2,2*r-6,cor*.91,shade(-r,1.92*r,hue,hue,rim));
 rect(2-r,2-r,2*r-4,2*r-8,cor*.82,shade(-r,r*2,'#ffffff77',hue,hue));
 oval(-r*.4,-r*.73,.225*r,.069*r,'#ffffffd9',-.24);oval(r*.62,r*.48,1.6,1.3,'#ffffff64');
 text(n,0,-.4,(n>=1000?.687:n>=100?.88:n>=10?1.10:1.28)*r,ink,950);
 c.restore();
}
function hazard(x,y,t,alert){
 const wave=Math.sin(t/465+x+y);
 c.save();c.translate(x,y+wave*1.18);
 if(alert)glow(0,0,37,'#fe4970',.48+wave*.12);
 oval(0,13,17,7,'#07082362');
 c.rotate(wave*.056);
 for(let i=0;i<8;i++){
   c.rotate(pi/4);c.beginPath();c.moveTo(-8,-12);c.lineTo(-1,-21.5-wave);c.lineTo(1,-21.5-wave);c.lineTo(8,-12);fill(shade(-21,10,'#ffbfbb','#f64060','#8f224d'));
 }
 oval(0,0,17.2,16.6,shade(-17,33,'#ff91a5','#f32a55','#a00a49'));
 oval(0,1,14.5,13.5,shade(-17,33,'#79245b','#351638','#36133c'));
 oval(-7,-10,4,1.8,'#ff9cce88',-.42);
 for(let d of [-1,1]){
   c.save();c.scale(d,1);c.beginPath();c.moveTo(2,-.4);c.lineTo(11,-6);c.quadraticCurveTo(11,6,3,3);fill(alert?'#fff2a4':'#ff7188');c.restore();
 }
 line([[-4,8],[0,6],[4,8]],'#ff8496',2.1);c.restore()
}
function face(x,y,t,bite,squeeze,wince,happy){
 const wind=lite?0:Math.sin(t/355),breath=lite?0:Math.sin(t/300)*.018;
 const look=pointer||xy(add(headPos(),dirs[s.look]));
 const ax=clamp((look[0]-x)/35,-1,1),ay=clamp((look[1]-y)/35,-1,1);
 c.save();c.translate(x,y);
 glow(0,0,47,'#b9ff61',.45);
 c.scale(1-breath+squeeze,1+breath-squeeze);
 c.rotate(wince?-.19:ax*(.046+.056*bite));
 c.save();c.translate(1,-17);c.rotate(wind*.15-ax*.24-bite*.38);
 for(const d of [-1,1]){
  c.scale(d,1);
  c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(-1,-14,16,-14);c.quadraticCurveTo(15,0,0,-1);
  c.strokeStyle='#13364a';c.lineWidth=3;c.stroke();
  fill(shade(-15,15,'#dcff83','#3ce596','#00ad83'));
  line([[1,-3],[9,-9]],'#f5ffab',1.6);c.scale(d,1);
 }
 c.restore();
 rect(-24,-20,48,44,16,'#1b5243');
 rect(-23,-21,46,43.5,16,'#f1ffa7');
 rect(-21.5,-19.5,43,40,14.5,shade(-21,42,'#dfff69',config.glow,'#60cd38'));
 oval(0,11,18,8.4,'#e6ff9b');
 oval(-10,-15.5,5.6,1.85,'#ffffeba8',-.24);
 c.translate(ax*1.9,ay*1.6);
 for(const d of [-1,1]){
   const q=d*10.35;
   oval(q*1.34,6.5,4.6,2.75,'#ff9079');
   if(happy||wince||(!lite&&t%3260>3110)){
    line([[q-3,0],[q,wince?1:-3],[q+3,0]],'#173651',2.8);
   }else{
    oval(q,-.6,5.35,7.6,'#ffffdf');oval(q+ax,-.6+ay,4.55,6.1,'#0d233c');
    oval(q-1+ax,-3+ay,1.8,1.9,'#fff');oval(q+1.4+ax,1.2+ay,1,.87,'#728bcb')
   }
 }
 if(wince)oval(0,9,3.6,3.2,'#461930');
 else if(bite>.02||happy){
   oval(0,9,5+3*bite,4.7+2.25*bite,'#562448');oval(0,11+2*bite,3.8,2,'#ff879a');
 }else{
   c.beginPath();c.moveTo(-4,7);c.quadraticCurveTo(0,13,4,7);c.strokeStyle='#184335';c.lineWidth=2.35;c.stroke();
   if(!lite&&t%4560>4000){
    const m=3+Math.sin(pi*(t%4560-4000)/560)*8;line([[0,10],[1,10+m]],'#ff6984',3);line([[-2,m+13],[1,m+10],[4,m+13]],'#ff6984',1.6);
   }
 }
 c.restore();
}

let fx=[],births=[],crumbs=[],fieldFlash=0,eyesUntil=0;
const run=(ms,paint={})=>new Promise(resolve=>{action={...paint,ms:lite?Math.min(ms,44):ms,start:clock,resolve}});
function burst(p,color,n=13,power=1){
 if(lite)return;
 const [x,y]=xy(p);
 for(let i=0;i<n;i++){
  const a=(i+Math.random())*2*pi/n,v=(30+Math.random()*100)*power;
  fx.push({type:'spark',x,y,color:i%4?color:'#fff9ce',vx:v*Math.cos(a),vy:v*Math.sin(a)-42,r:2.3+Math.random()*4,start:clock,ms:260+Math.random()*320});
 }
}
function wave(p,color,r=55,ms=385){if(!lite)fx.push({type:'wave',p,color,r,start:clock,ms})}
function fly(p,label,color,chain=0){
 if(lite)return;
 fx=fx.filter(f=>f.type!=='label');
 fx.push({type:'label',p,label,color,chain,start:clock,ms:520});
}
function splash(p){if(!lite)crumbs.push({xy:xy(p),start:clock})}
function renderFX(now){
 fx=fx.filter(f=>now<f.start+f.ms);
 for(const f of fx){
  if(now<f.start)continue;
  const t=clamp((now-f.start)/f.ms),u=(now-f.start)/1000;
  c.save();c.globalAlpha=1-t*t;
  if(f.type==='spark'){
    c.translate(f.x+f.vx*u,f.y+f.vy*u+155*u*u);c.rotate(f.vx*u*.15);
    const r=f.r*(1-t*.78);
    if(f.r>4.6)glint(0,0,r,f.color);
    else rect(-r,-r,r*1.7,r*2.5,1.5,f.color);
  }
  if(f.type==='wave'){
    const [x,y]=xy(f.p),r=ease(t)*f.r;
    ring(x,y,r,f.color,1+3*(1-t));c.globalAlpha*=.22;ring(x,y,r*.95,f.color,r*.16);
  }
  if(f.type==='label'){
    const [x,y]=xy(f.p),up=y>94?-1:1;
    c.translate(clamp(x,70,W-70),y+up*(42+ease(t)*21));
    const k=.75+.25*ease(t*5)+.12*Math.sin(pi*clamp(t*3));c.scale(k,k);
    const w=Math.max(50,f.label.length*14+18);
    rect(-w/2,-16,w,32,15,f.color);
    rect(-w/2+2,-14,w-4,28,14,'#201c49');
    c.globalAlpha=1-clamp((t-.72)/.28);
    text(f.label,0,0,17,f.color);
    if(f.chain>1){glint(-w/2-5,0,6,f.color);glint(w/2+5,-4,4,f.color)}
  }
  c.restore()
 }
}
function showRoute(path,t,warn=false){
 if(!path||path.length<2)return;
 const pts=path.map(xy),col=warn?'#ff8098':config.glow;
 c.save();line(pts,'#142c4fcc',10);c.setLineDash([3,8]);c.lineDashOffset=-t/48;line(pts,col,4);c.setLineDash([]);
 pts.slice(1).forEach(([x,y],i)=>{
   if(i===pts.length-2){ring(x,y,20+2*Math.sin(t/150),col,2.5);glow(x,y,33,col,.2)}
   else oval(x,y,4,4,col);
 });c.restore();
}
function draw(now){
 const t=lite?0:now,a=action,kind=a?.kind;
 const progress=a?clamp((now-a.start)/a.ms):0,u=lite&&a?1:progress;
 const bend=Math.sin(pi*u);
 const hit=kind==='hurt'||kind==='guard';
 c.save();
 atmosphere(t);
 if(!lite&&fieldFlash>now){
   const power=(fieldFlash-now)/190;
   c.translate(Math.sin(now*.142)*3*power,Math.cos(now*.11)*2*power);
 }
 if(pointer&&!lite&&s.mode==='play')glow(...pointer,57,'#7eafff',.12);
 crumbs=crumbs.filter(q=>now-q.start<330);
 for(const q of crumbs)glow(...q.xy,36,'#64fcff',.48*(1-(now-q.start)/330));
 const path=drag?.trace?.length>1?drag.trace:drag?.suggest||(!busy&&pointer&&drag==null?previewPath:null);
 if(path?.length>1)showRoute(path,t,drag?.bad);
 if(!path&&steps.length){
   const route=[headPos()];
   for(const d of steps)route.push(add(route.at(-1),dirs[d]));
   showRoute(route,t)
 }
 for(const p of s.food){
   const [x,y]=xy(p);
   const target=p[2]===s.body[0]&&dist(p,headPos())===1;
   if(target){
    glow(x,y,37,config.glow,.66);
    const pulse=Math.sin(t/190),r=20+pulse;
    c.beginPath();c.roundRect(x-r,y-r,2*r,2*r,12);c.strokeStyle='#e6ff8d';c.lineWidth=2.4;c.stroke();
    glint(x-15,y-17,4.4+1.22*pulse,'#fffee7');
   }
   const born=births.find(b=>b.p===p);
   const k=born&&!lite?ease((now-born.time)/200):1;
   jelly(x,y+(lite?0:Math.sin(t*.003+x+y)*1.4),p[2],false,k*(target?.97:1));
 }
 births=births.filter(b=>now-b.time<210);
 for(const p of s.spikes)hazard(...xy(p),t,dist(headPos(),p)===1);
 const centers=s.trail.map((p,i)=>{
   let coord=p;
   if(kind==='move'&&a.from[i]){
     const delay=i?Math.min(.28,.038*i):0;
     const n=clamp((u-delay)/(1-delay));
     coord=between(a.from[i],p,n*n*(3-2*n));
   }
   if(kind==='fuse'&&i>=2)coord=between(p,s.trail[i-1],ease(u));
   return xy(coord)
 });
 if(hit){centers[0][0]+=a.dir[0]*bend*14;centers[0][1]+=a.dir[1]*bend*14}
 if(kind==='release'&&a.id===1||kind==='magnet'){
  const [x,y]=centers[0],r=kind==='release'?72:100-82*ease(u);
  glow(x,y,r,'#76eefa',.38);c.save();c.setLineDash([5,7]);c.lineDashOffset=t/29;ring(x,y,r,'#8bfefa',2);c.restore();
 }
 const shrink=i=>kind==='fall'?1-ease((u*1.4-(1-i/centers.length)*.86)/.52):1;
 if(centers.length>1){
   if(kind!=='fall'){
    line(centers,'#08303a',39);line(centers,'#98f3a1',36);line(centers,'#e6ffad',29);
   }
   for(let i=centers.length-1;i>0;i--){
    let k=shrink(i),b=1;
    if(kind==='move'&&a.bite&&i===1)k*=ease((u-.18)/.82);
    if(kind==='fuse'&&i===2)k*=1-.62*u;
    if(kind==='fuse'&&i===1)b=1+.13*bend;
    if(kind==='pop'&&i===1){k*=1+.22*bend;b=1-.14*Math.sin(2*pi*u)}
    if(kind==='move'&&!a.bite)b=1+.04*Math.sin(Math.PI*2*u-i*.43)*bend;
    if(kind==='celebrate')k*=1+.12*Math.sin(u*pi*7-i*.6);
    if(k>.02)jelly(...centers[i],s.body[i-1],true,k,b)
   }
 }
 const [x,y]=centers[0];
 if(kind==='move'&&a.bite)jelly(...between(xy(a.to),centers[0],u),a.bite,false,1-ease(u*.96));
 if(kind==='magnet'){
   const segments=a.path.length-1,r=u*segments;
   const onPath=z=>between(xy(a.path[Math.min(segments-1,Math.floor(z))]),xy(a.path[Math.min(segments,Math.floor(z)+1)]),z===segments?1:z%1);
   for(let i=7;i>0;i--)glow(...onPath(Math.max(0,r-.038*i)),16-i,'#66ffff',.56);
   jelly(...onPath(r),a.n,false,1-.63*u);
 }
 const bite=kind==='move'&&a.bite||kind==='magnet'?Math.sin(pi*u):0;
 if(shrink(0)>.02){
  c.save();c.translate(x,y);c.scale(shrink(0),shrink(0));c.translate(-x,-y);
  face(x,y,t,bite,lite?0:kind==='move'?.08*Math.sin(2*pi*u):kind==='pop'?.08*bend:0,hit||kind==='fall',kind==='pop'||t<eyesUntil&&!lite);
  c.restore();
 }
 if((s.shield||kind==='guard')&&kind!=='fall'){
  c.save();const radius=31+Math.sin(t/212);
  oval(x,y,radius,radius,'#5ef6ff17');ring(x,y,radius,'#68e6ff',2.6);ring(x,y,radius-2,'#ddffffaa',1.4);
  c.translate(x,y);c.rotate(t/920);glint(0,-radius,5.3,'#f3ffff');glint(0,radius,3.2,'#89ffff');c.restore()
 }
 if(kind==='release'&&a.id===0){
   c.save();c.translate(x,y);c.rotate(.5*u);c.globalAlpha=.77*bend;
   for(let i=0;i<9;i++){c.rotate(2*pi/9);glint(0,-35-31*ease(u),8,'#ffab54')}c.restore()
 }
 if(kind==='celebrate'||kind==='level'){
   c.save();c.translate(x,y);c.rotate(u*.45);c.globalAlpha=bend*.24;
   for(let i=0;i<13;i++){c.rotate(2*pi/13);c.beginPath();c.moveTo(0,-32);c.lineTo(-25,-180);c.lineTo(25,-180);fill('#fef999')}c.restore();
 }
 if(hit){
   c.save();c.globalAlpha=.62*bend;c.strokeStyle=kind==='hurt'?'#ff466c':'#7cecff';c.lineWidth=8;c.strokeRect(0,0,W,H);c.restore()
 }
 renderFX(now);
 c.restore();
}
let last=0;
function loop(stamp){
 if(!root.isConnected)return;
 requestAnimationFrame(loop);
 if(document.hidden||!visible||s.mode!=='play'&&!action){last=stamp;return}
 clock+=Math.min(55,Math.max(0,stamp-last));last=stamp;
 if(!action&&clock-lastDraw<(lite?150:34)&&!drag&&!fx.length)return;
 lastDraw=clock;draw(clock);
 if(action&&clock-action.start>=action.ms){
  const done=action.resolve;action=null;done();
 }
}

let previewPath=null,queuedDir=null,held=null,hoverTip='',runTitle='';
let topScore=0,canSave=true,lastSound=true,lastMusic=false;
function hud(){
 const guide=$('.tip');
 const skills=s.skills.includes(2)?(s.shield?'Shield ready':'Shield '+s.recharge+'/6'):'';
 guide.textContent=pauseNext?'Pausing after this move…':hoverTip||s.tip||skills||'Drag a path from the head';
 const n=s.body[0],tile=$('.lookfor b');tile.textContent=n;
 tile.style.background=(palette[n]||palette[2048])[0];
 tile.style.fontSize=n>999?'3.2cqw':'';
}
function dataset(){
 Object.assign(root.dataset,{phase:busy?'move':s.mode,head:headPos().join(','),length:s.body.length,thorns:s.spikes.length,score:s.score,peak:s.peak,xp:s.xp,level:s.lvl,shield:s.shield,motion:lite?'low':'full',music:music?'on':'off',sound:sound?'on':'off'});
}
function refresh(){
 const v=$('#js-score'),best=$('#js-best'),old=Number(v.textContent);
 v.textContent=s.score;best.textContent=s.peak;
 if(day){
   const goalLabel=$('.mark small');
   goalLabel.textContent=target===null?'Best '+Math.max(topScore,s.score):(s.score>target?'Beat ':'To beat ')+target;
   goalLabel.classList.toggle('ahead',target!==null&&s.score>target);
 }
 v.style.fontSize=s.score>9999?'4cqw':'';
 if(old<s.score)anim(v,[{scale:1.34,color:'#fff47a'},{scale:1}],265);
 $('#js-lvl').innerHTML=star+'Lv. '+s.lvl;
 $('.track').innerHTML=Array.from({length:6},(_,i)=>'<i class="'+(i<s.xp?'on':'')+'"></i>').join('');
 $('.xp span').textContent=Math.min(6,s.xp)+' / 6';
 $('.powers').innerHTML=s.skills.map(i=>abilities[i][3]).join('');
 $('.powers').hidden=!s.skills.length;
 $('.powers').setAttribute('aria-label',s.skills.map(i=>abilities[i][0]).join(', '));
 const on=sound||music;
 $('.audio').setAttribute('aria-pressed',String(on));
 $('.audio').setAttribute('aria-label',on?'Mute':'Turn on sound');
 $('.audio').innerHTML=art('<path d="M3 9H7L12 5V19L7 15H3Z" fill="currentColor"/><path stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" d="'+(on?'M16 8Q20 12 16 16M19 5Q26 12 19 19':'M16 9 22 15M22 9 16 15')+'"/>','0 0 24 24');
 const blocked=s.mode!=='play';
 $('.pause').disabled=blocked;$('.audio').disabled=blocked;
 [...steer.children].forEach((btn,i)=>{
    btn.disabled=blocked||(!busy&&reverse(i));
    btn.classList.toggle('danger',!blocked&&!reverse(i)&&noGo(moveTo(i)));
    btn.classList.toggle('swipe',!blocked&&s.food.some(f=>same(f,moveTo(i))&&f[2]===s.body[0]));
 });
 hud();dataset();lastDraw=-500;
}
const classicKey='tappzo:2048-snake:v1',prefsKey='tappzo:2048-snake:prefs';
const saveKey=day?'tappzo:2048-snake:daily:'+day:classicKey;
const round=(action,level=s.lvl)=>document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{action,level}}));
function checkpoint(){
 topScore=Math.max(s.score,topScore);
 const game=['won','lost'].includes(s.mode)?null:s;
 try {localStorage.setItem(saveKey,JSON.stringify({game,sound,music,lite,topScore}))}
 catch {canSave=false}
}
function savePreferences(){
 try {localStorage.setItem(prefsKey,JSON.stringify({sound,music,lite}))}catch{canSave=false}
}
function readSave(key){
 try {return JSON.parse(localStorage.getItem(key))}catch(error){
  if(!(error instanceof SyntaxError))canSave=false;
  return null
 }
}
function restore(){
 const data=readSave(saveKey);
 const prefs=readSave(prefsKey)??(day?readSave(classicKey):data);
 if(Number.isSafeInteger(data?.topScore)&&data.topScore>=0)topScore=data.topScore;
 if(typeof prefs?.sound==='boolean')sound=prefs.sound;
 if(typeof prefs?.music==='boolean')music=prefs.music;
 if(typeof prefs?.lite==='boolean')lite=prefs.lite;
 if(validRun(data?.game,day)){
   s=data.game;
   if(s.mode==='pause')s.mode='play';
   if(s.turn&&s.mode==='play')s.tip='Resumed · Match '+s.body[0];
 }
 audio.set(sound,music);
 if(day)checkpoint();
 modal();
}
document.addEventListener('tappzo:launch',()=>round(s.turn?'continue':'start'),{once:true});
function spawn(){
 const p=spawnFood(s,steps);
 if(!p)return false;
 births.push({p,time:clock});return true;
}
function recharge(){
 if(s.skills.includes(2)&&!s.shield&&++s.recharge>=6){
    s.shield=1;s.recharge=0;wave(headPos(),'#9deeff',41);tone('shield')
 }
}
function explode(rad){
 const removed=s.spikes.filter(p=>near(p,headPos())<=rad);
 s.spikes=s.spikes.filter(p=>!removed.includes(p));
 wave(headPos(),'#ffb550',rad*60+19,365);
 if(!removed.length)return 0;
 tone('blast');fieldFlash=clock+165;
 for(const p of removed){burst(p,'#ff8e60',22,1.28);wave(p,'#ffe766',29,350)}
 return removed.length
}
async function resolveChain(pulled=false){
 let count=0;
 while(s.body.length>1&&s.body[0]===s.body[1]){
   const v=s.body[0]*2;
   if(!pulled||count)await run(143,{kind:'fuse'});
   s.body.splice(0,2,v);if(!pulled||count)s.trail.pop();
   s.score+=v;s.peak=Math.max(s.peak,v);s.xp++;count++;
   recharge();
   if(s.skills.includes(0))explode(1);
   const color=(palette[v]||palette[2048])[0];
   burst(s.trail[1],color,12+count*3,1+count*.12);
   wave(s.trail[1],color,35+count*11);fly(s.trail[1],count>1?count+'x  +'+v:'+'+v,count>1?'#fff287':color,count);
   s.tip=v/2+' + '+v/2+'  →  '+v;
   tone('merge',count);
   refresh();
   if(count>1){eyesUntil=clock+190;fieldFlash=clock+62+18*count}
   anim($('.track .on:last-of-type')||$('.track'),[{filter:'brightness(2)'},{filter:'brightness(1)'}],270);
   await run(s.turn<=1?210:157,{kind:'pop'});
   if(s.peak>=2048)break;
 }
 if(count>0){
   s.maxChain=Math.max(count,s.maxChain);s.tip=(count>1?count+'x combo!':pulled?'Magnet':'Merged')+' · Match '+s.body[0];
   runTitle=count>1?count+'x combo · Peak '+s.peak:'Energy full';
   if(count>1)await run(135);
 }
 return count;
}
async function magnet(){
 const h=headPos();
 const candidates=s.food.filter(p=>p[2]===s.body[0]&&dist(h,p)<=2).sort((a,b)=>dist(h,a)-dist(h,b));
 for(const p of candidates){
   const route=openPath(s,p);
   if(!route||route.length>3)continue;
   const path=route.reverse();s.food.splice(s.food.indexOf(p),1);tone('magnet');s.tip='Match Magnet · Pull '+p[2];hud();
   await run(315,{kind:'magnet',path,n:p[2]});
   s.body.unshift(p[2]);await resolveChain(true);
   return;
 }
}
function stopInput(){
 steps=[];drag=null;pointer=null;queuedDir=null;previewPath=null;hoverTip='';endHold();
}
async function lose(message){
 s.tip=message;stopInput();tone('hurt');hud();
 burst(headPos(),'#ff799a',19);wave(headPos(),'#ff628e');
 await run(160);
 if(!lite)for(let i=1;i<s.trail.length;i++){
   const [x,y]=xy(s.trail[i]);
   for(let k=0;k<5;k++)fx.push({type:'spark',x,y,color:palette[s.body[i-1]][0],vx:Math.random()*170-85,vy:-Math.random()*120,r:k+2,start:clock+(1-i/s.trail.length)*346,ms:450})
 }
 await run(585,{kind:'fall'});
 s.mode='lost';round('over');busy=false;pauseNext=false;refresh();modal();checkpoint()
}
async function settle(){
 while(s.food.length<14&&spawn()){}
 if(s.peak>=2048){
  stopInput();tone('win');
  for(let i=0;i<6;i++){burst([1+i*1.24,i%2?8:3],palette[2**(i+1)][0],19,1.8)}
  await run(840,{kind:'celebrate'});s.mode='won';round('win');
 }else if(s.xp>=6){
  stopInput();tone('level');s.tip='Energy full · Choose a power';hud();
  burst(headPos(),'#ffea71',33,1.8);wave(headPos(),'#e5ff8a',110);
  await run(352,{kind:'level'});round('level');s.lvl++;s.xp-=6;s.mode='pick';
 }else if(pauseNext){s.mode='pause';round('pause');stopInput();tone('pause');audio.suspend(true)}
 else if(!dirs.some((_,i)=>!noGo(moveTo(i))||s.shield&&has(s.spikes,moveTo(i)))){
  await lose('No moves left');return
 }
 busy=false;pauseNext=false;refresh();modal();checkpoint();
 if(s.mode!=='play')return;
 if(queuedDir!==null){const next=queuedDir;queuedDir=null;steps=[];if(!reverse(next))move(next)}
 else if(steps.length){
  const next=steps.shift();
  if(noGo(moveTo(next))){steps=[];s.tip='Path blocked. Try again.';hud()}
  else move(next);
 }
}
async function move(i){
 if(s.mode!=='play'||pauseNext)return;
 if(busy){queuedDir=i;steps=[];return}
 if(reverse(i)){s.tip='Turn instead of reversing';hud();return}
 drag=null;pointer=null;previewPath=null;hoverTip='';
 const p=moveTo(i),food=s.food.find(t=>same(t,p)),thorn=s.spikes.find(t=>same(t,p));
 busy=true;runTitle='';s.look=i;refresh();
 if(noGo(p)){
   stopInput();
   fieldFlash=clock+175;
   if(s.shield){
    tone('shield');s.shield=0;s.recharge=0;
    if(thorn)s.spikes.splice(s.spikes.indexOf(thorn),1);
    wave(headPos(),'#8dfaff',75);burst(headPos(),'#baf8ff',24,1.4);
    fly(headPos(),'Blocked','#a8f9ff');s.tip='Shield spent · 6 to recharge';hud();
    await run(355,{kind:'guard',dir:dirs[i]});stopInput();await settle()
   }else{
    await run(210,{kind:'hurt',dir:dirs[i]});
    await lose(thorn?'Hit a spike':wall(p)?'Hit the edge':'Hit your tail')
   }
   return
 }
 const from=s.trail.slice();
 splash(headPos());s.trail.unshift(p);s.turn++;round('move');
 if(food){s.food.splice(s.food.indexOf(food),1);s.body.unshift(food[2]);tone('bite')}
 else{s.trail.pop();tone('move')}
 s.tip='';hud();
 const start=food?[from[0],from[0],...from.slice(1)]:from;
 await run(food?197:158,{kind:'move',from:start,to:p,bite:food?.[2]});
 if(food){
  burst(p,palette[food[2]][0],7,.68);
  if(!await resolveChain())s.tip='Ate '+food[2]+' · Match it to merge';
 }
 if(s.skills.includes(1)&&s.peak<2048)await magnet();
 await settle()
}

const bonuses=abilities.concat([['Sugar Rush','#ffdb77','Add 128 points to your score.',star],['Shield Refill','#a9d9ff','Block your next crash.',abilities[2][3]],['Pulse','#ffbf85','Clear spikes within three cells of your head.',abilities[0][3]],['Color Shift','#7bffbc','Change a nearby jelly to match your neck.',head]]);
function options(){
 const items=[0,1,2].filter(id=>!s.skills.includes(id));
 const pool=[3,4,5,6].filter(i=>!(i===4&&s.shield)&&!(i===5&&!s.spikes.some(p=>near(p,headPos())<=3)));
 for(let i=0;i<pool.length;i++)items.push(pool[(i+s.lvl)%pool.length]);
 while(items.length<3)items.push(7);
 return items.slice(0,3);
}
bonuses.push(['Energy Boost','#ffd795','Add two energy segments.',star]);
async function choose(id,btn){
 if(s.mode!=='pick'||busy)return;
 busy=true;stopInput();dataset();
 for(const b of dialog.querySelectorAll('button'))b.disabled=true;
 tone('select');anim(btn,[{scale:1},{scale:1.04,filter:'brightness(1.5)'},{scale:1}],180);
 await run(144);
 s.mode='play';modal();runTitle='';s.tip=bonuses[id][0]+' · Ready';
 if(id<3)s.skills.push(id);
 if(id===2||id===4){s.shield=1;s.recharge=0;tone('shield')}
 if(id===3)s.score+=128;
 if(id===5)explode(3);
 if(id===6){
   const target=s.food.filter(p=>p[2]!==s.body[0]).sort((a,b)=>dist(a,headPos())-dist(b,headPos()))[0];
   if(target){target[2]=s.body[0];pulseFood(target)}else{s.score+=128;s.tip='All matched · +128'}
 }
 if(id===7)s.xp+=2;
 refresh();wave(headPos(),bonuses[id][1],58);burst(headPos(),bonuses[id][1],16);
 await run(285,{kind:'release',id});
 if(id===1)await magnet();
 if(!day&&s.turn===1&&s.food.some(f=>same(f,[6,4])&&f[2]===32)&&id<3)s.tip=['Go right to blast 2 spikes','Magnet merged a 64!','Bubble ready · 1 safe crash'][id];
 await settle()
}
function pulseFood(target){wave(target,'#83ffce');burst(target,'#82ffcf')}
function restart(){
 stopInput();busy=false;pauseNext=false;fx=[];s=fresh();round('start');runTitle='';births=[];crumbs=[];audio.suspend(false);tone('resume');
 modal();refresh();checkpoint();draw(clock)
}
function pause(){
 if(s.mode==='pause'){
    s.mode='play';round('resume');audio.suspend(false);tone('resume');refresh();modal();checkpoint();return
 }
 if(s.mode!=='play')return;
 stopInput();
 if(busy){pauseNext=true;hud();return}
 s.mode='pause';round('pause');tone('pause');audio.suspend(true);refresh();modal();checkpoint()
}
function button(label,cmd,fn,cls='action',parent=dialog){
 const b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML=label;b.dataset.cmd=cmd;
 b.onclick=()=>{audio.unlock();fn(b)};parent.append(b);return b
}
function shareResult(){
 const invite=new CustomEvent('tappzo:snake-share',{cancelable:true,detail:{score:s.score,peak:s.peak}});
 if(!document.dispatchEvent(invite))return;
 // Direct play without the site's share handler.
 const url=new URL('/games/2048-snake/',location.origin);
 if(day)url.search='?daily='+day+'&via=friend&score='+s.score;
 const input=document.createElement('input');
 input.readOnly=true;input.value=url.href;input.setAttribute('aria-label','Copy game link');
 $('#inviteStatus').replaceChildren('Copy this link ',input);input.select();
}
function backToResult(){
 modal();$('[data-cmd=card]').focus({preventScroll:true})
}
function showCard(){
 const {score,peak,maxChain,turn}=s;
 const card=drawScoreCard({day,score,peak,maxChain,turn,won:s.mode==='won',best:Math.max(topScore,score)});
 card.setAttribute('role','img');
 card.setAttribute('aria-label','2048 Snake '+(day||'Classic')+' · Score '+score+' · Peak '+peak+' · Combo '+maxChain+' · Moves '+turn);
 dialog.classList.add('preview');
 dialog.innerHTML='<div class="card-controls"><h2 id="js-dialog-title">Score card</h2></div>';
 dialog.prepend(card);
 const controls=$('.card-controls');
 const download=button('Save PNG','download',()=>{
   const link=document.createElement('a');
   link.download='2048-snake-'+(day||'classic')+'-'+score+'.png';
   link.href=card.toDataURL('image/png');
   link.click();
   document.dispatchEvent(new Event('tappzo:snake-card'));
 },'action main',controls);
 button('Back','back',backToResult,'action',controls);
 download.focus({preventScroll:true});
 anim(card,[{scale:.9,rotate:'-4deg',opacity:.3},{scale:1,rotate:'0deg',opacity:1}],230)
}
function resultControls(){
 const result=document.createElement('div');result.className='summary';
 result.innerHTML=head+'<div><b>Peak '+s.peak+' · '+s.maxChain+'× combo</b><small>'+s.turn+' moves · Best '+Math.max(topScore,s.score)+'</small></div>';
 dialog.append(result);
 if(target!==null){
   const delta=s.score-target;
   const compare=document.createElement('div');compare.className='compare';
   compare.textContent=delta>0?'You beat '+target+' by '+delta+'!':delta===0?'Tied at '+target+'!':(-delta+1)+' more to beat '+target;
   dialog.append(compare);
 }
 const row=document.createElement('div');row.className='result-actions';dialog.append(row);
 button(day?'Challenge a friend':'Share score','share',shareResult,'action invite',row);
 button('Score card','card',showCard,'action',row);
 const note=document.createElement('div');note.id='inviteStatus';note.setAttribute('role','status');dialog.append(note);
}
function modal(){
 const play=s.mode==='play';
 dialog.classList.remove('preview');
 veil.hidden=play;
 for(const el of [$('.cap'),field,$('.detail'),steer])el.inert=!play;
 if(play){dialog.replaceChildren();return}
 const pick=s.mode==='pick',paused=s.mode==='pause',won=s.mode==='won';
 const title=pick?'Pick a power':paused?'Paused':won?'You made 2048!':'Run over';
 const sub=pick?(runTitle||'Energy full'):paused?'Make a 2048 block to win.':(won?'You win':s.tip)+' · Score '+s.score;
 const label=day?'DAILY · '+dayLabel:'LEVEL '+s.lvl;
 dialog.innerHTML='<div class="tag">'+star+' '+label+' '+star+'</div><h2 id="js-dialog-title">'+title+'</h2><div class="subtitle"></div>';
 dialog.querySelector('.subtitle').textContent=sub;
 if(pick){
   options().forEach((id,index)=>{
     const [name,color,info,icon]=bonuses[id];
     const btn=button(icon+'<span><b>'+name+'</b><small>'+info+'</small></span><em>'+(index+1)+'</em>','choose',b=>choose(id,b),'option');
     btn.style.setProperty('--tone',color);btn.style.setProperty('--delay',(.26+.13*index)+'s');
     anim(btn,[{translate:'0 14px',opacity:0},{translate:'0 0',opacity:1}],240,{delay:60+index*62,fill:'backwards'})
   });
 }else{
   if(paused){
     const info=document.createElement('div');info.className='rules';
     info.innerHTML='<div><b>Move</b> Swipe one step, drag a path from the head or tap a jelly to reach it.</div><div><b>Merge</b> Match the first block behind your head. Six merges earn a power.</div><div><b>Survive</b> Avoid spikes, edges and your tail. Red arrows warn of crashes.</div>';
     if(s.skills.length)info.innerHTML+='<div><b>Powers</b> '+s.skills.map(i=>bonuses[i][0]+(i===2&&!s.shield?' '+s.recharge+'/6':'')).join(', ')+'</div>';
     if(!canSave)info.innerHTML+='<div>Saving is unavailable in this browser.</div>';dialog.append(info);
     const row=document.createElement('div');row.className='choices';dialog.append(row);
     const setting=(label,key,read,change)=>{
       const btn=button(label,key,()=>{change();audio.set(sound,music);savePreferences();btn.setAttribute('aria-pressed',String(read()));refresh();checkpoint()},'setting',row);
       btn.setAttribute('aria-pressed',String(read()))
     };
     setting('Sound','sound',()=>sound,()=>sound=!sound);
     setting('Music','music',()=>music,()=>music=!music);
     setting('Motion','motion',()=>!lite,()=>lite=!lite);
     button('Resume','resume',pause,'action main');
   }else resultControls();
   button(day?'Retry this board':'New run','reset',restart,paused?'action':'action main');
   if(!paused)window.tappzoEmbedReturn?.(dialog);
 }
 anim(dialog,[{opacity:0,scale:.91,translate:'0 8px'},{opacity:1,scale:1,translate:'0 0'}],192);
 if(root.contains(document.activeElement))dialog.querySelector('button')?.focus({preventScroll:true});
}
function endHold(){
 if(held){clearTimeout(held.timer);held.el.classList.remove('held');held=null}
}
function press(i){
 if(!busy&&reverse(i)){s.tip='Turn instead of reversing';hud();return}
 steps=[];move(i)
}
function beginHold(i,el){
 endHold();press(i);
 if(s.mode!=='play')return;
 held={el,timer:0};
 el.classList.add('held');
 const repeat=()=>{
   if(!held||held.el!==el||s.mode!=='play')return;
   if(noGo(moveTo(i))||reverse(i)){endHold();return}
   if(!busy)press(i);
   if(held)held.timer=setTimeout(repeat,busy?50:128);
 };
 held.timer=setTimeout(repeat,360)
}
for(let i=0;i<4;i++){
 const b=document.createElement('button');
 b.type='button';b.setAttribute('aria-label',['Left','Up','Down','Right'][i]);
 b.innerHTML=art('<g transform="rotate('+[180,270,90,0][i]+' 12 12)"><path d="M3 12H21M13 4 21 12 13 20" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.6"/></g>','0 0 24 24');
 b.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;b.setPointerCapture(e.pointerId);beginHold(i,b)};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=endHold;
 b.onclick=e=>{if(e.detail===0)press(i)};
 steer.append(b)
}
$('.pause').onclick=pause;
$('.audio').onclick=()=>{
 if(sound||music){lastSound=sound;lastMusic=music;sound=false;music=false}
 else{sound=lastSound||!lastMusic;music=lastMusic}
 audio.set(sound,music);savePreferences();tone('select');refresh();if(!busy)checkpoint()
};
const routeTo=goal=>openPath(s,goal);
function getPoint(e){
 const b=board.getBoundingClientRect();
 const x=(e.clientX-b.left)/b.width*W,y=(e.clientY-b.top)/b.height*H;
 return {x,y,p:[Math.floor(x/C),Math.floor(y/C)]};
}
function showHint(path){
 if(!path?.length){hoverTip='';hud();return}
 const target=path.at(-1),n=s.food.find(f=>same(f,target))?.[2];
 let v=n,k=0;
 while(v&&s.body[k]===v){v*=2;k++}
 hoverTip=(path.length-1)+(path.length===2?' step':' steps')+(k?' · '+k+'x to '+v:n?' · Eat '+n:' · Release to move');hud()
}
function follow(path){
 if(!path||path.length<2||busy)return;
 const input=path.slice(1).map((p,i)=>dirs.findIndex(d=>same(p,add(path[i],d))));
 if(input.includes(-1))return;
 steps=input;move(steps.shift())
}
board.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||s.mode!=='play'||pauseNext)return;
 const {p,x,y}=getPoint(e);board.setPointerCapture(e.pointerId);
 pointer=[x,y];previewPath=null;
 const trace=same(p,headPos())&&!busy?[p]:null;
 drag={x,y,p,trace,suggest:!busy&&!trace?routeTo(p):null,id:e.pointerId};
 if(drag.suggest)showHint(drag.suggest)
};
board.onpointermove=e=>{
 if(s.mode!=='play'||busy)return;
 const {x,y,p}=getPoint(e);pointer=[x,y];
 if(!drag){
   if(e.pointerType!=='mouse')return;
   previewPath=has(s.food,p)?routeTo(p):null;showHint(previewPath);return
 }
 if(!drag.trace||wall(p))return;
 const path=drag.trace;
 let last=path.at(-1);
 if(same(last,p))return;
 if(path.length>1&&same(p,path.at(-2))){path.pop();drag.rewound=true;showHint(path.length>1?path:null);return}
 const dx=p[0]-last[0],dy=p[1]-last[1];
 if(dx&&dy)return;
 let count=dist(p,last);
 while(count-->0&&path.length<16){
   const next=add(last,[Math.sign(dx),Math.sign(dy)]);
   if(noGo(next)||has(path,next)){drag.bad=true;break}
   drag.bad=false;path.push(next);last=next
 }
 if(path.length>1)showHint(path);
 if(drag.bad){hoverTip='Blocked ahead';hud()}
};
function clearHover(){pointer=null;hoverTip='';previewPath=null;hud()}
board.onpointerleave=()=>{if(!drag)clearHover()};
board.onpointercancel=board.onlostpointercapture=e=>{
 if(drag?.id===e.pointerId){drag=null;clearHover()}
};
board.onpointerup=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const g=drag,{x,y,p}=getPoint(e);drag=null;clearHover();
 const dx=x-g.x,dy=y-g.y;
 if(g.trace?.length>1){follow(g.trace);return}
 if(g.rewound)return;
 if(Math.max(Math.abs(dx),Math.abs(dy))>14){press(Math.abs(dx)>Math.abs(dy)?(dx>0?3:0):(dy>0?2:1));return}
 const i=dirs.findIndex((_,i)=>same(moveTo(i),p));
 if(i>=0){press(i);return}
 if(!busy&&same(p,headPos())){
   eyesUntil=clock+420;tone('bite');burst(headPos(),config.glow,8);wave(headPos(),config.glow,43);s.tip='Drag a path from here!';hud();return
 }
 if(!busy&&has(s.food,p)){
   const path=routeTo(p);
   if(path)follow(path);
   else{s.tip='No open path to that jelly';hud();wave(p,'#fd8da3',24)}
 }
};
root.addEventListener('pointerdown',()=>audio.unlock(),true);
const keys=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'];
window.addEventListener('keydown',e=>{
 if(!visible||e.ctrlKey||e.metaKey||e.altKey)return;
 const i=keys.indexOf(e.key);
 if(i>=0&&s.mode==='play'){
   e.preventDefault();if(e.repeat)return;
   audio.unlock();beginHold(i,steer.children[i])
 }else if(e.key==='Escape'&&!e.repeat){e.preventDefault();audio.unlock();if(dialog.classList.contains('preview'))backToResult();else pause()}
 else if(s.mode==='pick'&&['1','2','3'].includes(e.key)&&!e.repeat){dialog.querySelectorAll('.option')[Number(e.key)-1]?.click()}
});
window.addEventListener('keyup',e=>{if(keys.includes(e.key))endHold()});
window.addEventListener('blur',stopInput);
const observer=new IntersectionObserver(([e])=>{
 visible=e.isIntersecting;audio.suspend(!visible||s.mode==='pause');
 if(!visible)stopInput();
});
observer.observe(root);
new ResizeObserver(resize).observe(board);
resize();restore();refresh();draw(0);requestAnimationFrame(loop);
