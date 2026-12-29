import { $, view, action, best, emit, share } from '../_studio/ui.js';
import { assignment, clients, colors, drawingMatch, drawingTargets, hitTasks, inkHits, levels, match, pencilDabs, shapes, stars, tools } from './brows.js?v=6';
import { compose, draw, paintStroke, thumbnail } from './portrait.js?v=6';
import { icon, toolCursor } from './icons.js';

// Every visit starts in English. A choice in Levels only affects this game session.
const t = (en, cn) => document.documentElement.lang==='zh-Hans' ? cn : en;
let title, freeTitle, names, swatches, labels, hints, chapters;
function setLanguage(lang) {
  document.documentElement.lang=lang;
  title=t('Brow Studio','眉形工作室');
  freeTitle=t('Free draw','自由画眉');
  names=shapes.map(c => t(c.shape,c.zh));
  swatches=t(['Espresso','Chestnut','Copper','Berry','Violet','Teal'],
    ['深咖色','栗棕色','红铜色','莓果色','紫罗兰','孔雀绿']);
  labels={
    pluck:t('Pluck','拔眉'), trim:t('Trim','修剪'), fill:t('Fill','补眉'), guide:t('Guide','辅助线'),
    undo:t('Undo','撤销'), mirror:t('Mirror','镜像'), clear:t('Clear','清空'),
  };
  chapters={
    tutorial:t('Tutorial','教学'), salon:t('Salon','修眉挑战'),
    stencil:t('Stencil art','眉形填绘'), mirror:t('Mirror match','对称画眉'),
  };
  hints={
    pluck:t('Pluck the isolated tufts.','点按或轻扫眉毛外侧的杂毛。'),
    trim:t('Trim the long hairs poking up.','剪短向上翘出的长眉毛。'),
    fill:t('Brush over the gaps in the brow.','沿眉毛稀疏的地方轻扫补色。'),
  };
  document.title=title;
  document.querySelector('main').setAttribute('aria-label',title);
}
const full = {x:0,y:0,w:720,h:360};
const tallPhone = matchMedia('(max-width: 499px) and (min-height: 721px)');
const scoreKey = n => n<=4 ? 'brow.'+levels[n].face : 'brow.level.'+n;
const scores = levels.map((_,n) => n ? best(scoreKey(n)) : 0);
const total = () => scores.reduce((n,s) => n+stars(s),0);
const levelCount = levels.length-1;
const starCount = levelCount*3;
function resumeLevel() {
  if (!best('brow.intro') && !scores.some(Boolean)) return 0;
  const next=scores.findIndex((score,n)=>n && score<80);
  if (next>0) return next;
  return Math.max(1,scores.findIndex((score,n)=>n && score<100));
}
const starRow = score => `<span class="stars" aria-label="${stars(score)} / 3">${'★'.repeat(stars(score))}<span>${'☆'.repeat(3-stars(score))}</span></span>`;
const album = () => action(icon('looks')+t('Levels','选关')+' · ★ '+total()+'/'+starCount,'album','pill');
const pressed = (id,value) => $(id).setAttribute('aria-pressed',String(value));
const freeButton = (id='free') => action(icon('sparkle')+freeTitle,id,'alt');

let index, free, tasks, state, history, started, tool, guide, mirror, side, box, cursor, drag;
let number, level, tutorial, drawing, reference, hint, legacyActive;
const progress = () => drawing
  ? drawingMatch(tasks,state.done,state.dye===level.tint,reference,state.marks,state.strays)
  : match(tasks,state.done,state.dye===level.tint);
const levelLabel = n => t('Level ','第 ')+n+t('',' 关');
const visible = p => !side || side===p.side;
const remaining = kind => tasks.filter((p,i) => visible(p) && p.tool===kind && !state.done.has(i));

function collection() {
  const dialog = $('collection');
  if (started) emit('pause');
  const groups=[1,5,9].map(first => {
    const group=levels.slice(first,first+4);
    const count=scores.slice(first,first+4).reduce((n,s)=>n+stars(s),0);
    return `<section><div class="line"><b>${chapters[group[0].kind]}</b><small>★ ${count}/12</small></div>
      <div class="cards">${group.map((c,i) => {
        const n=first+i;
        return action(`<canvas width="720" height="250" aria-hidden="true"></canvas>
          <b>${n} · ${clients[c.face].name}</b>${starRow(scores[n])}`,'level'+n,'alt');
      }).join('')}</div></section>`;
  }).join('');
  dialog.innerHTML = `<div class="line"><h2 id="collection-title">${t('Choose a level','选择关卡')} · ★ ${total()}/${starCount}</h2>
    ${action('×','close','pill')}</div>
    ${action(t('← Back to studio','← 返回沙龙'),'backStudio','pill')}
    ${groups}
    <div class="split">${action(chapters.tutorial,'tutorial','alt')}${freeButton("startFree")}</div>
    <label class="line">${t('Game language','游戏语言')}
      <select id="language" autocomplete="off">
        <option value="en" lang="en">English</option>
        <option value="zh-Hans" lang="zh-Hans">简体中文</option>
      </select>
    </label>
    <small>${started ? t('Starting a level replaces your current edits.','开始新关卡会替换当前的修改。')
      : t('Earn stars at 80, 90 and 100 points.','达到 80、90、100 分可各得一颗星。')}</small>`;
  $('close').setAttribute('aria-label',t('Close','关闭'));
  $('close').onclick = () => dialog.close();
  $('backStudio').onclick = () => {
    if (started) emit('reset');
    legacyActive=false;
    started=false;
    drag=null;
    dialog.onclose=null;
    dialog.close();
    dialog.replaceChildren();
    document.dispatchEvent(new Event('brow:studio'));
  };
  $('language').value=document.documentElement.lang;
  $('language').onchange=event => {
    setLanguage(event.target.value);
    dialog.close();
    // Redraw the current screen without restarting the round or submitting it again.
    if ($('portrait')) editor();
    else resultScreen();
  };
  levels.forEach((c,n) => {
    const btn=$(n ? 'level'+n : 'tutorial');
    if (n) {
      thumbnail(btn.querySelector('canvas'),c);
      btn.title=levelLabel(n)+' · '+names[c.shape]+' · '+swatches[c.tint]+' · '+scores[n]+'/100';
    }
    if (n===number && !free) btn.setAttribute('aria-current','true');
    btn.onclick=() => { dialog.close(); start(n); };
  });
  $('startFree').onclick = () => { dialog.close(); start(number,true); };
  dialog.showModal();
  dialog.onclose = () => {
    dialog.replaceChildren();
    if (started) emit('resume');
  };
}

function start(n, creative=false, retryTasks) {
  if (started) emit('reset');
  number=n;
  level=levels[n];
  index=level.face;
  free=creative;
  tutorial=!free && !n;
  drawing=!free && (level.kind==='stencil' || level.kind==='mirror');
  reference=drawing && level.kind==='mirror';
  if (n && !free) best('brow.intro',1);
  tasks=free ? [] : retryTasks || (drawing ? drawingTargets(level.shape,reference) : assignment(level.shape,Math.random,level));
  state={ tasks, shape:drawing && !reference ? null : level.shape, dye:free ? 1 : -1,
    drawing, reference:reference ? level : null, marks:0, strays:0, done:new Set(), strokes:[] };
  history=[];
  started=false;
  guide=tutorial || (drawing && !reference);
  hint=false;
  mirror=true;
  cursor=drag=null;
  tool=free || drawing ? 'fill' : 'pluck';
  side=!free && !reference && innerWidth<500 ? -1 : 0;
  editor();
}

function setTint(i) {
  if (state.dye===i || drag) return;
  if (!free || state.shape!==null) checkpoint();
  state.dye=i;
  compose(state); refresh();
}

function editor() {
  const controls=free ? ['fill','pluck','mirror','clear','undo']
    : drawing ? ['fill','guide','clear','undo']
    : [...tools.filter(id => level[id]),'guide','undo'];
  const tint=swatches[level.tint];
  const palette=free ? [0,1,2,3,4,5] : level.tint<3 ? [0,1,2] : [3,4,5];
  const brief=free ? freeTitle : tutorial ? chapters.tutorial : levelLabel(number)+' · '+chapters[level.kind];
  const controlName=id=>id==='guide' && !tutorial ? t('Hint','提示') :
    id==='fill' && drawing ? t('Draw','画眉') : labels[id];
  view(icon('sparkle')+title,`
    <div class="line brief">
      <div>
        <small>${clients[index].name} · ${brief}</small>
        ${tutorial ? action(t('Skip tutorial →','跳过教学 →'),'skip','pill') : ''}
        <h2>${free ? t('Your design','我的设计') : names[level.shape]+' · '+tint}</h2>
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
      ${reference ? '' : action(icon('zoom')+t('Left','左眉')+' <span></span>','left')}
      ${action(t('Both','双眉'),'both')}
      ${action(icon('zoom')+t('Right','右眉')+' <span></span>','right')}
    </div>
    <p id="help" role="status"></p>
    <div class="tools">
      ${controls.map(id => action(icon(id)+controlName(id)+(tools.includes(id)?'<small></small>':''),id,'alt')).join('')}
    </div>
    <div class="dyes ${free?'creative':''}" role="group" aria-label="${t('Tint','眉色')}">
      ${palette.map(i => action(`<i style="background:${colors[i]}"></i>${free ? '' : swatches[i]}`,'d'+i,'alt')).join('')}
    </div>
    <div class="actions">${action(t('Finish look','完成造型'),'finish')}
      <button id="asIs" class="alt" hidden></button></div>`, album());
  $('album').onclick=collection;
  $('finish').onclick=finish;
  $('asIs').onclick=finish;
  if (tutorial) $('skip').onclick=() => start(1);
  $('undo').onclick=undo;
  for (const id of controls.filter(id => tools.includes(id))) $(id).onclick=() => {
    tool=id; refresh();
  };
  if (free) {
    $('mirror').onclick=() => { mirror=!mirror; refresh(); };
    $('preset').onchange=() => setShape($('preset').value==='' ? null : Number($('preset').value));
    $('clear').onclick=() => setShape(null);
  } else {
    if (drawing) $('clear').onclick=() => {
      if (drag || !state.strokes.length) return;
      checkpoint();
      state.strokes=[];
      state.done.clear();
      state.marks=state.strays=0;
      compose(state); refresh();
    };
    $('guide').onclick=() => {
      if (tutorial) guide=!guide;
      else hint=!hint;
      refresh();
    };
  }
  colors.forEach((_,i) => {
    const button=$('d'+i);
    if (!button) return;
    button.setAttribute('aria-label',swatches[i]);
    button.title=swatches[i];
    button.onclick=() => setTint(i);
  });
  bindBrush($('portrait'));
  compose(state);
  if (!reference) $('left').onclick=() => zoom(-1);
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
  if (changed) hint=false;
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
  const outline=drawing ? (guide || hint) && state.done.size<tasks.length && 'stencil' : !free && (guide || hint);
  draw($('portrait'),index,box,outline,cursor,level.shape,reference);
}

function refresh() {
  render();
  $('portrait').style.cursor=toolCursor(tool);
  $('undo').disabled=!history.length;
  if (free) $('finish').disabled=!history.length;
  ['left','both','right'].forEach((id,i) => $(id) && pressed(id,side===i-1));
  colors.forEach((_,i) => { if ($('d'+i)) pressed('d'+i,i===state.dye); });
  for (const id of tools) if ($(id)) {
    pressed(id,tool===id);
    if (!free && !drawing) {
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
  pressed('guide',tutorial ? guide : hint);
  $('fit').textContent=score+'%';
  $('bar').style.width=score+'%';
  ['left','right'].forEach((id,i) => {
    if ($(id)) $(id).querySelector('span').textContent=sides[i]===100 ? '✓' : sides[i]+'%';
  });
  const next=remaining(tool)[0];
  const complete=state.done.size===tasks.length;
  const other=!next && !complete && !tools.some(id => remaining(id).length);
  const needsTint=state.dye!==level.tint;
  const tintStep=complete && needsTint;
  const tint=swatches[level.tint];
  const canFinish=score>=80;
  if (drawing) $('clear').disabled=!state.strokes.length;
  $('guide').disabled=complete && !tutorial;
  $('target').hidden=!next || !(tutorial ? guide : hint);
  if (!$('target').hidden) locate($('target'),next);
  $('d'+level.tint).classList.toggle('suggested',tintStep);
  $('help').textContent=tintStep ? t('Brows done! Add the tint for +10.','眉形完成！涂上指定颜色再加 10 分。')
    : complete && score<100 ? t('Undo stray marks for a closer match.','撤销偏离眉形的笔画，可以更接近目标。')
    : complete ? t('Perfect! Compare your look.','完美匹配！看看修眉前后的变化。')
    : other ? (side===-1 ? t('Left done! Switch to the right.','左眉修好了！点击右眉继续。')
                      : t('Right done! Switch to the left.','右眉修好了！点击左眉继续。'))
    : drawing ? (hint ? t('Brush over the missing part in the ring.','涂上圆圈中缺少的部分。')
      : reference ? t('Draw the right brow to match the left.','参考左眉，在右侧画出对称的眉形。')
      : t('Sweep your brush along the stencil.','沿眉形轮廓涂画。'))
    : next ? hints[tool] : t('Lift to switch tools.','松开后切换工具。');
  const primary=$('finish');
  primary.disabled=!other && !canFinish;
  primary.textContent=other ? (side===-1 ? t('Right brow →','修右眉 →') : t('← Left brow','← 修左眉'))
    : tintStep ? t('Apply ','涂上')+tint+'  +10'
    : !canFinish ? t('Reach 80% to finish','达到 80% 即可完成')
    : t('Finish look','完成造型')+'  '+'★'.repeat(stars(score));
  primary.onclick=other ? () => zoom(-side) : tintStep ? () => setTint(level.tint) : finish;
  primary.classList.toggle('perfect',score===100);
  $('asIs').hidden=!(canFinish && (tintStep || other));
  $('asIs').textContent=t('Finish ','完成 ')+'★'.repeat(stars(score));
}

// Take a single snapshot per meaningful gesture, regardless of pointer event rate.
function checkpoint() {
  if (!started) {
    started=true;
    document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{
      action:'start', mode:free ? 'free' : level.kind, level:free ? index+1 : number,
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
  if (free || drawing) {
    if (point.y>185 || (reference && point.x<=360)) { drag.last=null; return; }
    if (!drag.stroke) {
      if (tool==='pluck' && !state.strokes.length && state.shape===null) return;
      checkpoint();
      drag.stroke={erase:tool==='pluck',mirror:free && mirror,points:[],dye:state.dye,
        drawing,stencil:drawing && !reference,shape:level.shape};
      state.strokes.push(drag.stroke);
      refresh();
    }
    const points=drawing ? pencilDabs(prev,point,level.shape,!reference) : [];
    if (!drawing) {
      const n=Math.max(1,Math.ceil(Math.hypot(point.x-prev.x,point.y-prev.y)/4));
      for (let i=1;i<=n;i++) points.push({x:prev.x+(point.x-prev.x)*i/n, y:prev.y+(point.y-prev.y)*i/n});
    }
    drag.stroke.points.push(...points);
    paintStroke(drag.stroke,points);
    if (drawing) {
      if (reference) {
        // Sample the interpolated path so event frequency does not decide accuracy.
        state.marks+=points.length;
        for (const p of points) {
          if (!tasks.some(q=>(p.x-q.x)**2+(p.y-q.y)**2<=26**2)) state.strays++;
        }
      }
      const hits=inkHits(tasks,state.done,points);
      if (hits.length || reference) {
        for (const i of hits) state.done.add(i);
        if (state.done.size===tasks.length) hint=false;
        refresh();
        return;
      }
    }
    render();
    return;
  }
  const radius=Math.max(20,Math.min(38,18*box.w/$('portrait').clientWidth));
  const hits=hitTasks(tasks,state.done,tool,prev,point,radius);
  if (!hits.length) return;
  if (!drag.changed) checkpoint();
  drag.changed=true;
  hint=false;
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
    const first=!free && (guide || hint) && remaining(tool)[0];
    cursor ||= { x:first ? first.x : (reference ? 526 : box.x+166), y:first ? first.y : 95, radius:free ? 11 : 20 };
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
  if (drag || !started || (!free && progress().score<80)) return;
  const score=free ? 0 : progress().score;
  emit(!free && score>=90 ? 'win' : 'complete');
  started=false;
  if (tutorial) best('brow.intro',1);
  else if (!free) scores[number]=Math.max(scores[number],best(scoreKey(number),score));
  resultScreen();
}

function resultScreen() {
  const {score,sides}=free ? {} : progress();
  const last=number===levelCount;
  const result=free ? t('Your design','我的设计') : names[level.shape]+' · '+score+'/100';
  const tint=state.dye===level.tint ? '✓' : '✗ '+swatches[level.tint];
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
      <small>${tutorial ? t('Tutorial complete!','教学完成！') : t('Best','最高分')+' '+scores[number]+'/100'} · ${score===100 ? t('Perfect match!','完美匹配！') : t('Next star at ','下一颗星 ')+[80,90,100][stars(score)]}</small>`}
    ${action(free ? t('Save image ↓','保存图片 ↓') : last ? t('All levels →','查看全部关卡 →')
      : levelLabel(number+1)+' · '+chapters[levels[number+1].kind]+' →')}
    <div class="split">${action(free ? t('Draw again','再画一次') : t('Try again','再试一次'),'retry','alt')}
      ${free ? action(t('Choose level','选择关卡'),'salon','alt') : action(t('Share score','分享成绩'),'share','alt')}</div>
    ${free ? '' : freeButton()}`,album());
  $('album').onclick=collection;
  compose(state);
  draw($('after'),index,full);
  compose({shape:drawing && !reference ? null : level.shape,dye:free ? 1 : -1,tasks,done:new Set(),strokes:[],drawing,reference:state.reference});
  draw($('before'),index,full);
  $('reveal').oninput=e => e.target.parentElement.style.setProperty('--cut',e.target.value+'%');
  $('retry').onclick=() => start(number,free,tasks);
  if (free) {
    $('salon').onclick=collection;
    $('next').onclick=() => {
      const link=document.createElement('a');
      link.href=$('after').toDataURL('image/png');
      link.download='brow-studio.png';
      link.click();
    };
  } else {
    share(title+' · '+result);
    $('next').onclick=last ? collection : () => start(number+1);
    $('free').onclick=() => start(number,true);
  }
}

export function openLegacy(n=resumeLevel(), creative=false) {
  legacyActive=true;
  setLanguage(document.documentElement.lang==='zh-Hans' ? 'zh-Hans' : 'en');
  start(Number.isInteger(n) && levels[n] ? n : 0,creative);
}
// The studio owns the URL. Selecting Levels from a free session resumes the
// level playlist, while the legacy Free draw action remains available inside.
openLegacy();
tallPhone.addEventListener('change',() => { if (legacyActive && side && $('portrait')) zoom(side); });
$('clients').addEventListener('load',() => { if (legacyActive && $('portrait')) render(); });
