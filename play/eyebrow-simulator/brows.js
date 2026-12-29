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
  for (const side of mirror ? [1] : [-1,1]) {
    for (let i=0; i<30; i++) {
      const u=(i+.5)/30;
      const {x,y,half}=arch(shape,u);
      targets.push({x:360+side*x,y,side,tool:'fill',half,u});
    }
  }
  return targets;
}

// A completed reference is not half the player's score. Only the hand-drawn
// side counts in mirror mode. The requested tint adds the last ten points.
export function drawingMatch(tasks,done,correctTint,mirror,marks=0,strays=0) {
  const sides=[-1,1].map(side=>{
    const count=tasks.filter(p=>p.side===side).length;
    const hits=tasks.filter((p,i)=>p.side===side && done.has(i)).length;
    return count ? Math.round(hits*100/count) : 100;
  });
  // Forgive short overshoots at the tips. A wildly drawn stroke can cost
  // the third star, but never prevents finishing a fully covered arch.
  if (mirror && marks) {
    const penalty=Math.min(10,Math.max(0,Math.round((strays/marks-.1)*30)));
    sides[1]=Math.max(0,sides[1]-penalty);
  }
  return {sides,score:Math.round((mirror ? sides[1] : (sides[0]+sides[1])/2)*.9)+(correctTint ? 10 : 0)};
}
