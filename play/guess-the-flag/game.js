import { $, view, emit, today, randomFor, shuffle, best, action, share, flag } from '../_studio/ui.js';
import { countries } from '../_studio/countries.js';
import { choices, pairs } from '../_studio/geo.js';

const title='Guess the Flag';
let mode, region='World', date, deck, i, score, misses, random, clock, deadline, marks;
function menu(){
  clearInterval(clock);
  view(title,`<div class="row">${['jp','br','se'].map(code=>flag({code},'')).join('')}</div>
    <h1>Find your bearings</h1><p>Name the country behind each flag. After a miss, compare the two designs and try it again at the end.</p>
    ${action('Daily ten · '+today(),'daily')}
    <label>Practice region<select id="region">${['World',...new Set(countries.map(c=>c.region))].map(r=>'<option>'+r+'</option>').join('')}</select></label>
    <div class="choices">${action('10 flags','practice','alt')}${action('60 seconds','sprint','alt')}</div>`,
    countries.length+' flags');
  $('region').value=region;
  for(const id of ['daily','practice','sprint']) $(id).onclick=()=>{
    region=$('region').value; start(id);
  };
}
function start(id, retry){
  mode=id; date=id==='daily'?today():'';
  random=randomFor(date);
  const pool=countries.filter(c=>date||region==='World'||c.region===region);
  deck=retry?shuffle(retry,random):shuffle(pool,random);
  if(mode==='practice'||date)deck=deck.slice(0,10);
  i=score=0;misses=[];marks=[];
  emit('start');
  if(mode==='sprint'){
    deadline=Date.now()+60000;
    clock=setInterval(()=>{
      if(Date.now()>=deadline)finish();
      else if($('timer'))$('timer').textContent=Math.ceil((deadline-Date.now())/1000)+'s';
    },200);
  }
  question();
}
function question(){
  if(i===deck.length)return finish();
  const target=deck[i], opts=choices(target,random);
  view(title,`<div class="kicker">${date|| (mode==='review'?'Retry':region)} · ${i+1} / ${deck.length}</div>
  ${flag(target)}<h2>Which country?</h2>
  <div class="choices">${opts.map((c,j)=>action(c.name,'a'+j,'alt')).join('')}</div>`,
  (mode==='sprint'?'<span id="timer">'+Math.ceil((deadline-Date.now())/1000)+'s</span> · ':'')+score+' right',menu);
  opts.forEach((c,j)=>$('a'+j).onclick=()=>answer(target,c));
}
function answer(target,pick){
  const ok=target===pick;
  if(ok)score++;else misses.push(target);
  marks.push(ok?'🟩':'🟧');i++;
  if(mode==='sprint' && ok)return question();
  const note=pairs.find(([a,b])=>[a,b].includes(target.code)&&[a,b].includes(pick.code));
  view(title,`<h2>${ok?'Correct!':'Look again'}</h2>
    <div class="row compare">${[target,...(ok?[]:[pick])].map((c,n)=>'<div>'+flag(c,c.name)+'<small>'+(n?'Your pick':'Answer')+'</small><b>'+c.name+'</b></div>').join('')}</div>
    <p>${!ok&&note?note[2]:target.name+' · '+target.region}</p>
    ${action(i===deck.length?'See results':'Next flag →')}`,
    (mode==='sprint'?'<span id="timer">'+Math.ceil((deadline-Date.now())/1000)+'s</span> · ':'')+score+' right',menu);
  $('next').onclick=question;
}
function finish(){
  clearInterval(clock);
  emit(i>0&&score===i?'win':'complete');
  const record=mode==='sprint'?' · Best '+best('flags.'+region,score):'';
  view(title,`<div class="kicker">${date||mode}${record}</div><div class="score">${score} / ${i}</div>
    <h2>${!i?'Time’s up':!misses.length?'Clear skies!':'Keep exploring'}</h2>
    <p>${i>0?marks.slice(0,20).join(''):'Try a practice round without the clock.'}</p>
    ${misses.length?action('Retry missed flags ('+misses.length+')','retry'):''}
    <div class="row">${action('Play again')}${action('Share score','share','alt')}</div>`, 'Results',menu);
  if($('retry'))$('retry').onclick=()=>start('review',misses);
  $('next').onclick=menu;
  share('Guess the Flag · '+(date||mode)+' · '+score+'/'+i+' '+marks.slice(0,10).join(''),!!date);
}
menu();
if(location.search==='?daily=today')document.addEventListener('tappzo:launch',()=>start('daily'),{once:true});
