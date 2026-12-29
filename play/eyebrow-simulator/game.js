import { $, view, action, best, emit, share } from '../_studio/ui.js';
import { assignment, clients, colors, hitTasks, match, stars, tools } from './brows.js';
import { compose, draw, paintStroke } from './portrait.js';
import { icon, toolCursor } from './icons.js';

// Every visit starts in English. A choice in Looks only affects this game session.
const t = (en, cn) => document.documentElement.lang==='zh-Hans' ? cn : en;
let title, freeTitle, names, swatches, labels, hints;
function setLanguage(lang) {
  document.documentElement.lang=lang;
  title=t('Brow Studio','眉形工作室');
  freeTitle=t('Free draw','自由画眉');
  names=clients.map(c => t(c.shape,c.zh));
  swatches=t(['Espresso','Chestnut','Copper','Berry','Violet','Teal'],
    ['深咖色','栗棕色','红铜色','莓果色','紫罗兰','孔雀绿']);
  labels={
    pluck:t('Pluck','拔眉'), trim:t('Trim','修剪'), fill:t('Fill','补眉'), guide:t('Guide','辅助线'),
    undo:t('Undo','撤销'), mirror:t('Mirror','镜像'), clear:t('Clear','清空'),
  };
  hints={
    pluck:t('Pluck loose hairs outside the line.','点按或轻扫虚线外的杂毛。'),
    trim:t('Trim the long hairs poking up.','剪短向上翘出的长眉毛。'),
    fill:t('Brush over the gaps in the brow.','沿眉毛稀疏的地方轻扫补色。'),
  };
  document.title=title;
  document.querySelector('main').setAttribute('aria-label',title);
}
const full = {x:0,y:0,w:720,h:360};
const tallPhone = matchMedia('(max-width: 499px) and (min-height: 721px)');
const scores = clients.map((_,i) => best('brow.'+i));
const total = () => scores.reduce((n,s) => n+stars(s),0);
const starRow = score => `<span class="stars" aria-label="${stars(score)} / 3">${'★'.repeat(stars(score))}<span>${'☆'.repeat(3-stars(score))}</span></span>`;
const album = () => action(icon('looks')+t('Looks','作品')+' · ★ '+total()+'/12','album','pill');
const pressed = (id,value) => $(id).setAttribute('aria-pressed',String(value));
const freeButton = (id='free') => action(icon('sparkle')+freeTitle,id,'alt');

let index, free, tasks, state, history, started, tool, guide, mirror, side, box, cursor, drag;
const progress = () => match(tasks,state.done,state.dye===clients[index].tint);
const visible = p => !side || side===p.side;
const remaining = kind => tasks.filter((p,i) => visible(p) && p.tool===kind && !state.done.has(i));

function collection() {
  const dialog = $('collection');
  if (started) emit('pause');
  dialog.innerHTML = `<div class="line"><h2 id="collection-title">${t('Your looks','我的作品')} · ★ ${total()}/12</h2>
    ${action('×','close','pill')}</div>
    <div class="cards">${clients.map((c,i) => action(`<span class="sample"></span>
      <b>${c.name} · ${names[i]}</b>${starRow(scores[i])}
      <small>${scores[i] ? scores[i]+'/100' : t('Play','开始')}</small>`,'client'+i,'alt')).join('')}</div>
    <p>${t('Earn stars at 80, 90 and 100 points.','达到 80、90、100 分可各得一颗星。')}</p>
    <label class="line">${t('Game language','游戏语言')}
      <select id="language" autocomplete="off">
        <option value="en" lang="en">English</option>
        <option value="zh-Hans" lang="zh-Hans">简体中文</option>
      </select>
    </label>
    ${freeButton("startFree")}
    ${started ? '<small>'+t('Starting a look replaces your current edits.','开始新造型会替换当前的修改。')+'</small>' : ''}`;
  $('close').setAttribute('aria-label',t('Close','关闭'));
  $('close').onclick = () => dialog.close();
  $('language').value=document.documentElement.lang;
  $('language').onchange=event => {
    setLanguage(event.target.value);
    dialog.close();
    // Redraw the current screen without restarting the round or submitting it again.
    if ($('portrait')) editor();
    else resultScreen();
  };
  clients.forEach((_,i) => $('client'+i).onclick = () => { dialog.close(); start(i); });
  $('startFree').onclick = () => { dialog.close(); start(index,true); };
  dialog.showModal();
  dialog.onclose = () => {
    dialog.replaceChildren();
    if (started) emit('resume');
  };
}

function start(client, creative=false, retryTasks) {
  if (started) emit('reset');
  index=client;
  free=creative;
  tasks=free ? [] : retryTasks || assignment(index);
  state={ tasks, shape:index, dye:free ? 1 : -1, done:new Set(), strokes:[] };
  history=[];
  started=false;
  guide=mirror=true;
  cursor=drag=null;
  tool=free ? 'fill' : 'pluck';
  side=!free && innerWidth<500 ? -1 : 0;
  editor();
}

function editor() {
  const controls=free ? ['fill','pluck','mirror','clear','undo']
    : [...tools.filter(id => clients[index][id]),'guide','undo'];
  const tint=swatches[clients[index].tint];
  view(icon('sparkle')+title,`
    <div class="line brief">
      <div>
        <small>${clients[index].name} · ${free ? freeTitle : t('Client ','顾客 ')+(index+1)+' / 4'}</small>
        <h2>${free ? t('Your design','我的设计') : names[index]+' · '+tint}</h2>
      </div>
      ${free ? `<select id="preset" aria-label="${t('Brow shape','选择眉形')}">
        ${names.map((name,i) => `<option value="${i}">${name}</option>`).join('')}
        <option value="">${t('Blank','空白')}</option></select>` :
        `<div class="fit"><b id="fit"></b><small>${t('Match','匹配度')}</small></div>`}
    </div>
    ${free ? '' : '<div class="track"><div id="bar"></div></div>'}
    <div class="mirror" id="mirrorFrame">
      <canvas width="1440" height="720" id="portrait" tabindex="0" aria-label="${t('Use arrow keys to move and Space to brush.','用方向键移动，按空格键修眉。')}" aria-describedby="help"></canvas>
      <span aria-hidden="true" id="target" hidden></span>
    </div>
    <div class="views" role="group" aria-label="${t('Zoom','放大查看')}">
      ${action(icon('zoom')+t('Left','左眉')+' <span></span>','left')}
      ${action(t('Both','双眉'),'both')}
      ${action(icon('zoom')+t('Right','右眉')+' <span></span>','right')}
    </div>
    <p id="help" role="status"></p>
    <div class="tools">
      ${controls.map(id => action(icon(id)+labels[id]+(tools.includes(id)?'<small></small>':''),id,'alt')).join('')}
    </div>
    <div class="dyes ${free?'creative':''}" role="group" aria-label="${t('Tint','眉色')}">
      ${colors.slice(0,free ? 6 : 3).map((color,i) => action(`<i style="background:${color}"></i>${free ? '' : swatches[i]}`,'d'+i,'alt')).join('')}
    </div>
    ${action(t('Finish look','完成造型'),'finish')}`, album());
  $('album').onclick=collection;
  $('finish').onclick=finish;
  $('undo').onclick=undo;
  for (const id of controls.filter(id => tools.includes(id))) $(id).onclick=() => {
    tool=id; refresh();
  };
  if (free) {
    $('mirror').onclick=() => { mirror=!mirror; refresh(); };
    $('preset').onchange=() => setShape($('preset').value==='' ? null : Number($('preset').value));
    $('clear').onclick=() => setShape(null);
  } else {
    $('guide').onclick=() => { guide=!guide; refresh(); };
  }
  colors.forEach((_,i) => {
    const button=$('d'+i);
    if (!button) return;
    button.setAttribute('aria-label',swatches[i]);
    button.title=swatches[i];
    button.onclick=() => {
      if (state.dye===i) return;
      if (!free || state.shape!==null) checkpoint();
      state.dye=i;
      compose(state); refresh();
    };
  });
  bindBrush($('portrait'));
  compose(state);
  $('left').onclick=() => zoom(-1);
  $('both').onclick=() => zoom(0);
  $('right').onclick=() => zoom(1);
  zoom(side);
}

function setShape(value) {
  if (state.shape===value && !state.strokes.length) return;
  checkpoint();
  state.shape=value;
  state.strokes=[];
  compose(state); refresh();
}

function zoom(next) {
  if (drag) return;
  const changed=side!==next;
  side=next;
  cursor=null;
  const height=tallPhone.matches ? 332 : 288;
  box=side ? {x:side===-1 ? 0 : 360, y:0, w:360, h:height} : full;
  $('mirrorFrame').style.setProperty('--ratio',box.w/box.h);
  $('portrait').height=side ? height*4 : 720;
  $('portrait').classList.toggle('closeup',Boolean(side));
  if (changed && !free && !remaining(tool).length) tool=tools.find(id => remaining(id).length) || tool;
  refresh();
}

function locate(el,p) {
  el.style.left=(p.x-box.x)*100/box.w+'%';
  el.style.top=(p.y-box.y)*100/box.h+'%';
}

function render() {
  draw($('portrait'),index,box,!free && guide,cursor);
}

function refresh() {
  render();
  $('portrait').style.cursor=toolCursor(tool);
  $('undo').disabled=!history.length;
  if (free) $('finish').disabled=!history.length;
  ['left','both','right'].forEach((id,i) => pressed(id,side===i-1));
  colors.forEach((_,i) => { if ($('d'+i)) pressed('d'+i,i===state.dye); });
  for (const id of tools) if ($(id)) {
    pressed(id,tool===id);
    if (!free) {
      const count=remaining(id).length;
      $(id).querySelector('small').textContent=count || '✓';
      $(id).disabled=!count;
    }
  }
  if (free) {
    pressed('mirror',mirror);
    $('preset').value=state.shape ?? '';
    $('clear').disabled=state.shape===null && !state.strokes.length;
    $('help').textContent=tool==='pluck' ? t('Drag to erase.','拖动可擦除眉毛。')
      : mirror ? t('Draw on one side to style both.','在一侧画眉，另一侧自动同步。')
        : t('Draw each brow separately.','两侧眉毛可以分别绘制。');
    return;
  }
  const {sides,score}=progress();
  pressed('guide',guide);
  $('fit').textContent=score+'%';
  $('bar').style.width=score+'%';
  ['left','right'].forEach((id,i) => $(id).querySelector('span').textContent=sides[i]===100 ? '✓' : sides[i]+'%');
  const next=remaining(tool)[0];
  const other=!next && state.done.size<tasks.length && !tools.some(id => remaining(id).length);
  const needsTint=state.dye!==clients[index].tint;
  $('target').hidden=!next || !guide;
  if (next && guide) locate($('target'),next);
  $('help').textContent=next ? hints[tool] :
    other ? (side===-1 ? t('Left done! Switch to the right.','左眉修好了！点击右眉继续。')
                      : t('Right done! Switch to the left.','右眉修好了！点击左眉继续。'))
    : state.done.size<tasks.length ? t('Finish this stroke to switch tools.','松开后自动切换工具。')
    : needsTint ? t('Choose the tint · ','选择顾客指定的眉色 · ')+swatches[clients[index].tint]
    : t('Perfect! Compare your look.','完美匹配！看看修眉前后的变化。');
  $('finish').disabled=!other && score<80;
  $('finish').textContent=other ? (side===-1 ? t('Right brow →','修右眉 →') : t('← Left brow','← 修左眉'))
    : score<80 ? t('Reach 80% to finish','达到 80% 即可完成')
    : t('Finish look','完成造型')+'  '+'★'.repeat(stars(score));
  $('finish').onclick=other ? () => zoom(-side) : finish;
  $('finish').classList.toggle('perfect',score===100);
}

// Take a single snapshot per meaningful gesture, regardless of pointer event rate.
function checkpoint() {
  if (!started) {
    started=true;
    document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{
      action:'start', mode:free ? 'free' : 'salon', level:index+1,
    }}));
  }
  if (history.length===60) history.shift();
  history.push({...state,done:new Set(state.done),strokes:[...state.strokes],tool});
}

function undo() {
  if (!history.length || drag) return;
  state=history.pop();
  tool=state.tool;
  if (!free && !remaining(tool).length) tool=tools.find(id => remaining(id).length) || tool;
  compose(state); refresh();
}

function celebrate(p) {
  const el=document.createElement('span');
  el.className='glint';
  el.innerHTML=icon('sparkle');
  locate(el,p);
  $('mirrorFrame').append(el);
  setTimeout(() => el.remove(),500);
}

function brush(point) {
  const prev=drag.last || point;
  drag.last=point;
  if (free) {
    if (point.y>185) { drag.last=null; return; }
    if (!drag.stroke) {
      if (tool==='pluck' && !state.strokes.length && state.shape===null) return;
      checkpoint();
      drag.stroke={erase:tool==='pluck',mirror,points:[],dye:state.dye};
      state.strokes.push(drag.stroke);
      refresh();
    }
    const n=Math.max(1,Math.ceil(Math.hypot(point.x-prev.x,point.y-prev.y)/4));
    const points=[];
    for (let i=1;i<=n;i++) points.push({x:prev.x+(point.x-prev.x)*i/n, y:prev.y+(point.y-prev.y)*i/n});
    drag.stroke.points.push(...points);
    paintStroke(drag.stroke,points);
    render();
    return;
  }
  const radius=Math.max(20,Math.min(38,18*box.w/$('portrait').clientWidth));
  const hits=hitTasks(tasks,state.done,tool,prev,point,radius);
  if (!hits.length) return;
  if (!drag.changed) checkpoint();
  drag.changed=true;
  for (const i of hits) {
    state.done.add(i);
    celebrate(tasks[i]);
  }
  compose(state); refresh();
}

function release() {
  if (!drag) return;
  if (!free && drag.changed && !remaining(tool).length) {
    tool=tools.find(id => remaining(id).length) || tool;
    refresh();
  }
  drag=null;
}

function bindBrush(canvas) {
  function apply(e) {
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
    if (x<0 || x>1 || y<0 || y>1) { drag.last=null; return; }
    brush({x:box.x+x*box.w,y:box.y+y*box.h});
  }
  canvas.onpointerdown=e => {
    if (drag || e.button!==0 || !e.isPrimary) return;
    drag={id:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
    if (cursor) { cursor=null; render(); }
    apply(e);
  };
  canvas.onpointermove=e => { if (drag?.id===e.pointerId) apply(e); };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e => {
    if (drag?.id===e.pointerId) release();
  };
  canvas.onkeydown=e => {
    if (drag || !['ArrowLeft','ArrowUp','ArrowRight','ArrowDown',' '].includes(e.key)) return;
    e.preventDefault();
    const first=!free && guide && remaining(tool)[0];
    cursor ||= { x:first ? first.x : box.x+166, y:first ? first.y : 95, radius:free ? 11 : 20 };
    if (e.key===' ') {
      drag={}; brush(cursor); release();
      return;
    }
    const step=e.shiftKey ? 2 : 10;
    cursor.x=Math.max(box.x,Math.min(box.x+box.w,cursor.x+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))));
    cursor.y=Math.max(0,Math.min(box.h,cursor.y+step*((e.key==='ArrowDown')-(e.key==='ArrowUp'))));
    render();
  };
  canvas.onblur=() => { cursor=null; if ($('portrait')) render(); };
}

function finish() {
  if (drag || !started) return;
  const score=free ? 0 : progress().score;
  emit(!free && score>=90 ? 'win' : 'complete');
  started=false;
  if (!free) scores[index]=Math.max(scores[index],best('brow.'+index,score));
  resultScreen();
}

function resultScreen() {
  const {score,sides}=free ? {} : progress();
  const last=index===clients.length-1;
  const result=free ? t('Your design','我的设计') : names[index]+' · '+score+'/100';
  const tint=state.dye===clients[index].tint ? '✓' : '✗ '+swatches[clients[index].tint];
  view(icon('sparkle')+title,`
    <div class="result"><h2>${result}</h2>${free ? '' : starRow(score)}</div>
    <div class="compare" style="--cut:50%">
      <canvas id="after" width="1440" height="720" aria-label="${t('Finished brows','完成造型')}"></canvas>
      <canvas id="before" width="1440" height="720" aria-label="${t('Original brows','原始眉形')}"></canvas>
      <span>${t('Before','修眉前')}</span><span>${t('After','修眉后')}</span>
      <div class="divider" aria-hidden="true">↔</div>
      <input type="range" min="0" max="100" value="50" id="reveal" aria-label="${t('Compare before and after','对比修眉前后')}">
    </div>
    <small>${t('Drag the divider to compare','左右拖动，查看变化')}</small>
    ${free ? '' : `<p>${t('Left','左眉')} ${sides[0]}% · ${t('Right','右眉')} ${sides[1]}% · ${t('Tint','目标眉色')} ${tint}</p>
      <small>${t('Best','最高分')} ${scores[index]}/100 · ${score===100 ? t('Perfect match!','完美匹配！') : t('Next star at ','下一颗星 ')+[80,90,100][stars(score)]}</small>`}
    ${action(free ? t('Save image ↓','保存图片 ↓') : last ? t('See all looks →','查看全部作品 →')
      : t('Next client · ','下一位 · ')+clients[index+1].name+' →')}
    <div class="split">${action(free ? t('Draw again','再画一次') : t('Try again','再试一次'),'retry','alt')}
      ${free ? action(t('Play salon','顾客挑战'),'salon','alt') : action(t('Share score','分享成绩'),'share','alt')}</div>
    ${free ? '' : freeButton()}`,album());
  $('album').onclick=collection;
  compose(state);
  draw($('after'),index,full);
  compose({shape:index,dye:free ? 1 : -1,tasks,done:new Set(),strokes:[]});
  draw($('before'),index,full);
  $('reveal').oninput=e => e.target.parentElement.style.setProperty('--cut',e.target.value+'%');
  $('retry').onclick=() => start(index,free,tasks);
  if (free) {
    $('salon').onclick=() => start(index);
    $('next').onclick=() => {
      const link=document.createElement('a');
      link.href=$('after').toDataURL('image/png');
      link.download='brow-studio.png';
      link.click();
    };
  } else {
    share(title+' · '+result);
    $('next').onclick=last ? collection : () => start(index+1);
    $('free').onclick=() => start(index,true);
  }
}

setLanguage('en');
start(0,new URLSearchParams(location.search).get('mode')==='free');
tallPhone.addEventListener('change',() => { if (side && $('portrait')) zoom(side); });
$('clients').addEventListener('load',() => { if ($('portrait')) render(); });
