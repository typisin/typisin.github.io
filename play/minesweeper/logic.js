// Verification starts with the requested first reveal. The solver's only oracle
// is open(i), called for that cell and cells proved safe from visible clues.
export function neighbors(cols, rows) {
  return Array.from({length: cols * rows}, (_, i) => {
    const cells = [], x = i % cols, y = Math.floor(i / cols);
    for (let r = Math.max(0, y-1); r <= Math.min(rows-1, y+1); r++) {
      for (let c = Math.max(0, x-1); c <= Math.min(cols-1, x+1); c++) {
        if (r * cols + c !== i) cells.push(r * cols + c);
      }
    }
    return cells;
  });
}

export function field(adjacent, mines, start, random) {
  const cells = new Int8Array(adjacent.length);
  const safe = new Set([start, ...adjacent[start]]);
  const choices = [];
  for (let i = 0; i < cells.length; i++) if (!safe.has(i)) choices.push(i);
  if (mines > choices.length) throw new RangeError('Not enough room for this opening');
  for (let n = 0; n < mines; n++) {
    const k = Math.floor(random() * choices.length);
    const i = choices[k];
    choices[k] = choices[choices.length-1];
    choices.pop();
    cells[i] = -1;
    for (const j of adjacent[i]) if (cells[j] !== -1) cells[j]++;
  }
  return cells;
}

export function solvable(adjacent, mines, start, open) {
  const seen = new Int8Array(adjacent.length).fill(-2);
  seen[start] = open(start);
  if (seen[start] < 0) throw new Error('Invalid opening');
  return deduce(adjacent, mines, seen, open);
}

// Hints use only public clues. All covered cells (even player flags) start unknown.
// No oracle is supplied, so the solver stops at its first provably safe move.
export function nextHint(adjacent, mines, visible) {
  const seen = Int8Array.from(visible, clue => clue < 0 ? -2 : clue);
  const result = deduce(adjacent, mines, seen);
  return typeof result === 'object' ? result : null;
}

function deduce(adjacent, mines, seen, open) {
  const size = adjacent.length;
  // -2 hidden, -1 deduced mine, 0..8 visible clue
  const pending = [];
  const queued = new Uint8Array(size);
  let opened = 0, flags = 0;
  function queue(i) {
    if (!queued[i] && seen[i] >= 0) {
      pending.push(i);
      queued[i] = 1;
    }
  }
  function hint(target, clues) {
    const proven = new Set();
    for (const i of clues) for (const j of adjacent[i]) if (seen[j] === -1) proven.add(j);
    return { target, clues, proven: [...proven] };
  }
  function mark(i, mine) {
    if (seen[i] !== -2) return;
    if (mine) { seen[i] = -1; flags++; }
    else {
      const value = open(i);
      if (value < 0) throw new Error('Invalid deduction');
      seen[i] = value;
      opened++;
      queue(i);
    }
    for (const j of adjacent[i]) queue(j);
  }
  for (let i = 0; i < size; i++) if (seen[i] >= 0) {
    opened++;
    queue(i);
  }
  while (true) {
    while (pending.length) {
      const i = pending.pop();
      queued[i] = 0;
      let unknown = 0, need = seen[i];
      for (const j of adjacent[i]) {
        if (seen[j] === -2) unknown++;
        else if (seen[j] === -1) need--;
      }
      if (unknown && (need === 0 || need === unknown)) {
        for (const j of adjacent[i]) {
          if (!open && need === 0 && seen[j] === -2) return hint(j, [i]);
          mark(j, need !== 0);
        }
      }
    }
    if (opened === size - mines) return true;
    if (flags === mines) return open ? true : hint(seen.indexOf(-2), []);

    // If clue A's hidden neighbors are a subset of B's, subtract A's
    // remaining mines. An empty or full difference proves the extra cells.
    const groups = new Map();
    for (let i = 0; i < size; i++) {
      if (seen[i] < 1) continue;
      const cells = adjacent[i].filter(j => seen[j] === -2);
      if (cells.length) groups.set(i, { cells, need: seen[i] - adjacent[i].filter(j => seen[j] === -1).length });
    }
    for (const [key, a] of groups) {
      for (const i of adjacent[a.cells[0]]) {
        const b = groups.get(i);
        if (!b || b.cells.length <= a.cells.length || !a.cells.every(j => b.cells.includes(j))) continue;
        const needed = b.need - a.need;
        if (needed === 0 || needed === b.cells.length - a.cells.length) {
          for (const j of b.cells) if (!a.cells.includes(j)) {
            if (!open && needed === 0 && seen[j] === -2) return hint(j, [key, i]);
            mark(j, needed !== 0);
          }
        }
      }
    }
    if (!pending.length) return false;
  }
}

// Bound the work on pathological random input. Never fall back to an unverified board.
export function generateBoard(cols, rows, count, start, noGuess, random = Math.random) {
  const adjacent = neighbors(cols, rows);
  const attempts = noGuess ? 1024 : 1;
  for (let n = 0; n < attempts; n++) {
    const cells = field(adjacent, count, start, random);
    if (!noGuess || solvable(adjacent, count, start, i => cells[i])) {
      return Array.from({length:rows}, (_,r) => Array.from(cells.subarray(r*cols,(r+1)*cols)));
    }
  }
  return null;
}
