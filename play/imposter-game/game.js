import { $, view, action, shuffle, emit } from '../_studio/ui.js';

const packs = {
  'Food': 'sushi:rolled|waffle:grid|pancakes:stack|watermelon:seeds|nachos:shared|lemonade:sour|dumplings:fold|mushroom:forest|garlic:smell|pretzel:twist|taco:shell|popcorn:noise|avocado:pit|croissant:layers|popsicle:stick|cereal:morning|soup:warm|chocolate:bar|onion:tears|bagel:ring',
  'Places':'airport:queue|beach:towel|museum:quiet|library:card|cinema:dark|aquarium:glass|bakery:smell|farm:outdoors|playground:swing|hospital:uniform|stadium:cheer|castle:stone|cave:echo|desert:dust|bus stop:wait|hotel:key|supermarket:cart|train station:platform|campground:fire|island:water',
  'Animals':'penguin:ice|octopus:arms|parrot:voice|lion:hair|turtle:slow|rabbit:ears|kangaroo:jump|shark:teeth|kitten:soft|snail:trail|zebra:pattern|dolphin:sound|owl:night|bee:garden|camel:desert|koala:tree|butterfly:wings|spider:thread|panda:leaves|lobster:claws',
  'Objects':'umbrella:fold|pillow:soft|guitar:strings|toothbrush:morning|mirror:light|ladder:height|balloon:air|pencil:point|headphones:sound|backpack:zip|scissors:pair|compass:direction|telescope:far|magnet:metal|towel:dry|candle:wax|skateboard:balance|remote control:buttons|camera:memory|bicycle:bell',
  'Actions':'skating:balance|singing:voice|surfing:wave|cooking:heat|climbing:grip|gardening:earth|sleeping:quiet|dancing:beat|painting:colour|fishing:wait|driving:wheel|knitting:wool|reading:pages|juggling:catch|camping:tent|skiing:snow|running:shoes|swimming:breath|laughing:joke|hiking:trail'
};
let count=5, category='Mix', hint=true, custom='', outsider, word, clue, seats, votes, turn, round=0;
let deck=[],lastKey='';
const title='Imposter Game';
function setup(){
  view(title,`
    <div class="row agents" aria-hidden="true"><b>◉ ◉</b><b>?</b><b>◉ ◉</b></div>
    <h1>Who’s bluffing?</h1><p>Gather 3–12 players around one phone. One player gets a different card.</p>
    <div class="card">
    <div class="row"><button class="quiet" id="minus" aria-label="Remove a player">−</button>
    <b id="count"></b><button class="quiet" id="plus" aria-label="Add a player">+</button></div>
    <label>Word pack<select id="pack">${['Mix',...Object.keys(packs),'Custom'].map(x=>'<option>'+x+'</option>').join('')}</select></label>
    <label id="write" hidden>Enter 3–40 words, separated by commas<textarea id="words" rows="2" placeholder="e.g. moon, campfire, bicycle" maxlength="800"></textarea></label>
    <label id="hintbox" class="row"><input type="checkbox" id="hint"> Give the imposter a small hint</label>
    </div><p id="error" role="alert" hidden></p>${action('Deal secret cards','deal')}`, 'Pass & play');
  $('pack').value=category;
  $('words').value=custom;
  $('hint').checked=hint;
  function controls(){
    $('minus').disabled=count===3; $('plus').disabled=count===12;
    $('count').textContent=count+' players';
    $('write').hidden=$('pack').value!=='Custom';
    $('hintbox').hidden=!$('write').hidden;
  }
  $('minus').onclick=()=>{count--;controls()};
  $('plus').onclick=()=>{count++;controls()};
  $('pack').onchange=controls;
  controls();
  $('deal').onclick=()=>{
    category=$('pack').value;hint=$('hint').checked;custom=$('words').value;
    const list=[...new Set(custom.toLowerCase().split(/[,\n]/).map(s=>s.trim()).filter(Boolean))];
    if(category==='Custom' && (list.length<3 || list.length>40 || list.some(s=>s.length>32))){
      $('error').hidden=false;
      $('error').textContent='Use 3 to 40 different words, up to 32 characters each.';
      return;
    }
    const key=category==='Custom'?JSON.stringify(list):category;
    if(lastKey!==key || !deck.length){
      const builtin=category==='Mix'?Object.values(packs).join('|'):packs[category];
      deck=shuffle(category==='Custom'?list.map(s=>[s]):builtin.split('|').map(s=>s.split(':')));
      if(deck.at(-1)[0]===word)deck.unshift(deck.pop());
      lastKey=key;
    }
    [word,clue]=deck.pop();
    seats=Array.from({length:count},(_,i)=>i+1);
    outsider=shuffle(seats)[0];
    votes=Array(count+1).fill(0);turn=1;round++;
    emit('start');pass(false);
  };
}
function show(content){view(title,content,'Round '+round,setup)}
function pass(voting){
  show(`<div class="hero-icon" aria-hidden="true">${voting?'✉':'♟'}</div>
    <div class="kicker">${voting?'Private vote':'Secret card'} · ${turn} of ${count}</div>
    <h1>Player ${turn}</h1><p>Take the phone. Make sure no one else can see the screen.</p>
    ${action(voting?'Open my ballot':'Reveal my card','reveal')}`);
  $('reveal').onclick=voting?ballot:reveal;
}
function reveal(){
  const spy=turn===outsider;
  show(`<div class="card"><div class="kicker">Player ${turn} · Only you can see this</div>
    <h1 id="secret"></h1><p id="tip"></p></div>${action('Hide my card','hide')}`);
  $('secret').textContent=spy?'You’re the imposter':word;
  $('tip').textContent=spy?(hint&&clue?'Your hint is “'+clue+'”. Give a believable clue.':'Blend in. Listen for clues and act like you know the word.'):'Give a clue later. Keep the exact word secret.';
  $('hide').onclick=()=>{
    if(++turn<=count)return pass(false);
    const first=shuffle(seats)[0];
    show(`<div class="kicker">Everyone can look now</div><h1>Player ${first} starts</h1>
    <p>Go clockwise. Each person gives one clue without saying the secret word. The imposter has to bluff.</p>
    <div class="card">Discuss suspicious clues, then take one private vote each. A tie for first lets the imposter escape.</div>
    ${action('Start voting','vote')}`);
    $('vote').onclick=()=>{turn=1;pass(true)};
  };
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && ($('secret') || $('ballot')))pass(Boolean($('ballot')));
});
function ballot(){
  show(`<h2>Player ${turn}, who bluffed?</h2><div class="choices" id="ballot">${seats.filter(i=>i!==turn).map(i=>action('Player '+i,'p'+i,'alt')).join('')}</div><p>Your choice is final. Pass the phone after voting.</p>`);
  for(const i of seats) if(i!==turn)$('p'+i).onclick=()=>{
    votes[i]++;
    if(++turn<=count)return pass(true);
    show('<h1>Votes are in</h1><p>Gather around the screen.</p>'+action('Reveal the imposter','result'));
    $('result').onclick=result;
  };
}
function result(){
  const most=Math.max(...votes), top=seats.filter(i=>votes[i]===most);
  const caught=top.length===1&&top[0]===outsider;
  emit('complete');
  show(`<div class="kicker">Player ${outsider} was the imposter</div>
    <h1>${caught?'Caught!':top.length>1?'Tie! Imposter escapes':'Imposter escapes!'}</h1>
    <h2 id="answer"></h2><div class="choices">${seats.map(i=>'<span'+(i===outsider?' class="positive"':'')+'>Player '+i+' · '+votes[i]+(votes[i]===1?' vote':' votes')+'</span>').join('')}</div>
    ${action('New round')}`);
  $('answer').textContent='Word · '+word;
  $('next').onclick=setup;
}
setup();
