// The index of a card in the six-slot deck is its identity throughout a fight.
export const cards = [
  ['Slash', 6, 0, 0], ['Guard', 0, 5, 0], ['Leech', 4, 0, 2],
  ['Bash', 3, 4, 0], ['Twin Cut', 8, 0, 0], ['Kindle', 0, 2, 3],
  ['Cleave', 7, 2, 0], ['Cloak', 0, 6, 1], ['Briar', 5, 2, 1],
  ['Gate', 0, 9, 0], ['Smite', 9, 0, 0], ['Grace', 3, 0, 4],
].map(([name, hit, block, heal], id) => ({ id, name, hit, block, heal }));

export const relics = [
  ['Split Scabbard', 'A lit attack deals 3 extra damage.'],
  ['Brass Mirror', 'Reflect half the damage you block, rounded down.'],
  ['Wax Seal', 'Each point of excess healing gives 2 block this turn.'],
  ['Iron Heart', 'Raise your maximum HP by 6 and heal 6 now.'],
  ['Matchbox', 'Start each fight with the left card lit.'],
  ['Bell Charm', 'Deal 3 extra damage when you play two attacks.'],
  ['Ash Mantle', 'Gain 3 block on the first turn of each fight.'],
  ['Rose Oil', 'Heal 2 HP at the end of each fight.'],
  ['Sun Crown', 'Gain 2 block each turn you play a lit card.'],
].map(([name, text], id) => ({ name, text, id }));

export const foes = [
  null,
  ['Wax Rat', 12, [3, 5]], ['Rust Beetle', 16, [5, 6, 3]],
  ['Moon Moth', 18, [7, 4, 8]], ['Tallow Ooze', 24, [6, 10, 6]],
  ['Clock Raven', 32, [9, 12, 7]], ['Brass Smith', 29, [7, 0, 15]],
  ['Tower Warden', 38, [10, 8, 14]], ['Cinder Boar', 34, [10, 12, 6]],
  ['Bell Snuffer', 68, [5, 0, 16]],
].map((v, id) => v && ({ id, name:v[0], hp:v[1], pattern:v[2] }));

// Separate streams keep rewards stable across different play styles on the daily.
function shuffled(values, seed) {
  const list = values.slice();
  let n = seed >>> 0;
  for (let i = list.length - 1; i > 0; i--) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((n / 4294967296) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function rng(s, salt) {
  let x = s.seed + Math.imul(s.room, 1376312589) + salt;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return x ^ (x >>> 16);
}

export const dailyKey = () => new Date().toISOString().slice(0, 10);
export function newRun(seed, day = '') {
  const s = {
    seed:day ? Number(day.replaceAll('-', '')) : seed >>> 0, day,
    room:1, hp:20, max:20, turns:0, elapsed:0, relics:[],
    deck:[0, 1, 2, 0, 1, 0].map(id => ({ id, plus:false })),
  };
  enter(s);
  return s;
}
function draw(s) {
  if (!s.pile.length) {
    s.pile = shuffled(s.discard, rng(s, s.turn));
    s.discard = [];
  }
  return s.pile.pop();
}
export function sideFoe(s) {
  return (s.seed % 2 === 0) === (s.room === 4) ? 4 : 5;
}
function enter(s, route) {
  s.offers = [];
  if (s.room === 4 && !route) { s.phase = 'route'; return; }
  if (s.room === 6) { s.phase = 'camp'; return; }
  s.foe = [0,1,2,3,route === 'risk' ? 8 : sideFoe(s),6,0,sideFoe(s),7,9][s.room];
  s.enemyHP = foes[s.foe].hp;
  s.phase = 'fight';
  s.turn = 0;
  s.pile = shuffled([0,1,2,3,4,5], rng(s, 0));
  // Teach the three starter effects together, before random deals begin.
  if (s.room === 1) s.pile = [5,4,3,2,1,0];
  s.discard = [];
  s.hand = [draw(s), draw(s), draw(s)];
  s.lit = s.relics.includes(4) ? s.hand[0] : -1;
}
export function intent(s, offset = 0) {
  const p = foes[s.foe].pattern;
  const t = s.turn + offset;
  const dmg = p[t % p.length];
  return dmg ? dmg + 2 * Math.floor(t / p.length) : 0;
}
export function stats(card, lit = false, relicList = []) {
  const base = cards[card.id];
  const amount = n => n ? (n + (card.plus ? 2 : 0)) * (lit ? 2 : 1) : 0;
  return {
    hit:amount(base.hit) + (base.hit && lit && relicList.includes(0) ? 3 : 0),
    block:amount(base.block), heal:amount(base.heal)
  };
}
export function value(s, slot) {
  return stats(s.deck[slot], slot === s.lit, s.relics);
}

export function preview(s, picks) {
  if (s.phase !== 'fight' || picks.length !== 2 || picks[0] === picks[1] ||
      !picks.every(id => s.hand.includes(id))) return null;
  const [a,b] = picks.map(slot => value(s, slot));
  const has = id => s.relics.includes(id);
  const hit = a.hit + b.hit + (has(5) && a.hit && b.hit ? 3 : 0);
  const heal = Math.min(s.max - s.hp, a.heal + b.heal);
  const block = a.block + b.block + (has(2) ? 2 * (a.heal + b.heal - heal) : 0)
    + (has(6) && !s.turn ? 3 : 0) + (has(8) && picks.includes(s.lit) ? 2 : 0);
  const incoming = hit >= s.enemyHP ? 0 : intent(s);
  const reflect = has(1) ? Math.floor(Math.min(incoming, block) / 2) : 0;
  const loss = Math.max(0, incoming - block);
  const enemyHP = Math.max(0, s.enemyHP - hit - reflect);
  const hp = Math.max(0, s.hp + heal - loss);
  return { hit, block, reflect, heal, loss, enemyHP, hp, keep:s.hand.find(i => !picks.includes(i)) };
}
export function play(s, picks) {
  const result = preview(s, picks);
  if (!result) return false;
  s.turn++;
  s.turns++;
  s.hp = result.hp;
  s.enemyHP = result.enemyHP;
  if (!s.hp) s.phase = 'lost';
  else if (!s.enemyHP) {
    if (s.relics.includes(7)) s.hp = Math.min(s.max, s.hp + 2);
    if (s.room === 9) s.phase = 'won';
    else if (s.room === 3 || s.foe === 8) {
      s.phase = 'relic';
      s.offers = shuffled(relics.map(r => r.id).filter(id => !s.relics.includes(id)), rng(s, 40)).slice(0,3);
    } else if ([2,5,8].includes(s.room)) {
      s.phase = 'offer';
      s.offers = shuffled(cards.slice(3).map(c => c.id), rng(s, 50)).slice(0,3);
    } else s.phase = 'clear';
  } else {
    s.lit = result.keep;
    s.discard.push(...picks.slice().sort((a,b) => a-b));
    s.hand = s.hand.map(i => i === s.lit ? i : draw(s));
  }
  return true;
}

// Noncombat decisions, including the two steps of a card swap.
export function choose(s, action) {
  switch (s.phase) {
    case 'route':
      if (!['safe','risk'].includes(action)) return false;
      enter(s, action);
      return true;
    case 'camp':
      if (action === 'forge') { s.phase = 'upgrade'; return true; }
      if (action !== 'heal') return false;
      s.hp = Math.min(s.max, s.hp + 6);
      break;
    case 'upgrade':
    case 'replace':
      if (action === 'back') { s.phase = s.phase === 'replace' ? 'offer' : 'camp'; return true; }
      if (!Number.isInteger(action) || !s.deck[action]) return false;
      if (s.phase === 'upgrade') s.deck[action].plus = true;
      else s.deck[action] = { id:s.swap, plus:s.deck[action].plus };
      break;
    case 'offer':
      if (action === 'skip') break;
      if (!s.offers.includes(action)) return false;
      s.swap = action;
      s.phase = 'replace';
      return true;
    case 'relic':
      if (!s.offers.includes(action)) return false;
      s.relics.push(action);
      if (action === 3) { s.max += 6; s.hp += 6; }
      break;
    case 'clear':
      if (action !== 'next') return false;
      break;
    default: return false;
  }
  s.room++;
  enter(s);
  return true;
}
