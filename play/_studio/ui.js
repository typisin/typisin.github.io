export const app = document.querySelector('main');
export const $ = id => document.getElementById(id);
export const today = () => new Date().toISOString().slice(0,10);
export function randomFor(day) {
  if (!day) return Math.random;
  let x = Number(day.replaceAll('-',''));
  return () => ((x = (Math.imul(x,1664525) + 1013904223) >>> 0) / 4294967296);
}
export function shuffle(values, random = Math.random) {
  const a = [...values];
  for (let i = a.length-1; i>0; i--) {
    const j = Math.floor(random() * (i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}
export function emit(action) {
  document.dispatchEvent(new CustomEvent('tappzo:round',{detail:{action}}));
}
export function best(key, n = 0) {
  try {
    const id = 'tappzo.'+key;
    const value = Math.max(n, Number(localStorage.getItem(id)) || 0);
    if (n) localStorage.setItem(id,String(value));
    return value;
  } catch { return n; }
}
export function view(label, content, status = '', onExit) {
  // HTML fragments come only from the bundled game data. Player text uses textContent.
  app.innerHTML = '<header><b>'+label+'</b><span>'+status+'</span>'+
    (onExit ? '<button class="quiet" id="back">Menu</button>' : '')+
    '</header><div class="panel">'+content+'</div>';
  if (onExit) $('back').onclick = () => { emit('reset'); onExit(); };
  app.scrollTop = 0;
  app.focus({preventScroll:true});
}
export function action(label, id='next', style='') {
  return '<button id="'+id+'" class="'+style+'">'+label+'</button>';
}
export function share(message, daily=false) {
  const path = location.pathname.replace('/play/','/games/');
  const text = message+'\nhttps://tappzo.com'+path+(daily?'?daily=today':'');
  $('share').onclick = async () => {
    try {
      if (navigator.share) await navigator.share({text});
      else {await navigator.clipboard.writeText(text); $('share').textContent='Copied!';}
    } catch (e) {
      if (e.name==='AbortError') return;
      const copy=document.createElement('textarea');
      copy.readOnly=true; copy.value=text;
      $('share').replaceWith(copy); copy.select();
    }
  };
}
export function flag(c, alt='Mystery flag') {
  return '<img class="flag" alt="'+alt+'" src="../_studio/flags/'+c.code+'.svg">';
}
