// A portrait is always 720 × 360 in world coordinates, including in the close-up views.
export const clients = [
  { name:'Mia',  shape:'Soft arch',     zh:'柔弧眉', tint:1, pluck:3, trim:0, fill:1 },
  { name:'Zoe',  shape:'High peak',     zh:'高挑眉', tint:0, pluck:3, trim:2, fill:1 },
  { name:'Ivy',  shape:'Straight silk', zh:'一字眉', tint:2, pluck:4, trim:1, fill:3 },
  { name:'Nora', shape:'Feather arc',   zh:'羽毛眉', tint:1, pluck:5, trim:3, fill:2 },
];
export const colors = ['#301925','#6b3024','#ad4f2b','#97416f','#673d99','#175b5f'];
export const tools = ['pluck','trim','fill'];

export function arch(shape, u) {
  const rise = [
    51 * Math.sin(2.93*u),
    65 * (u < .65 ? 1-((.65-u)/.65)**1.4 : 1-((u-.65)/.35)**1.3),
    11 * Math.sin(3.6*u),
    60 * Math.sin(Math.PI*u),
    48 * Math.sin(Math.PI*u) - 16 * Math.sin(2*Math.PI*u),
  ][shape];
  const half = [20,16,15,24,19][shape] * (1 - .92*u*u) * Math.min(1,.5 + 9*u);
  return { x:58 + u*237, y:126 - rise - 10*u, half };
}

// Distribute distinct patches along both brows. Keep the same order on a retry
// so the player can practise a specific shape, with a little variation per visit.
export function assignment(index, random = Math.random, counts = clients[index]) {
  const tasks = [];
  for (const side of [-1,1]) {
    for (const tool of tools) {
      const n = counts[tool];
      for (let i=0; i<n; i++) {
        const u = counts.kind==='tutorial' ? {pluck:.23,trim:.73,fill:.47}[tool]
          : .08 + .84 * (i + .35 + random()*.3) / n;
        const {x,y,half} = arch(index,u);
        const edge = (i + index + (side===1 ? 1 : 0)) % 2 ? 1 : -1;
        const offset = tool==='pluck' ? (half+18)*edge : tool==='trim' ? -half-6 : 0;
        tasks.push({ tool, side, x:360+side*x, y:y+offset, u, edge, half });
      }
    }
  }
  return tasks;
}

export function hitTasks(tasks, done, tool, from, to, radius) {
  // Drawing challenges use the pencil's ink footprint, never the much
  // larger hit area used for picking a stray hair on a phone.
  const target=tasks[0];
  if (tool==='fill' && target?.stencil!==undefined) {
    return inkHits(tasks,done,pencilDabs(from,to,target.shape,target.stencil));
  }
  const dx=to.x-from.x, dy=to.y-from.y;
  const found=[];
  tasks.forEach((p,i) => {
    if (done.has(i) || p.tool!==tool) return;
    // Distance to the entire stroke segment, even if the browser skipped frames.
    const t=Math.max(0,Math.min(1,((p.x-from.x)*dx+(p.y-from.y)*dy)/(dx*dx+dy*dy || 1)));
    if ((p.x-from.x-t*dx)**2+(p.y-from.y-t*dy)**2 <= radius**2) found.push(i);
  });
  return found;
}

export function match(tasks, done, correctTint) {
  const sides = [-1,1].map(side => {
    const count = tasks.filter(task => task.side===side).length;
    const fixed = tasks.filter((task,i) => task.side===side && done.has(i)).length;
    return Math.round(40+60*fixed/count);
  });
  return { sides, score:Math.round((sides[0]+sides[1])*.45)+(correctTint ? 10 : 0) };
}

export const stars = score => Number(score>=80) + Number(score>=90) + Number(score===100);

// Level zero is optional practice. The four original salon scores keep their
// portrait keys, even though Zoe now goes first after Mia's short tutorial.
export const levels = [
  { kind:'tutorial', face:0, shape:0, tint:1, pluck:1, trim:1, fill:1 },
  ...[1,2,3,0].map(face => ({
    ...clients[face], kind:'salon', face, shape:face,
    ...(face===0 ? {pluck:5,trim:3,fill:4} : {}),
  })),
  { kind:'stencil', face:1, shape:2, tint:2 },
  { kind:'stencil', face:2, shape:0, tint:3 },
  { kind:'stencil', face:0, shape:3, tint:5 },
  { kind:'stencil', face:3, shape:1, tint:4 },
  { kind:'mirror', face:3, shape:2, tint:0 },
  { kind:'mirror', face:1, shape:3, tint:5 },
  { kind:'mirror', face:2, shape:1, tint:4 },
  { kind:'mirror', face:0, shape:4, tint:3 },
];
export const shapes = [...clients.map(({shape,zh})=>({shape,zh})),{shape:'Swoop',zh:'流云眉'}];

export function drawingTargets(shape, mirror) {
  const targets=[];
  // Check the centre and the body of each slice of the arch. Samples are
  // 3 units apart, closer than even the narrowest part of the pencil tip.
  for (const side of mirror ? [1] : [-1,1]) {
    for (let i=0; i<79; i++) {
      const u=(i+.5)/79;
      const {x,y,half}=arch(shape,u);
      for (const offset of [0,-.42,.42]) {
        targets.push({x:360+side*x,y:y+offset*half,side,tool:'fill',half,u,shape,stencil:!mirror});
      }
    }
  }
  return targets;
}

// The painter and the score use the same ellipses. A little vertical
// stabilization near the centre helps draw narrow tails with a fingertip;
// it moves the paint itself and never awards points for unpainted gaps.
export function pencilDabs(from,to,shape,stencil) {
  const dx=to.x-from.x, dy=to.y-from.y;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/2));
  const points=[];
  for (let i=1;i<=n;i++) {
    const x=from.x+dx*i/n;
    let y=from.y+dy*i/n;
    const u=Math.max(0,Math.min(1,(Math.abs(x-360)-58)/237));
    const curve=arch(shape,u);
    if (!stencil) {
      const offset=y-curve.y;
      const strength=Math.max(0,Math.min(1,(18-Math.abs(offset))/9));
      y-=strength*Math.max(-6,Math.min(6,offset));
    }
    const half=stencil ? 25 : Math.max(3,curve.half);
    points.push({x,y,u,rx:Math.max(3,Math.min(8,half*.8)),ry:half*.9});
  }
  return points;
}

export function inkHits(tasks,done,points) {
  const hits=[];
  tasks.forEach((p,i)=>{
    if (done.has(i)) return;
    for (const q of points) {
      if (Math.abs(p.x-q.x)>q.rx || Math.abs(p.y-q.y)>q.ry) continue;
      if (((p.x-q.x)/q.rx)**2+((p.y-q.y)/q.ry)**2<=1) {
        hits.push(i);
        break;
      }
    }
  });
  return hits;
}

// A completed reference is not half the player's score. Only the hand-drawn
// side counts in mirror mode. The requested tint adds the last ten points.
export function drawingMatch(tasks,done,correctTint,mirror,marks=0,strays=0) {
  const sides=[-1,1].map(side=>{
    const count=tasks.filter(p=>p.side===side).length;
    const hits=tasks.filter((p,i)=>p.side===side && done.has(i)).length;
    return count ? Math.floor(hits*100/count) : 100;
  });
  // Forgive short overshoots at the tips. A wildly drawn stroke can cost
  // the third star, but never prevents finishing a fully covered arch.
  if (mirror && marks) {
    const penalty=Math.min(10,Math.max(0,Math.round((strays/marks-.1)*30)));
    sides[1]=Math.max(0,sides[1]-penalty);
  }
  const shapeScore=Math.round((mirror ? sides[1] : (sides[0]+sides[1])/2)*.9);
  // One unpainted slice on either side must still show a hint, not 100%.
  return {sides,score:Math.min(sides.every(n=>n===100) ? 90 : 89,shapeScore)+(correctTint ? 10 : 0)};
}
