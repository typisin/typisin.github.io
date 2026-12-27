import { $, view, emit, today, best, action, shuffle, share } from '../_studio/ui.js';
import {chains} from './chains.js';
let bag=[],line,i,visible,score,day,marks;
const title='Word Chain';
function menu(){
  view(title,`<div class="row demo"><b>RAIN</b>→<b>BOW</b>→<b>TIE</b></div>
    <h1>Find the missing links</h1><p>Join two neighbors to make a compound word or phrase. RAIN + BOW makes rainbow. BOW + TIE makes bow tie.</p>
    ${action('Daily chain · '+today(),'daily')}${action('Shuffle a chain','free','alt')}
    <small>5 links · 15 possible points · Best ${best('chain')}</small>`,'English');
  $('daily').onclick=()=>start(true);$('free').onclick=()=>start(false);
}
function start(daily){
  day=daily?today():'';
  if(!daily&&!bag.length)bag=shuffle(chains);
  line=daily?chains[Math.floor(Date.parse(day)/86400000)%chains.length]:bag.pop();
  i=1;visible=1;score=0;marks=[];
  emit('start');render();
}
function render(){
  const goal=line[i];
  view(title,`<div class="kicker">${day||'Shuffle'} · Link ${i} of 5</div>
    <div class="row trail">${line.slice(0,i).map((s,j)=>'<span class="'+(marks[j-1]==='⬜'?'miss':'')+'">'+s+'</span>').join(' › ')}</div>
    <h1>${line[i-1]} + <strong id="mask"></strong></h1>
    <p>Find the next word. It also has to fit what follows.</p>
    <form id="guess"><input id="answer" aria-label="Next word" maxlength="${goal.length}" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="${goal.length} letters" required>${action('Check','check')}</form>
    <p id="msg" role="status"></p>
    <div class="row">${action('Hint','hint','alt')}${action('Reveal word','skip','quiet')}</div>`,score+' pts',menu);
  const update=()=>{
    $('mask').textContent=goal.slice(0,visible)+'_'.repeat(goal.length-visible);
    $('hint').disabled=visible>=goal.length-1;
    $('msg').textContent=i===5?'Last link': 'Then '+goal[0].toUpperCase()+'… + '+line[i+1][0].toUpperCase()+'… ('+line[i+1].length+' letters)';
  };
  update();
  const points=()=>Math.max(1,4-visible);
  $('hint').onclick=()=>{visible++;update();$('msg').textContent='Now worth '+points()+' point'+(points()===1?'':'s')+'.';$('answer').focus()};
  $('skip').onclick=()=>resolve(0);
  $('guess').onsubmit=e=>{
    e.preventDefault();
    if($('answer').value.trim().toLowerCase()===goal)return resolve(points());
    $('msg').textContent='That’s not the saved link. Try another word or take a hint.';
    $('answer').select();
  };
}
function resolve(pts){
  visible=1;score+=pts;marks.push(pts===0?'⬜':pts===3?'🟩':'🟧');
  view(title,`<div class="kicker">${pts?'+'+pts+' points':'Revealed'}</div>
    <h1>${line[i-1]} <strong>${line[i]}</strong></h1>
    <p>${i===5?'That completes the chain.':'Now start the next pair with “'+line[i]+'”.'}</p>
    ${action(i===5?'See results':'Next link →')}`,score+' pts',menu);
  $('next').onclick=()=>++i===6?finish():render();
}
function finish(){
  emit(score===15?'win':'complete');
  view(title,`<div class="score">${score} / 15</div><p>${marks.join('')}</p>
    <div class="card">${line.slice(1).map((s,j)=>'<span>'+line[j]+' <strong>'+s+'</strong></span>').join('')}</div>
    <p>Personal best · ${best('chain',score)} / 15</p>
    <div class="row">${action('New chain')}${action('Share score','share','alt')}</div>`,day||'Results',menu);
  $('next').onclick=()=>start(false);
  share('Word Chain '+day+' · '+score+'/15 '+marks.join(''),!!day);
}
menu();
if(location.search==='?daily=today')document.addEventListener('tappzo:launch',()=>start(true),{once:true});
