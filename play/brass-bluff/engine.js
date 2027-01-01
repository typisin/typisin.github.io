// A cylinder has six slots. Shot indices keep increasing across a reload
// so the current round and its seating survive a dodge.
export const seats=[0,1,2,3];
export const clues=['peek','lens','pair','parity','tail','map','bell'];
export const moves=['shift','spin','flip','push','pull','hop','cut','veil'];
export const tricks=['steal','draw','raid','barter','dig','redraw','dice'];
export const afters=['lock','seat','ward','reverse','last','first','trap','wheel'];
export const deck=[...clues,...moves,...tricks,...afters];
export const counts=Object.fromEntries(deck.map(key=>[key,1]));
export const targeted=['steal','raid','barter','seat','first'];
export const seating=['seat','first','last','reverse'];
const saveMode='cycle';
function random(g){
  g.rng=(Math.imul(1664525,g.rng)+1013904223)>>>0;
  return g.rng/4294967296;
}
// Keep adjacent calendar days from producing almost identical openings.
export function dateSeed(date){
  const stream={rng:Number(date.replaceAll('-',''))};
  for(let i=0;i<5;i++)random(stream);
  return stream.rng;
}
function shuffle(g,list){
  for(let i=list.length-1;i>0;i--)exchange(list,i,Math.floor(random(g)*(i+1)));
}
function exchange(a,i,j){[a[i],a[j]]=[a[j],a[i]]}
function take(list,card){
  const i=list.indexOf(card);
  if(i<0)throw Error('Missing card '+card);
  return list.splice(i,1)[0];
}
export const round=g=>g.deals.length;
const cylinderEnd=g=>g.dodger===null?6:12;
export const remaining=g=>cylinderEnd(g)-g.shots.length;
export const dodgeCost=2;
const nextStart=g=>round(g)*g.seats.length;
export const nextOrder=g=>g.order.slice(nextStart(g),nextStart(g)+g.seats.length);
export function nextSeat(g){
  const index=g.shots.length+Number(g.phase==='before');
  return g.phase==='end'||g.phase==='break'||index>=cylinderEnd(g)?null:g.order[index];
}
// Each seat keeps its own weights for the remaining positions. A partial clue
// narrows those weights; a public move permutes them without leaking the index.
const sum=a=>a.reduce((n,v)=>n+v,0);
function probability(weights,i=0){return weights[i]/sum(weights)}
export function risk(g,id=0){
  if(g.phase==='end'||g.phase==='break')return null;
  return probability(g.weights[id]);
}
function updateMemory(g){
  g.knowledge=g.weights.map(w=>w[0]===0?false:sum(w)===w[0]?true:null);
}
function testClue(type,i,left){
  switch(type){
    case 'lens':return i===1;
    case 'pair':return i<2;
    case 'parity':return (6-left+i)%2===0;
    case 'tail':return i===left-1;
    case 'map':return i<Math.ceil(left/2);
    default:return i===0;
  }
}
function informative(key,w){
  const possible=w.map((n,i)=>n?testClue(key,i,w.length):null);
  return possible.includes(true)&&possible.includes(false);
}
function moved(key,w){
  const a=w.slice(),half=Math.ceil(a.length/2);
  switch(key){
    case 'spin':return a.fill(1);
    case 'veil':a[0]=a[1]=(a[0]+a[1])/2;break;
    case 'shift':exchange(a,0,1);break;
    case 'flip':a.reverse();break;
    case 'push':a.unshift(a.pop());break;
    case 'pull':a.push(a.shift());break;
    case 'hop':exchange(a,0,2);break;
    case 'cut':return a.slice(half).concat(a.slice(0,half));
  }
  return a;
}
export function moveRisk(g,key,id=0){return probability(moved(key,g.weights[id]))}
function dealRound(g){
  const cards=seats.map(()=>null);
  for(const id of g.seats){
    // A first-round draw completes the hand with a third kind of skill.
    // In later rounds every unspent card in the deck is eligible.
    let card;
    if(g.version===3&&!g.deals.length){
      const wantsMove=!g.hands[id].some(k=>moves.includes(k));
      const candidates=g.stock.filter(k=>wantsMove?moves.includes(k):tricks.includes(k)||afters.includes(k));
      const pick=(!id&&candidates.findLast(k=>!g.seen.includes(k)))||candidates.at(-1);
      card=take(g.stock,pick);
    }else card=g.stock.pop();
    if(!card)throw Error('Round draw was not reserved');
    g.hands[id].push(card);
    cards[id]=card;
  }
  g.deals.push(cards);
}
export function createMatch(seed){return makeGame(seed,false)}
function makeGame(seed,legacy){
  return startBout({version:legacy?2:3,mode:saveMode,seed:seed>>>0,rng:seed>>>0,
    alive:[...seats],out:[],bouts:[],commands:[],seen:[]});
}
function loadCylinder(g){
  g.bullet=g.shots.length+Math.floor(random(g)*6);
  g.weights=seats.map(()=>Array(6).fill(1));
  updateMemory(g);
}
function startBout(g,kept=null){
  const players=[...g.alive],order=[];
  while(order.length<6)order.push(...players);
  const stock=g.version===2?legacyDeck():[...deck];
  Object.assign(g,{seats:players,order,stock,kept,
    hands:seats.map(()=>[]),deals:[],discard:[],turn:players[0],phase:'before',
    shots:[],events:[],dodger:null,warded:[],
    sealed:false,trapped:false,peeked:false,used:false});
  loadCylinder(g);
  shuffle(g,stock);
  if(g.version===2){
    for(const id of players)g.hands[id].push(take(stock,'peek'));
    if(kept)g.hands[0].push(take(stock,kept));
    for(const id of players)if(id!==0||!kept)g.hands[id].push(stock.pop());
  }else{
    // Reserve the one physical carry before anyone draws. A carried clue
    // fills the clue slot; any other carry fills the second starter.
    if(kept)take(stock,kept);
    for(const group of [clues,moves])for(const id of players){
      const carry=!id&&kept&&(group===clues)===clues.includes(kept);
      const pool=stock.filter(k=>group.includes(k));
      const card=carry?kept:take(stock,(!id&&pool.find(k=>!g.seen.includes(k)))||pool[0]);
      g.hands[id].push(card);
    }
  }
  dealRound(g);
  g.seen.push(...g.hands[0]);
  return g;
}
// One reload can bring the maximum to 12 shots, with no extra opening hand.
export const requiredCards=(n,shots=6)=>n*(2+Math.ceil(shots/n));
function spare(g){
  const n=g.seats.length;
  return g.stock.length-(requiredCards(n,12)-n*(2+round(g)));
}
export function options(g){
  if(g.phase==='end')return [];
  if(g.phase==='break'){
    const carry=g.alive.includes(0)?[...new Set(g.hands[0])].map(keep=>({type:'continue',keep})):[];
    return [{type:'continue'},...carry];
  }
  const id=g.turn,pre=g.phase==='before',left=remaining(g),hand=g.hands[id];
  const list=[{type:pre?'fire':'pass'}];
  if(pre&&left===1&&g.dodger===null&&g.version===3&&hand.length>=dodgeCost)list.push({type:'dodge'});
  if(pre?(g.sealed||left===1):g.trapped)return list;
  for(const type of hand){
    if(g.version===2&&list.some(a=>a.type===type))continue;
    if(clues.includes(type)){
      if(pre&&!g.peeked&&(type==='bell'||informative(type,g.weights[id])))list.push({type});
      continue;
    }
    if(g.used||(!pre&&moves.includes(type))||(pre&&afters.includes(type)))continue;
    if(seating.includes(type)&&nextStart(g)>=cylinderEnd(g))continue;
    if(targeted.includes(type)){
      for(const to of g.seats){
        if(id===to||g.warded.includes(to))continue;
        if(['steal','raid','barter'].includes(type)&&!g.hands[to].length)continue;
        if(type==='first'&&nextOrder(g)[0]===to)continue;
        list.push({type,to});
      }
      continue;
    }
    if(type==='hop'&&left<3)continue;
    if(['lock','trap'].includes(type)&&(left<2||g.warded.includes(nextSeat(g))))continue;
    if(type==='last'&&nextOrder(g).at(-1)===id)continue;
    if(type==='dig'&&!g.discard.length)continue;
    if(type==='draw'&&spare(g)<2)continue;
    if(type==='redraw'&&(hand.length<2||spare(g)<hand.length-1))continue;
    if(type==='dice'&&(!g.stock.some(k=>clues.includes(k))||spare(g)<1))continue;
    if(type==='wheel'&&g.seats.filter(i=>!g.warded.includes(i)).length<2)continue;
    list.push({type});
  }
  return list;
}
function skill(g,e){
  const {type,to,id}=e,hand=g.hands[id],pos=g.shots.length,left=remaining(g);
  take(hand,type);
  if(clues.includes(type)){
    g.peeked=true;
    e.live=testClue(type,g.bullet-pos,left);
    for(const seat of type==='bell'?seats:[id]){
      g.weights[seat]=g.weights[seat].map((n,i)=>testClue(type,i,left)===e.live?n:0);
    }
  }else g.used=true;
  if(moves.includes(type)){
    if(type==='spin')g.bullet=pos+Math.floor(random(g)*left);
    else if(type==='veil'){
      const swap=random(g)<.5;
      if(swap&&g.bullet<pos+2)g.bullet=pos+1-(g.bullet-pos);
    }else{
      const indices=Array.from({length:left},(_,i)=>pos+i);
      g.bullet=pos+moved(type,indices).indexOf(g.bullet);
    }
    g.weights=g.weights.map(w=>moved(type,w));
  }
  if(type==='steal'||type==='raid'){
    const cards=g.hands[to];
    e.card=cards.splice(Math.floor(random(g)*cards.length),1)[0];
    if(type==='steal')hand.push(e.card);else g.discard.push(e.card);
  }
  if(type==='barter')exchange(g.hands,id,to);
  if(type==='draw')hand.push(...(e.cards=g.stock.splice(-2)));
  if(type==='redraw'){
    const size=hand.length;
    g.discard.push(...hand.splice(0));
    hand.push(...(e.cards=g.stock.splice(-size)));
  }
  if(type==='dice')hand.push(e.card=take(g.stock,g.stock.find(k=>clues.includes(k))));
  if(type==='dig')hand.push(e.card=g.discard.pop());
  if(type==='ward')g.warded.push(id);
  if(type==='lock'||type==='trap')e.to=nextSeat(g);
  if(type==='wheel'){
    const group=g.seats.filter(i=>!g.warded.includes(i));
    const hands=group.map(i=>g.hands[i]);
    group.forEach((s,i)=>g.hands[s]=hands[(i+group.length-1)%group.length]);
  }
  if(seating.includes(type)){
    const order=nextOrder(g);
    if(type==='seat')exchange(order,order.indexOf(id),order.indexOf(to));
    if(type==='last')order.push(take(order,id));
    if(type==='first')order.unshift(take(order,to));
    if(type==='reverse')order.reverse();
    g.order.splice(nextStart(g),order.length,...order);
  }
  g.discard.push(type);
  updateMemory(g);
}
function advance(g,previous){
  const pos=g.shots.length;
  if(pos===nextStart(g))dealRound(g);
  g.turn=g.order[pos];g.phase='before';g.used=false;g.peeked=false;
  g.sealed=previous==='lock';g.trapped=previous==='trap';
  g.warded=g.warded.filter(i=>i!==g.turn);
}
export function play(g,input){
  const action=options(g).find(a=>a.type===input.type&&a.to===input.to&&a.keep===input.keep);
  if(!action)throw Error('Illegal action '+input.type+' in '+g.phase);
  const {type}=action,id=g.turn,pos=g.shots.length;
  const e={...action,id,n:pos+(g.phase==='before'?1:0),round:round(g)};
  g.commands.push(action);
  if(type==='continue'){
    const {shots,events,deals,order,seats,turn,kept}=g;
    g.bouts.push({shots,events,deals,order,seats,turn,kept});
    return startBout(g,action.keep);
  }
  if(type==='pass'){
    advance(g,g.events.at(-1)?.type);
    return g;
  }
  if(type==='dodge'){
    e.live=true;
    e.cards=g.hands[id].splice(0);
    g.discard.push(...e.cards);
    g.shots.push({id,live:true,dodged:true});
    g.dodger=id;
    while(g.order.length<cylinderEnd(g))g.order.push(...g.seats);
    loadCylinder(g);
    advance(g,type);
  }else if(type==='fire'){
    e.live=g.bullet===pos;
    g.shots.push({id,live:e.live});
    if(e.live){
      const lost=g.seats.indexOf(id);
      g.out.push(id);
      g.alive=[...g.seats.slice(lost+1),...g.seats.slice(0,lost)];
      g.discard.push(...g.hands[id].splice(0));
      g.phase=g.alive.length>1?'break':'end';
    }else{
      g.phase='after';
      for(const weights of g.weights)weights.shift();
      updateMemory(g);
    }
    g.used=false;g.sealed=false;
  }else skill(g,e);
  g.events.push(e);
  return g;
}
// The AI sees only its own information, legal actions, and public counts.
export function perspective(g){
  const id=g.phase==='break'?0:g.turn;
  return {id,phase:g.phase,hand:[...g.hands[id]],sizes:g.hands.map(h=>h.length),
    known:g.knowledge[id],weights:[...g.weights[id]],left:remaining(g),
    order:[...g.order],nextStart:nextStart(g),end:cylinderEnd(g),choices:options(g)};
}
export function decide(v){
  const {id,phase,choices,order,sizes,nextStart,weights}=v;
  if(phase==='break')return choices[0];
  const get=type=>choices.find(a=>a.type===type);
  const best=keys=>keys.map(get).find(Boolean);
  const target=type=>choices.filter(a=>a.type===type).sort((a,b)=>sizes[b.to]-sizes[a.to])[0];
  if(phase==='before'){
    if(get('dodge'))return get('dodge');
    const info=best(['peek','bell','pair','parity','map','lens','tail']);
    if(info)return info;
    const safer=choices.filter(a=>moves.includes(a.type)).map(a=>[a,probability(moved(a.type,weights))])
      .sort((a,b)=>a[1]-b[1])[0];
    if(safer&&safer[1]<probability(weights))return safer[0];
    if(id===3&&target('steal'))return target('steal');
    if(!v.known)return best(['dice','draw'])||choices[0];
  }else{
    const next=order.indexOf(id,nextStart);
    const seat=choices.find(a=>a.type==='seat'&&order.indexOf(a.to,nextStart)>next);
    if(next!==-1&&next<v.end&&(seat||get('last')))return seat||get('last');
    if(get('lock'))return get('lock');
    const trade=target('barter');
    if(trade&&sizes[trade.to]>=sizes[id])return trade;
    return target('steal')||target('raid')||best(['ward','draw','dig','dice','trap','first','wheel','redraw','reverse'])||choices[0];
  }
  return choices[0];
}
export function autoPlay(g){return play(g,decide(perspective(g)))}
export function snapshot({version,seed,mode,commands,migratedAt}){
  return {version,seed,mode,commands:[...commands],...(migratedAt==null?{}:{migratedAt})};
}
// Replay old command logs against the old deal only up to their migration
// point. Keep each existing card's first owner and replace duplicate copies.
function legacyDeck(){
  return ['peek','shift','spin','steal','lock','seat'].flatMap((k,i)=>Array([7,4,4,4,3,2][i]).fill(k));
}
function upgrade(g){
  g.version=3;g.migratedAt=g.commands.length;
  const available=deck.filter(k=>!g.hands.flat().includes(k)&&!g.discard.includes(k));
  shuffle(g,available);
  const used=new Set();
  for(const hand of g.hands)for(let i=0;i<hand.length;i++){
    if(used.has(hand[i]))hand[i]=available.pop();
    used.add(hand[i]);
  }
  g.discard=g.discard.filter(k=>!used.has(k)&&used.add(k));
  g.stock=available;
}
export function restore(s,mode=saveMode){
  // Two cylinders per bout at most. Ten clicks (up to five actions each),
  // one dodge, one elimination and two intermissions across the match.
  const limit=3*(10*5+2)+2;
  if(!s||![2,3].includes(s.version)||s.mode!==saveMode||mode!==saveMode||!Number.isInteger(s.seed)||
    s.seed<0||s.seed>4294967295||!Array.isArray(s.commands)||s.commands.length>limit)return null;
  const at=s.version===2?s.commands.length:s.migratedAt;
  if(at!=null&&(!Number.isInteger(at)||at<0||at>s.commands.length))return null;
  const g=makeGame(s.seed,at!=null);
  try{
    for(let i=0;i<=s.commands.length;i++){
      if(i===at)upgrade(g);
      if(i<s.commands.length)play(g,s.commands[i]);
    }
  }catch{return null}
  return g;
}
