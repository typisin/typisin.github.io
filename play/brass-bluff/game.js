import {createMatch,dateSeed,deck,clues,moves,tricks,afters,targeted,seating,moveRisk,seats,play,options,round,remaining,nextSeat,nextOrder,risk,decide,perspective,autoPlay,snapshot,restore,dodgeCost} from './engine.js';
import {sound as fx,enable,configure,speak,stopLine,tension,hasVoice} from './sound.js';
import {createDialogue} from './dialogue.js';
import {script} from './copy.js';

const $=id=>document.getElementById(id), dialog=$('popup'), stage=$('game');
// Keep every sheet for the lifetime of this document. The static preview
// sends no-store, and hands, previews and stamps get rebuilt on each turn.
const sheets={};
async function loadSheet(key,file){
  try{
    const response=await fetch(file);
    if(!response.ok)throw Error(file);
    const url=URL.createObjectURL(await response.blob());
    const img=new Image();
    img.src=url;
    try{await img.decode()}catch(error){URL.revokeObjectURL(url);throw error}
    sheets[key]=img;
    document.documentElement.style.setProperty('--art-'+key,'url("'+url+'")');
  }catch{
    // Retry via the image loader if fetching or decoding the blob failed.
    document.documentElement.style.setProperty('--art-'+key,'url("'+file+'")');
    window.addEventListener('online',()=>loadSheet(key,file),{once:true});
  }
}
loadSheet('a','icons.webp');
loadSheet('b','icons-b.webp');
loadSheet('c','icons-c.webp');
const prefix='tappzo:brass-bluff:2:';
function read(key){try{return JSON.parse(localStorage.getItem(prefix+key))}catch{return null}}
function write(key,value){try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}catch{return false}}
const params=new URLSearchParams(location.search);
const day=()=>new Date().toISOString().slice(0,10);
const slot=params.get('daily')==='today'?'daily':'cycle';
let lang=read('lang')==='zh'?'zh':'en';
const t=(zh,en)=>lang==='zh'?zh:en;
const paces=['manual','normal','fast'],savedPace=read('pace');
let pace=paces.includes(savedPace)?savedPace:'normal';
let copy=script(t);
const defaults={voice:86,music:32,shots:65,effects:read('effects')===true?32:0};
const mix={...defaults};
const savedMix=read('mix');
// Older saves had no gun volume. Preserve an explicit Mute all across upgrades.
if(savedMix?.shots==null&&['voice','music','effects'].every(k=>savedMix?.[k]===0))mix.shots=0;
for(const k of Object.keys(mix))if(Number.isFinite(savedMix?.[k]))mix[k]=Math.max(0,Math.min(100,savedMix[k]));
const muted=()=>!Object.values(mix).some(Boolean);
configure(mix,lang);
const name=id=>id===0?t('你','You'):copy.names[id];
const label=key=>copy.skills[key][0];
const icon=id=>'<svg aria-hidden="true" class="icon"><use href="#'+id+'"/></svg>';
const btn=(cmd,text,cls='',value='',attrs='')=>'<button type="button" data-do="'+cmd+'" data-val="'+value+'" class="'+cls+'" '+attrs+'>'+text+'</button>';
const tool=(cmd,title,symbol=cmd)=>btn(cmd,icon(symbol),'tool','','aria-label="'+title+'" title="'+title+'"');
const signal=action=>document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{action}}));
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let g,timer,animation,playProp,scene='rest',introAt,stored=true,sessionDay='',loadTimers=[];
let markGain=null,keep=null,spoken='',shotCue,currentShot;
const chooseCue=createDialogue(hasVoice);
const INTRO=4500;
const last=()=>g.events.at(-1);
const allowed=type=>options(g).filter(a=>a.type===type);
const finished=()=>g.phase==='break'||g.phase==='end';
const watching=()=>!g.alive.includes(0)&&g.phase!=='end';
const finalTable=()=>g.phase==='end';
const playerRank=()=>g.out.includes(0)?seats.length-g.out.indexOf(0):finalTable()?1:'';
const rankLine=()=>t('你的名次 · 第 '+playerRank()+' 名','Your rank · #'+playerRank());
const boutNo=()=>g.bouts.length+1;
const boutName=n=>t('第 '+n+' 局','Bout '+n);
const roundName=n=>t('第 '+n+' 轮','Round '+n);
const rivals=()=>seats.filter(id=>id&&g.seats.includes(id));
const portrait=id=>$('seats').querySelector('[data-seat="'+id+'"]');
const own=()=>!g.turn&&!finished()&&scene==='rest';
const persist=()=>stored=write(slot,{...snapshot(g),day:sessionDay,...(keep?{keep}:{})});
const isBusy=()=>scene!=='rest';

function setScene(type,ms=0,aim){
  if(currentShot?.aim.self)tension();
  scene=type;stage.dataset.scene=type;
  const duration=motion.matches?0:ms;
  if(type==='fire')currentShot={aim,duration,start:performance.now()};
  else{delete stage.dataset.aim;delete stage.dataset.dodge;delete stage.dataset.whisper;currentShot=null}
  playProp?.(type,duration,0,aim);
}
function openMatch(fresh=false){
  close();clearTimeout(timer);clearTimeout(animation);stopIntro();
  stopLine();spoken='';clearTimeout(shotCue);
  sessionDay=slot==='daily'?day():'';
  if(sessionDay)document.documentElement.dataset.daily=sessionDay;
  else delete document.documentElement.dataset.daily;
  let save=read(slot);
  const seed=sessionDay?dateSeed(sessionDay):Math.floor(Math.random()*4294967296);
  // Previous daily saves used the same first deal with a prefixed RNG shuffle.
  if(sessionDay&&save?.mode==='daily'&&save.version===2)save={...save,mode:'cycle',seed};
  const resume=!fresh&&save?.day===sessionDay?restore(save):null;
  g=resume||createMatch(seed);
  markGain=null;
  keep=resume?.phase==='break'&&!watching()&&g.hands[0].includes(save.keep)?save.keep:null;
  persist();
  setScene('rest');
  if(!resume)intro();
  render();
}
function intro(){
  introAt=performance.now();
  const duration=motion.matches?1000:INTRO;
  const el=$('curtain');el.hidden=false;
  el.querySelector('.poster small').textContent='✦  '+boutName(boutNo())+' / 3  ✦';
  el.querySelector('h1').textContent=g.seats.length===2?t('最后对决','Showdown'):
    g.seats.length===3?t('三人留席','Three remain'):t('哑火酒馆','Brass Bluff');
  el.querySelector('b').textContent=t(g.seats.length+' 人 · 一把枪 · 一发实弹',g.seats.length+' players · One gun · One bullet');
  el.querySelector('.intro-line span').textContent=boutNo()===1?
    t('每局淘汰一人，最后的幸存者获胜。','One player out each bout. Last one standing wins.'):
    (watching()?t('观战中','Spectating'):t('重新装弹','Fresh cylinder'))+' · '+t(name(g.turn)+'先手',name(g.turn)+' up first');
  if(last()?.type==='dodge'){
    const who=name(last().id);
    el.querySelector('h1').textContent=t('擦肩而过','Close Call');
    el.querySelector('b').textContent=t(who+'弃掉 '+last().cards.length+' 张牌，躲过了第六枪！',who+' dodged shot six and lost '+last().cards.length+' cards.');
    el.querySelector('.intro-line span').textContent=t('重新装弹，'+name(g.turn)+'接枪。本局不能再闪避。','Reloading. Next up, '+name(g.turn)+'. No more dodges this bout.');
  }
  el.querySelector('button').textContent=t('跳过片头  ›','Skip intro  ›');
  $('sparks').innerHTML=Array.from({length:36},(_,i)=>'<i style="--a:'+i*137+'deg;--d:'+(i%7+1)*.042+'s;--l:'+(18+i%7*3)+'vmin"></i>').join('');
  setScene('intro',duration);
  if(!motion.matches)for(const [time,key] of [[480,'card'],[1420,'block'],[1790,'card'],[2080,'card'],[2270,'card'],[2490,'card'],[2820,'card'],[3600,'safe']])
    loadTimers.push(setTimeout(()=>fx(key),time));
  animation=setTimeout(finishIntro,duration);
}
function stopIntro(){
  loadTimers.forEach(clearTimeout);loadTimers=[];$('curtain').hidden=true;
}
function finishIntro(){
  clearTimeout(animation);stopIntro();
  // At a four-seat table the sixth shot lands halfway through round two.
  if(!motion.matches&&(last()?.type!=='dodge'||last().round!==round(g)))dealFX();
  else{setScene('rest');render()}
}
// The rules deal exactly once. The animation presents those cards, never
// mutating the deal or re-running a draw on resume or skip.
function finishDeal(){
  clearTimeout(animation);
  $('deal').replaceChildren();
  setScene('rest');render();
}
function dealFX(){
  if(motion.matches)return;
  clearTimeout(timer);setScene('deal');render();
  const first=g.deals.length===1;
  const stack=$('deck').getBoundingClientRect(),board=stage.getBoundingClientRect();
  const pile=$('deal'), count=first?3:1, gap=pace==='fast'?54:122, flight=pace==='fast'?240:480;
  const selfCards=[...$('hand').querySelectorAll('.skill')];
  const ownTargets=first?selfCards:selfCards.filter(card=>card.dataset.val===g.deals.at(-1)[0]).slice(-1);
  const participants=rivals();
  if(g.seats.includes(0))participants.push(0);
  ownTargets.forEach(card=>card.style.opacity=0);
  for(const id of rivals())portrait(id).querySelector('.count').lastChild.textContent=g.hands[id].length-count;
  for(let pass=0;pass<count;pass++)for(const [i,id] of participants.entries()){
    const delay=(pass*participants.length+i)*gap;
    const target=id?portrait(id).querySelector('.tag'):ownTargets[pass];
    const dest=target.getBoundingClientRect(),back=document.createElement('div');
    back.className='back flying';back.dataset.seat=id;
    if(!id)back.dataset.key=target.dataset.val;
    const x=stack.x+stack.width/2,y=stack.y+stack.height/2;
    const dx=dest.x+dest.width/2-x,dy=dest.y+dest.height/2-y-(id?dest.height:0);
    const w=Math.min(82,stack.width),h=w*1.38;
    Object.assign(back.style,{width:w+'px',height:h+'px',left:x-board.x-w/2+'px',top:y-board.y-h/2+'px'});
    pile.append(back);
    const scale=id?.63:Math.max(.9,dest.width/w);
    const arc=back.animate([
      {transform:'rotateX(34deg) rotateZ(9deg)',opacity:0},
      {transform:'translate('+dx*.18+'px,'+(dy*.18-34)+'px) rotateZ(-14deg)',opacity:1,offset:.18},
      {transform:'translate('+dx*.8+'px,'+(dy*.8-26)+'px) rotateZ(6deg) scale('+scale+')',opacity:1,offset:.77},
      {transform:'translate('+dx+'px,'+dy+'px) scale('+scale+') rotateY('+(id?0:90)+'deg)',opacity:id?.07:1}
    ],{duration:flight,delay,fill:'both',easing:'ease-out'});
    arc.onfinish=()=>{
      if(!back.isConnected)return;
      back.remove();
      if(id){
        const el=target.querySelector('.count');el.lastChild.textContent=g.hands[id].length-count+pass+1;
        el.animate([{scale:1.6,color:'#ffce66'},{scale:1}],{duration:195});
      }else{
        target.style.opacity=1;
        target.animate([{transform:'perspective(460px) rotateY(-85deg)'},{transform:'perspective(460px) rotateY(0deg)'}],{duration:195});
      }
      fx('card');
    };
  }
  animation=setTimeout(finishDeal,(count*participants.length-1)*gap+flight+240);
}
function rivalReady(){
  return !dialog.open&&!isBusy()&&!document.hidden&&g.turn!==0&&(g.phase==='before'||g.phase==='after');
}
function rivalSkill(){
  const e=last();
  return e?.id===g.turn&&e.n===g.shots.length+Number(g.phase==='before')&&copy.skills[e.type];
}
function schedule(){
  clearTimeout(timer);
  if(dialog.open||isBusy()||document.hidden||pace==='manual')return;
  if(watching()&&g.phase==='break'){
    timer=setTimeout(nextBout,pace==='fast'?1900:4000);
    return;
  }
  if(!rivalReady())return;
  // Give a revealed skill the longest reading window, even if the next
  // action is just passing. Reopening the table restarts that window.
  const delay=rivalSkill()?2800:g.phase==='after'?2400:mix.voice&&spoken?2260:2000;
  timer=setTimeout(()=>{
    if(rivalReady()&&pace!=='manual')commit(decide(perspective(g)));
  },pace==='fast'?340:delay);
}
function nextBout(){
  if(g.phase!=='break'||dialog.open||isBusy()||document.hidden)return;
  clearTimeout(timer);stopLine();spoken='';
  play(g,keep?{type:'continue',keep}:{type:'continue'});
  keep=null;markGain=null;persist();
  intro();render();
}
function announceResult(){
  const won=g.alive.includes(0);
  signal(won?'win':'over');
}
function finishSpectating(){
  if(!watching()||isBusy()||dialog.open)return;
  clearTimeout(timer);stopLine();
  // Run the same AI decisions as the animated game, including each new deal.
  while(g.phase!=='end')autoPlay(g);
  persist();announceResult();setScene('rest');render();
}
function rivalControls(){
  if(pace==='manual')return btn('step',t('下一步','Next step'),'gold small')+
    btn('pace',t('自动继续','Resume'),'small','normal');
  return btn('pace',t('逐步查看','Step mode'),'small','manual')+
    (pace==='fast'?btn('pace',t('减速','Slow down'),'gold small','normal'):btn('pace',t('加速','Speed up'),'small','fast'));
}
function fallbackAim({measure,self},duration){
  const prop=$('prop');
  function frames(){
    if(self&&!motion.matches){
      const box=prop.getBoundingClientRect(),area=stage.getBoundingClientRect();
      const x=area.x+area.width/2-box.x-box.width/2,y=area.y+area.height*.45-box.y-box.height/2;
      const zoom=Math.min(area.width,area.height)*.52/prop.querySelector('.fallback').offsetWidth;
      return [{transform:'none'},{transform:`translate(${x}px,${y}px) scale(${zoom*.54})`,offset:.38},
        {transform:`translate(${x}px,${y}px) scale(${zoom})`,offset:.78},
        {transform:`translate(${x}px,${y}px) scale(${zoom*.95})`,offset:.88},{transform:'none'}];
    }
    const {x,y}=measure();
    const bearing=Math.atan2(x,-y)*180/Math.PI;
    const hold=self?'scale(1.17)':'translate('+x*.19+'px,'+y*.19+'px) rotate('+bearing+'deg) scale(.82)';
    return motion.matches?[{transform:hold},{transform:hold}]:[
      {transform:'none',easing:'ease-in-out'},
      {transform:hold,offset:.43},{transform:hold,offset:.78,easing:'ease-in-out'},
      {transform:'none'}
    ];
  }
  const action=prop.querySelector('.fallback').animate(frames(),{duration});
  if(!window.ResizeObserver)return;
  const observer=new ResizeObserver(()=>{
    if(scene==='fire')action.effect.setKeyframes(frames());
  });
  observer.observe(prop);
  action.onfinish=action.oncancel=()=>observer.disconnect();
}
function commit(a){
  clearTimeout(timer);close();clearTimeout(timer);
  markGain=null;
  const dodge=a.type==='dodge';
  if(a.type!=='fire'&&!dodge)return apply(a);
  // Target the firing seat. A previous card's target has no bearing on this shot.
  const self=g.turn===0,live=g.bullet===g.shots.length;
  // Suspense follows the public chamber count. The outcome stays hidden until the hammer falls.
  const duration=motion.matches?230:self?5400+300*(6-remaining(g)):
    pace==='fast'?650:mix.voice?2660:1870;
  const strike=self&&!motion.matches ? .8 : .68;
  stage.dataset.aim=g.turn;
  stage.toggleAttribute('data-dodge',dodge);
  stage.style.setProperty('--aim-duration',duration+'ms');
  const prop=$('prop');
  const measure=()=>{
    const box=prop.getBoundingClientRect();
    const target=self?box:portrait(g.turn).querySelector('.sprite').getBoundingClientRect();
    return {x:target.left+target.width/2-box.left-box.width/2,
      y:target.top+target.height/2-box.top-box.height/2};
  };
  const aim={self,live,dodge,measure,strike};
  setScene('fire',duration,aim);
  const start=currentShot.start;
  fx('card');render();
  if(self&&!motion.matches){
    stage.dataset.whisper=dodge?t('就是现在。','Now.') : $('voice').querySelector('span').textContent;
    tension(duration,strike);
  }
  if(!stage.dataset.table)fallbackAim(aim,duration);
  if(!motion.matches){
    prop.animate(self?[
      {filter:'none'},{filter:'brightness(.83) contrast(1.14) drop-shadow(0 9px 21px #0009)',offset:.35},
      {filter:'brightness(.96) contrast(1.13) drop-shadow(0 0 18px #98301466)',offset:.78},
      {filter:'brightness(.8) contrast(1.12)',offset:.81},{filter:'none'}
    ]:[{filter:'brightness(1)'},{filter:'brightness(1.2)',offset:.47},
      {filter:'brightness(1.18)',offset:.67},{filter:'brightness(1)'}],{duration});
  }
  shotCue=setTimeout(()=>{
    fx(live?'shot':'click');
    if(motion.matches)return;
    const flash=$('flash');
    flash.textContent=self&&!live?t('咔哒','CLICK'):'';
    if(self&&!dodge){
      flash.className=live?'blackout':'dry';
      flash.animate(live?[
        {opacity:0},{opacity:.6,backgroundColor:'#ffdca0',offset:.07},
        {opacity:.33,backgroundColor:'#0a0304',offset:.21},{opacity:.45,offset:.42},
        {opacity:1,offset:.58},{opacity:1}
      ]:[{opacity:0,transform:'scale(1.12)'},{opacity:1,transform:'scale(1)',offset:.11},
        {opacity:1,offset:.59},{opacity:0}],{duration:duration*(1-strike)});
    }else{
      flash.className=dodge?'miss':live?'bang':'click';
      flash.animate([{opacity:live ? .29 : .06},{opacity:0}],{duration:Math.min(320,duration*.32)});
    }
  },Math.max(0,start+duration*strike-performance.now()));
  animation=setTimeout(()=>{
    setScene('rest');apply(a);
    if(self&&live&&!dodge&&!motion.matches){
      // Reveal the actual seated player, never the first-person hand
      // returning to the table during the switch to spectating.
      $('flash').animate([{opacity:1},{opacity:0}],{duration:330,easing:'ease-out'});
    }
  },Math.max(0,start+duration-performance.now()));
}
function apply(a){
  const deals=g.deals.length;
  play(g,a);persist();
  const e=last();
  if(a.type==='dodge'){
    stopLine();spoken='';
    intro();render();
    return;
  }else if(a.type==='fire'){
    if(g.phase==='end')announceResult();
  }else if(a.type!=='pass'){
    fx(clues.includes(a.type)?'block':'card');
    if(moves.includes(a.type))playProp?.('spin',motion.matches?0:525);
    if(a.type==='steal'&&e.id===0)markGain=e;
  }
  render();
  if(copy.skills[a.type]&&!motion.matches&&!markGain){
    const stamp=document.createElement('i');
    stamp.className='art stamp '+a.type;
    const owner=e.to??e.id;
    (owner?portrait(owner):$('foreground')).append(stamp);
    stamp.addEventListener('animationend',()=>stamp.remove(),{once:true});
  }
  if(deals!==g.deals.length)dealFX();
  if(markGain&&!motion.matches){
    const art=$('hand').querySelector('.gain-art');
    const src=portrait(e.to).getBoundingClientRect(), dest=art.getBoundingClientRect();
    art.animate?.([{transform:'translate('+(src.x+src.width/2-dest.x-dest.width/2)+'px,'+(src.y-dest.y+src.height*.6)+'px) scale(.36) rotate(-22deg)'},{transform:'none'}],{duration:480,easing:'ease-out'});
  }
}
function clueResult(e){
  const live=e.live;
  if(e.type==='parity')return live?t('单数枪有弹','Odd shot'):t('双数枪有弹','Even shot');
  const zone=({lens:t('下一格','Next slot'),pair:t('前两格','First two'),tail:t('末格','Last slot'),
    map:t('前半段','First half')})[e.type]||t('当前格','This slot');
  return zone+(live?t('有弹',' · Live'):t('无弹',' · Empty'));
}
function describe(e,reveal=false){
  const who=name(e.id),other=name(e.to);
  if(e.type==='dodge')return t(who+'弃掉 '+e.cards.length+' 张手牌，闪避成功。重新装弹。',who+' discarded '+e.cards.length+' cards and dodged. Cylinder reloaded.');
  if(e.type==='fire')return who+(e.live?t(' · 实弹出局',' · Live, out'):t(' · 空响',' · Safe'));
  const played=t(who+'使用「'+label(e.type)+'」',who+' played '+label(e.type));
  if(clues.includes(e.type))return played+(!e.id||reveal||e.type==='bell'?' · '+clueResult(e):'');
  if(e.type==='steal'){
    const what=(!e.id||!e.to||reveal)?label(e.card):'';
    return t(who+'从'+other+'偷到'+(what?'「'+what+'」':'一张牌'),who+' stole '+(what||'a card')+' from '+(e.to?other:'you'));
  }
  if(e.type==='raid')return t(other+'被迫弃掉','Forced discard · '+other+' lost ')+(!e.to||reveal?label(e.card):t('一张牌','a card'));
  if(e.type==='barter')return t(who+'和'+other+'交换了手牌',who+' traded hands with '+other);
  if(e.type==='seat')return t(who+'和'+other+'交换了下轮座次',who+' traded seats with '+other);
  if(e.type==='first')return t(other+'下轮先手',other+' goes first next round');
  if(e.type==='lock')return t(who+'封住了'+other+'的枪前牌',who+' blocked '+other+' before firing');
  if(e.type==='trap')return t(other+'这次不能用枪后牌',other+' cannot play after firing');
  if(e.cards&&(!e.id||reveal))return played+' · '+e.cards.map(label).join(' / ');
  if(e.card&&(e.type==='dig'||!e.id||reveal))return played+' · '+label(e.card);
  return played+' · '+copy.skills[e.type][3];
}
function eventRow(e,reveal=false){
  const n=(e.n-1)%6+1;
  const reload=e.n>6?t('重装后 · ','Reload · '):'';
  return '<li><small>'+reload+t('第 '+n+' 枪','Shot '+n)+'</small> '+describe(e,reveal)+'</li>';
}
function sceneLine(){
  const e=last(),id=g.turn;
  const say=(beat,who=id)=>{
    const cue=chooseCue(g,who,beat,lang);
    return [who,copy.lines[who][cue],cue];
  };
  if(finalTable())return say('win',g.alive[0]);
  if(scene==='intro')return [4,t('一发实弹，六个位置。','One round. Six chambers.')];
  if(scene==='deal'){
    if(round(g)>1)return [4,roundName(round(g))+t('，每人再抽一张。','. One more each.')];
    if(g.kept)return [4,t('「'+label(g.kept)+'」带入起手牌。每人再抽一张。',label(g.kept)+' kept. Draw one each.')];
    return [4,t('起手两张。第一轮，每人再抽一张。','Two to start. Draw one each for round one.')];
  }
  if(scene==='fire'){
    if(currentShot.aim.dodge)return [4,t('手牌散落，一声枪响。','Cards scatter. A shot rings out.')];
    if(remaining(g)===2&&!g.bouts.some(b=>b.shots[4]?.id===id))return say('pressure');
    return say('aim');
  }
  if(finished())return say('loss');
  if(e?.type==='dodge')return [4,t(name(e.id)+'躲过了第六枪。新转轮，机会已用完。',name(e.id)+' dodged shot six. Fresh cylinder, no dodges left.')];
  if(g.phase==='after'&&!g.used){
    if(remaining(g)===1&&g.dodger===null)return [4,t('下一位要留够 '+dodgeCost+' 张手牌才能闪避。','The next player needs '+dodgeCost+' cards to dodge.')];
    if(g.knowledge[0]!==null&&remaining(g)>1)return [4,g.knowledge[0]?
      t('你知道下一格有弹。','You know the next slot is live.'):
      t('你知道下一格是空的。','You know the next slot is empty.')];
    return say('safe');
  }
  if(e?.id===id&&e.type!=='fire'&&e.n===g.shots.length+(g.phase==='before'?1:0)){
    if(!id&&clues.includes(e.type))return [0,label(e.type)+' · '+clueResult(e)];
    if(id&&e.type==='steal')return say('steal');
    if(id&&(moves.includes(e.type)||seating.includes(e.type))&&
      !g.events.slice(0,-1).some(p=>p.id===id&&(moves.includes(p.type)||seating.includes(p.type))))return say('move');
    return [4,describe(e)];
  }
  if(g.sealed)return [4,t('封口生效。这一枪之前不能用牌。','Sealed. No skills before this shot.')];
  if(remaining(g)===1)return [4,t('五声空响。第六枪必响。','Five clicks. The sixth shot is live.')];
  if(!id&&remaining(g)===2&&g.dodger===null)return [4,t('留够 '+dodgeCost+' 张牌，第六枪才有机会闪避。','Save '+dodgeCost+' cards to dodge shot six.')];
  if(g.seats.length===2&&!g.shots.some(s=>s.id===id))return say('duel');
  if(!g.shots.length){
    if(g.bouts.length)return [4,t('转轮重置。'+name(id)+'先来，桌上只剩 '+g.seats.length+' 人。','Fresh cylinder. '+name(id)+' up first. '+g.seats.length+' left.')];
    return [4,[
      t('钟敲十二下。每人抽一张，夜鸦先来。','Midnight. Draw one each. Raven goes first.'),
      t('门锁上了。夜鸦，你先来。','The door clicks shut. Raven, you’re up.'),
      t('四个座位，一把左轮。夜鸦先来。','Four seats, one revolver. Raven starts.')
    ][g.seed%3]];
  }
  if(g.shots.length%g.seats.length===0)return [4,roundName(round(g))+t('，各抽一张。还剩 '+remaining(g)+' 格。','. Draw one each. '+remaining(g)+' slots left.')];
  return say('turn');
}
function voiceLine(){
  const [who,line,cue]=sceneLine();
  $('voice').dataset.speaker=who;
  const speaker=(who===4?icon('quill'):'')+copy.names[who];
  $('voice').innerHTML='<b>'+speaker+'</b><span>'+line+'</span>';
  // Use the turn, not render frequency, as the unit of speech. Skip short
  // fast-forward windows rather than interrupt a word on the next action.
  const canSpeak=hasVoice(who,cue,lang)&&(scene==='rest'||scene==='fire')&&
    (finished()||pace!=='fast'&&(scene!=='fire'||!motion.matches));
  const key=canSpeak?[g.commands.length,who,cue,lang].join('-'):'';
  if(key===spoken)return;
  spoken=key;
  if(key&&mix.voice)speak(who,cue);
  else stopLine();
}
function actor(id){
  const active=g.turn===id, end=finished(),out=g.out.includes(id);
  const pose=out?3:end?2:active?(scene==='fire'?1:g.phase==='after'||last()?.id===id&&last()?.type!=='fire'?2:0):0;
  const won=finalTable()&&id===g.alive[0];
  const count=won?'★':out?t('出局','Out'):icon('cards')+g.hands[id].length;
  return '<div data-seat="'+id+'" class="actor a'+id+' pose'+pose+(active?' active':'')+(out?' gone':'')+(won?' champion':'')+'">'+
    '<div class="sprite"></div><div class="tag">'+name(id)+(g.warded.includes(id)?icon('shield'):'')+'<span class="count">'+count+'</span></div></div>';
}
function card(key){
  const [title,timing,detail,brief]=copy.skills[key];
  return '<span class="face '+key+'"><strong>'+title+'</strong><i></i><b>'+timing+'</b><span>'+detail+'</span><em>'+brief+'</em></span>';
}
function hand(){
  const between=g.phase==='break',cards=g.hands[0];
  if(!cards.length)return '<p>'+t('手里没牌了。','No cards left.')+'</p>';
  return cards.map(key=>{
    const fresh=markGain&&key===markGain.card;
    const ready=own()&&allowed(key).length>0;
    const face=card(key);
    if(between){
      const chosen=key===keep;
      return btn('keep',face+(chosen?'<b class="gain-label">'+t('已留牌','Kept')+'</b>':''),
        'skill reserve'+(chosen?' usable reserved':''),key,'aria-pressed="'+chosen+'" aria-label="'+t('留一张','Keep ')+label(key)+'"');
    }
    return btn('card',fresh?'<span class="gain-art">'+face+'<b class="gain-label">'+t('偷到','New')+'</b></span>':face,
      'skill'+(ready?' usable':'')+(fresh?' gained':''),key,'aria-label="'+copy.skills[key].slice(0,3).join(' · ')+'"');
  }).join('');
}
const dodgeHint=()=>g.dodger!==null?t('本局已有人闪避，不能再躲。','The table already used its dodge.'):
  g.hands[g.turn].length<dodgeCost?t('手牌不足 '+dodgeCost+' 张，无法闪避。','Dodge needs at least '+dodgeCost+' cards.'):
  t('弃掉全部 '+g.hands[g.turn].length+' 张牌，躲过这一枪。','Discard all '+g.hands[g.turn].length+' cards to dodge.');
const dodgeRule=()=>t('第六枪前，手里至少有 '+dodgeCost+' 张牌就能选择「开枪并闪避」。弃掉全部手牌，实弹照常打出，你留在桌上。重新装一发，按原顺序传枪。每局全桌只能闪避一次。',
  'On shot six, hold at least '+dodgeCost+' cards to choose Fire & dodge. Discard your whole hand and the live shot misses. Reload one bullet and keep the turn order. The table shares one dodge per bout.');
function status(){
  const row=(title,detail,buttons='')=>'<div class="message"><strong>'+title+'</strong><small>'+detail+'</small></div><div class="controls">'+buttons+'</div>';
  const id=g.turn,e=last(),after=g.phase==='after';
  if(g.phase==='break'){
    if(watching())return row(name(id)+t('出局 · 剩 '+g.alive.length+' 人',' out · '+g.alive.length+' left'),
      pace==='manual'?t('继续观战，直到决出冠军。','Watch the survivors play on.'):t('即将自动进入下一局。','The next bout starts shortly.'),
      btn('continue',t('继续观战','Watch next'),'gold')+btn('log',t('复盘','Review')));
    const hint=keep?t('带上「'+label(keep)+'」，再点一次取消。','Keep '+label(keep)+'. Tap again to undo.'):
      g.hands[0].length?t('可选一张手牌带入下局，或不选随机发。','Choose a card to keep or take a fresh deal.'):t('没有余牌，下局重新发牌。','No cards left. Fresh deal next.');
    return row(name(id)+t('出局 · 剩 '+g.alive.length+' 人',' out · '+g.alive.length+' left'),hint,
      btn('continue',g.alive.length===2?t('进入决胜局','Showdown'):t('进入下一局','Next bout'),'gold')+btn('log',t('复盘','Review')));
  }
  if(finalTable())return row(t('冠军 · ','Champion · ')+name(g.alive[0]),rankLine(),
    btn('again',t('再战','Play again'),'gold')+btn('log',t('复盘','Review')));
  if(scene==='deal')return row(t('正在发牌','Dealing'),watching()?t('观战中 · 剩 '+g.alive.length+' 人','Spectating · '+g.alive.length+' left'):t('你是夜鸦，坐在牌桌这一侧。','You play as Raven on this side of the table.'),btn('skip-deal',t('跳过','Skip'),'small'));
  if(scene==='fire')return currentShot.aim.dodge?
    row(name(id)+t(' · 闪避',' · Dodge'),t('弃掉所有手牌，闪身躲开！','Drop your hand and duck!')):
    row(name(id)+t(' · 向自己开枪',' · Facing fate'),t('所有人屏住呼吸……','The room goes quiet…'));
  if(!after&&remaining(g)===1){
    const canDodge=allowed('dodge').length>0;
    const title=id?name(id)+t(' · 第六枪',' · Shot six'):t('第六枪 · 实弹','Shot six · Live');
    const dodge=btn('dodge',t('开枪并闪避','Fire & dodge'),'gold');
    const fire=btn('fire',canDodge?t('不躲','Take the hit'):t('向自己开枪','Fire at self'),canDodge?'':'gold');
    return row(title,dodgeHint(),id?rivalControls():(canDodge?dodge:'')+fire);
  }
  if(id!==0){
    const skill=rivalSkill();
    if(skill){
      // Preserve the public result of a theft or seat change while the
      // actor speaks. Private clues stay private.
      const detail=e.type==='steal'||seating.includes(e.type)?describe(e):skill[3];
      return row(name(id)+' · '+skill[0],detail,rivalControls());
    }
    return row(name(id)+(after?t(' · 空响',' · Safe'):t(' · 接枪',' · On turn')),
      after?t('可以使用枪后牌','May use an after-shot skill'):t('正在决定是否出牌','Choosing a skill'),rivalControls());
  }
  let title=after?t('空响！你活下来了','Click! You’re safe'):t('轮到你开枪','Your shot');
  let info=after?t('可用 1 张枪后牌，或直接传枪。','Use one after-shot skill or pass.'):t('点技能牌查看效果，或直接开枪。','Tap a skill to read it, or fire now.');
  if(after&&g.used){title=describe(e);info=t('枪后牌已用，传给下一位。','After-shot skill used. Pass now.')}
  if(!after&&g.knowledge[0]!==null&&remaining(g)>1&&!g.sealed){
    title=g.knowledge[0]?t('当前格有弹！','Live slot!'):t('当前格安全','Safe slot');
    const safer=options(g).find(a=>moves.includes(a.type)&&moveRisk(g,a.type)<1);
    info=g.knowledge[0]?(safer?t('试试「'+label(safer.type)+'」来降低风险。','Try '+label(safer.type)+' to lower your risk.'):
      t('没有能降低风险的移位牌。','No move can lower your risk.')):t('确定空响，保留移位牌。','Safe. Save your moves.');
  }else if(!after&&g.sealed)info=t('被封口，枪前无法出牌。','Sealed. No skills before firing.');
  else if(after&&g.trapped)info=t('中了埋伏，只能传枪。','Trapped. Pass the gun.');
  else if(after&&!g.used&&options(g).every(a=>a.type==='pass'))
    info=t('没有可用的枪后牌，直接传枪。','No skills available. Pass the gun.');
  else if(!after&&g.used)info=t('枪前牌已用。','Before-shot skill used.');
  else if(!after&&!g.peeked&&options(g).some(a=>clues.includes(a.type)))
    info=t('可先打出一张免费线索牌。','You can play one free clue first.');
  if(markGain){title=describe(markGain);info=t('用掉 1 张，偷回 1 张。共 '+g.hands[0].length+' 张。','Spent 1, gained 1. Now holding '+g.hands[0].length+'.')}
  return row(title,info,after?btn('pass',t('传给','Pass to ')+name(nextSeat(g)),'gold'):btn('fire',t('向自己开枪','Fire at self'),'gold'));
}
function renderCylinder(){
  const end=finished(),used=6-remaining(g),offset=g.shots.length-used;
  const shot=end?used:used+1;
  const progress=$('progress');
  progress.querySelector('b').textContent=t('第 '+shot+' 枪','Shot '+shot)+' / 6';
  // Only the player's own clues and public actions can mark unused chambers.
  const weights=g.weights[0],certain=weights.filter(Boolean).length===1;
  const markers={spent:'spent',cleared:'empty','known-live':'shell',live:'impact'};
  const labels={
    spent:t('已空响','Spent'),cleared:t('已知空格','Known empty'),
    'known-live':t('已知实弹','Known live'),live:t('实弹已击发','Fired live'),
    unknown:t('未知','Unknown'),unused:t('未使用','Unused')
  };
  progress.querySelectorAll('.slots i').forEach((cell,i)=>{
    const current=i===used&&!end;
    let state='unknown';
    if(i<used)state=g.shots[offset+i].live?'live':'spent';
    else if(end)state='unused';
    else if(weights[i-used]===0)state='cleared';
    else if(certain)state='known-live';
    const number=i+1;
    const label=t('第 '+number+' 格','Slot '+number)+' · '+
      (current?t('当前 · ','Current · '):'')+labels[state];
    cell.title=label;
    cell.setAttribute('role','img');
    cell.setAttribute('aria-label',label);
    cell.className=state+(current?' current':'');
    if(markers[state])cell.innerHTML=icon(markers[state]);
    else cell.textContent=number;
  });
}
function render(){
  document.documentElement.lang=t('zh-Hans','en');
  document.title=t('哑火酒馆','Brass Bluff');
  Object.assign(document.body.dataset,{mode:g.mode,phase:g.phase,turn:g.turn,bout:boutNo(),round:round(g),out:g.out.join(','),
    watching:watching(),winner:finalTable()?g.alive[0]:'',rank:playerRank()});
  const end=finished();
  $('bout').textContent=t('第'+boutNo()+'局 · 第'+round(g)+'轮','Bout '+boutNo()+'/3 · R'+round(g));
  $('tools').innerHTML=btn('lang',t('EN','中文'),'tool lang')+tool('rules',t('玩法','Rules'),'book')+tool('log',t('记录','History'),'history')+
    tool('audio',t('配音与音乐','Audio settings'),muted()?'mute':'volume')+tool('menu',t('菜单','Menu'));
  // Physical seats stay occupied. Only rivals() can receive a card or a turn.
  $('seats').innerHTML=seats.filter(Boolean).map(actor).join('');
  renderCylinder();
  const p=risk(g);
  const riskLabel=g.phase==='after'?t('下枪风险','Next risk'):remaining(g)===1?t('实弹概率','Live round'):
    p!==1/remaining(g)?t('已知风险','Known risk'):t('当前风险','Live risk');
  $('odds').innerHTML=end?'<small>'+t('审判结束','Verdict')+'</small><b>'+name(g.turn)+'</b><small>'+t('出局','Out')+'</small>':
    '<small>'+riskLabel+'</small><b class="'+(p>=.5?'danger':p===0?'safe':'')+'">'+oddsText(p)+'</b>';
  $('following').textContent=g.phase==='break'?t('先手 · ','Lead · ')+name(g.alive[0]):end?t('本局结束','Deal over'):nextSeat(g)===null?t('最后一格','Last slot'):t('接枪 · ','Next · ')+name(nextSeat(g));
  $('deck').dataset.left=g.stock.length;
  $('deck').setAttribute('aria-label',t('查看牌库，还剩 '+g.stock.length+' 张','View deck, '+g.stock.length+' remaining'));
  voiceLine();
  renderHand();
  schedule();
}
function renderHand(){
  $('call').innerHTML=status();
  $('hand').innerHTML=g.phase==='end'?summary():watching()?spectator():hand();
  [...$('hand').children].forEach((card,i)=>card.style.setProperty('--delta',i-($('hand').childElementCount-1)/2));
  playProp?.update();
}
function spectator(){
  const events=g.events.slice(-3).map(e=>eventRow(e));
  if(!events.length)events.push('<li>'+t('本轮顺序','Order')+' · '+g.seats.map(name).join(' → ')+'</li>');
  return '<div class="spectator"><div><b>'+t('观战中 · 第 '+playerRank()+' 名','Watching · #'+playerRank())+'</b>'+
    btn('finish',t('直接看结果','See result'),'small','',isBusy()?'disabled':'')+'</div><ol>'+events.join('')+'</ol></div>';
}
function oddsText(p){
  return p>0&&p<1&&Number.isInteger(1/p)?'1 / '+(1/p):Math.round(p*100)+'%';
}
function summary(){
  const places=[g.alive[0],...g.out.slice().reverse()];
  return '<ol class="ranking" aria-label="'+t('最终排名','Final standings')+'">'+places.map((id,i)=>
    '<li data-place="'+(i+1)+'" data-seat="'+id+'"><b>'+['★ 1','2','3','4'][i]+'</b><i class="a'+id+'"></i><span>'+name(id)+'</span></li>'
  ).join('')+'</ol>';
}
function popup(title,body){
  clearTimeout(timer);
  if(!dialog.open){signal('pause');dialog.showModal()}
  dialog.innerHTML='<div class="dialogHead"><h2 id="title">'+title+'</h2>'+btn('close','×','close','','aria-label="'+t('关闭','Close')+'"')+'</div>'+body;
  dialog.scrollTop=0;
  dialog.querySelector('.close').focus({preventScroll:true});
}
function close(){
  if(!dialog.open)return;
  if(dialog.querySelector('.mixer'))stopLine();
  dialog.close();signal('resume');schedule();
}
function reason(key){
  if(g.turn!==0)return t('现在是对手的回合。','A rival is playing.');
  if(g.phase==='before'&&remaining(g)===1)return t('第六枪不能单独出牌。','No individual skills on shot six. ')+dodgeHint();
  if(g.sealed)return t('被封口，本次枪前不能出牌。','Sealed. No skills before this shot.');
  if(g.trapped&&g.phase==='after')return t('中了埋伏，本次不能出枪后牌。','Trapped. No skills after this shot.');
  if(g.phase==='before'&&afters.includes(key))return t('空响后才可以用。','Only after an empty click.');
  if(g.phase==='after'&&(clues.includes(key)||moves.includes(key)))return t('只能在自己开枪前用。','Only before your own shot.');
  if(clues.includes(key))return g.peeked?t('每枪只能用一张线索牌。','One clue per shot.'):t('这条线索已经知道了。','You already know this.');
  if(g.used)return t('这个阶段的出牌机会已用完。','Already played a skill in this phase.');
  if(seating.includes(key)&&!nextOrder(g).length)return t('已经是本局最后一轮。','No further round in this bout.');
  if(key==='last')return t('你已是下轮最后一位。','You are already last next round.');
  if(key==='hop')return t('至少还要有三格。','Needs three unused slots.');
  if(key==='dig')return t('弃牌堆还是空的。','The discard pile is empty.');
  if(key==='redraw'&&g.hands[0].length===1)return t('没有其他手牌可换。','No other cards to replace.');
  if(['dice','redraw','draw'].includes(key))return t('没有足够的可抽牌。','No eligible cards left to draw.');
  if(['lock','trap'].includes(key)&&remaining(g)===1)return t('最后一格必响，无法干预。','The last shot is certain.');
  return t('没有可选的对手，护盾可阻止指定。','No eligible rival. Ward protects its owner.');
}
function inspect(key){
  if(!g.hands[0].includes(key))return;
  const list=own()?allowed(key):[];
  let actions='',hint='';
  if(!list.length)hint=reason(key);
  else if(targeted.includes(key)){
    const order=nextOrder(g);
    hint=seating.includes(key)?t('下轮顺序','Next round')+' · '+order.map(name).join(' → '):
      key==='steal'?t('点对手确认偷牌，手牌总数不变。','Pick a rival to steal from. Your hand size stays the same.'):
      t('点对手确认出牌。数字为对方手牌数。','Choose a rival. The number shows their hand size.');
    actions=list.map(a=>btn('target',name(a.to)+' · '+(seating.includes(key)?'#'+(order.indexOf(a.to)+1):g.hands[a.to].length),'gold',key+'-'+a.to)).join('');
  }else{
    if(moves.includes(key))hint=t('本枪风险','Risk this shot')+' · '+oddsText(risk(g))+' → '+oddsText(moveRisk(g,key));
    if(seating.includes(key))hint=t('下轮顺序','Next round')+' · '+nextOrder(g).map(name).join(' → ');
    if(['lock','trap'].includes(key))hint=t('下一位是','Next up is ')+name(nextSeat(g));
    if(key==='dig')hint=t('将取回','Recover ')+label(g.discard.at(-1));
    if(clues.includes(key))hint=t('本枪可用一张线索牌和一张其他枪前牌。','One free clue plus one other skill before firing.');
    actions=btn('skill',t('使用','Play ')+label(key),'gold',key);
  }
  popup(t('技能详情','Skill card'),'<div class="preview">'+card(key)+'</div>'+
    '<p class="skill-detail">'+copy.skills[key][2]+'</p>'+(hint?'<p>'+hint+'</p>':'')+
    '<div class="controls">'+actions+'</div>');
}
function catalog(){
  const held=g.hands[0];
  const status=k=>held.includes(k)?t('手中','Held'):g.discard.includes(k)?t('已弃','Discarded'):'';
  const groups=[[clues,t('免费线索','Free clues')],[moves,t('转轮操作','Cylinder moves')],
    [tricks,t('手牌操作','Hand tricks')],[afters,t('空响后','After a click')]];
  const top=g.discard.at(-1),stock=g.stock.length;
  return '<div class="inventory"><b>'+t('牌库剩余 '+stock+' / '+deck.length+' 张',stock+' of '+deck.length+' in deck')+'</b>'+
    '<p>'+t('全桌手牌 '+g.hands.flat().length+' 张 · 弃牌 '+g.discard.length+' 张',g.hands.flat().length+' in hands · '+g.discard.length+' discarded')+
    (top?' · '+t('顶牌','Top')+' '+label(top):'')+'</p></div>'+
    groups.map(([keys,title])=>'<details class="skill-list"><summary>'+title+' · '+keys.length+'</summary>'+
      keys.map(k=>'<div class="entry"><i class="art '+k+'"></i><div><b>'+label(k)+' · '+copy.skills[k][1]+'</b> <small>'+status(k)+'</small><br>'+copy.skills[k][2]+'</div></div>').join('')+'</details>').join('');
}
function library(){
  popup(t('技能牌库','Skill deck'),catalog()+'<p>'+t('每种技能只有一张。偷牌和换手只会转移现有牌。','Each skill has one copy. Stealing and trading move existing cards.')+'</p><p>'+dodgeRule()+'</p>'+btn('close',t('回到牌桌','Back to table'),'gold'));
}
function rules(){
  popup(t('酒馆规矩','House rules'),
    '<p>'+t('四人共用六格和一发实弹。轮到谁，谁就对自己开一枪。前五枪都空响，第六枪必有弹。','Four players share six slots and one bullet. Fire once at yourself each turn. After five clicks the sixth shot is certain.')+'</p>'+
    '<p><b>'+t('弹仓','Chambers')+'</b> · '+t('金色箭头指向当前格。数字表示未知，斜线表示已空响，绿色对勾表示确认安全，红色子弹表示确认有弹。','The gold pointer marks the current slot. Numbers are unknown, a slash marks a spent slot, a green check means safe and a red bullet means live.')+'</p>'+
    '<p><b>'+t('闪避','Dodge')+'</b> · '+dodgeRule()+'</p>'+
    '<p>'+t('每局淘汰一人，下一位幸存者先手。三局后只剩一人。提前出局可继续观战。','One player leaves each bout. The next survivor clockwise starts. Play until one remains, or watch if you go out early.')+'</p>'+
    '<p>'+t('全桌共用 30 种技能，各一张。起手两张，每轮各抽一张。首轮三张包含线索、转轮和一张手牌操作或枪后牌。局间可留一张，替换同类牌。','One deck, 30 unique skills. Start with two cards and draw one each round. Your first three include a clue, a cylinder move and a hand trick or after-shot skill. Keep one between bouts to fill its slot in the next hand.')+'</p>'+
    '<p>'+t('枪前可用一张免费线索和一张其他牌。空响后还能用一张牌。','Use one free clue and one other skill before firing, then one skill after an empty click.')+'</p>'+catalog()+
    btn('close',t('回到牌桌','Back to table'),'gold'));
}
function log(){
  const panels=[...g.bouts,g].map((b,i)=>{
    const current=b===g,reveal=!current||finished();
    const rows=b.events.map(e=>eventRow(e,reveal)).reverse();
    const heading=boutName(i+1)+' · '+(reveal?name(b.turn)+t('出局',' out'):t('进行中','In play'));
    const order=[];
    for(let j=0;j<b.order.length;j+=b.seats.length)order.push(roundName(order.length+1)+' · '+b.order.slice(j,j+b.seats.length).map(name).join(' → '));
    const draws=b.deals.map((d,index)=>d[0]?roundName(index+1)+t(' · 你抽到「'+label(d[0])+'」',' · You drew '+label(d[0])):'').filter(Boolean);
    const contents='<p>'+order.join('<br>')+'</p><p>'+(b.kept?t('上局留牌','Kept')+' · '+label(b.kept)+'<br>':'')+
      (draws.length?draws.join('<br>'):t('本局观战','Spectated this bout'))+'</p><ol>'+rows.join('')+'</ol>';
    return '<details'+(current?' open':'')+'><summary>'+heading+'</summary>'+contents+'</details>';
  });
  popup(finished()?t('终局复盘','Review'):t('牌局记录','Table history'),panels.reverse().join(''));
}
function paceOptions(){
  const names={manual:t('逐步','Step'),normal:t('标准','Normal'),fast:t('快速','Fast')};
  return '<div class="pace-options" role="group" aria-labelledby="pace-title"><strong id="pace-title">'+t('对手行动速度','Opponent turns')+'</strong>'+
    '<div class="controls">'+paces.map(p=>btn('pace',names[p],p===pace?'gold':'',p,'aria-pressed="'+(p===pace)+'"')).join('')+'</div>'+
    '<small>'+t('逐步模式下，每点一次「下一步」，对手行动一次。','In step mode, tap Next step for each rival action.')+'</small></div>';
}
function saveVolume(){
  write('mix',mix);configure(mix,lang);enable();
  const iconButton=$('bar').querySelector('[data-do=audio]');
  iconButton.innerHTML=icon(muted()?'mute':'volume');
  for(const el of dialog.querySelectorAll('[data-channel]')){
    const n=mix[el.dataset.channel];
    el.value=n;el.nextElementSibling.textContent=n+'%';
  }
  dialog.querySelector('[data-do=silence]').textContent=muted()?t('恢复声音','Unmute'):t('全部静音','Mute all');
}
function audioPanel(){
  const channels={voice:t('角色配音','Voices'),music:t('酒馆配乐','Music'),shots:t('枪声','Gunshots'),effects:t('桌面音效','Effects')};
  const sliders=Object.entries(channels).map(([k,title])=>'<label><span>'+title+'</span>'+
    '<input type="range" min="0" max="100" step="1" data-channel="'+k+'" value="'+mix[k]+'"><output>'+mix[k]+'%</output></label>').join('');
  const samples=[1,2,3].map(i=>btn('sample','<i class="a'+i+'"></i><span>▶ '+copy.names[i]+'</span>','audition',i)).join('');
  popup(t('配音与音乐','Audio settings'),'<div class="mixer">'+sliders+
    '<b>'+t('试听角色 · 中文','Preview voices · English')+'</b><div class="samples">'+samples+'</div>'+
    '<p id="sample-caption" aria-live="polite">'+t('切换中英文时，配音和字幕会一起切换。','Voices follow the language of the subtitles.')+'</p>'+
    '<div class="controls">'+btn('silence',muted()?t('恢复声音','Unmute'):t('全部静音','Mute all'))+btn('close',t('回到牌桌','Back to table'),'gold')+'</div></div>');
}
dialog.addEventListener('input',e=>{
  const key=e.target.dataset.channel;
  if(!Object.hasOwn(mix,key))return;
  mix[key]=e.target.valueAsNumber;saveVolume();
});
dialog.addEventListener('change',e=>{
  if(e.target.dataset.channel==='effects')fx('card');
  if(e.target.dataset.channel==='shots')fx('click');
});
let priorMix;
async function sample(id){
  const caption=$('sample-caption');
  if(!mix.voice){caption.textContent=t('请先调高角色配音音量。','Raise the voice volume to listen.');return}
  const takes=copy.lines[id].map((_,i)=>i).filter(i=>hasVoice(id,i,lang));
  const prior=Number(caption.dataset.actor)===id?takes.indexOf(Number(caption.dataset.cue)):-1;
  const cue=takes[(prior+1)%takes.length];
  caption.dataset.actor=id;caption.dataset.cue=cue;
  caption.textContent=copy.names[id]+' · '+copy.lines[id][cue];
  for(const btn of dialog.querySelectorAll('.audition'))btn.classList.toggle('chosen',Number(btn.dataset.val)===id);
  const ok=await speak(id,cue,true);
  if(!ok&&caption.isConnected&&Number(caption.dataset.actor)===id&&Number(caption.dataset.cue)===cue)
    caption.textContent=t('这段声音暂时无法播放，字幕仍可用。','Audio unavailable. Captions are still on.');
}
function exitFullscreen(){
  document.dispatchEvent(new CustomEvent('tappzo:exit-fullscreen'));
}
function menu(){
  popup(t('哑火酒馆','Brass Bluff'),'<p>'+boutName(boutNo())+' / 3 · '+
    (stored?t('本机自动存档','Saved on device'):t('无法保存','Storage unavailable'))+'</p><div class="menu">'+
    btn('close',t('回到牌桌','Back to table'),'gold')+
    btn('exit-fullscreen',t('退出全屏','Exit fullscreen'))+
    btn('rules',t('规则与技能','Rules & skills'))+
    paceOptions()+btn('restart',t('重新开始','Restart'))+'</div>'+
    '<small>'+t('点右上角喇叭可试听和调音。快速模式只播出局或获胜台词。','Use the speaker for voice previews and volume. Fast mode voices only the result.')+'</small>');
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button[data-do]');
  if(!el||el.disabled)return;
  const action=el.dataset.do,value=el.dataset.val;
  enable();
  if(isBusy()){
    if(action==='skip'&&scene==='intro')finishIntro();
    if(action==='skip-deal'&&scene==='deal')finishDeal();
    return;
  }
  switch(action){
    case 'close':close();break;
    case 'exit-fullscreen':exitFullscreen();close();break;
    case 'lang':lang=t('en','zh');copy=script(t);write('lang',lang);configure(mix,lang);render();break;
    case 'menu':menu();break;
    case 'rules':rules();break;
    case 'library':library();break;
    case 'log':log();break;
    case 'audio':audioPanel();break;
    case 'sample':sample(Number(value));break;
    case 'silence':
      if(muted())Object.assign(mix,priorMix||defaults);
      else{priorMix={...mix};for(const key of Object.keys(mix))mix[key]=0}
      saveVolume();break;
    case 'pace':
      if(paces.includes(value)){
        pace=value;write('pace',pace);render();
        if(dialog.open)for(const button of dialog.querySelectorAll('[data-do="pace"]')){
          const selected=button.dataset.val===pace;
          button.classList.toggle('gold',selected);
          button.setAttribute('aria-pressed',String(selected));
        }
      }
      break;
    case 'step':
      if(pace==='manual'&&rivalReady())commit(decide(perspective(g)));
      break;
    case 'restart':popup(t('重新开始？','Start again?'),'<p>'+t('将替换当前对局的存档。','This replaces the current match.')+'</p><div class="controls">'+btn('close',t('取消','Cancel'))+btn('again',t('确认重开','Restart'),'gold')+'</div>');break;
    case 'again':openMatch(true);signal('start');break;
    case 'keep':
      if(g.phase==='break'&&!watching()&&g.hands[0].includes(value)){
        keep=keep===value?null:value;
        persist();renderHand();fx('card');
        $('hand').querySelector('[data-val="'+value+'"]').focus({preventScroll:true});
      }
      break;
    case 'continue':nextBout();break;
    case 'finish':finishSpectating();break;
    case 'card':inspect(value);break;
    case 'skill':if(own()&&allowed(value).length)commit({type:value});break;
    case 'target':{
      const [type,id]=value.split('-');
      if(own()&&allowed(type).some(a=>a.to===Number(id)))commit({type,to:Number(id)});
      break;
    }
    case 'dodge':case 'fire':case 'pass':
      if(own()&&allowed(action).length)commit({type:action});break;
  }
});
dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
});
document.addEventListener('keydown',e=>{
  if(dialog.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'&&document.documentElement.hasAttribute('data-expanded')){
    e.preventDefault();exitFullscreen();return;
  }
  if(e.key==='Escape'&&scene==='intro'){finishIntro();return}
  if(e.key==='Escape'&&scene==='deal'){finishDeal();return}
  if(isBusy())return;
  if(e.key==='Escape')menu();
  if(/^[1-6]$/.test(e.key))$('hand').children[Number(e.key)-1]?.click();
});
document.addEventListener('visibilitychange',()=>{schedule()});
document.addEventListener('tappzo:launch',()=>{
  enable();signal('start');
  // A restored turn can draw its caption before the launch gesture
  // enables Web Audio. Give that line its full playback window.
  if(spoken&&mix.voice&&scene==='rest'){
    spoken='';voiceLine();schedule();
  }
},{once:true});
openMatch();
import('./table3d.js').then(mod=>{
  playProp=mod.turntable(document.querySelector('canvas'),sheets);
  if(scene==='intro'&&!motion.matches)playProp?.('intro',INTRO,performance.now()-introAt);
  else if(currentShot)playProp?.('fire',currentShot.duration,performance.now()-currentShot.start,currentShot.aim);
  else playProp?.(scene);
}).catch(error=>{
  delete stage.dataset.table;
  console.warn('Using illustrated table',error);
});
