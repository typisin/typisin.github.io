// Freestyle Gomoku. Coordinates are row-major, with 0 empty, 1 black and 2 white.
export const SIZE = 15;
const CELLS = SIZE * SIZE;
const CENTER = (CELLS - 1) / 2;
const AXES = [[1, 0], [0, 1], [1, 1], [-1, 1]];
const inside = (x, y) => x >= 0 && x < SIZE && y >= 0 && y < SIZE;

export function winLine(board, index) {
  if (!Number.isInteger(index) || index < 0 || index >= CELLS || !board[index]) return [];
  const x = index % SIZE, y = Math.floor(index / SIZE);
  for (const [dx, dy] of AXES) {
    const line = [index];
    for (const sign of [-1, 1]) {
      let a = x + sign * dx, b = y + sign * dy;
      while (inside(a, b) && board[b * SIZE + a] === board[index]) {
        if (sign < 0) line.unshift(b * SIZE + a);
        else line.push(b * SIZE + a);
        a += sign * dx;
        b += sign * dy;
      }
    }
    if (line.length >= 5) return line;
  }
  return [];
}

// Every possible five and (when present) the intersection just past it.
// The extra intersection lets us recognize _XX.._ and _X.X._ open shapes.
const WINDOWS = [];
const centrality = [];
for (let i = 0; i < CELLS; i++) {
  const x = i % SIZE, y = Math.floor(i / SIZE);
  const mid = (SIZE - 1) / 2;
  centrality[i] = 2 * mid - Math.abs(x - mid) - Math.abs(y - mid);
  for (const [axis, [dx, dy]] of AXES.entries()) {
    if (!inside(x + 4 * dx, y + 4 * dy)) continue;
    const step = dx + dy * SIZE;
    WINDOWS.push({
      squares: Array.from({ length: 5 }, (_, k) => i + k * step),
      after: inside(x + 5 * dx, y + 5 * dy) ? i + 5 * step : -1,
      axis: 1 << axis,
    });
  }
}

function threats() {
  return {
    wins: new Set(), forks: [], finishes: Array(CELLS),
    shape: new Int32Array(CELLS), open: new Uint8Array(CELLS),
    value: 0,
  };
}

function addFinish(side, move, finish) {
  // Overlapping windows sometimes have the same missing pair. Count distinct
  // winning squares, even when a single stone would complete several fives.
  const list = side.finishes[move] ??= [];
  if (list.includes(finish)) return;
  list.push(finish);
  if (list.length === 2) side.forks.push(move);
}

const WEIGHT = [0, 2, 24, 230, 2200];
// Both puzzle verification and computer turns use these exact threats.
// wins: Set of one-move wins, finishes[i]: new winning points after i,
// forks: all i producing at least two distinct such points.
export function scan(board, color) {
  const us = threats(), them = threats(), holes = [];
  outer: for (const { squares, after, axis } of WINDOWS) {
    holes.length = 0;
    let owner = 0;
    for (const at of squares) {
      const stone = board[at];
      if (!stone) holes.push(at);
      else if (!owner) owner = stone;
      else if (owner !== stone) continue outer;
    }
    if (!owner || holes.length === 0) continue;
    const side = owner === color ? us : them;
    const weight = WEIGHT[5 - holes.length];
    side.value += weight;
    for (const at of holes) side.shape[at] += weight;
    if (holes.length === 1) {
      side.wins.add(holes[0]);
    } else if (holes.length === 2) {
      addFinish(side, holes[0], holes[1]);
      addFinish(side, holes[1], holes[0]);
    } else if (holes.length === 3 && holes[0] === squares[0] && after >= 0 && !board[after]) {
      side.open[holes[1]] |= axis;
      side.open[holes[2]] |= axis;
    }
  }
  return { us, them };
}

function potential(side, at) {
  const mask = side.open[at];
  const doubleThree = (mask & (mask - 1)) !== 0;
  let score = side.shape[at];
  if (side.wins.has(at)) score += 100000;
  if (side.finishes[at]) {
    if (side.finishes[at].length > 1) score += 24000;
    else score += mask ? 4600 : 750;
  }
  if (mask) score += doubleThree ? 3500 : 480;
  return score;
}

function position(board, color) {
  const { us, them } = scan(board, color);
  let choices = [];
  for (let i = 0; i < CELLS; i++) {
    if (board[i]) continue;
    const attack = potential(us, i), defense = potential(them, i);
    choices.push({ at: i, rank: attack + defense * 0.94 + centrality[i] });
  }

  let kind = 'develop';
  if (us.wins.size) {
    kind = 'win';
    choices = choices.filter(m => us.wins.has(m.at));
  } else if (them.wins.size) {
    kind = 'block';
    choices = choices.filter(m => them.wins.has(m.at));
  } else if (us.forks.length) {
    kind = 'fork';
    choices = choices.filter(m => us.forks.includes(m.at));
  } else if (them.forks.length) {
    // A forcing four buys a tempo. Otherwise occupy the fork itself or cut
    // one of exactly two endings. A third ending defeats that latter defense.
    const replies = choices.filter(({ at }) => us.finishes[at] || them.forks.every(fork =>
      at === fork || (them.finishes[fork].length === 2 && them.finishes[fork].includes(at))));
    if (replies.length) {
      kind = 'guard';
      choices = replies;
    }
  }
  choices.sort((a, b) => b.rank - a.rank);
  return { us, them, kind, choices };
}

const MATE = 1_000_000;

// Iterative deepening with a limited move list. At the horizon follow forced
// blocks a little farther, so a string of fours isn't mistaken for a win.
function search(board, color, root, master) {
  const deadline = performance.now() + (master ? 70 : 24);
  const width = master ? 8 : 5;
  const copy = board.slice();
  let expired = false;

  function score(side, depth, ply, alpha, beta) {
    if (performance.now() >= deadline) {
      expired = true;
      return 0;
    }
    const { us, them, choices, kind } = position(copy, side);
    if (!choices.length) return 0;
    if (kind === 'win') return MATE - ply;
    if (them.wins.size > 1) return -MATE + ply + 1;
    if (kind === 'fork') return MATE - ply - 2;
    if (kind === 'develop' && them.forks.length) return -MATE + ply + 3;
    if (depth <= 0 && (kind !== 'block' || depth <= -4)) {
      return us.value - them.value + Math.min(choices[0].rank, 4000) * 0.3;
    }
    let best = -Infinity;
    for (const { at } of choices.slice(0, width)) {
      copy[at] = side;
      const value = -score(3 - side, depth - 1, ply + 1, -beta, -alpha);
      copy[at] = 0;
      if (expired) return 0;
      best = Math.max(best, value);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return best;
  }

  const moves = root.choices.slice(0, width + 2);
  let best = moves[0].at;
  for (let depth = 2; depth <= (master ? 6 : 3); depth++) {
    let top = -Infinity, next = best;
    for (const { at } of moves) {
      copy[at] = color;
      const value = -score(3 - color, depth - 1, 1, -Infinity, -top);
      copy[at] = 0;
      if (expired) return best; // Only use completed iterations.
      if (value > top) {
        top = value;
        next = at;
      }
    }
    best = next;
    if (top > MATE - CELLS) break;
    moves.unshift(moves.splice(moves.findIndex(move => move.at === best), 1)[0]);
  }
  return best;
}

export function chooseMove(board, color, difficulty = 'normal') {
  if (!board.some(Boolean)) return CENTER;
  const root = position(board, color);
  const { choices, kind } = root;
  if (!choices.length) return -1;
  if (choices.length === 1 || kind === 'win' || kind === 'block' || kind === 'fork') return choices[0].at;
  if (difficulty === 'easy') return choices[Math.floor(Math.random() * Math.min(8, choices.length))].at;
  if (difficulty === 'hard' || difficulty === 'master') return search(board, color, root, difficulty === 'master');
  return choices[0].at;
}

// A tactical review, not a prediction of the result. Accept equivalent
// winning moves and defenses. Don't mark a forced loss as a missed block.
export function analyzeMove(boardBefore, index, color) {
  const { choices, kind, us, them } = position(boardBefore, color);
  const available = choices.some(m => m.at === index);
  const preferred = choices[0]?.at ?? -1;
  const best = available && (kind !== 'develop' || us.finishes[index]) ? index : preferred;
  const note = (kind, text, missed = false) => ({ best, kind, missed, text });
  if (kind === 'win') return note('win', available ? 'Five in a row.' : 'You could have made five here.', !available);
  if (kind === 'block') {
    if (them.wins.size > 1) return note('block', 'One stone cannot cover all their winning points.');
    return note('block', available ? 'You stopped an immediate win.' : 'Block here to stop their next move from winning.', !available);
  }
  if (kind === 'fork') return note('fork', available
    ? 'Two winning points. They can only block one.'
    : 'This creates two ways to finish on your next turn.', !available);
  if (kind === 'guard') {
    if (us.finishes[best]) return note('attack', 'Force a reply before they can set up two winning points.', !available);
    return note('block', 'Cover this line to prevent a double threat.', !available);
  }
  if (us.finishes[best]) return note('attack', 'Make a four to force their reply.');
  if (us.open[best]) return note('attack', 'Build a three with room to extend at both ends.');
  if (!boardBefore.some(Boolean)) return note('develop', 'The center gives you space in four directions.');
  return note('develop', 'Look for a point where several lines can grow.');
}
