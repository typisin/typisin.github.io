import { $, view, emit, action, best, share } from '../_studio/ui.js';
const zh = /^zh\b/i.test(navigator.language);
const t = (en, cn) => zh ? cn : en;
const title = t('Brow Studio','眉形工作室');
document.documentElement.lang = zh ? 'zh-Hans' : 'en';
document.title = title;
document.querySelector('main').setAttribute('aria-label', title);
const shapeNames = ['柔弧眉','高挑眉','一字眉','羽毛眉'];
const shape = () => zh ? shapeNames[index] : looks[index][0];
const hints = {
  pluck: t('Drag over stray hairs outside the dotted line.', '沿虚线外侧轻轻拖动，拔掉杂毛。'),
  fill: t('Brush inside the dotted line to fill gaps.', '在虚线内轻轻涂抹，补齐眉毛缺口。')
};
const looks=[
  ['Soft arch','#efb08c','#ad5861','#5a3025','#72864e'],
  ['High peak','#995546','#6d3244','#271829','#845333'],
  ['Straight silk','#ffd2af','#cb6f76','#7b4036','#58879d'],
  ['Feather arc','#bc7555','#843943','#352025','#463747']
];
let index=0, hairs, history, tool, guide, ctx, drag, cursor;
const span=218, colors=['#351a27','#643026','#a55338'];
const swatches=zh ? ['深咖色','栗棕色','红铜色'] : ['Espresso','Chestnut','Copper'];
let started=false;
let dye=0,wanted;
function center(t){
  return [108-42*Math.sin(t*2.95),101-65*(t<.65?t/.65:(1-t)/.35),92-12*t,105-53*Math.sin(Math.PI*t)][index]+14*t;
}
function width(t){return [17,13,16,21][index]*(1-.67*t*t)}
function make(){
  hairs=[];
  for(const side of [-1,1])for(let i=0;i<54;i++){
    const u=i/53, y=center(u), w=width(u);
    for(let j=-6;j<=6;j++){
      const dy=j*4.3+(Math.random()-.5)*2;
      const target=Math.abs(dy)<w;
      hairs.push({x:360+side*(56+span*u+Math.random()*2),y:y+dy,u,side,target,
        on:target?Math.random()>.04:Math.random()<.38});
    }
  }
}
function stroke(path,color,line=1,fill=false){
  const p=new Path2D(path);
  ctx.lineWidth=line;ctx.strokeStyle=ctx.fillStyle=color;
  fill?ctx.fill(p):ctx.stroke(p);
}
function circle(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function draw(){
  const [,base,rose,ink,iris]=looks[index];
  const wash=ctx.createRadialGradient(362,110,8,360,115,382);
  wash.addColorStop(0,base);wash.addColorStop(.74,base);wash.addColorStop(1,rose);
  ctx.fillStyle=wash;ctx.fillRect(0,0,720,290);
  ctx.lineCap='round';
  for(const s of [-1,1]){
    ctx.save();
    ctx.translate(360,0);ctx.scale(s,1);
    const shade=ctx.createRadialGradient(184,158,12,184,158,122);
    shade.addColorStop(0,rose+'bc');shade.addColorStop(1,rose+'00');
    circle(184,158,126,shade);
    stroke('M24 117 Q51 143 35 224',rose+'6a',6);
    stroke('M79 181 Q149 102 262 154',rose+'98',5);
    const eye='M78 196 Q147 116 268 179 Q203 256 78 196Z';
    stroke(eye,'#fff4e8',1,true);
    ctx.save();ctx.clip(new Path2D(eye));
    circle(167,180,46,ink);circle(167,180,41,iris);
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24;
      stroke('M'+(167+Math.cos(a)*25)+' '+(180+Math.sin(a)*25)+' l'+Math.cos(a)*12+' '+Math.sin(a)*12,'#ffda862f',2);
    }
    circle(167,180,24,'#1a1322');circle(167-14*s,168,9,'#fff');circle(167+13*s,195,4,'#fff9');
    ctx.restore();
    stroke('M77 197 Q146 112 264 171 Q282 180 307 156 Q289 185 259 185 Q160 132 77 197Z',ink,1,true);
    stroke('M110 211 Q181 247 253 192',ink+'88',2);
    for(let i=0;i<6;i++)stroke('M'+(220+i*10)+' '+(160+i*3)+' q15 -2 19 -19',ink,3);
    for(let i=0;i<10;i++)circle(57+i*19,232+Math.sin(i*23)*18,1+i%3,rose+'90');
    ctx.restore();
  }
  const hair=colors[dye];
  for(const h of hairs)if(h.on){
    const ty=h.y+4,dx=h.side*(3+10*h.u),dy=-10+13*h.u;
    stroke('M'+(h.x-dx/2)+' '+ty+' q'+dx*.45+' -6 '+dx+' '+dy,hair+'df',3.3);
  }
  if(guide){
    for(const side of [-1,1]){
      const points=[];
      for(const edge of [-1,1])for(let i=0;i<=54;i++){
        const t=edge===-1?i/54:1-i/54;
        points.push((360+side*(56+span*t))+','+(center(t)+edge*(width(t)+2)));
      }
      const path='M'+points.join(' L')+' Z';
      stroke(path,'#233237a1',5);ctx.setLineDash([7,5]);stroke(path,'#ccfff4',3);ctx.setLineDash([]);
    }
  }
  if(cursor){
    circle(...cursor,16,'#ffffff4a');
    ctx.beginPath();ctx.arc(...cursor,16,0,Math.PI*2);ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke();
  }
}
function metrics(){
  const sides=[-1,1].map(side=>{
    const part=hairs.filter(h=>h.side===side);
    const diff=part.filter(h=>h.on!==h.target).length;
    return Math.max(0,100-Math.round(diff*100/part.filter(h=>h.target).length));
  });
  return {sides,score:Math.round((sides[0]+sides[1])*.45)+(dye===wanted?10:0)};
}
function refresh(){
  draw();
  $('fit').textContent=metrics().score+' / 100';
  $('undo').disabled=!history.length;
  $('finish').disabled=!started;
  for(const id of ['pluck','fill','guide'])$(id).setAttribute('aria-pressed',String(id==='guide'?guide:tool===id));
  swatches.forEach((_,i)=>$('d'+i).setAttribute('aria-pressed',String(i===dye)));
}
// Opening the editor or toggling a guide alone is not a round of play.
function beginEdit(){
  if(started)return;
  started=true;
  emit('start');
}
function snapshot(){
  if(history.length>=60)history.shift();
  history.push({on:hairs.map(h=>h.on),dye});
}
function brush(x,y){
  beginEdit();
  const prev=cursor||[x,y];
  const steps=Math.ceil(Math.hypot(x-prev[0],y-prev[1])/6)||1;
  for(let i=1;i<=steps;i++){
    const px=prev[0]+(x-prev[0])*i/steps,py=prev[1]+(y-prev[1])*i/steps;
    for(const hair of hairs)if((hair.x-px)**2+(hair.y-py)**2<=16**2 && (tool==='pluck'||hair.target))hair.on=tool==='fill';
  }
  cursor=[x,y];refresh();
}
function start(){
  started=false;
  tool='pluck';history=[];guide=true;cursor=drag=null;dye=0;wanted=[1,0,2,1][index];make();
  const brief = t('Client','顾客')+' '+(index+1)+' / '+looks.length;
  view(title,`<div class="kicker">${t('Match','匹配度')} <b id="fit"></b></div>
    <h2>${shape()} · ${swatches[wanted]}</h2>
    <canvas width="720" height="290" tabindex="0" aria-label="${t('Move with the arrow keys and press Space to edit the brows.', '用方向键移动，按空格键修眉。')}" aria-describedby="help"></canvas>
    <p id="help" aria-live="polite">${hints.pluck}</p>
    <div class="row tools">${action(t('Pluck','拔眉'),'pluck','alt')}${action(t('Fill','补眉'),'fill','alt')}${action(t('Guide','辅助线'),'guide','alt')}${action(t('Undo','撤销'),'undo','alt')}</div>
    <div class="row dyes">${colors.map((color,i)=>action('<i style="background:'+color+'"></i>'+swatches[i],'d'+i,'alt')).join('')}</div>
    ${action(t('Finish look','完成造型'),'finish')}`, brief);
  const canvas=document.querySelector('canvas');
  ctx=canvas.getContext('2d');
  for(const id of ['pluck','fill'])$(id).onclick=()=>{
    tool=id;$('help').textContent=hints[id];refresh();
  };
  $('guide').onclick=()=>{guide=!guide;refresh()};
  $('undo').onclick=()=>{
    const prev=history.pop();if(!prev)return;
    hairs.forEach((h,i)=>h.on=prev.on[i]);dye=prev.dye;refresh();
  };
  swatches.forEach((_,i)=>$('d'+i).onclick=()=>{if(dye!==i){beginEdit();snapshot();dye=i;refresh()}});
  function apply(e){
    const r=canvas.getBoundingClientRect();
    brush((e.clientX-r.left)*720/r.width,(e.clientY-r.top)*290/r.height);
  }
  canvas.onpointerdown=e=>{
    if(drag!==null)return;
    drag=e.pointerId;cursor=null;canvas.setPointerCapture(drag);snapshot();apply(e);
  };
  canvas.onpointermove=e=>{if(drag===e.pointerId)apply(e)};
  canvas.onlostpointercapture=e=>{if(e.pointerId===drag){cursor=drag=null;draw()}};
  canvas.onkeydown=e=>{
    if(!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown',' '].includes(e.key))return;
    e.preventDefault();
    if(!cursor)cursor=[170,90];
    if(e.key===' '){snapshot();brush(...cursor);return}
    cursor[0]=Math.max(0,Math.min(720,cursor[0]+(e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0)));
    cursor[1]=Math.max(0,Math.min(290,cursor[1]+(e.key==='ArrowDown'?8:e.key==='ArrowUp'?-8:0)));
    draw();
  };
  $('finish').onclick=()=>{
    cursor=null;guide=false;draw();
    const {sides,score}=metrics();
    emit(score>=90?'win':'complete');
    const pic=canvas.toDataURL();
    const tint = dye === wanted ? '✓' : t('missed','未匹配');
    view(title,`<h2>${shape()} · ${score}/100</h2>
      <img class="portrait" alt="${t('Your finished brow design','你完成的眉形')}" src="${pic}">
      <p>${t('Left','左眉')} ${sides[0]}% · ${t('Right','右眉')} ${sides[1]}% · ${t('Tint','眉色')} ${tint}</p>
      <small>${t('Best for this look','该眉形最高分')} · ${best('brow.'+index,score)} / 100</small>
      ${action(t('Next client →','下一位顾客 →'))}<div class="row">${action(t('Try again','再试一次'),'retry','alt')}${action(t('Share score','分享成绩'),'share','alt')}</div>`,brief);
    share(title+' · '+shape()+' · '+score+'/100');
    $('next').onclick=()=>{index=(index+1)%looks.length;start()};$('retry').onclick=start;
  };
  refresh();
}
start();
