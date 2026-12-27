import { winLine, chooseMove, analyzeMove } from './engine.js';
import { levels, dailyPuzzle, puzzleHint, puzzleReply } from './puzzles.js';
import { coord, colorName, draw, surface, controls, resetCursor } from './board.js';
import { clack, chime, enableSound } from './sound.js';

const $ = id => document.getElementById(id);
const each = (selector, fn) => document.querySelectorAll(selector).forEach(fn);
const root = document.documentElement;
const body = document.body;
const today = () => new Date().toISOString().slice(0,10);
const blank = () => Array(225).fill(0);
const moves = n => n + (n === 1 ? ' move' : ' moves');
const cap = value => value[0].toUpperCase() + value.slice(1);
const touch = matchMedia('(pointer:coarse)');
const KEY = 'tappzo.gomoku.v1';
let stored;
try { stored = JSON.parse(localStorage.getItem(KEY)); } catch {}
const prefs = {
  sound: stored?.sound !== false,
  confirm: stored?.confirm !== false,
  still: typeof stored?.still==='boolean' ? stored.still : matchMedia('(prefers-reduced-motion:reduce)').matches,
  theme: ['wood','dark','ink','neon'].includes(stored?.theme) ? stored.theme : 'wood',
  skill: ['easy','normal','hard','master'].includes(stored?.skill) ? stored.skill : 'normal',
  cleared: Number.isInteger(stored?.cleared) ? Math.min(levels.length,Math.max(0,stored.cleared)) : 0,
  solved: typeof stored?.solved === 'string' ? stored.solved : '',
};
let ephemeral = false;
function save() {
  try {
    const previous = JSON.parse(localStorage.getItem(KEY));
    if(Number.isInteger(previous?.cleared) && previous.cleared<=levels.length)
      prefs.cleared = Math.max(prefs.cleared,previous.cleared);
  } catch {}
  try { localStorage.setItem(KEY,JSON.stringify(prefs)); }
  catch { ephemeral=true; }
}

let game, selected, marked, notice, worker, aiTimer, resultTimer, transition, reviewing;
function report(action) {
  document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{action, mode:game.mode}}));
}
const turn = () => 1 + game.history.length % 2;
const thinking = () => game.mode!=='local' && turn()===2 && !game.outcome;
const available = () => !game.outcome && !thinking() && !reviewing && !document.querySelector('dialog[open]');
const remaining = () => game.puzzle.limit - Math.ceil(game.history.length/2);
const player = () => game.mode==='local' ? colorName(turn()) : turn()===1 ? 'You' : 'Computer';
const initial = () => game.puzzle?.board.slice() ?? blank();
function positionAt(n) {
  const position = initial();
  for(let i=0; i<n; i++) position[game.history[i]]=i%2+1;
  return position;
}
function stopAI() {
  clearTimeout(aiTimer);
  worker?.terminate();
  worker=undefined;
}
function clearSelection() {
  selected=marked=-1;
  notice='';
}
function closePopup(resume=true) {
  const dialog = document.querySelector('dialog[open]');
  if(!dialog) return;
  dialog.close();
  if(dialog.id==='result') dialog.querySelector('[data-embed-return]')?.remove();
  if (resume && !reviewing && !game.outcome) {
    if(game.started) report('resume');
    if(thinking()) planReply();
  }
}
function popup(id) {
  clearTimeout(resultTimer);
  const already = document.querySelector('dialog[open]');
  if (already) closePopup(false);
  else if(game.started && !game.outcome && !reviewing) report('pause');
  stopAI();
  $(id).showModal();
  $(id).scrollTop=0;
}
each('dialog',el=>{
  el.addEventListener('cancel',e=>{ e.preventDefault(); closePopup(); });
  el.addEventListener('click',e=>{
    if(e.target!==el) return;
    const r=el.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closePopup();
  });
});
each('.close',el=>el.onclick=()=>closePopup());

function change(request, force=false) {
  if (!force && game?.history.length && !game.outcome) {
    transition=request;
    $('confirmTitle').textContent = request.restart ? 'Restart this game?' : 'Leave this game?';
    $('change').textContent=request.restart ? 'Restart' : 'Start new';
    popup('confirm');
    return;
  }
  stopAI();
  clearTimeout(resultTimer);
  closePopup(false);
  if (game?.started && !game.outcome) report('reset');
  const {mode,level=0,day,skill} = request;
  if (skill) {
    prefs.skill=skill;
    save();
  }
  const puzzle=mode==='levels' ? levels[level] : mode==='daily' ? dailyPuzzle(day) : null;
  game={mode,level,puzzle,day,history:[],winner:[],outcome:null,started:false,hints:0};
  game.board=initial();
  if(day) root.dataset.daily=day;
  else delete root.dataset.daily;
  reviewing=null;
  clearSelection();
  resetCursor();
  body.dataset.mode=mode;
  paint();
}
$('change').onclick=()=>change(transition,true);
function restart() {
  change({mode:game.mode,level:game.level,day:game.day,restart:true});
}
$('new').onclick=$('again').onclick=restart;

function paint(animate=false) {
  if(reviewing) return showMove();
  const {history,mode,outcome,puzzle,day,level}=game;
  body.dataset.moves=history.length;
  body.toggleAttribute('data-thinking',thinking());
  body.toggleAttribute('data-ended',Boolean(outcome));
  $('replay').hidden=true;
  $('playPanel').hidden=false;
  $('match').disabled=false;
  const busy=thinking();
  const last=history.at(-1);
  const own=mode==='local' ? colorName(turn())+' to play' : 'Your turn';
  document.querySelector('.player .stone').dataset.color=outcome ? (last===undefined ? 1 : game.board[last]) : turn();
  $('turn').textContent=outcome ? outcome.title : busy ? 'Thinking…' : own;
  $('count').textContent=puzzle ? moves(remaining())+' left' : history.length ? 'Move '+history.length+' · '+coord(last) : 'Black plays first';
  $('modeName').textContent={bot:'Computer',local:'Two players',daily:'Daily puzzle',levels:'Puzzle '+(level+1)}[mode];
  $('detail').textContent=mode==='bot' ? cap(prefs.skill) : mode==='daily' ? day : puzzle?.title ?? 'Same screen';
  $('hint').disabled=busy || !!outcome;
  $('review').disabled=!history.length;
  $('undo').disabled=(!history.length && selected<0 && marked<0) || !!outcome;
  $('new').disabled=!history.length && selected<0 && marked<0;
  $('summary').hidden=!outcome;
  $('place').disabled=$('place').hidden=selected<0;
  const how = touch.matches && prefs.confirm ? 'Tap to aim, then confirm.' : 'Place a stone on a crossing.';
  const guide = puzzle ? 'Make five as Black in '+moves(remaining())+'.' :
    history.length===0 ? how : busy ? 'White is choosing a move…' : 'Connect five stones in a row.';
  $('message').textContent=outcome ? outcome.message : selected>=0 ? 'Place '+colorName(turn())+' at '+coord(selected)+'?' :
    notice || (busy ? 'White is choosing a move…' : guide);
  draw({position:game.board,last,active:!outcome && !busy,winner:game.winner,selected,marked,turn:turn()},animate);
}
function planReply() {
  stopAI();
  const current=game;
  const reply = i => {
    if(current!==game || !thinking() || reviewing || document.querySelector('dialog[open]')) return;
    stopAI();
    play(i);
  };
  const fallback = () => reply(game.puzzle ? puzzleReply(game.puzzle,game.board) : chooseMove(game.board,2,prefs.skill));
  aiTimer=setTimeout(()=>{
    if(game.puzzle || !['hard','master'].includes(prefs.skill) || location.protocol==='file:') return fallback();
    try {
      worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
      worker.onmessage=event=>reply(event.data);
      worker.onerror=e=>{ e.preventDefault(); fallback(); };
      worker.postMessage({board:game.board,skill:prefs.skill});
      aiTimer=setTimeout(fallback,1600);
    } catch { fallback(); }
  },400);
}
function play(i) {
  const color=turn();
  if(game.board[i]!==0 || game.outcome) return;
  if(!game.started) {
    game.started=true;
    report('start');
  }
  clearSelection();
  game.history.push(i);
  game.board[i]=color;
  clack(color);
  game.winner=winLine(game.board,i);
  if(game.winner.length) finish(color);
  else if(game.puzzle && !remaining()) finish(-1);
  else if(!game.board.includes(0)) finish(0);
  paint(true);
  if(thinking()) planReply();
}
function select(i,tapping) {
  if(!available()) return;
  if(game.board[i]) {
    clearSelection();
    notice=coord(i)+' already has a stone.';
    paint();
    return;
  }
  if (tapping && prefs.confirm && selected!==i) {
    selected=i;
    marked=-1;
    paint();
  } else play(i);
}
controls(select,()=>{clearSelection();paint();});
$('place').onclick=()=>{ if(selected>=0) select(selected,false); };
$('hint').onclick=()=>{
  if(!available()) return;
  clearSelection();
  marked=game.puzzle ? puzzleHint(game.puzzle,game.board) : chooseMove(game.board,turn());
  if (marked<0) notice='No forced finish found. Try Undo.';
  else {
    const advice=analyzeMove(game.board,marked,turn());
    const tips={win:'Complete five.',block:'Stop the threat.',fork:'Create two winning points.',attack:'Build a threat.',develop:'Grow your lines.'};
    notice=coord(marked)+' · '+(game.puzzle && !game.history.length ? game.puzzle.hint : tips[advice.kind]);
    game.hints++;
  }
  paint();
};
function rewind(length) {
  clearTimeout(resultTimer);
  stopAI();
  clearSelection();
  const ended=!!game.outcome;
  if(!ended && reviewing && game.started) report('resume');
  reviewing=null;
  game.history.length=length;
  game.board=positionAt(length);
  game.winner=[];
  game.outcome=null;
  if(ended) game.started=false;
  paint();
}
$('undo').onclick=()=>{
  if(selected>=0 || marked>=0) { clearSelection();paint();return; }
  const count=game.mode==='local' || thinking() ? 1 : 2;
  rewind(Math.max(0,game.history.length-count));
};

// Build a timeline against the position *before* each choice, preserving the
// real stones and score until the player explicitly opts to try another line.
function analyzeHistory() {
  const board=initial();
  return game.history.map((index,i)=>{
    const color=1+i%2;
    const advice=analyzeMove(board,index,color);
    if(game.puzzle && color===1) {
      const solution=puzzleHint(game.puzzle,board);
      const after=board.slice();
      after[index]=color;
      if(solution>=0 && solution!==index && !winLine(after,index).length) {
        const reply=puzzleReply(game.puzzle,after);
        if(reply>=0) after[reply]=2;
        if(reply<0 || puzzleHint(game.puzzle,after)===-1) {
          advice.missed=true;
          advice.text='Try this line to finish within the move limit.';
          advice.best=solution;
        } else {
          advice.missed=false;
          advice.best=index;
          advice.text='This line keeps a forced finish.';
        }
      }
    }
    board[index]=color;
    return {...advice,color,index};
  });
}
function showMove() {
  const n=Number($('timeline').value);
  const current=reviewing[n-1];
  const {index,color,best,missed,text}=current;
  const position=positionAt(n);
  const suggestion=best!==index && best>=0 && (missed || current.kind!=='block');
  $('turn').textContent='Move '+n+' / '+reviewing.length;
  $('count').textContent=colorName(color)+' · '+coord(index);
  document.querySelector('.player .stone').dataset.color=color;
  $('match').disabled=true;
  $('modeName').textContent='Review';
  $('detail').textContent=missed ? 'Missed chance' : 'Move analysis';
  $('analysis').textContent=(suggestion ? 'Try '+coord(best)+'. ' : '')+text;
  $('prev').disabled=n===1;
  $('next').disabled=n===reviewing.length;
  $('retry').disabled=game.mode!=='local' && color===2;
  draw({position,last:index,active:false,winner:winLine(position,index),marked:suggestion ? best : -1,selected:-1});
}
function review() {
  if(!game.history.length) return;
  clearTimeout(resultTimer);
  closePopup(false);
  stopAI();
  if(!game.outcome && game.started) report('pause');
  clearSelection();
  reviewing=analyzeHistory();
  const first=reviewing.findIndex(m=>m.missed && (game.mode==='local' || m.color===1));
  body.removeAttribute('data-thinking');
  $('timeline').min=1;
  $('timeline').max=reviewing.length;
  $('timeline').value=first>=0 ? first+1 : reviewing.length;
  $('done').textContent=game.outcome ? 'Back to result' : 'Back to game';
  $('playPanel').hidden=true;
  $('replay').hidden=false;
  showMove();
  $('timeline').focus({preventScroll:true});
}
$('inspect').onclick=$('review').onclick=review;
$('timeline').oninput=showMove;
$('prev').onclick=()=>{$('timeline').stepDown();showMove();};
$('next').onclick=()=>{$('timeline').stepUp();showMove();};
$('retry').onclick=()=>rewind(Number($('timeline').value)-1);
$('done').onclick=()=>{
  reviewing=null;
  paint();
  if(game.outcome) summary();
  else {
    if(game.started) report('resume');
    if(thinking()) planReply();
  }
};

function finish(color) {
  const {puzzle,mode,day,level,history}=game;
  const local=mode==='local';
  const won=color===1 || (local && color===2);
  const title=color===0 ? 'Draw' : local ? colorName(color)+' wins' :
    color===-1 ? 'Out of moves' : color===2 ? 'White wins' :
    mode==='daily' ? 'Daily solved' : puzzle ? 'Puzzle cleared' : 'You win!';
  let message=color===0 ? 'Full board' : color===-1 ? 'Move limit reached' :
    colorName(color)+' · '+game.winner.length+' in a row';
  if (puzzle && won) {
    if(mode==='daily') {
      if(day===today()) prefs.solved=day;
    } else {
      prefs.cleared=Math.max(prefs.cleared,level+1);
      if(level+1===levels.length) message='All '+levels.length+' puzzles cleared!';
    }
    save();
  }
  game.outcome={title,message,won};
  report(won?'win':color===0?'draw':'over');
  chime(won);
  const used=puzzle ? Math.ceil(history.length/2) : history.length;
  $('caption').textContent=(puzzle ? puzzle.title+' · '+used+'/'+moves(puzzle.limit) : message+' · '+moves(used))+
    (game.hints ? ' · '+game.hints+(game.hints===1?' hint':' hints') : '')+
    (day ? '\n'+day : '')+(won && level===levels.length-1 ? ' · Trail complete!' : '');
  $('resultTitle').textContent=title;
  $('result').querySelector('.award use')?.setAttribute('href',won?'#cup':'#history');
  $('advance').hidden=!(won && mode==='levels' && level+1<levels.length);
  $('again').textContent=puzzle ? 'Try again' : 'Play again';
  $('again').classList.toggle('gold',$('advance').hidden);
  $('share').hidden=!day || location.protocol==='file:';
  $('otherModes').hidden=!$('share').hidden;
  $('shareStatus').hidden=$('shareURL').hidden=true;
  resultTimer=setTimeout(summary,prefs.still ? 290 : game.winner.length ? 1040 : 430);
}
function summary() {
  if(!game.outcome || reviewing) return;
  popup('result');
  window.tappzoEmbedReturn?.($('result'));
}
$('summary').onclick=summary;
$('advance').onclick=()=>change({mode:'levels',level:game.level+1});
$('share').onclick=async()=>{
  const url=new URL('/games/gomoku/?daily='+game.day+'&via=friend',location.origin).href;
  const text='Can you solve the '+game.day+' Gomoku puzzle in '+moves(game.puzzle.limit)+'?';
  if(navigator.share) {
    try { await navigator.share({title:'Gomoku',text,url}); return; }
    catch(e) { if(e.name==='AbortError') return; }
  }
  const note=$('shareStatus');
  note.hidden=false;
  try {
    await navigator.clipboard.writeText(url);
    note.textContent='Puzzle link copied.';
  } catch {
    note.textContent='Copy the puzzle link below.';
    $('shareURL').value=url;
    $('shareURL').hidden=false;
    $('shareURL').select();
  }
};

function openModes() {
  $('dailyStatus').textContent=(prefs.solved===today() ? 'Solved · ' : 'New at 00:00 UTC · ')+today();
  $('trailStatus').textContent=prefs.cleared+' of '+levels.length+' puzzles cleared';
  each('#modesDialog [data-mode]',b=>b.setAttribute('aria-pressed',b.dataset.mode===game.mode));
  popup('modesDialog');
}
function difficulty() {
  each('[data-skill]',b=>b.setAttribute('aria-pressed',b.dataset.skill===prefs.skill));
  popup('difficulty');
}
function stages() {
  $('progress').textContent=prefs.cleared+' / '+levels.length+' cleared';
  $('levelNote').textContent=(prefs.cleared===levels.length ? 'All puzzles cleared. Revisit any one.' :
    'Clear a puzzle to unlock the next one.')+(ephemeral ? ' Progress lasts for this visit.' : '');
  $('levelsGrid').replaceChildren();
  levels.forEach((puzzle,level)=>{
    const b=document.createElement('button');
    b.dataset.level=level;
    b.title=puzzle.title;
    b.disabled=level>prefs.cleared;
    b.classList.toggle('done',level<prefs.cleared);
    b.setAttribute('aria-label','Puzzle '+(level+1)+', '+puzzle.title+(b.disabled ? ', locked' : ''));
    b.textContent=level+1;
    const sub=document.createElement('small');
    sub.textContent=b.disabled ? 'Locked' : level<prefs.cleared ? '✓ Done' : moves(puzzle.limit);
    b.append(sub);
    b.onclick=()=>change({mode:'levels',level});
    $('levelsGrid').append(b);
  });
  popup('stages');
}
$('modes').onclick=$('otherModes').onclick=openModes;
$('match').onclick=()=>game.mode==='bot' ? difficulty() : game.mode==='levels' ? stages() : openModes();
each('#modesDialog [data-mode]',b=>b.onclick=()=>{
  const {mode}=b.dataset;
  if(mode==='bot') return difficulty();
  if(mode==='levels') return stages();
  const day=mode==='daily' ? today() : undefined;
  if(game.mode===mode && day===game.day && !game.outcome) return closePopup();
  change({mode,day});
});
each('[data-skill]',b=>b.onclick=()=>{
  const skill=b.dataset.skill;
  if(game.mode==='bot' && prefs.skill===skill && !game.outcome) return closePopup();
  change({mode:'bot',skill});
});

function styleBoard() {
  root.dataset.theme=prefs.theme;
  root.toggleAttribute('data-still',prefs.still);
  each('[data-style]',b=>b.setAttribute('aria-pressed',prefs.theme===b.dataset.style));
  $('confirmTap').checked=prefs.confirm;
  $('motion').checked=prefs.still;
  surface(prefs.theme);
}
$('settings').onclick=()=>popup('options');
each('[data-style]',b=>b.onclick=()=>{
  if(prefs.theme===b.dataset.style) return;
  prefs.theme=b.dataset.style;
  styleBoard();
  save();
});
$('confirmTap').onchange=()=>{
  prefs.confirm=$('confirmTap').checked;
  clearSelection();
  paint();
  save();
};
$('motion').onchange=()=>{
  prefs.still=$('motion').checked;
  root.toggleAttribute('data-still',prefs.still);
  save();
};
function audioIcon() {
  $('sound').setAttribute('aria-pressed',prefs.sound);
  $('sound').querySelector('use').setAttribute('href',prefs.sound ? '#audio' : '#quiet');
}
$('sound').onclick=()=>{
  prefs.sound=!prefs.sound;
  audioIcon();
  enableSound(prefs.sound);
  if(prefs.sound) clack(1);
  save();
};
for(const type of ['keydown','pointerdown']) {
  document.addEventListener(type,()=>enableSound(prefs.sound),{capture:true,passive:true});
}

styleBoard();
audioIcon();
const args=new URLSearchParams(location.search);
const day=args.get('daily');
const valid=day && /^\d{4}-\d\d-\d\d$/.test(day) && day>='2026-12-27' && day<=today() &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day;
if(day==='today' || valid || args.get('mode')==='daily')
  change({mode:'daily',day:valid?day:today()});
else change({mode:args.get('mode')==='local'?'local':'bot'});
body.dataset.ready='true';
