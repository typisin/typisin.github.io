// Keep dialogue choices independent of the shuffle and the hidden chamber.
// A redraw, a menu or a change of language must keep the same thought.
const groups={
  turn:[0,7,8],aim:[1,5,9,10],safe:[2,6,11,12],loss:[3,13],win:[4,14],
  steal:[15],move:[16],duel:[17],pressure:[18]
};

export function createDialogue(hasVoice){
  const cycles=new Map();
  let event,selected;
  return (g,actor,beat,language)=>{
    const key=actor+'/'+beat;
    const token=g.seed+'/'+g.commands.length+'/'+key;
    if(event===token)return selected;
    event=token;
    const pool=groups[beat];
    let cycle=cycles.get(key);
    if(!cycle){
      // Lead with a recorded line, then make the entire set available.
      const audio=pool.filter(i=>hasVoice(actor,i,language));
      const choices=audio.length?audio:pool;
      const start=choices[(g.seed+actor+pool[0])%choices.length];
      cycle={next:pool.indexOf(start)};
      cycles.set(key,cycle);
    }
    selected=pool[cycle.next];
    cycle.next=(cycle.next+1)%pool.length;
    return selected;
  };
}
