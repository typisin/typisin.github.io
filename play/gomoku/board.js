import { SIZE } from './engine.js';

export const coord = i => String.fromCharCode(65 + i % SIZE) + (1 + Math.floor(i / SIZE));
export const colorName = n => ['Empty', 'Black', 'White'][n];
const point = i => [(i % SIZE) * 100 + 50, Math.floor(i / SIZE) * 100 + 50];
const board = document.querySelector('#board');
const shine = document.querySelector('#shine');
const lens = document.querySelector('#lens');
const cells = [];
const NS = 'http://www.w3.org/2000/svg';
const el = (parent, tag, attrs) => {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
  return node;
};
const grid = document.querySelector('#grid');
for (let j = 0; j < SIZE; j++) {
  const p = j * 100 + 50;
  el(grid, 'path', {d:'M50 ' + p + 'H1450M' + p + ' 50V1450'});
  for (const edge of [-14, 1514]) {
    el(grid, 'text', {x:p,y:edge+11}).textContent = String.fromCharCode(65 + j);
    el(grid, 'text', {x:edge,y:p+11}).textContent = j + 1;
  }
}
for (const i of [48, 56, 112, 168, 176]) {
  const [cx, cy] = point(i);
  el(grid, 'circle', {cx, cy, r:10});
}
for (let i = 0; i < SIZE * SIZE; i++) {
  const b = document.createElement('button');
  b.dataset.cell = i;
  b.tabIndex = -1;
  cells.push(b);
  board.append(b);
}
for (let i = 0; i < 21; i++) {
  const firefly = document.createElement('i');
  firefly.style.cssText = 'left:' + Math.random()*100 + '%;animation-delay:-' + Math.random()*18 + 's;animation-duration:' + (11+Math.random()*12) + 's';
  document.querySelector('#scenery').append(firefly);
}

const woods = {
  wood:['#e4a052','#f6c885','#edb566','#f1be79','#d9994d'],
  dark:['#152534','#283e55','#213449','#273f55','#121e2c'],
  neon:['#1a1835','#271c48','#17162e','#251c4c','#161328'],
  ink:['#c0beb4','#eeebdf','#e5e4d9','#e4e4d7','#bcbeb8'],
};

// Paint a stable texture once per theme. SVG lines and real buttons share
// the same geometry and stay sharp when the player changes the frame size.
export function surface(theme) {
  const ctx = document.querySelector('#grain').getContext('2d');
  const grad = ctx.createLinearGradient(0,0,1100,190);
  woods[theme].forEach((c,i)=>grad.addColorStop(i/4,c));
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,1100,1100);
  let seed = 214;
  const rand = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
  if (theme === 'wood') {
    for(let j = -20; j < 1140; j += .3 + rand()*1.6) {
      const shift = (j / 90) + rand() * .16;
      ctx.strokeStyle = rand() > .49 ? '#ffe7ae' : '#893816';
      ctx.lineWidth = rand() * 2.4;
      ctx.globalAlpha = .015 + rand() * .088;
      ctx.beginPath();
      for (let y = 0; y <= 1100; y+=10) {
        const knot = Math.exp(-(((j-260)/95)**2) - (((y-702)/171)**2));
        ctx.lineTo(j+Math.sin(shift+y/240)*9 + Math.sin(shift*2.1-y/180)*6 + knot*39+rand(),y);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  const grain = ctx.getImageData(0,0,1100,1100);
  for(let i = 0; i < grain.data.length; i+=4) {
    const amount = (rand()-.5)*(theme==='ink' ? 17 : 10);
    for (let channel = i; channel < i+3; channel++) grain.data[channel]+=amount;
  }
  ctx.putImageData(grain,0,0);
}

function stone(color, extra='') {
  const s = document.createElement('i');
  s.className = 'stone ' + extra;
  s.dataset.color = color;
  return s;
}
function burst(index, offset) {
  for(let n=0;n<7;n++) {
    const dot = document.createElement('i');
    dot.className = 'spark';
    cells[index].append(dot);
    const theta = Math.random()*2*Math.PI;
    const r = 20+Math.random()*45;
    const animation = dot.animate([
      {opacity:0,transform:'scale(.4)'},{offset:.08,opacity:1},
      {opacity:0,transform:'translate('+Math.sin(theta)*r+'px,'+(Math.cos(theta)*r-18)+'px) scale(.3)'}
    ], {duration:490+Math.random()*330,delay:offset,easing:'ease-out',fill:'both'});
    animation.onfinish = () => dot.remove();
  }
}
let view = {}, hover = -1, keyboard = false, focusIndex = 112;
function ghost(i) {
  if (hover>=0) {
    const old = cells[hover];
    old.classList.remove('ghost','key');
    old.querySelector('.preview')?.remove();
  }
  hover = i;
  if (i < 0 || !view.active) return;
  const cell = cells[i];
  if (!view.position[i] && i!==view.selected) {
    cell.classList.add('ghost');
    cell.append(stone(view.turn,'preview'));
  }
  if (keyboard) {
    cell.classList.add('key');
    document.querySelector('#cursorText').textContent = coord(i) + ', ' + colorName(view.position[i]);
  }
}

export function draw(state, animate = false) {
  ghost(-1);
  view = state;
  const {position, last, active, winner, selected, marked, turn} = state;
  for(const [i,b] of cells.entries()) {
    const value = position[i];
    b.disabled = Boolean(value || !active);
    b.className = i===selected ? 'target ghost' : i===marked ? 'marked' : '';
    b.setAttribute('aria-label',coord(i)+', '+colorName(value));
    const s = b.firstElementChild;
    if (value) {
      if (!s || s.dataset.color!==String(value) || s.classList.contains('preview') || (last===i && animate)) b.replaceChildren(stone(value));
      const disk = b.firstElementChild;
      disk.classList.toggle('last',i===last && !winner.length);
      disk.classList.toggle('won',winner.includes(i));
      if (i===last && animate) {
        disk.classList.add('fresh');
        const ring = document.createElement('i');
        ring.className = 'ripple';
        ring.onanimationend = () => ring.remove();
        b.append(ring);
      }
    } else if (i===selected) b.replaceChildren(stone(turn));
    else if (s) b.replaceChildren();
  }
  shine.replaceChildren();
  if (winner.length) {
    const path = el(shine,'path',{d:'M'+point(winner[0])+'L'+point(winner.at(-1)),pathLength:1});
    if (!animate) path.style.animation='none';
    if (animate && !document.documentElement.hasAttribute('data-still')) winner.forEach((i,n)=>burst(i,n*85));
  }
  if(keyboard && active) ghost(focusIndex);
}

// An offset close-up follows a finger without covering the touch point.
// Clamp the loupe to the board edges, including all four corner moves.
function magnify(index) {
  const rect = cells[index].getBoundingClientRect();
  const table = lens.parentNode.getBoundingClientRect();
  const top = rect.top+rect.height/2-table.top;
  const left = rect.left+rect.width/2-table.left;
  lens.style.left = Math.max(0, Math.min(left-52,table.width-104))+'px';
  lens.style.top = (top > 125 ? top-125 : top+30)+'px';
  const ctx = lens.getContext('2d');
  ctx.fillStyle = woods[document.documentElement.dataset.theme][2];
  ctx.fillRect(0,0,220,220);
  const x = index % SIZE, y = Math.floor(index / SIZE);
  const gridColor = getComputedStyle(grid).color;
  const toX = col => 110+(col-x)*62, toY = row => 110+(row-y)*62;
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for(let i=0;i<SIZE;i++) {
    ctx.moveTo(toX(i),toY(0)); ctx.lineTo(toX(i),toY(14));
    ctx.moveTo(toX(0),toY(i)); ctx.lineTo(toX(14),toY(i));
  }
  ctx.stroke();
  for(let row=Math.max(0,y-1); row<=Math.min(y+1,14);row++) {
    for(let col=Math.max(0,x-1); col<=Math.min(x+1,14);col++) {
      const v = view.position[row*SIZE+col];
      const here = row===y && col===x;
      if (!v && !here) continue;
      ctx.beginPath();ctx.arc(toX(col),toY(row),27,0,Math.PI*2);
      ctx.fillStyle = (v || view.turn)===1 ? '#13141d' : '#fffbed';
      ctx.fill();
      ctx.strokeStyle = here ? (v ? '#ff6761':'#13c2a5') : '#9d8a78';
      ctx.lineWidth = here ? 6:2;
      ctx.stroke();
    }
  }
  lens.hidden = false;
}

export function resetCursor() {
  focusIndex=112;
  keyboard=false;
  lens.hidden=true;
  ghost(-1);
}

export function controls(choose,cancel) {
  let drag, lastTouch=-Infinity;
  const at = event => {
    const r = board.getBoundingClientRect();
    const x = Math.floor((event.clientX-r.left)*SIZE/r.width);
    const y = Math.floor((event.clientY-r.top)*SIZE/r.height);
    return x<0 || y<0 || x>=SIZE || y>=SIZE ? -1 : x+SIZE*y;
  };
  board.addEventListener('pointerdown',e=>{
    if (!view.active || !e.isPrimary || e.button!==0) return;
    keyboard=false;
    ghost(-1);
    if (e.pointerType==='mouse') return;
    e.preventDefault();
    drag=e.pointerId;
    board.setPointerCapture(drag);
    if (at(e)>=0) magnify(at(e));
  });
  board.addEventListener('pointermove',e=>{
    if(!view.active) return;
    const i=at(e);
    if(e.pointerId===drag) {
      if (i<0) lens.hidden=true;
      else magnify(i);
    } else if(e.pointerType==='mouse' && !e.buttons && i!==hover) {
      keyboard=false; ghost(i);
    }
  });
  board.addEventListener('pointerleave',()=>{ if (!keyboard) ghost(-1); });
  board.addEventListener('lostpointercapture',()=>{ drag=undefined; lens.hidden=true; });
  board.addEventListener('pointerup',e=>{
    if (e.pointerId!==drag) return;
    lastTouch=performance.now();
    lens.hidden=true;
    drag=undefined;
    const i=at(e);
    if (i>=0 && view.active) choose(i,true);
  });
  board.addEventListener('click',e=>{
    // Legacy WebKit may synthesize an untyped mouse click after pointerup.
    if (e.pointerType==='touch' || e.pointerType==='pen' || e.sourceCapabilities?.firesTouchEvents ||
        (!e.pointerType && performance.now()-lastTouch<500)) return;
    const i=Number(e.target.closest('[data-cell]')?.dataset.cell);
    if (view.active && Number.isInteger(i)) { focusIndex=i; choose(i,false); }
  });
  board.addEventListener('focus',()=>{
    if (board.matches(':focus-visible')) {keyboard=true;ghost(focusIndex);}
  });
  board.addEventListener('blur',()=>{keyboard=false;ghost(-1);});
  board.addEventListener('keydown',e=>{
    if(!view.active || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==='Escape') {cancel();return;}
    if (['Enter',' '].includes(e.key)) {
      e.preventDefault();
      if(!e.repeat) choose(focusIndex,false);
      return;
    }
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    if(e.key==='ArrowLeft' && focusIndex%SIZE) focusIndex--;
    if(e.key==='ArrowRight' && focusIndex%SIZE<SIZE-1) focusIndex++;
    if(e.key==='ArrowUp' && focusIndex>=SIZE) focusIndex-=SIZE;
    if(e.key==='ArrowDown' && focusIndex<SIZE*(SIZE-1)) focusIndex+=SIZE;
    keyboard=true;
    ghost(focusIndex);
  });
}
