import { $,view,emit,today,randomFor,best,action,share,flag } from '../_studio/ui.js';
import { comparisons } from '../_studio/geo.js';
const title='Higher or Lower';
let metric,date,stack,pos,run,longest,total,answered;
function menu(){
  view(title,`<div class="arrows" aria-hidden="true">↑<span>↓</span></div>
  <h1>How far can you go?</h1><p>Compare two countries. The right card becomes your next starting point. A wrong call ends a streak run.</p>
  ${action('Daily ten · Population','daily')}
  <div class="choices">${action('Population<br><small>Best '+best('high.pop')+'</small>','pop','alt')}${action('Surface area<br><small>Best '+best('high.area')+'</small>','area','alt')}</div>
  <small>World Bank · 2023 population · 2021 surface area</small>`,'World edition');
  for(const id of ['daily','area','pop'])$(id).onclick=()=>start(id);
}
function start(id){
  date=id==='daily'?today():'';
  metric=date?'pop':id;
  stack=comparisons(metric,randomFor(date));
  pos=run=longest=total=0;emit('start');turn();
}
function value(c){return c[metric].toLocaleString('en-US',{maximumFractionDigits:3})+(metric==='area'?' km²':'')}
function turn(){
  answered=false;
  const left=stack[pos],right=stack[pos+1];
  view(title,`<div class="kicker">${metric==='pop'?'Population · 2023':'Surface area · 2021'}</div>
    <h2>Is ${right.name} higher or lower?</h2>
    <div class="choices">${[left,right].map((c,j)=>'<div class="card">'+flag(c,c.name)+'<b>'+c.name+'</b><strong id="value'+j+'">'+(j?'?':value(c))+'</strong></div>').join('')}</div>
    <div id="buttons" class="choices">${action('↑ Higher','up')}${action('↓ Lower','down','alt')}</div>
    <p id="compare">Compare the right card to the left.</p>`,date?(pos+1)+' / 10':'Streak '+run,menu);
  function pick(up){
    if(answered)return;
    answered=true;
    const ok=(right[metric]>left[metric])===up;
    run=ok?run+1:0;
    longest=Math.max(longest,run); total+=Number(ok);pos++;
    $('value1').textContent=value(right);
    $('compare').textContent=(ok?'Correct! ':'Miss. ')+right.name+' is '+(right[metric]>left[metric]?'higher':'lower')+' by '+Math.abs(right[metric]-left[metric]).toLocaleString('en-US',{maximumFractionDigits:3})+(metric==='area'?' km².':' people.');
    const done=date?pos===10:!ok||pos===stack.length-1;
    $('buttons').className='';$('buttons').innerHTML=action(done?'See score':'Next pair →');
    $('next').onclick=done?finish:turn;
  }
  $('up').onclick=()=>pick(true);$('down').onclick=()=>pick(false);
}
function finish(){
  const line=date?total+'/10':longest+' in a row';
  emit(total===pos?'win':'complete');
  view(title,`<div class="kicker">${date||'Streak run'}</div><h1>${line}</h1>
    <p>${date?'Longest streak · '+longest:'Personal best · '+best('high.'+metric,longest)}</p>
    ${action('Play again')}${action('Share score','share','alt')}`,'Results',menu);
  $('next').onclick=()=>start(date?'daily':metric);
  share('Higher or Lower · '+(metric==='pop'?'Population':'Surface area')+' · '+date+' '+line,!!date);
}
document.addEventListener('keydown',e=>{
  if(!e.repeat && $('up') && ['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();$(e.key==='ArrowUp'?'up':'down').click();
  }
});
menu();
if(location.search==='?daily=today')document.addEventListener('tappzo:launch',()=>start('daily'),{once:true});
