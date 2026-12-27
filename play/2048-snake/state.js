// Each position in trail after the head corresponds to one numbered block in body.
export const initial=()=>({rev:1,trail:[[4,4],[3,4],[2,4],[2,5],[2,6],[3,6],[4,6],[4,7],[4,8]],body:[4,8,16,2,8,4,2,8],food:[[5,4,4],[6,4,32],[1,1,2],[4,1,8],[7,1,4],[3,2,16],[0,3,8],[8,3,2],[0,6,4],[6,6,2],[8,7,8],[1,8,4],[5,8,16],[7,9,2]],spikes:[[2,2],[6,3],[7,4],[5,6],[2,9],[7,7]],score:0,peak:16,lvl:1,xp:3,turn:0,skills:[],shield:0,recharge:0,mode:'play',tip:'Go right for a triple merge!',look:3,maxChain:0});

const tile = n => Number.isInteger(n) && n >= 2 && n < 2048 && (n & (n - 1)) === 0;
const cell = p => Array.isArray(p) && p.length >= 2 &&
  Number.isInteger(p[0]) && p[0] >= 0 && p[0] < 9 &&
  Number.isInteger(p[1]) && p[1] >= 0 && p[1] < 10;

const id = ([x,y]) => y*9+x;
const distance = ([x,y],[a,b]) => Math.abs(x-a)+Math.abs(y-b);
const neighbours = ([x,y]) => [[x-1,y],[x,y-1],[x,y+1],[x+1,y]];
export const isDay = day => typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day;

// Only board generation and food drops advance this stream. Particles, music
// and the number of frames rendered must never affect another player's run.
function random(s) {
  if (!s.day) return Math.random();
  let x=s.rng;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  s.rng=x>>>0;
  return s.rng/4294967296;
}

function freeCells(s) {
  const blocked=new Set([...s.trail,...s.food,...s.spikes].map(id));
  const free=[];
  for (let x=0;x<9;x++) for (let y=0;y<10;y++) {
    if (!blocked.has(y*9+x)) free.push([x,y]);
  }
  return free;
}

// Flood empty space from the head. Mark jelly cells as reachable, but don't
// cross them: every opening target must be tappable without eating another.
function connected(s) {
  const seen=new Set([...s.trail,...s.spikes].map(id));
  const food=new Set(s.food.map(id));
  const queue=[s.trail[0]];
  for (const point of queue) {
    for (const p of neighbours(point)) {
      if (!cell(p) || seen.has(id(p))) continue;
      seen.add(id(p));
      if (!food.has(id(p))) queue.push(p);
    }
  }
  return seen.size===90;
}

export function dailyInitial(day) {
  if (!isDay(day)) throw new RangeError('Expected a UTC day (YYYY-MM-DD)');
  const s=initial();
  s.day=day;
  s.rng=Math.imul(Number(day.replaceAll('-','')),0x9e3779b1)>>>0;

  // Start with a safe opening in one of four directions. The two objects
  // on the tenth row wrap into the empty first row when transposing.
  const vertical=random(s)<.5, flipX=random(s)<.5, flipY=random(s)<.5;
  for (const p of [...s.trail,...s.food,...s.spikes]) {
    if (vertical) [p[0],p[1]]=[p[1]%9,p[0]];
    if (flipX) p[0]=8-p[0];
    if (flipY) p[1]=9-p[1];
  }
  s.look=vertical ? (flipY?1:2) : (flipX?0:3);
  s.tip='Go '+['left','up','down','right'][s.look]+' for a triple merge!';
  const value=2**(1+Math.floor(random(s)*3));
  s.body.splice(0,3,value,value*2,value*4);
  s.peak=value*4;
  s.food[0][2]=value;
  s.food[1][2]=value*8;

  // Protect the first chain, the follow-up target and its two blast spikes.
  // Each rejected swap leaves a playable layout, even on an unlucky seed.
  const free=freeCells(s).filter(p=>distance(p,s.trail[0])>1 && distance(p,s.food[0])>1);
  const movable=[s.spikes[0],...s.spikes.slice(3),...s.food.slice(2)];
  for (const p of movable) {
    const slot=Math.floor(random(s)*free.length);
    const old=p.slice(0,2);
    [p[0],p[1]]=free[slot];
    if (connected(s)) free[slot]=old;
    else [p[0],p[1]]=old;
  }
  return s;
}

export function spawnFood(s,steps=[]) {
  const free=freeCells(s);
  if (!free.length) return null;
  // In daily mode a drag and the same sequence of single moves must agree.
  const candidates=s.day || !steps.length ? free : free.filter(p=>distance(p,s.trail[0])>steps.length);
  const pool=candidates.length?candidates:free;
  const point=pool[Math.floor(random(s)*pool.length)];
  const match=random(s)<.41 || !s.food.some(f=>f[2]===s.body[0]);
  const n=match?s.body[0]:2**(1+Math.floor(random(s)*Math.max(2,Math.log2(s.peak)-1)));
  const p=[...point,n];
  s.food.push(p);
  return p;
}

export function validRun(s,day=null) {
  if (!s || s.rev !== 1 || !['play', 'pick', 'pause'].includes(s.mode)) return false;
  if (day===null) {
    if (s.day!==undefined || s.rng!==undefined) return false;
  } else if (!isDay(day) || s.day!==day || !Number.isInteger(s.rng) || s.rng<1 || s.rng>0xffffffff) return false;
  if (![s.trail,s.body,s.spikes,s.food,s.skills].every(a=>Array.isArray(a) && a.length<=90)) return false;
  if (s.trail.length !== s.body.length+1 || !s.body.length || !s.body.every(tile)) return false;
  if (![s.score,s.turn,s.maxChain,s.lvl,s.recharge,s.xp,s.look].every(n=>Number.isSafeInteger(n)&&n>=0)) return false;
  if (!tile(s.peak) || s.peak<Math.max(...s.body) || s.lvl<1 || s.look>3 || s.recharge>5 ||
    s.xp>15 || ![0,1].includes(s.shield) || typeof s.tip!=='string' || s.tip.length>120) return false;
  if (!s.skills.every(id=>[0,1,2].includes(id)) || s.skills.length!==new Set(s.skills).size) return false;
  const cells = [...s.trail, ...s.food, ...s.spikes];
  if (!cells.every(cell) || cells.length!==new Set(cells.map(([x,y])=>y*9+x)).size) return false;
  if (!s.food.every(f=>tile(f[2]))) return false;
  return s.trail.slice(1).every(([x,y],i)=>Math.abs(s.trail[i][0]-x)+Math.abs(s.trail[i][1]-y)===1);
}

// Use one path finder for highlights, tap navigation and the magnet. Other
// jellies cannot be crossed, even when they would make a shorter route.
export function openPath(s,goal) {
  if (!cell(goal)) return null;
  const blocked=new Set([...s.trail,...s.spikes].map(id));
  if (blocked.has(id(goal))) return null;
  for (const f of s.food) if (id(f)!==id(goal)) blocked.add(id(f));
  const queue=[[s.trail[0]]];
  for (let i=0; i<queue.length; i++) {
    const path=queue[i];
    for (const p of neighbours(path.at(-1))) {
      if (!cell(p) || blocked.has(id(p))) continue;
      if (id(p)===id(goal)) return [...path,p];
      blocked.add(id(p));
      queue.push([...path,p]);
    }
  }
  return null;
}
