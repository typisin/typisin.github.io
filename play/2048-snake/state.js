// Each position in trail after the head corresponds to one numbered block in body.
export const initial=()=>({rev:1,trail:[[4,4],[3,4],[2,4],[2,5],[2,6],[3,6],[4,6],[4,7],[4,8]],body:[4,8,16,2,8,4,2,8],food:[[5,4,4],[6,4,32],[1,1,2],[4,1,8],[7,1,4],[3,2,16],[0,3,8],[8,3,2],[0,6,4],[6,6,2],[8,7,8],[1,8,4],[5,8,16],[7,9,2]],spikes:[[2,2],[6,3],[7,4],[5,6],[2,9],[7,7]],score:0,peak:16,lvl:1,xp:3,turn:0,skills:[],shield:0,recharge:0,mode:'play',tip:'Go right for a triple merge!',look:3,maxChain:0});

const tile = n => Number.isInteger(n) && n >= 2 && n < 2048 && (n & (n - 1)) === 0;
const cell = p => Array.isArray(p) && p.length >= 2 &&
  Number.isInteger(p[0]) && p[0] >= 0 && p[0] < 9 &&
  Number.isInteger(p[1]) && p[1] >= 0 && p[1] < 10;

export function validRun(s) {
  if (!s || s.rev !== 1 || !['play', 'pick', 'pause'].includes(s.mode)) return false;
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
  const id=([x,y])=>9*y+x;
  const blocked=new Set([...s.trail,...s.spikes].map(id));
  if (blocked.has(id(goal))) return null;
  for (const f of s.food) if (id(f)!==id(goal)) blocked.add(id(f));
  const queue=[[s.trail[0]]];
  for (let i=0; i<queue.length; i++) {
    const path=queue[i], [x,y]=path.at(-1);
    for (const p of [[x-1,y],[x,y-1],[x,y+1],[x+1,y]]) {
      if (!cell(p) || blocked.has(id(p))) continue;
      if (id(p)===id(goal)) return [...path,p];
      blocked.add(id(p));
      queue.push([...path,p]);
    }
  }
  return null;
}
