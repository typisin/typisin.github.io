import {clips} from './audio/clips.js';

const actors=['','owl','bison','fox'];
const cache=new Map(), buses={}, strikes={};
let context,levels,language,music,speech,hush,heartbeat,request=0;
const ready=()=>context?.state==='running'&&!document.hidden;
const ramp=(node,value,time=.03)=>{
  const now=context.currentTime;
  node.gain.cancelScheduledValues(now);
  node.gain.setTargetAtTime(value,now,time);
};
function volume(){
  if(!context)return;
  ramp(buses.music,levels.music/100*(speech ? .34 : 1),speech||!levels.music ? .035 : .19);
  ramp(buses.voice,levels.voice/100);
  ramp(buses.shots,levels.shots/100);
  ramp(buses.effects,levels.effects/100);
}
function load(name){
  if(!cache.has(name)){
    const buffer=fetch(new URL('./audio/'+name+'.mp3',import.meta.url))
      .then(response=>{
        if(!response.ok)throw Error('Audio unavailable');
        return response.arrayBuffer();
      })
      .then(bytes=>context.decodeAudioData(bytes))
      .catch(()=>null);
    cache.set(name,buffer);
  }
  return cache.get(name);
}
async function startMusic(){
  const buffer=await load('saloon');
  if(!buffer||music||!ready()||!levels.music)return;
  music=context.createBufferSource();
  music.buffer=buffer;music.loop=true;
  music.connect(hush).connect(buses.music);music.start();
}
function prepare(){
  if(!context||document.hidden)return;
  // Load both outcomes together, before the first turn. Never wait for a
  // network request at the hammer strike or reveal the result by fetching it.
  if(levels.shots)for(const key of ['shot','click']){
    if(!cache.has(key))load(key).then(buffer=>{strikes[key]=buffer});
  }
  if(levels.music&&!music)startMusic();
  if(levels.voice)for(const actor of actors.slice(1))load(actor+'-'+language);
}
export function configure(mix,lang){
  if(!mix.voice||lang!==language)stopLine();
  if(!mix.effects)stopHeartbeat();
  levels=mix;language=lang;
  volume();prepare();
}
export function enable(){
  if(document.hidden||!levels||!Object.values(levels).some(Boolean))return;
  try{
    if(!context){
      context=new AudioContext();
      hush=context.createGain();
      for(const key of ['music','voice','shots','effects']){
        const bus=buses[key]=context.createGain();
        bus.gain.value=levels[key]/100;bus.connect(context.destination);
      }
      context.onstatechange=()=>{if(ready())prepare()};
      prepare();
    }
    if(context.state==='suspended'||context.state==='interrupted')context.resume().catch(()=>{});
  }catch{/* Captions and gameplay don't require audio support. */}
}
export function stopLine(){
  request++;
  if(!speech)return;
  const {source,fade}=speech;
  speech=null;
  ramp(fade,0,.008);
  source.stop(context.currentTime+.045);
  volume();
}
// Some character lines are caption-only. Never borrow another take for them.
export const hasVoice=(id,cue,lang)=>!!clips[actors[id]+'-'+lang]?.[cue];

// Cache 20 ms levels once per
// decoded track and smooth across syllables, keeping pauses and breaths quiet.
const envelopes=new WeakMap(),framesPerSecond=50;
function voiceEnvelope(buffer){
  if(envelopes.has(buffer))return envelopes.get(buffer);
  const pcm=buffer.getChannelData(0),step=buffer.sampleRate/framesPerSecond;
  const count=Math.ceil(pcm.length/step),raw=new Float32Array(count+4);
  const curve=new Float32Array(count+1);
  for(let i=0;i<count;i++){
    const from=Math.floor(i*step),to=Math.min(pcm.length,Math.floor((i+1)*step));
    let power=0;
    for(let j=from;j<to;j++)power+=pcm[j]*pcm[j];
    const rms=Math.sqrt(power/(to-from));
    raw[i+2]=Math.sqrt(Math.max(0,Math.min(1,(rms-.007)/.18)));
  }
  for(let i=0;i<count;i++){
    curve[i]=(raw[i]+2*raw[i+1]+3*raw[i+2]+2*raw[i+3]+raw[i+4])/9;
  }
  envelopes.set(buffer,curve);
  return curve;
}
export function mouthLevel(id){
  if(!speech||speech.actor!==id||speech.preview||!levels.voice||!ready())return 0;
  const {at,offset,duration,curve}=speech;
  const elapsed=context.currentTime-at;
  if(elapsed<0||elapsed>=duration)return 0;
  const frame=Math.max(0,(offset+elapsed)*framesPerSecond-.5),i=Math.floor(frame);
  if(i+1>=curve.length)return 0;
  return curve[i]+(curve[i+1]-curve[i])*(frame-i);
}
export async function speak(actor,index,preview=false){
  stopLine();
  if(!context||!levels.voice||document.hidden||!hasVoice(actor,index,language))return false;
  const token=request,name=actors[actor]+'-'+language,started=performance.now();
  const buffer=await load(name);
  if(!buffer||!ready()||token!==request||(!preview&&performance.now()-started>480))return false;
  const [offset,duration]=clips[name][index];
  const source=context.createBufferSource(),fade=context.createGain();
  source.buffer=buffer;source.connect(fade);fade.connect(buses.voice);
  const curve=preview?null:voiceEnvelope(buffer),at=context.currentTime;
  speech={source,fade,actor,preview,curve,at,offset,duration};
  source.onended=()=>{
    source.disconnect();fade.disconnect();
    if(speech?.source===source){speech=null;volume()}
  };
  volume();
  source.start(at,offset,duration);
  return true;
}
function suspend(){
  tension();
  stopLine();
  if(context&&context.state==='running')context.suspend().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>document.hidden?suspend():enable());
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',e=>{if(e.persisted)enable()});
document.addEventListener('pointerdown',enable,{passive:true});
document.addEventListener('keydown',enable);

function stopHeartbeat(){
  if(!heartbeat)return;
  heartbeat.stop();
  heartbeat=null;
}

// A separate envelope keeps music ducking independent of the user's volume
// and the voice mixer. Both the camera and audio use the same shot clock.
export function tension(duration=0,strike=.8){
  if(!hush)return;
  stopHeartbeat();
  const now=context.currentTime,gain=hush.gain,level=gain.value;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(level,now);
  if(!ready()||!duration){
    gain.setTargetAtTime(1,now,.07);
    return;
  }
  const seconds=duration/1000;
  for(const [fraction,value] of [[.23,.35],[.51,.08],[strike-.09,.004],[strike+.025,.004],[1,1]])
    gain.linearRampToValueAtTime(value,now+seconds*fraction);
  if(!levels.effects)return;

  // Paired beats tighten up, then leave a clear pause before the hammer falls.
  const rate=context.sampleRate;
  const buf=context.createBuffer(1,Math.ceil(rate*seconds*(strike-.066)),rate);
  const samples=buf.getChannelData(0);
  function hit(time,pitch,strength,decay,metal=false){
    const start=Math.round(time*rate);
    const end=Math.min(samples.length,start+Math.ceil(rate*decay*6));
    for(let i=start;i<end;i++){
      const t=(i-start)/rate;
      const envelope=Math.exp(-t/decay)*Math.min(1,t/(metal ? .001 : .009),(end-i)/(rate*.012));
      const phase=2*Math.PI*(pitch*t+(metal?0:.96*(1-Math.exp(-38*t))));
      const wave=metal ? Math.random()*2-1+.32*Math.sin(phase)+.17*Math.sin(phase*2.57)
        : Math.sin(phase)+.25*Math.sin(phase*2.03)+.08*Math.sin(phase*3.1);
      samples[i]+=wave*strength*envelope;
    }
  }
  hit(seconds*.154,1470,.09,.012,true);
  hit(seconds*.154+.037,910,.054,.007,true);
  const beats=seconds<2?[.32,.57]:[.26,.39,.50,.592,.675];
  for(const [i,at] of beats.entries()){
    hit(seconds*at,50+i*2,.27+.043*i,.052);
    hit(seconds*at+.112,67+i,.14+.019*i,.034);
  }
  const src=heartbeat=context.createBufferSource();
  src.buffer=buf;src.connect(buses.effects);
  src.onended=()=>{src.disconnect();if(heartbeat===src)heartbeat=null};
  src.start(now);
}

// A shot can sound even when cards, chips and heartbeats are disabled.
export function sound(type) {
  const strike=type==='shot'||type==='click';
  const channel=strike?'shots':'effects';
  if(!ready()||!levels[channel])return;
  const c=context;
  const output=buses[channel];
  if(strike&&strikes[type]){
    const src=c.createBufferSource();
    src.buffer=strikes[type];
    src.connect(output);
    src.onended=()=>src.disconnect();
    src.start();
    return;
  }
  // Fall back to local synthesis if a sample is unavailable at the strike.
  function note(hz,delay,len,vol,shape='sine') {
    const time=c.currentTime+delay, env=c.createGain();
    env.gain.setValueAtTime(.001,time);
    env.gain.exponentialRampToValueAtTime(vol,time+.005);
    env.gain.exponentialRampToValueAtTime(.0001,time+len);
    env.connect(output);
    const wave=c.createOscillator();
    wave.type=shape; wave.frequency.value=hz;
    wave.connect(env); wave.start(time);wave.stop(time+len);
  }
  function rustle(frequency,duration,volume,delay=0) {
    const buf=c.createBuffer(1,Math.floor(c.sampleRate*duration),c.sampleRate);
    const samples=buf.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*volume*(1-i/samples.length)**3;
    const src=c.createBufferSource(),filter=c.createBiquadFilter();
    src.buffer=buf;filter.type='lowpass';filter.frequency.value=frequency;
    src.connect(filter).connect(output);src.start(c.currentTime+delay);
  }
  if(type==='win'||type==='loss') {
    (type==='win'?[330,415,494,660]:[294,247,196,147]).forEach((hz,i)=>note(hz,i*.14,.75,.12,'triangle'));
  } else if(strike||type==='safe') {
    rustle(5500,.06,.21);
    if(type==='shot'){rustle(1300,.68,.84);note(90,0,.7,.24);}
    else {note(2060,0,.14,.04);note(1030,0,.09,.06);}
  } else if(type==='block') {
    note(990,0,.25,.09);note(1480,.08,.25,.06);
  } else {rustle(2600,.16,.22);note(225,.06,.08,.045);}
}
