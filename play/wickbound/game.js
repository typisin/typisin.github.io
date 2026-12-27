import {arena} from './arena.js';
import {cards, relics, foes, newRun, dailyKey, choose, play, preview, value, stats, intent, sideFoe} from './core.js';

const $ = id => document.getElementById(id);
const modal = $('modal');
const url = name => 'art/'+name+'.webp';
const art = id => url('actor-'+id);
const face = id => url('card-'+id);
const relicArt = id => url('relic-'+id);
const stage=arena($('scene'),url);
let ready;
const storage = 'tappzo:wickbound:1:';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let canSave = true;
function read(key) {
  try { return JSON.parse(localStorage.getItem(storage + key)); } catch { return null; }
}
function write(key, object) {
  try { localStorage.setItem(storage + key, JSON.stringify(object)); }
  catch { canSave = false; }
}

let state, picks = [], busy = false, menu = '', muted = read('muted') === true;
let sound, lastTick = performance.now();
let motion = read('motion');
const calm = () => motion === null ? reduced.matches : !motion;
const seen = read('seen');
const discovered = new Set((Array.isArray(seen) ? seen : []).filter(id => foes[id]));
const round = action => document.dispatchEvent(new CustomEvent('tappzo:round', {detail:{action}}));
const finished = () => ['won','lost'].includes(state.phase);
const key = () => state.day ? 'daily' : 'adventure';
function tick(countHidden = false) {
  const now = performance.now();
  if (state && !finished() && !menu && (!document.hidden || countHidden)) state.elapsed += Math.max(0, now - lastTick);
  lastTick = now;
}
function save() {
  tick();
  if (state.phase === 'fight' && !discovered.has(state.foe)) {
    discovered.add(state.foe);
    write('seen', [...discovered]);
  }
  write(key(), state);
}
function start(daily, fresh = false) {
  const day = daily ? dailyKey() : '';
  const saved = read(daily ? 'daily' : 'adventure');
  const ready = !fresh && saved?.day === day && saved.deck?.length === 6 && foes[saved.foe] &&
    ['fight','clear','offer','replace','relic','route','camp','upgrade'].includes(saved.phase);
  state = ready ? saved : newRun(crypto.getRandomValues(new Uint32Array(1))[0], day);
  picks = [];
  menu = '';
  lastTick = performance.now();
  save();
  render();
  round(ready ? 'continue' : 'start');
}
function tone(hz, duration = .12, end = hz, delay = 0) {
  if (muted || !window.AudioContext) return;
  try {
    sound ??= new AudioContext();
    const o = sound.createOscillator(), gain = sound.createGain(), t = sound.currentTime + delay;
    o.type = 'triangle';
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(.0001, t);
    gain.gain.linearRampToValueAtTime(.075, t + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
    o.connect(gain).connect(sound.destination);
    o.start(t);
    o.stop(t + duration);
  } catch { /* Audio is optional. */ }
}
function soundIcon() {
  $('sound').setAttribute('aria-pressed', String(!muted));
  $('sound').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3zM' +
    (muted ? '17 10l5 5m0-5-5 5' : '16 9q3 3 0 6M19 6q6 6 0 12') + '"/></svg>';
}
$('sound').onclick = () => { muted = !muted; write('muted',muted); soundIcon(); tone(540); };
function effect(v) {
  const parts = [];
  if (v.hit) parts.push(v.hit + (v.block || v.heal ? ' hit' : ' damage'));
  if (v.block) parts.push(v.block + ' block');
  if (v.heal) parts.push('+' + v.heal + ' HP');
  return parts.join(' · ');
}
function label(c) { return cards[c.id].name + (c.plus ? '+' : ''); }
function makeCard(slot, index) {
  const c = state.deck[slot], lit = state.lit === slot, v = value(state,slot);
  return '<button data-type="' + (v.heal?"heal":v.block?"shield":"strike") + '" class="card' + (lit ? ' lit' : '') + '" data-slot="' + slot +
    '" aria-keyshortcuts="' + (index + 1) + '" aria-pressed="false"><img alt="" src="' + face(c.id) +
    '"><span class="amount" aria-hidden="true">' + (v.hit || v.block || v.heal) + '</span>' +
    (lit ? '<span class="badge">×2</span>' : '') + '<b>' + label(c) +
    '</b><small>' + effect(v) + '</small></button>';
}
function updateHand() {
  for (const b of $('hand').children) {
    const order = picks.indexOf(+b.dataset.slot);
    b.setAttribute('aria-pressed',String(order>=0));
    b.dataset.order=order+1;
    b.classList.toggle('keep',picks.length===2 && order===-1);
  }
  const p = preview(state, picks);
  $('play').disabled = !p || busy;
  $('play').textContent = p ? 'Play cards' : picks.length ? 'Choose one more' : 'Select two cards';
  if (!p) {
    $('hint').textContent = state.lit === -1 ? 'The card you leave doubles next turn.'
      : 'The lit card shows its doubled power.';
    return;
  }
  const hp = p.hp - state.hp;
  const hpText = (hp > 0 ? '+' : '') + hp + ' HP';
  $('hint').textContent = !p.hp ? 'Lethal hit! You will lose this run.'
    : !p.enemyHP ? 'Defeat ' + foes[state.foe].name + '  ·  ' + hpText
    : (p.hit + p.reflect) + ' damage  ·  ' + hpText + '  ·  Keep ' + label(state.deck[p.keep]) + ' ×2';
}
function select(slot) {
  if (busy || modal.open || state.phase !== 'fight') return;
  if (picks.includes(slot)) picks = picks.filter(n => n !== slot);
  else {
    if (picks.length === 2) picks.shift();
    picks.push(slot);
  }
  tone(340 + picks.length * 120);
  updateHand();
}
$('hand').onclick = event => {
  const button = event.target.closest('[data-slot]');
  if (button) select(+button.dataset.slot);
};
function meter(id, hp, max) {
  const el=$(id);
  el.textContent=hp+'/'+max;
  el.style.setProperty('--hp', hp / max * 100 + '%');
}

function floatNumber(text, side, color, row = 0) {
  const n = document.createElement('span');
  n.className = 'floatnum';
  n.style.left = side === 'hero' ? '24%' : '76%';
  n.style.top = (32+row*15)+'%';
  n.style.color = color;
  n.textContent = text;
  $('battle').append(n);
  const frames = calm() ? [{opacity:1},{opacity:0}] : [
    {opacity:0,transform:'translateY(12px) scale(.7)'},
    {opacity:1,transform:'translateY(-5px) scale(1.15)',offset:.16},
    {opacity:1,transform:'translateY(-16px)',offset:.65},
    {opacity:0,transform:'translateY(-32px)'}];
  n.animate(frames,{duration:calm()?300:640,fill:'both'}).onfinish=()=>n.remove();
}

function announce(text, type) {
  $('announcement').className=type;
  $('announcement').textContent=text;
  if (!calm()) $('announcement').animate([{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}],{duration:125});
  $('play').textContent = text;
}

// A short, filtered noise transient adds the texture of a blade or shield impact.
function strike(guard, power) {
  if (!sound || muted || sound.state !== 'running') return;
  const length = Math.floor(sound.sampleRate*.17);
  const buffer = sound.createBuffer(1,length,sound.sampleRate), data = buffer.getChannelData(0);
  for (let i=0;i<length;i++) data[i]=(Math.random()-.5)*(1-i/length)**3;
  const src=sound.createBufferSource(), filter=sound.createBiquadFilter(), gain=sound.createGain();
  src.buffer=buffer;
  filter.type='bandpass';
  filter.frequency.value=guard?4400:1350;
  gain.gain.value=power?.52:.34;
  src.connect(filter).connect(gain).connect(sound.destination);
  src.start();
}

function flight(card, index, duration) {
  if(calm()) { card.style.opacity='.32'; return; }
  const b=card.getBoundingClientRect(), arenaBox=$('battle').getBoundingClientRect();
  const x=arenaBox.left+arenaBox.width*.48-b.x-b.width/2;
  const y=arenaBox.top+arenaBox.height*.65-b.y-b.height/2;
  card.style.zIndex=4;
  card.animate([
    {transform:'translateY(-10px)',opacity:1},
    {transform:'translateY(-28px) scale(1.07)',filter:'brightness(1.4)',offset:.22},
    {transform:'translate('+x+'px,'+y+'px) rotate('+(index?14:-14)+'deg) scale(.42)',opacity:.85,offset:.8},
    {transform:'translate('+x+'px,'+(y-20)+'px) scale(.12)',opacity:0,filter:'brightness(2.4)'}
  ],{duration:duration*.54,fill:'forwards',easing:'ease-in'});
}

function guard(amount) {
  stage.guard(amount);
  $('guard').textContent=amount?'Block '+amount:'';
}

async function commit() {
  if (busy || modal.open) return;
  const p = preview(state, picks);
  if (!p) return;
  busy=true;
  $('game').classList.add('resolving');
  $('play').disabled=true;
  const actions=picks.map(slot=>({
    ...value(state,slot), card:state.deck[slot].id, name:label(state.deck[slot]),
    lit:slot===state.lit, node:$('hand').querySelector('[data-slot="'+slot+'"]')
  }));
  const incoming = intent(state);
  let foeHP=state.enemyHP, hp=state.hp, armor=0;
  // Relic bonuses appear on the second card so the preview is always authoritative.
  actions[1].hit=p.hit-actions[0].hit;
  actions[1].block=p.block-actions[0].block;
  tick();
  round('move');
  play(state,picks);
  if (finished()) round(state.phase === 'won' ? 'win' : 'over');
  else if (state.phase !== 'fight') document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{action:'level',level:state.room}}));
  picks=[];
  save();
  try {
    await ready;
    for(const [index,act] of actions.entries()){
      const duration=calm()?125:act.lit?640:535;
      announce(act.name+(act.lit?' ×2':''),act.heal?'heal':act.hit?'cut':'shield');
      $('hint').textContent=effect(act);
      flight(act.node,index,duration);
      tone(act.hit?235:370,.15,act.hit?620:780);
      await stage.move({...act,kind:'card',duration,impact(){
        const damage=Math.min(foeHP,act.hit), recovery=Math.min(state.max-hp,act.heal);
        armor+=act.block;
        hp+=recovery;
        foeHP-=damage;
        guard(armor);
        if (damage) {
          floatNumber('−'+damage,'enemy',act.lit?'#ffda56':'#fff3bd');
          strike(false,act.lit);
          tone(135,.17,44);
        } else tone(700,.22,1024);
        if(recovery)floatNumber('+'+recovery,'hero','#8bffc2');
        meter('bar',foeHP,foes[state.foe].hp);
        meter('health',hp,state.max);
      }});
    }
    if (foeHP>0) {
      announce(incoming?'Counterattack':'Charging','danger');
      $('hint').textContent=incoming?'Incoming '+incoming+'  ·  Block '+armor:'No attack this turn';
      tone(160,.24,60);
      await stage.move({kind:'counter',duration:calm()?150:620,incoming,loss:p.loss,block:armor,reflect:p.reflect,impact(){
        if(!incoming) return;
        strike(armor>0,incoming>9);
        if(p.loss) {
          tone(135,.24,36);
          floatNumber('−'+p.loss,'hero','#ff908a');
        } else {
          tone(980,.2,480);
          floatNumber('Blocked','hero','#a9faff');
        }
        if(p.reflect)floatNumber('−'+p.reflect,'enemy','#ffe187');
        meter('health',p.hp,state.max);
        meter('bar',p.enemyHP,foes[state.foe].hp);
      }});
    }
    guard(0);
    if(!p.enemyHP || !p.hp) {
      announce(!p.hp?'Flame lost':'Victory',!p.hp?'danger':'win');
      if(!p.enemyHP)[523,659,784].forEach((n,i)=>tone(n,.3,n,i*.11));
      else tone(165,.54,52);
      await stage.move({kind:'kill',defeat:!p.hp,duration:calm()?130:580});
    } else {
      const kept=$('hand').querySelector('[data-slot="'+p.keep+'"]');
      announce('Kindled ×2','win');
      $('hint').textContent=label(state.deck[p.keep])+' doubles next turn';
      tone(420,.28,880);
      if(!calm())await kept.animate([
        {filter:'brightness(1)',transform:'translateY(0)'},
        {filter:'brightness(1.95) drop-shadow(0 0 15px orange)',transform:'translateY(-13px)'},
        {filter:'brightness(1.25)',transform:'translateY(0)'}
      ],{duration:280}).finished;
    }
  } finally {
    busy=false;
    $('game').classList.remove('resolving');
    $('announcement').textContent='';
    guard(0);
    render(true);
  }
}
$('play').onclick=commit;

function render(deal=false) {
  const s=state, foe=foes[s.foe], zone=Math.floor((s.room-1)/3);
  $('area').textContent=(s.day?'Daily · ':'')+['Chapel','Forge','Belfry'][zone];
  $('room').textContent=s.room+' / 9';
  meter('health',s.hp,s.max);
  $('track').innerHTML=Array.from({length:9},(_,i)=>'<i class="'+(i+1===s.room?'now':i<s.room?'past':'')+'"></i>').join('');
  ready=stage.scene(s.foe,s.room,calm(),!s.enemyHP,!s.hp);
  $('name').textContent=foe.name;
  meter('bar',s.enemyHP,foe.hp);
  $('intent').innerHTML=intent(s)?'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M21 2l-1 6L11 16l2 3-2 2-3-3-4 4-2-2 4-4-3-3 2-2 3 2 8-10z"/></svg>Attack <strong>'+intent(s)+'</strong>':'Charging · '+intent(s,1)+' next';
  $('intent').hidden=s.phase!=='fight';
  if(s.phase==='fight') {
    $('hand').innerHTML=s.hand.map(makeCard).join('');
    updateHand();
    if(!calm()) for(const [i,card] of [...$('hand').children].entries()) {
      if(deal && s.hand[i]===s.lit)continue;
      card.animate([{transform:'translateY(60%) rotate(9deg)',opacity:0},
        {transform:'translateY(0)',opacity:1}],{duration:260,delay:45*i,fill:'backwards',easing:'cubic-bezier(.22,.8,.3,1)'});
    }
  }
  show();
}


function button(action, text, primary = false) {
  return '<button class="' + (primary ? 'primary' : 'secondary') + '" data-action="' + action + '">' + text + '</button>';
}
function option(action, src, name, info) {
  return '<button class="option" data-action="' + action + '">' +
    (src ? '<img alt="" src="' + src + '">' : '') + '<div><b>' + name + '</b><span>' + info + '</span></div></button>';
}
function item(src, text) {
  return '<div class="list"><img src="' + src + '" alt=""><div>' + text + '</div></div>';
}
function time() {
  const secs = Math.floor(state.elapsed/1000);
  return Math.floor(secs/60) + ':' + String(secs%60).padStart(2,'0');
}
function runStats() {
  return state.turns + (state.turns === 1 ? ' turn' : ' turns') + ' · ' + time();
}

function panel(title, description, content, image) {
  modal.innerHTML = (image ? '<img class="sigil" src="' + art(image) + '" alt="">' : '') +
    '<div class="kicker">' + (state.day ? 'Daily · ' + state.day : 'Wickbound') + ' · Room ' + state.room +
    '</div><h2 id="heading"></h2><p class="desc"></p>' + content;
  $('heading').textContent = title;
  modal.querySelector('.desc').textContent = description;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  modal.querySelector('button')?.focus({preventScroll:true});
}
function show() {
  const s = state, back = button('close','Back'), resume = button('close','Resume',true);
  if (menu === 'pause') return panel('Wickbound',
    (canSave ? 'Progress saved on this device.' : 'Storage unavailable. Keep this tab open.') + ' · ' + time(),
    resume + '<div class="menu">' + button('deck','Deck & relics') + button('journal','Bestiary') + '</div>' +
    '<div class="menu">'+button('guide','How to play')+button('motion',calm()?'Motion: low':'Motion: full')+'</div>' + button('switch', s.day ? 'Adventure' : 'Daily challenge') + button('restart','Restart run'),10);
  if (menu === 'restart') return panel('Start over?','This replaces your current ' + (s.day ? 'daily run.' : 'adventure.'),
    button('again','Restart run',true) + button('pause','Cancel'));
  if (menu === 'guide') return panel('Carry the flame','Select two cards and press Play cards. Your third card stays in hand at double power. Its numbers already include the bonus. Keeping it again never exceeds ×2.',
    '<p class="desc">Both cards resolve before the enemy attacks. Block lasts one turn. A finishing blow cancels the attack. Each new fight resets your hand. Your HP carries over through nine rooms.</p>' +
    '<p class="desc">Enemies hit 2 harder each time their pattern repeats. The Bestiary lists each pattern.</p>' +
    '<p class="desc">Keys 1–3 select cards. Space plays the pair. Esc opens the menu. Daily runs reset at midnight UTC.</p>' + button('pause','Back'));
  if (menu === 'deck') return panel('Deck & relics','Base values before the flame doubles them.',
    '<div class="grid">' + s.deck.map(c => item(face(c.id),'<b>'+label(c)+'</b><br>'+effect(stats(c)))).join('') + '</div>' +
    (s.relics.map(i => item(relicArt(i),'<b>'+relics[i].name+'</b><br>'+relics[i].text)).join('') || '<p class="desc">Find your first relic in room 3.</p>') + back);
  if (menu === 'journal') return panel('Bestiary',discovered.size + ' of 9 encountered. Each cycle adds 2 to every attack. Zero means charging.',
    foes.slice(1).map(f => discovered.has(f.id) ? item(art(f.id),'<b>'+f.name+' · '+f.hp+' HP</b><br>'+f.pattern.join(' → ')) : '<div class="list">Undiscovered</div>').join('') + back);
  if (s.phase === 'fight') { modal.close(); return; }
  const victory = foes[s.foe].name + ' defeated';
  if (s.phase === 'clear') return panel(victory, s.hp + ' HP remaining · ' + s.turn + (s.turn===1?' turn':' turns'),
    button('next','Enter room ' + (s.room + 1),true),10);
  if (s.phase === 'offer') return panel('Choose a card',victory + '. Swap one card or keep your six.',
    s.offers.map(i => option(i,face(i),cards[i].name,effect(cards[i]))).join('') + button('skip','Keep my deck'),11);
  if (s.phase === 'replace' || s.phase === 'upgrade') {
    const up = s.phase === 'upgrade';
    return panel(up?'Forge a card':'Replace a card',up?'Choose a card. Every printed value increases by 2.':'Choose a slot for ' + cards[s.swap].name + '. A forged slot keeps its upgrade.',
      '<div class="grid">' + s.deck.map((c,i) => option(i,face(c.id),label(c),effect(stats(c)))).join('') + '</div>' + button('back','Back'));
  }
  if (s.phase === 'relic') return panel('Take a relic',victory + '. Its power lasts for this run.',
    s.offers.map(i => option(i,relicArt(i),relics[i].name,relics[i].text)).join(''),11);
  if (s.phase === 'route') {
    const side = foes[sideFoe(s)];
    return panel('Fork in the forge','Choose a path. Both lead to the Brass Smith.',
      option('safe',art(side.id),side.name+' · '+side.hp+' HP','Take the lower passage.') +
      option('risk',art(8),'Cinder Boar · 34 HP','Elite · Win a second relic.'));
  }
  if (s.phase === 'camp') return panel('The last lantern','You have ' + s.hp + ' of ' + s.max + ' HP. Three fights remain.',
    option('heal',face(5),'Rest','Recover up to 6 HP.') + option('forge',face(10),'Forge','Add 2 to every value on one card.'),10);
  panel(s.phase === 'won' ? 'The bells ring again' : 'The wick went dark',
    (s.phase === 'won' ? 'You brought the flame home with '+s.hp+' HP.' : foes[s.foe].name+' stopped you.') +
    ' · '+runStats(),button('again',s.day?'Retry daily':'New adventure',true) +
    button('switch',s.day?'Adventure':'Daily challenge') + '<div class="menu">'+button('journal','Bestiary') + button('share','Copy result') + '</div><p id="feedback" role="status"></p>', s.phase === 'won' ? 10 : s.foe);
  window.tappzoEmbedReturn?.(modal);
}
async function copyResult() {
  const s = state;
  const result = 'Wickbound · ' + (s.day || 'Adventure') + ' · ' + (s.phase==='won'?'Cleared':'Fell in room '+s.room) +
    ' · '+runStats()+' · '+s.hp+' HP\n'+s.relics.map(i=>relics[i].name).join(' + ')+'\nhttps://tappzo.com/games/wickbound/';
  const feedback = $('feedback');
  try { await navigator.clipboard.writeText(result); feedback.textContent = 'Result copied.'; }
  catch {
    feedback.innerHTML = '<textarea readonly id="shareText" aria-label="Copy result"></textarea>';
    const field = feedback.querySelector('textarea');
    field.value = result;
    field.select();
  }
}
function openMenu(name) {
  if (busy) return;
  tick();
  if (!menu && name) round('pause');
  if (menu && !name) round('resume');
  menu = name;
  show();
}
$('pause').onclick = () => openMenu('pause');
$('deck').onclick = () => openMenu('deck');
modal.oncancel = e => { e.preventDefault(); if (menu) openMenu(''); };
modal.onclick = e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const action = b.dataset.action;
  tone(460);
  if (action === 'motion') {
    motion=calm();
    write('motion',motion);
    ready=stage.scene(state.foe,state.room,calm());
    return show();
  }
  if (action === 'close') return openMenu('');
  if (action === 'again') return start(!!state.day,true);
  if (action === 'switch') return start(!state.day);
  if (action === 'share') return copyResult();
  if (['guide','journal','pause','deck','restart'].includes(action)) return openMenu(action);
  if (choose(state, /^\d+$/.test(action) ? Number(action) : action)) { save(); render(); }
};
document.addEventListener('keydown', e => {
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || modal.open || busy) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    openMenu('pause');
  }
  else if (['1','2','3'].includes(e.key)) select(state.hand[Number(e.key)-1]);
  else if (e.code === 'Space' && picks.length === 2) { e.preventDefault(); commit(); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { tick(true); save(); }
  else lastTick = performance.now();
});
window.addEventListener('pagehide', save);
soundIcon();
document.addEventListener('tappzo:launch', () => round('start'), {once:true});
start(new URLSearchParams(location.search).get('mode') === 'daily');
