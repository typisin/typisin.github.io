let ctx, master;
export function enableSound(on) {
  try {
    if(!ctx && on) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.connect(ctx.destination);
    }
    if(ctx) {
      master.gain.value = on ? .36 : 0;
      if(on && ctx.state === 'suspended') ctx.resume().catch(()=>{});
    }
  } catch { /* Some embedded browsers disable audio. */ }
}
function note(hz, delay, length, gain, fall = 1) {
  if (!master || !master.gain.value || ctx.state!=='running') return;
  const osc = ctx.createOscillator();
  const envelope = ctx.createGain();
  const now = ctx.currentTime + delay;
  osc.frequency.setValueAtTime(hz,now);
  osc.frequency.exponentialRampToValueAtTime(hz*fall,now+length);
  envelope.gain.setValueAtTime(.0001,now);
  envelope.gain.exponentialRampToValueAtTime(gain,now+.002);
  envelope.gain.exponentialRampToValueAtTime(.0001,now+length);
  osc.connect(envelope).connect(master);
  osc.start(now);
  osc.stop(now+length+.01);
}
export function clack(side) {
  const key = side===1 ? 570 : 720;
  note(key,0,.102,.54,.69);
  note(key*2.37,0,.048,.27,.88);
  note(key*4.12,.001,.029,.18,.61);
  note(key*.42,.003,.135,.22,.78);
}
export function chime(won) {
  (won ? [523,659,784,1046] : [494,392]).forEach((f,n)=>{
    note(f,.12+n*.108,.75,.17);
    note(f*2.01,.12+n*.108,.49,.08);
  });
}
