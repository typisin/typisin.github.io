import { $, app, best, today } from '../_studio/ui.js';
import { guests, clientOfDay, roots, nearest, waxed, bridgeStroke, assess, distance, segmentDistance, tip, stroke, curve } from './salon-model.js';
import { mirror, portrait, styledCard, ready } from './salon-art.js';
import { toolIcon, sound } from './toolkit.js';

const params=new URLSearchParams(location.search);
const root=document.documentElement;
const book=$('guestBook');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const t=(en,zh)=>root.lang==='zh-Hans'?zh:en;
const labels={wax:['Wax','蜜蜡'],pluck:['Tweezers','眉夹'],trim:['Scissors','剪刀'],razor:['Razor','剃刀'],fill:['Pencil','眉笔']};
const icons={
  book:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5z M8 3v18 M3 8h3m-3 8h3 M12 8h5m-5 4h3',
  sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 5q6 7 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
  undo:'M8 5 2 11l6 6 M2 11h12q6 0 6 7',
  redo:'M16 5l6 6-6 6 M22 11H10q-6 0-6 7',
  close:'M6 6l12 12M18 6 6 18',
  eye:'M2 12q10-15 20 0-10 15-20 0zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  star:'M11 4Q10 12 3 13q7 1 8 9 1-8 8-9-7-1-8-9z M19 2v6m-3-3h6',
  mirror:'M15 14l5 6m-3-11a6.5 7 0 1 1-13 0 6.5 7 0 1 1 13 0M8 9l3-3',
  dl:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  next:'M3 12h17M14 6l6 6-6 6',
  zoom:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 7v6M7 10h6',
};
const ico=name=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
const button=(id,inner,cls='')=>`<button type="button" id="${id}" class="${cls}">${inner}</button>`;
const iconBtn=(id,name,text)=>`<button type="button" id="${id}" class="smallBtn" title="${text}" aria-label="${text}">${ico(name)}</button>`;
const on=(id,fn)=>$(id).onclick=fn;
const pressed=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
const palette=['#2c1923','#834528','#b24071','#613389','#007168'];

let seat, mode='studio', day='', original, data, history, future, started, first, result;
let view, observer, canvas, side, tool, tone, guide, showBefore, wax, action, pen;
let fx, animation, fade, statusTimer, lastSound=true, keyboard, legacy;
try{lastSound=localStorage.getItem('tappzo.brow.sound')!=='off';}catch{}
const play=kind=>{if(lastSound)sound(kind);};
const send=(action,extra={})=>document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{action,mode,level:seat+1,...extra}}));
const free=()=>mode==='studio-free';
const goal=()=>guests[seat];
const viewName=()=>day?t('Daily','每日')+' · '+day.slice(5):free()?t('Freestyle','自由造型'):t('Client ','顾客 ')+(seat+1)+' / 6';
const firstTip=()=>({x:256,y:goal().y});
const hasWork=()=>data.list!==original;
const isPlaying=()=>app.classList.contains('salon') && !result;
function trackFirst(hit) {
  if(!first)return;
  first=false;
  send('first_clean',{outcome:hit?'hit':'miss'});
}
function cleanTransient(){
  observer?.disconnect();
  clearTimeout(fade);clearTimeout(statusTimer);cancelAnimationFrame(animation);
  pen=fx=action=keyboard=null;
  showBefore=false;
}
function clean(){
  cleanTransient();
  wax=[];
}
function start(i,nextMode='studio',date=''){
  if(started)send('reset');
  clean();
  seat=i;mode=nextMode;day=date;
  if(day)root.dataset.daily=day;
  else delete root.dataset.daily;
  original=roots(seat,day);data={list:original,removed:0,snips:0,ink:0};
  history=[];future=[];started=result=false;first=true;
  guide=!free();side=0;tone=goal().tone;tool=goal().tool;
  editor();
}
function daily(){
  const date=today();
  start(clientOfDay(date),'studio-daily',date);
}
async function levels(){
  if(started)send('reset');
  started=false;clean();delete root.dataset.daily;
  app.className='';
  if(!legacy)legacy=await import('./game.js?v=6');
  else legacy.openLegacy();
}
document.addEventListener('brow:studio',()=>start(0));

function masthead(){
  return `<div class="brand"><b>${ico('star')}${t('Brow Studio','眉形工作室')}</b>
    <div>${iconBtn('audioToggle',lastSound?'sound':'mute',t('Sound','音效'))}
    ${button('studioMenu',ico('book')+t('Clients','顾客'),'smallBtn')}</div></div>`;
}
function connectMenu(){
  pressed('audioToggle',lastSound);
  on('audioToggle',()=>{
    lastSound=!lastSound;pressed('audioToggle',lastSound);
    $('audioToggle').innerHTML=ico(lastSound?'sound':'mute');
    try{localStorage.setItem('tappzo.brow.sound',lastSound?'on':'off');}catch{}
    play('grab');
  });
  on('studioMenu',()=>{
    if(action)return;
    if(started)send('pause');
    populate();book.showModal();
  });
}
book.onclose=()=>{
  if(started)send('resume');
  book.replaceChildren();
};
function populate(){
  book.innerHTML=`<div class="line"><h2 id="bookTitle">${t('Your clients','选择顾客')}</h2>
    ${iconBtn('returnSeat','close',t('Back to my work','返回造型'))}</div>
    <div class="portraits">${guests.map((g,i)=>button('guest'+i,`<canvas width="260" height="260"></canvas><b>${g.name}</b><span>${best('brow.guest.'+i)?'★ '+best('brow.guest.'+i):t(...labels[g.tool])}</span>`,'alt')).join('')}</div>
    <div class="paths">${button('freeSeat',free()?t('Salon','顾客委托'):t('Free style','自由造型'),'alt')}${button('dailySeat',t('Daily client','每日顾客'),'alt')}
    ${button('legacy',t('12 levels','12 关挑战'),'alt')}</div>
    <div class="line"><label for="studioLang">${t('Language','语言')}</label><select id="studioLang"><option value="en">English</option><option value="zh-Hans">简体中文</option></select></div>
    <small>${started||wax.length?t('Changing clients or modes replaces this look.','更换顾客或玩法将替换当前造型。'):t('Pick a client for a new appointment.','选择一位顾客，开启新的造型。')}</small>`;
  on('returnSeat',()=>book.close());
  const swap=(id,fn)=>on(id,()=>{book.close();fn();});
  guests.forEach((g,i)=>{
    const b=$('guest'+i);
    portrait(b.querySelector('canvas'),i,roots(i));
    if(i===seat)b.setAttribute('aria-current','true');
    swap(b.id,()=>start(i,free()?'studio-free':'studio'));
  });
  swap('freeSeat',()=>start(seat,free()?'studio':'studio-free'));
  swap('dailySeat',daily);swap('legacy',levels);
  $('studioLang').value=root.lang;
  $('studioLang').onchange=e=>{
    root.lang=e.target.value;
    if(result)reveal();else editor();
    populate();$('studioLang').focus();
  };
}
function editor(){
  cleanTransient();
  app.className='salon';
  app.innerHTML=`${masthead()}
    <div class="panel workstation">
      <div class="request">
        <canvas width="144" height="144"></canvas>
        <div><div class="identity"><strong>${goal().name}</strong><small>${viewName()}</small></div>
        <p>${free()?t('Surprise me. Anything goes!','今天随你发挥，给我个惊喜！'):t(...goal().ask)}</p></div>
      </div>
      <div class="glass">
        <canvas id="browCanvas" tabindex="0" aria-label="${t('Brow mirror. Arrow keys move the tool. Space applies it.','修眉镜。方向键移动工具，空格操作。')}"></canvas>
        <div id="status" role="status"></div>
        <span id="toTidy" hidden></span>
        ${button('beforeHold',ico('eye')+t('Before','原样'),'onGlass')}
      </div>
      <div class="viewBar"><div>${button('viewL',ico('zoom')+t('Left','左眉'))}${button('viewAll',t('Both','双眉'))}${button('viewR',ico('zoom')+t('Right','右眉'))}</div>
        ${button('guideToggle',t('Guide','辅助线'),'alt')}</div>
      <div class="instruction">
        <div id="cue" aria-live="polite"></div>
        <div id="waxActions" hidden>${button('cancelWax',t('Cancel','取消'),'alt')}${button('peelWax',t('Peel!','撕下！'))}</div>
        <div id="colors" hidden></div>
      </div>
      <div class="kit">${Object.entries(labels).map(([id,label])=>button('kit-'+id,toolIcon(id)+'<span>'+t(...label)+'</span>','alt')).join('')}</div>
      <div class="footerBar">
        ${iconBtn('studioUndo','undo',t('Undo','撤销'))}${iconBtn('studioRedo','redo',t('Redo','重做'))}
        ${button('showMirror',ico('mirror')+t('Show mirror','照镜子'))}
      </div>
    </div>`;
  connectMenu();portrait(app.querySelector('.request canvas'),seat,original);
  canvas=$('browCanvas');
  view=mirror(canvas);
  observer=new ResizeObserver(resize);
  observer.observe(canvas);
  for(const k of Object.keys(labels))on('kit-'+k,()=>{
    if(action)return;
    if(wax.length && k!=='wax'){notice(t('Peel or cancel the wax first','请先撕掉或取消蜜蜡'));return;}
    tool=k;pen=keyboard=null;sync();
  });
  for(const [i,k] of ['viewL','viewAll','viewR'].entries())on(k,()=>{
    if(action||wax.length)return;
    side=i-1;pen=keyboard=null;resize();sync();
  });
  on('guideToggle',()=>{guide=!guide;sync();});
  on('studioUndo',()=>undo(false));on('studioRedo',()=>undo(true));
  on('peelWax',peel);on('cancelWax',()=>{wax=[];pen=null;sync();});
  on('showMirror',finish);
  const before=$('beforeHold');
  const compare=v=>{showBefore=v;pressed('beforeHold',v);paint();};
  before.onpointerdown=e=>{before.setPointerCapture(e.pointerId);compare(true);};
  before.onlostpointercapture=before.onpointerup=before.onpointercancel=before.onblur=()=>compare(false);
  before.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();compare(true);}};
  before.onkeyup=()=>compare(false);
  $('colors').innerHTML=[goal().tone,...palette].map((c,i)=>`<button aria-label="${t(['Natural','Espresso','Copper','Berry','Violet','Teal'],['原色','深咖色','铜棕色','莓果色','紫罗兰','孔雀绿'])[i]}" style="--tone:${c}"></button>`).join('');
  Array.from($('colors').children).forEach((el,i)=>el.onclick=()=>{tone=[goal().tone,...palette][i];sync();});
  bind();
  resize();sync();
}
function resize(){
  if(isPlaying()){view.resize(side,seat);paint();}
}
function hint(){
  if(wax.length||!guide||showBefore||free()||action)return null;
  if(tool==='wax' && seat<2 && !side && !hasWork())return firstTip();
  if(tool==='fill'&&!hasWork()&&(seat===3 || seat===5)){
    const sign=(seat===5||side===1)?1:-1;
    if(sign!==side&&side)return null;
    const p=curve(seat,seat===5 ? .54 : sign<0 ? .35 : .67);
    return {x:256+sign*p.x,y:p.y};
  }
  const strand=data.list.find(h=>h.kind===(tool==='trim'?'long':'stray') && (!side || Math.sign(h.x-256)===side));
  return strand && tool!=='fill' && tool!=='wax' ? (tool==='trim'?tip(strand):strand):null;
}
function sync(){
  const pending=!!wax.length;
  $('showMirror').disabled=!hasWork()||pending;
  $('studioUndo').disabled=!history.length&&!pending;
  $('studioRedo').disabled=!future.length||pending;
  $('waxActions').hidden=!pending;
  $('colors').hidden=tool!=='fill'||pending;
  Array.from($('colors').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(tone===[goal().tone,...palette][i])));
  pressed('guideToggle',guide);
  for(const [i,k] of ['viewL','viewAll','viewR'].entries()){
    pressed(k,i-1===side);$(k).disabled=pending;
  }
  for(const k of Object.keys(labels))pressed('kit-'+k,k===tool);
  const firstWax=tool==='wax' && seat<2 && !hasWork()&&!free()&&!side;
  const tidy=$('toTidy');
  const {outside,long,gaps,score}=assess(data.list);
  tidy.hidden=free() || !hasWork() || pending;
  tidy.textContent=gaps ? t('Fill gaps · '+gaps,'待补画 · '+gaps)
    : long ? t('Long tips · '+long,'长毛 · '+long)
    : outside ? t('Strays · '+outside,'杂毛 · '+outside)
    : t('Brows tidy ✓','修整完成 ✓');
  const tips={
    wax: firstWax?t('Swipe across the middle, then peel.','横滑眉心涂蜡，再撕掉。'):t('Paint wax over unwanted hair.','滑过杂毛涂上蜜蜡。'),
    pluck:t('Pinch one hair and pull away.','按住一根毛，往外拉。'),
    trim:t('Glide over long tips to snip them.','滑过翘起的长毛，剪短毛尖。'),
    razor:t('Shave along the edges in short strokes.','沿边缘轻轻刮，别刮掉眉峰。'),
    fill:t('Draw short strokes to fill gaps.','沿着缺口画几笔。'),
  };
  $('cue').textContent=pending?t('Pull the strip off.','撕下蜡纸。')
    : !free() && score===100 ? t('Ready! Show the mirror.','修好啦！可以照镜子了。')
    : !free() && gaps && tool!=='fill' && hasWork() ? t('Use the pencil to patch gaps.','使用眉笔补好缺口。')
    : tips[tool];
  $('cue').parentElement.classList.toggle('mix',pending||tool==='fill');
  paint();
}
function notice(text){
  const el=$('status');
  el.textContent=text;el.classList.add('live');
  clearTimeout(statusTimer);statusTimer=setTimeout(()=>el.classList.remove('live'),1750);
}
function paint(){
  if(!isPlaying()||!view)return;
  if(showBefore){view.draw(seat,original,{});return;}
  const target=hint();
  const tipAt=pen||(!hasWork() && !wax.length && !action && target ? {x:target.x+(tool==='wax'?32:3),y:target.y-(tool==='wax'?10:0)}:null);
  view.draw(seat,data.list,{guide,tool,pen:tipAt,wax,pending:wax.length && !action,action,
    hint:target,grip:action?.held || (fx && ['pluck','trim'].includes(fx.kind))?1:0,loupe:action?.touch && !action.peeling && tool!=='wax',effect:fx});
}
function animate(kind,p,strands=[],points=[]){
  play(kind);
  if(reduced.matches){paint();return;}
  cancelAnimationFrame(animation);
  const start=performance.now();
  fx={kind,p,strands,points,t:0};
  function frame(now){
    if(!fx)return;
    fx.t=Math.min(1,Math.max(0,now-start)/(kind==='peel'?715:390));
    if(fx.t<1)animation=requestAnimationFrame(frame);
    else fx=null;
    paint();
  }
  animation=requestAnimationFrame(frame);
}

function checkpoint(previous){
  if(!started){started=true;send('start');}
  history.push(previous);if(history.length>60)history.shift();
  future=[];trackFirst(true);
}
function undo(forward){
  if(action)return;
  if(wax.length){wax=[];pen=null;sync();return;}
  const source=forward?future:history, dest=forward?history:future;
  if(!source.length)return;
  dest.push(data);data=source.pop();
  if(!started && hasWork()){started=true;send('start');}
  cancelAnimationFrame(animation);fx=pen=null;
  notice(forward?t('Redone','已重做'):t('Undone','已撤销'));sync();
}
function miss(){
  trackFirst(false);play('miss');
  notice(tool==='fill'?t('Draw near the brows','请在眉毛附近画'):tool==='trim'?t('Try the longer tips','试试较长的毛尖'):t('Move closer to a hair','再靠近一点'));
}
function remove(list){
  const set=new Set(list);
  data={...data,list:data.list.filter(h=>!set.has(h)),removed:data.removed+list.length};
}
function peel(){
  if(action||!wax.length)return;
  const points=wax;
  const p=points[Math.floor(points.length/2)];
  const taken=waxed(data.list,points,18);
  wax=[];pen=null;
  if(!taken.length){miss();sync();return;}
  checkpoint(data);remove(taken);
  animate('peel',p,taken,points);
  notice(t(taken.length+' hairs lifted!', '蜡纸拔下 '+taken.length+' 根！'));
  if(!free() && seat<2 && Math.abs(p.x-256)<38)tool='pluck';
  sync();
}
function apply(p){
  const prev=action.last;
  pen=p;
  if(action.peeling || tool==='pluck'){paint();return;}
  if(p.y<66 || p.y>(free()?415:226)){
    action.last=null;paint();return;
  }
  const a=prev||p;
  if(tool==='wax'){
    if(wax.length<200 && (!prev||distance(prev,p)>2)){
      wax.push(p);
      if(wax.length===1)play('wax');
    }
  }else if(tool==='fill'){
    // Spacing rather than frame rate determines both density and ink coverage.
    if(data.ink>=1600){notice(t('Undo a stroke to draw more.','撤销笔画后可以继续。'));return;}
    if(prev&&distance(a,p)<1.7)return;
    const dabs=Math.max(1,Math.ceil(distance(a,p)/2.1)),list=[...data.list];
    for(let i=1;i<=dabs;i++){
      list.push(...stroke(seat,{x:a.x+(p.x-a.x)*i/dabs,y:a.y+(p.y-a.y)*i/dabs},tone,data.ink+i));
    }
    data={...data,list,ink:data.ink+dabs};play('fill');
  }else{
    const shave=tool==='razor';
    const affected=data.list.filter(h=>shave?segmentDistance(h,a,p)<10:
      h.kind==='long' && segmentDistance(tip(h),a,p)<15);
    if(affected.length){
      action.clips.push(...affected);
      if(shave)remove(affected);
      else {
        const clipped=new Set(affected);
        data={...data,snips:data.snips+affected.length,
          list:data.list.map(h=>clipped.has(h)?{...h,kind:'cut',dy:-4,dx:h.dx*.5,bend:1,bin:-1}:h)};
      }
      play(tool);
    }
  }
  action.last=p;paint();
}
function down(p,id,touch){
  if(action||showBefore)return;
  clearTimeout(fade);cancelAnimationFrame(animation);fx=null;
  if(wax.length && !wax.some(q=>distance(p,q)<40)){
    notice(t('Pull the strip or tap Peel','拖动蜡纸或点撕下'));return;
  }
  action={id,touch,origin:p,previous:data,peeling:wax.length>0,clips:[]};
  if(tool==='pluck'){
    const h=nearest(data.list,p,Math.min(21,Math.max(6,(touch?17:11)/view.scale())));
    if(h){action.held=h;play('grab');p=tip(h);}
  }
  apply(p);
}
function up(cancel=false){
  if(!action)return;
  const {origin,held,previous,peeling,touch,clips}=action;
  action=null;
  const p=pen||origin;
  if(cancel){
    data=previous;
    if(!peeling)wax=[];
    pen=null;sync();return;
  }
  if(peeling){
    if(distance(p,origin)*view.scale()>12)peel();
    else notice(t('Pull up to peel','向上拉，撕掉蜡纸'));
    return;
  }
  if(tool==='wax'){
    // Tap assist lays a narrow patch on the bridge. A drag follows its real path.
    if(!free() && !hasWork() && guide && !side && seat<2)wax=bridgeStroke(wax,goal().y);
    if(!wax.length)miss();
    pen=null;sync();return;
  }
  if(held)remove([held]);
  if(previous!==data){
    checkpoint(previous);
    if(tool==='pluck'){
      animate('pluck',p,[held]);
      notice(held.kind==='brow'?t('Inside the brow · Undo to restore','拔到了主眉，可撤销'):t('One hair lifted','拔下 1 根'));
    }
    if(clips.length){
      animate(tool,p,clips);
      notice(tool==='trim'?t(clips.length+' tips trimmed','剪短 '+clips.length+' 根'):t(clips.length+' shaved','刮掉 '+clips.length+' 根'));
    }
  }else miss();
  if(touch||held)fade=setTimeout(()=>{pen=null;paint();},430);
  sync();
}
function bind(){
  const point=e=>view.world(e.clientX,e.clientY);
  canvas.onpointerdown=e=>{
    if(action||!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);keyboard=null;
    down(point(e),e.pointerId,e.pointerType!=='mouse');
  };
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return;
    if(action?.id===e.pointerId)apply(point(e));
    else if(!action && e.pointerType==='mouse'){pen=point(e);paint();}
  };
  canvas.onpointerleave=()=>{if(!action){pen=null;paint();}};
  canvas.onpointerup=e=>{if(action?.id===e.pointerId)up();};
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(action?.id===e.pointerId)up(true);};
  canvas.onkeydown=e=>{
    if(action||!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' ','Enter'].includes(e.key))return;
    e.preventDefault();
    const r=canvas.getBoundingClientRect();
    keyboard ||= hint()||{x:256+side*91,y:goal().y-15};
    if(e.key===' '||e.key==='Enter'){
      if(wax.length)peel();
      else {down(keyboard,'key',false);up();}
      return;
    }
    const step=e.shiftKey?1:5;
    const a=view.world(r.left,r.top),b=view.world(r.right,r.bottom);
    keyboard={x:Math.min(b.x,Math.max(a.x,keyboard.x+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')))),
      y:Math.min(b.y,Math.max(a.y,keyboard.y+step*((e.key==='ArrowDown')-(e.key==='ArrowUp'))))};
    pen=keyboard;paint();
  };
  canvas.onblur=()=>{keyboard=pen=null;paint();};
}
function finish(){
  if(wax.length||!hasWork()||action)return;
  if(!started){result=true;clean();reveal();return;}
  const score=assess(data.list).score;
  send('brow_finish');
  send(!free()&&score>=85?'win':'complete');
  if(!free()){
    if(day){
      try{
        const key='tappzo.brow.daily',prev=JSON.parse(localStorage.getItem(key)||'null');
        localStorage.setItem(key,JSON.stringify({day,score:Math.max(score,prev?.day===day?prev.score:0)}));
      }catch{}
    }else best('brow.guest.'+seat,score);
  }
  started=false;result=true;clean();play('finish');reveal();
}
function reveal(){
  const {score,outside,long,gaps}=assess(data.list);
  const happy=free() || score>=85;
  const quote=free()?t('A one-of-a-kind look!','这造型独一无二！'):happy?t(...goal().happy)
    :gaps>=3?t('Can we fill those gaps?','能帮我再补一点吗？')
    :long>5?t('Some tips still stick up.','还有几根翘起的长毛。')
    :outside?t('A few more strays to go!','还有些杂毛呢。'):t('Almost there!','快成功了！');
  const title=goal().name+' · '+(free()?t('Freestyle','自由造型'):score+' / 100');
  let badge=viewName();
  if(day)try{
    const record=JSON.parse(localStorage.getItem('tappzo.brow.daily')||'null');
    if(record?.day===day && Number.isInteger(record.score))badge+=t('  ·  Best ','  ·  最高 ')+record.score;
  }catch{}
  const stats=[
    data.removed && t(data.removed+' removed','清理 '+data.removed+' 根'),
    data.snips && t(data.snips+' trimmed','剪短 '+data.snips+' 根'),
    data.ink && t('Pencil finish','眉笔补色'),
  ].filter(Boolean).join('  ·  ');
  const note=t('“'+quote+'”','「'+quote+'」');
  app.innerHTML=`${masthead()}<div class="panel finished">
    <div class="photos">
      <div><canvas id="snapshotBefore" width="700" height="700"></canvas><span>${t('Before','修眉前')}</span></div>
      <div><canvas id="snapshotAfter" width="700" height="700"></canvas><span>${t('After','修眉后')}</span></div>
    </div>
    <div class="verdict">
      <small>${badge}</small><h2>${title}</h2><p>${note}</p><small>${stats}</small>
      <div class="duo">${button('saveLook',ico('dl')+t('Save','保存'),'alt')}${button('shareLook',t('Share','分享'),'alt')}</div>
      ${button('nextGuest',t('Next client','下一位顾客')+ico('next'))}
      <div class="duo">${button('refine',t('Touch up','继续修整'),'alt')}${button('retrySeat',t('Start over','重新开始'),'alt')}</div>
    </div></div>`;
  connectMenu();
  portrait($('snapshotBefore'),seat,original);
  portrait($('snapshotAfter'),seat,data.list,happy);
  const card=()=>styledCard(seat,original,data.list,title,note+'  ·  '+stats,root.lang==='zh-Hans',happy);
  const fileName='brow-studio-'+goal().name+(day?'-'+day:'')+'.png';
  function save(){
    const a=document.createElement('a');
    a.download=fileName;a.href=card().toDataURL('image/png');a.click();
  }
  on('saveLook',save);
  on('shareLook',async()=>{
    try{
      const blob=await new Promise(resolve=>card().toBlob(resolve));
      const file=new File([blob],fileName,{type:'image/png'});
      const url='https://tappzo.com/games/eyebrow-simulator/'+(day?'?daily=today':'');
      if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],text:title+' · '+url});
      else if(navigator.clipboard?.write && window.ClipboardItem){
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
        if($('shareLook'))$('shareLook').textContent=t('Copied!','已复制！');
      }else save();
    }catch(e){if(e.name!=='AbortError')save();}
  });
  on('retrySeat',()=>start(seat,mode,day));
  on('refine',()=>{result=false;editor();});
  on('nextGuest',()=>{send('brow_next');start((seat+1)%guests.length,free()?'studio-free':'studio');});
}

async function launch(){
  await ready();
  if(params.get('mode')==='levels')await levels();
  else if(params.get('daily')==='today')daily();
  else start(0,params.get('mode')==='free'?'studio-free':'studio');
}
launch().catch(()=>{
  app.innerHTML='<p>Could not load the studio.</p>'+button('reload','Try again');
  on('reload',()=>location.reload());
});
