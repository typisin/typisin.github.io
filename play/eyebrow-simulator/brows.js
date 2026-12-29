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
  ][shape];
  const half = [20,16,15,24][shape] * (1 - .92*u*u) * Math.min(1,.5 + 9*u);
  return { x:58 + u*237, y:126 - rise - 10*u, half };
}

// Distribute distinct patches along both brows. Keep the same order on a retry
// so the player can practise a specific shape, with a little variation per visit.
export function assignment(index, random = Math.random) {
  const tasks = [];
  for (const side of [-1,1]) {
    for (const tool of tools) {
      const n = clients[index][tool];
      for (let i=0; i<n; i++) {
        const u = .08 + .84 * (i + .35 + random()*.3) / n;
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
