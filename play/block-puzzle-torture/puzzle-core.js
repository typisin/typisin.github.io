// Pure level generation and rules for Block Puzzle Torture (Tappzo fan version).
// No DOM, no framework. The same module runs in the browser and in Node tests.

export const COLORS = ['mint', 'coral', 'amber', 'sky', 'lavender'];
export const LEVEL_COUNT = 8;

const SIZES = [
  [4, 4], [4, 4], [4, 4],
  [4, 5], [4, 5], [4, 5],
  [5, 5], [5, 5],
];

const DIRECTIONS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cellKey(cell) {
  return `${cell.x},${cell.y}`;
}

export function normalizeCells(cells) {
  if (!cells.length) return [];
  const minX = Math.min(...cells.map((cell) => cell.x));
  const minY = Math.min(...cells.map((cell) => cell.y));
  return cells
    .map((cell) => ({ x: cell.x - minX, y: cell.y - minY }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

export function areConnected(cells) {
  if (!cells.length) return false;
  const remaining = new Set(cells.map(cellKey));
  const start = cells[0];
  const queue = [start];
  remaining.delete(cellKey(start));
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const [dx, dy] of DIRECTIONS) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      const key = cellKey(next);
      if (remaining.has(key)) {
        remaining.delete(key);
        queue.push(next);
      }
    }
  }
  return remaining.size === 0;
}

export function rotateCells(cells) {
  return normalizeCells(cells.map((cell) => ({ x: cell.y, y: -cell.x })));
}

export function cutCell(cells, x, y) {
  const remaining = cells.filter((cell) => cell.x !== x || cell.y !== y);
  if (!remaining.length || !areConnected(remaining)) return null;
  return normalizeCells(remaining);
}

export function canPlace(board, cells, originX, originY) {
  if (!board.length || !board[0].length || !cells.length) return false;
  const height = board.length;
  const width = board[0].length;
  for (const cell of cells) {
    const x = originX + cell.x;
    const y = originY + cell.y;
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    if (board[y][x] !== null) return false;
  }
  return true;
}

// The offsets measure distance from the grabbed cell's center in grid units.
// Only forgive a near miss at one edge, never choose between two possible fits.
export function touchPlacement(board, cells, x, y, offsetX, offsetY) {
  if (canPlace(board, cells, x, y)) return { x, y };
  const nearby = DIRECTIONS.filter(([dx, dy]) =>
    Math.hypot(dx - offsetX, dy - offsetY) <= 0.78 &&
    canPlace(board, cells, x + dx, y + dy));
  if (nearby.length !== 1) return null;
  return { x: x + nearby[0][0], y: y + nearby[0][1] };
}

export function placeCells(board, cells, originX, originY, value = 1) {
  for (const cell of cells) {
    const x = originX + cell.x;
    const y = originY + cell.y;
    if (y < 0 || y >= board.length || x < 0 || x >= board[0].length || board[y][x] !== null) {
      throw new Error('Invalid placement');
    }
    board[y][x] = value;
  }
  return board;
}

export function boardFull(board) {
  return board.length > 0 && board[0].length > 0 && board.every((row) => row.every((cell) => cell !== null));
}

function shuffle(items, rng) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function tileBoard(width, height, rng, friendly) {
  const remaining = new Set();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) remaining.add(`${x},${y}`);
  }
  const pieces = [];
  while (remaining.size) {
    const keys = [...remaining];
    const startKey = keys[Math.floor(rng() * keys.length)];
    const start = { x: Number(startKey.split(',')[0]), y: Number(startKey.split(',')[1]) };
    remaining.delete(startKey);
    const cells = [start];
    const targetSize = 3 + Math.floor(rng() * (friendly ? 3 : 4));
    while (cells.length < targetSize) {
      const candidates = [];
      const seen = new Set();
      for (const cell of cells) {
        for (const [dx, dy] of DIRECTIONS) {
          const next = { x: cell.x + dx, y: cell.y + dy };
          const key = cellKey(next);
          if (remaining.has(key) && !seen.has(key)) {
            seen.add(key);
            candidates.push(next);
          }
        }
      }
      if (!candidates.length) break;
      const next = candidates[Math.floor(rng() * candidates.length)];
      cells.push(next);
      remaining.delete(cellKey(next));
    }
    pieces.push(cells);
  }
  return pieces;
}

function boundaryExtras(piece, width, height) {
  const options = [];
  for (const cell of piece) {
    for (const [dx, dy] of DIRECTIONS) {
      const extra = { x: cell.x + dx, y: cell.y + dy };
      if (extra.x < 0 || extra.x >= width || extra.y < 0 || extra.y >= height) {
        options.push(extra);
      }
    }
  }
  return options;
}

function attachExtras(tiling, width, height, count, rng) {
  const extras = tiling.map(() => []);
  if (!count) return extras;
  const options = tiling.map((piece) => boundaryExtras(piece, width, height));
  let remaining = count;
  let guard = 0;
  while (remaining > 0 && guard < 200) {
    guard++;
    const candidates = tiling
      .map((_, index) => index)
      .filter((index) => extras[index].length < 2 && options[index].length > 0);
    if (!candidates.length) break;
    const index = candidates[Math.floor(rng() * candidates.length)];
    const optionsForPiece = shuffle(options[index], rng);
    const used = new Set(extras[index].map(cellKey));
    const option = optionsForPiece.find((cell) => !used.has(cellKey(cell)));
    if (!option) {
      options[index] = [];
      continue;
    }
    extras[index].push(option);
    remaining--;
  }
  return extras;
}

// Each letter is one connected block. Keep the first demonstration generous,
// then introduce corners, rotation, a taller board and two turns.
const lessons = [
  { rows: ['AABB','AABB','CCCC','DDDD'], turn: '',  trim: [[3,-1]] },
  { rows: ['AAAA','BBBC','BCCC','DDDD'], turn: '',  trim: [[-1,1]] },
  { rows: ['AABB','ACBB','ACDD','CCDD'], turn: 'A', trim: [[3,-1],[4,3]] },
  { rows: ['AABB','AABB','CCCC','DEEE','DDDE'], turn: 'C', trim: [[-1,0],[4,0]] },
  { rows: ['AABB','ACBB','ACDD','CCED','EEED'], turn: 'AD', trim: [[3,-1],[-1,3],[1,5]] },
];

// Resolve each offcut to its adjacent boundary cube in the solved board.
function readLesson({ rows, trim }, friendly) {
  const groups = new Map();
  for (const [y, row] of rows.entries()) {
    for (const [x, letter] of [...row].entries()) {
      if (!groups.has(letter)) groups.set(letter, { cells: [], extras: [] });
      groups.get(letter).cells.push({ x, y });
    }
  }
  if (!friendly) {
    for (const [x,y] of trim) {
      const key = rows[Math.max(0, Math.min(rows.length - 1, y))][Math.max(0, Math.min(rows[0].length - 1, x))];
      groups.get(key).extras.push({ x, y });
    }
  }
  const blocks = [...groups.values()];
  return { tiling: blocks.map(b => b.cells), extras: blocks.map(b => b.extras) };
}

// Saved pieces include their own solution and orientation. The campaign and
// daily challenge retain the same board dimensions as earlier saves.
export function generateLevel(level = 1, mode = 'torture', seed = 0) {
  const normalizedLevel = ((Math.max(1, Math.floor(level)) - 1) % LEVEL_COUNT) + 1;
  const friendly = mode === 'friendly';
  const [width, height] = SIZES[normalizedLevel - 1];
  const rng = createRng((normalizedLevel * 7919 + seed + (friendly ? 17 : 113)) >>> 0);
  const lesson = !seed && lessons[normalizedLevel - 1];
  const layout = lesson ? readLesson(lesson, friendly) : null;
  const tiling = layout?.tiling ?? tileBoard(width, height, rng, friendly);
  const extraTotal = friendly ? 0 : Math.min(1 + Math.floor((normalizedLevel - 1) / 2), 5);
  const extras = layout?.extras ?? attachExtras(tiling, width, height, extraTotal, rng);
  const pieces = tiling.map((inside, index) => {
    const extraCells = extras[index];
    const all = [...inside, ...extraCells];
    let cells = normalizeCells(all);
    // Only rotate untrimmed pieces. One Rotate returns them to the intended fit.
    if (lesson && lesson.turn.includes(String.fromCharCode(65 + index))) {
      cells = rotateCells(rotateCells(rotateCells(cells)));
    }
    const minX = Math.min(...all.map((cell) => cell.x));
    const minY = Math.min(...all.map((cell) => cell.y));
    const solutionMinX = Math.min(...inside.map((cell) => cell.x));
    const solutionMinY = Math.min(...inside.map((cell) => cell.y));
    return {
      id: `${mode}-${normalizedLevel}-${index}`,
      color: COLORS[(index + normalizedLevel + (friendly ? 2 : 0)) % COLORS.length],
      cells,
      extras: extraCells.map((cell) => ({ x: cell.x - minX, y: cell.y - minY })),
      solutionShape: normalizeCells(inside),
      solutionOrigin: { x: solutionMinX, y: solutionMinY },
      extraCount: extraCells.length,
    };
  });
  return {
    level: normalizedLevel,
    mode: friendly ? 'friendly' : 'torture',
    width,
    height,
    pieces,
    extraTotal,
  };
}

// Count by area, independent of the order of cuts, discards or placements.
export function spareCells(board, pieces) {
  return pieces.reduce((n, piece) => n + piece.cells.length, 0) -
    board.flat().filter(cell => cell === null).length;
}

// Follow the guaranteed tiling, even after rotation. At most two extra cells
// per block, so checking possible trims is bounded.
export function suggestedMove(cells, goal) {
  if (cells.length < goal.length) return null;
  if (cells.length === goal.length) {
    let shape = normalizeCells(cells);
    for (let turns = 0; turns < 4; turns++) {
      if (shape.every((p, i) => p.x === goal[i].x && p.y === goal[i].y)) return { turns };
      shape = rotateCells(shape);
    }
    return null;
  }
  for (const cell of cells) {
    const next = cutCell(cells, cell.x, cell.y);
    if (next && suggestedMove(next, goal)) return { cut: cell };
  }
  return null;
}
