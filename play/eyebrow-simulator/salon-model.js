// All portrait data are in the 512 × 512 coordinate system of a single guest.
// Natural hairs and pencil marks share the same geometry and scoring rules.
export const guests = [
  {name:'Mia', y:190, lift:30, width:112, depth:10, tone:'#5c281f', tool:'wax',
    ask:['Separate my brows. Keep the soft curve!','帮我分开眉心，保留自然的弧度。'], happy:['So soft! I love the shape.','弧度好柔和，我喜欢！']},
  {name:'Hugo', y:172, lift:26, width:111, depth:14, tone:'#301d24', tool:'wax',
    ask:['Two bold brows for my dinner date, please.','今晚有约会，想要两道浓眉。'], happy:['Ready for my date!','可以去赴约啦！']},
  {name:'Zuri', y:190, lift:34, width:111, depth:11, tone:'#361d23', tool:'razor',
    ask:['Tidy the edges and keep my high arch.','修掉边缘杂毛，保留高眉峰。'], happy:['The arch is just right!','眉峰刚刚好！']},
  {name:'Iris', y:189, lift:21, width:114, depth:9, tone:'#9c4929', tool:'fill',
    ask:['Fill the gaps with soft copper strokes.','请用铜棕色补齐稀疏的地方。'], happy:['Full again, and so natural!','浓密又自然！']},
  {name:'Otis', y:170, lift:23, width:114, depth:14, tone:'#90766b', tool:'trim',
    ask:['Snip those long silver tips for me.','帮我剪短翘起来的银色长眉毛。'], happy:['That looks sharp!','真精神！']},
  {name:'Vivi', y:188, lift:36, width:116, depth:10, tone:'#49203c', tool:'fill',
    ask:['Match my two arches for the runway.','要上台啦，请把两边眉峰修对称。'], happy:['Runway ready!','可以上台了！']},
];
export function clientOfDay(iso) {
  const day=Math.floor(Date.parse(iso+'T00:00:00Z')/86400000);
  return (day+2)%guests.length;
}
export function curve(id,u) {
  const g=guests[id];
  const peak=id===2 || id===5 ? .66 : .56;
  const t=Math.min(1,Math.max(0,u));
  const bend=t<peak ? 1-(1-t/peak)**(id===5 ? 1.45 : 1.9) : 1-((t-peak)/(1-peak))**1.72;
  const depth=g.depth*(1-.90*t**2)*Math.min(1,.56+6*t);
  return {x:38+g.width*t,y:g.y-g.lift*bend-8*t,depth};
}
const bins=36;
const bin=(side,u)=>Math.min(bins-1,Math.floor(Math.max(0,u)*bins))+(side>0?bins:0);
export function roots(id,day='') {
  const g=guests[id];
  let seed=(day ? Number(day.replaceAll('-','')) : 32)+id*777;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const hairs=[];
  for(const side of [-1,1]){
    for(let i=0;i<bins;i++){
      const gap=id===3 ? (side<0 ? i>=9 && i<17 : i>=21 && i<28)
        : id===5 && side>0 && i>13 && i<26;
      if(gap)continue;
      for(let j=0;j<13;j++){
        const u=(i+rnd())/bins, a=curve(id,u);
        const v=Math.min(1.014,u+.02+rnd()*.115+u*.028), b=curve(id,v);
        const z=rnd()*1.9-.91;
        const x=256+side*a.x, y=a.y+z*a.depth;
        const dx=side*Math.max(2,b.x-a.x), dy=b.y+Math.max(-1,z-(1.15-u*.9))*b.depth-y;
        hairs.push({x,y,dx,dy,bend:1.2+rnd()*2,width:.85+rnd()*.84,alpha:.32+rnd()*.54,
          bin:bin(side,u),kind:'brow',tone:id===4 && rnd()<.42?'#f3e1ce':g.tone});
      }
    }
    function flyaway(u,edge,long=false){
      const p=curve(id,u), delta=edge*(p.depth+9+rnd()*9);
      const x=256+side*p.x, y=p.y+(long ? -p.depth*.55 : delta);
      const dx=side*(2+rnd()*9),dy=long ? -14-rnd()*11 : -3-rnd()*7;
      hairs.push({x,y,dx,dy,bend:1+rnd()*2,width:long?2.1:1.42,alpha:.72+rnd()*.26,
        kind:long?'long':'stray',tone:g.tone});
    }
    const scatter=[5,17,36,0,3,11][id], tall=[0,5,0,0,34,1][id];
    for(let i=0;i<scatter;i++){
      const edge=id===2 ? 1 : i%2 ? 1 : -1;
      flyaway(.09+rnd()*.82,edge);
    }
    for(let i=0;i<tall;i++)flyaway(.06+rnd()*.77,-1,true);
  }
  // The nose bridge forms one distinct, forgiving target in the first appointment.
  if(id<=1)for(let i=0;i<(id?112:72);i++){
    const side=rnd()>.5?1:-1;
    const offset=rnd()*34;
    hairs.push({kind:'stray',x:256+side*offset,y:g.y+5+rnd()*9-offset*.16,
      dx:side*(rnd()*6+.5),dy:-10-rnd()*(id?17:11),width:1.35+rnd()*.78,
      bend:rnd()*2,alpha:.55+rnd()*.34,tone:g.tone});
  }
  return hairs;
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function segmentDistance(p,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
export function tip(h){return {x:h.x+h.dx,y:h.y+h.dy};}
export function nearest(list,p,radius) {
  let pick=null, closest=radius;
  for(const h of list){
    const d=segmentDistance(p,h,tip(h));
    if(d>radius)continue;
    const weighted=d+(h.kind==='brow' || h.kind==='ink' ? 3:0);
    if(weighted<=closest){closest=weighted;pick=h;}
  }
  return pick;
}
export function waxed(list,points,radius) {
  if(!points.length)return [];
  return list.filter(h=>points.some((p,i)=>segmentDistance(h,points[i-1]||p,p)<=radius));
}
// A guided first pass that starts on Mia's bridge tolerates a thumb sliding
// slightly beyond the indicator. Subsequent passes and freestyle are literal.
export function bridgeStroke(points,center) {
  if(!points.length || !points.some(p=>Math.abs(p.x-256)<17 && Math.abs(p.y-center)<15))return points;
  if(points.length===1)return [-16,0,16].map(dx=>({x:256+dx,y:center}));
  if(!points.every(p=>Math.abs(p.x-256)<60 && Math.abs(p.y-center)<29))return points;
  const lo=Math.min(...points.map(p=>p.x)),hi=Math.max(...points.map(p=>p.x));
  if(lo<=248 && hi>=264)return [-16,0,16].map(dx=>({x:256+dx,y:center}));
  return points;
}
export function stroke(id,p,tone,serial) {
  const g=guests[id], side=p.x<256?-1:1;
  const u=(Math.abs(p.x-256)-38)/g.width;
  const a=curve(id,u);
  const inside=u>=-.04 && u<1.035 && Math.abs(p.y-a.y)<=a.depth+3;
  // Each dab has physical width. Ink in a distant column cannot fill a gap.
  return Array.from({length:6},(_,k)=>{
    const x=p.x+side*(k-2.5)*1.28, y=p.y+(k%3-1)*3.6;
    const v=(Math.abs(x-256)-38)/g.width;
    const f=curve(id,v);
    const valid=inside && Math.abs(y-f.y)<=f.depth+3;
    const dy=valid ? curve(id,v+.047).y-f.y : -2;
    return {x,y:y+2.8,dx:side*(4+Math.sin(serial+k)),dy:dy-5,bend:1.6,width:1.84,
      tone,alpha:.85,kind:'ink',bin:valid ? bin(side,v) : undefined};
  });
}
// Measure density by position, not pointer hits. A bald patch costs coverage and
// symmetry, and stray marks are charged even if the rest of the arch is full.
export function assess(list) {
  const density=new Array(bins*2).fill(0);
  let outside=0,long=0;
  for (const h of list){
    if(h.kind==='cut')continue;
    if(h.kind==='long')long++;
    else if(h.bin===undefined)outside+=h.kind==='ink' ? .45 : 1;
    else density[h.bin]++;
  }
  const fill=density.map(n=>Math.min(1,n/7));
  const gaps=fill.filter(n=>n<.72).length;
  const missing=fill.reduce((sum,n)=>sum+1-n,0);
  const asym=fill.slice(0,bins).reduce((s,v,i)=>s+Math.abs(v-fill[i+bins]),0);
  const penalty=Math.min(48,outside*.66)+Math.min(32,long*.85)+Math.min(82,missing*2.65)+asym*.84;
  const score=Math.max(0,100-Math.ceil(penalty));
  return {score,gaps,outside:Math.ceil(outside),long};
}
