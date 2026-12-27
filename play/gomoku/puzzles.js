import { SIZE, chooseMove, scan, winLine } from './engine.js';

// Coordinates run from A1 at the top left to O15 at the bottom right.
function diagram(title, limit, hint, black, white) {
  const board = Array(SIZE * SIZE).fill(0);
  for (const [stones, color] of [[black, 1], [white, 2]]) {
    for (const pos of stones.split(' ')) {
      const at = (Number(pos.slice(1)) - 1) * SIZE + pos.charCodeAt(0) - 65;
      if (!/^[A-O](?:[1-9]|1[0-5])$/.test(pos) || board[at]) {
        throw new Error(`Invalid diagram ${title} at ${pos}`);
      }
      board[at] = color;
    }
  }
  return { title, board, limit, hint };
}

export const levels = [
  diagram('First five', 1, 'Find the free end of your row of four.',
    'F8 G8 H8 I8', 'E8 G7 H9 I9'),
  diagram('Missing rung', 1, 'Look for a gap in a column.',
    'H5 H6 H8 H9 F7', 'G5 I7 F8 J10 G9'),
  diagram('Long diagonal', 1, 'A line longer than five also wins.',
    'F6 G7 I9 J10 K11 K7 D8', 'E5 L12 G10 J7 I6 H10 F8'),

  diagram('Open ends', 2, 'Make four with space on both sides.',
    'G8 H8 I8', 'H7 H9 G7'),
  diagram('Drawbridge', 2, 'Join the split three without closing either end.',
    'I5 I6 I8 H8', 'H6 H7 I3 J8'),
  diagram('Falling star', 2, 'Join the stones on a rising diagonal.',
    'E11 G9 H8 I6 G6', 'J6 F5 H9 G8 F9'),
  diagram('Crossfire', 2, 'Extend a row and a column with the same stone.',
    'B5 C5 D5 E2 E3 E4', 'A5 E1 C4 D3 F4 F3'),
  diagram('Hourglass', 2, 'A single stone can connect both diagonals.',
    'H9 I10 K12 L9 K10 I12', 'G8 M8 H12 K11 L10 J13'),
  diagram('Counterstrike', 2, 'Block White and build your own four at once.',
    'F7 H7 I7 G2 B8', 'G3 G4 G5 G6 F4'),
  diagram('Twin locks', 2, 'Make two separate lines with one gap in each.',
    'G5 I5 J5 K3 K6 K7 H7', 'F5 K2 L6 M7 I6 K8 I4'),

  diagram('Pivot', 3, 'Force a block on the row, then turn the corner.',
    'C10 D10 E10 F8 F9', 'B10 D8 D9 G11 E11'),
  diagram('Hidden ladder', 3, 'Leave one gap in the row to build a column.',
    'J6 K6 N6 M5 M4', 'O6 L4 J5 N7 K8'),
  diagram('Reverse gear', 3, 'Stop White’s diagonal, then change direction.',
    'F3 F4 F5 C6 D6 A1', 'F2 B2 C3 D4 E5 C7'),
  diagram('Blind corner', 3, 'Use the long diagonal to link distant groups.',
    'B10 C10 D10 C8 D9 H12 I12 K12', 'A10 B7 L12 C11 D8 I10 H10 E13'),

  diagram('Staircase', 4, 'Stop the diagonal, then turn from a row into a column.',
    'G9 H9 I9 J7 J8 K10 L10 E4', 'F9 J6 I8 G10 F5 G6 H7 M11'),
  diagram('Final cut', 4, 'Block the column, force a diagonal reply, then fork.',
    'D11 E11 F11 H10 I9 D12 E12 G6', 'G7 G8 G9 G10 C11 J8 F10 D10'),
];

const countBlack = board => board.reduce((n, stone) => n + (stone === 1), 0);
const movesLeft = (puzzle, board) => puzzle.limit + countBlack(puzzle.board) - countBlack(board);
const finished = board => board.some((stone, i) => stone && winLine(board, i).length);

// Every diagram has a forcing solution. After a single threat White must
// occupy its last gap. With two distinct gaps White cannot defend both.
function force(board, left) {
  const { us, them } = scan(board, 1);
  if (us.wins.size) return us.wins.values().next().value;
  if (left < 2 || them.wins.size > 1) return -1;
  const safe = move => !them.wins.size || them.wins.has(move);
  const fork = us.forks.find(safe);
  if (fork !== undefined) return fork;
  if (left < 3) return -1;
  for (const [move, targets] of us.finishes.entries()) {
    if (!targets || !safe(move)) continue;
    const reply = targets[0];
    board[move] = 1;
    board[reply] = 2;
    const next = force(board, left - 1);
    board[move] = board[reply] = 0;
    if (next >= 0) return move;
  }
  return -1;
}

export function puzzleHint(puzzle, board) {
  const left = movesLeft(puzzle, board);
  return left < 1 || finished(board) ? -1 : force(board.slice(), left);
}

// Defend the board the player actually reached. Normal play takes a win
// first, then blocks, then looks for forks. There is no scripted move list.
export function puzzleReply(puzzle, board) {
  return movesLeft(puzzle, board) < 1 || finished(board) ? -1 : chooseMove(board, 2, 'normal');
}

// Daily motifs are independent of the campaign. Rotations and extra pairs
// of stones must preserve a forcing win of exactly the advertised length.
const motifs = [
  diagram('Long arch', 2, 'Look for a move with two ways to finish.',
    'E8 F8 H8 G6 G7 G9', 'G10 H9 F6 E9 F10 H10'),
  diagram('Arrowhead', 3, 'Force a block, then attack on a second line.',
    'D8 E8 F8 H7 I6', 'C8 E7 F10 I7 G10'),
  diagram('Crossroads', 2, 'Counter a winning threat with a fork.',
    'G6 G7 G9 J8 B13', 'C12 D11 E10 F9 J9'),
  diagram('Zigzag', 4, 'Block White, then keep making fours until you can fork.',
    'H3 E8 F8 G8 F6 G7 J9 K9', 'H4 H5 H6 H7 D8 E5 H10 F10'),
  diagram('Twin gaps', 2, 'Two lines can each be one stone short.',
    'F6 G7 J10 F8 I8 J8', 'E5 K11 E8 G9 J9 K8'),
  diagram('Sentinel', 3, 'Close White’s line while leaving a gap in yours.',
    'E8 G8 I8 G9 F10 H3', 'H4 H5 H6 H7 D8 I6'),
  diagram('Branches', 4, 'Defend first, then turn two corners.',
    'C3 H5 H6 H7 G8 F8 F9 G10', 'D4 E5 F6 G7 H4 I8 E10 I10'),
  diagram('Windmill', 3, 'A forced block can give you time to set up a fork.',
    'F6 G7 H8 H9 G9', 'E5 G6 H7 I8 H10'),
];

function transform(board, symmetry, dx, dy) {
  const copy = Array(board.length).fill(0);
  for (const [at, color] of board.entries()) {
    if (!color) continue;
    let x = at % SIZE, y = Math.floor(at / SIZE);
    if (symmetry & 1) [x, y] = [y, x];
    if (symmetry & 2) x = SIZE - 1 - x;
    if (symmetry & 4) y = SIZE - 1 - y;
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
    copy[y * SIZE + x] = color;
  }
  return copy;
}

export function dailyPuzzle(dateString) {
  const date = new Date(dateString + 'T00:00:00Z');
  if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString) ||
      !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dateString) {
    throw new RangeError('Expected a UTC date in YYYY-MM-DD format');
  }
  const day = date.getTime() / 86400000;
  const base = motifs[((day % motifs.length) + motifs.length) % motifs.length];
  let seed = Math.imul(day, 0x9e3779b1);
  function draw(n) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed >>> 16) % n;
  }
  const symmetry = Math.floor(day / motifs.length);
  let board = transform(base.board, symmetry, draw(7) - 3, draw(7) - 3);
  if (!board || force(board, base.limit) < 0) board = transform(base.board, symmetry, 0, 0);
  const spot = () => (2 + draw(11)) * SIZE + 2 + draw(11);
  for (let tries = 0, pairs = 0; tries < 32 && pairs < 3; tries++) {
    const a = spot(), b = spot();
    if (a === b || board[a] || board[b]) continue;
    board[a] = 1;
    board[b] = 2;
    if (winLine(board, a).length || winLine(board, b).length ||
        force(board, base.limit - 1) >= 0 || force(board, base.limit) < 0) {
      board[a] = board[b] = 0;
    } else {
      pairs++;
    }
  }
  return { ...base, board };
}
