import {
  COLORS,
  LEVEL_COUNT,
  generateLevel,
  canPlace,
  placeCells,
  boardFull,
  rotateCells,
  cutCell,
} from './puzzle-core.js';

const $ = (selector) => document.querySelector(selector);
const colorSrc = (color) => `assets/block-${color}.webp`;
const cellKey = (x, y) => `${x},${y}`;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const boardEl = $('#board');
const trayEl = $('#tray');
const boardNote = $('#boardNote');
const hint = $('#hint');
const levelEl = $('#level');
const levelTotalEl = $('#levelTotal');
const scoreEl = $('#score');
const cutsEl = $('#cuts');
const modeBadge = $('#modeBadge');
const rotateBtn = $('#rotateBtn');
const cutBtn = $('#cutBtn');
const resetBtn = $('#resetBtn');
const overlay = $('#overlay');
const overlayKicker = $('#overlayKicker');
const overlayTitle = $('#overlayTitle');
const overlayText = $('#overlayText');
const overlayStats = $('#overlayStats');
const overlayPrimary = $('#overlayPrimary');
const overlaySecondary = $('#overlaySecondary');
const modePicker = $('#modePicker');
const fineprint = $('#fineprint');
const bin = $('#bin');
const toastEl = $('#toast');

const state = {
  mode: 'torture',
  level: 1,
  levelData: { width: 4, height: 4, pieces: [] },
  board: [],
  pieces: [],
  score: 0,
  cuts: 0,
  levelStartScore: 0,
  levelStartCuts: 0,
  selectedId: null,
  cutMode: false,
  status: 'ready',
  preview: null,
  justPlaced: new Set(),
};

let drag = null;
let toastTimer = 0;

function emptyBoard(width, height) {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => null));
}

function getPiece(id) {
  return state.pieces.find((piece) => piece.id === id) || null;
}

function emit(action, extra = {}) {
  document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action, ...extra } }));
}

function toast(message) {
  window.clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.add('show');
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function syncModeButtons() {
  modePicker.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  });
}

function updateHud() {
  levelEl.textContent = String(state.level);
  levelTotalEl.textContent = String(LEVEL_COUNT);
  scoreEl.textContent = String(state.score);
  cutsEl.textContent = String(state.cuts);
  modeBadge.textContent = state.mode === 'friendly' ? 'Friendly' : 'Torture';
  modeBadge.setAttribute('aria-label', `${modeBadge.textContent} mode`);
  rotateBtn.disabled = state.status !== 'playing' || !state.selectedId;
  cutBtn.disabled = state.status !== 'playing';
  cutBtn.setAttribute('aria-pressed', String(state.cutMode));
  resetBtn.disabled = state.status !== 'playing';
  boardNote.textContent = state.mode === 'friendly'
    ? 'Every block fits exactly in Friendly mode — no cutting needed.'
    : 'Drag a block onto the tray. Extra cubes have to be cut off first.';
  if (state.status !== 'playing') {
    hint.textContent = '';
  } else if (state.cutMode) {
    hint.textContent = 'Scissors on: tap a cube on a tray block to cut it away. Tap Scissors again to stop cutting.';
  } else if (state.selectedId) {
    hint.textContent = 'Block selected. Drag it onto the tray, or use Rotate and Scissors.';
  } else {
    hint.textContent = 'Drag a block from the tray onto the board. Tap a block to select it, then rotate or cut.';
  }
}

function applyPreview() {
  const preview = state.preview;
  boardEl.querySelectorAll('.board-cell').forEach((cell) => {
    cell.classList.remove('preview-ok', 'preview-bad');
    if (preview && preview.keys.has(cellKey(Number(cell.dataset.x), Number(cell.dataset.y)))) {
      cell.classList.add(preview.valid ? 'preview-ok' : 'preview-bad');
    }
  });
}

function renderBoard() {
  const width = state.levelData.width;
  const height = state.levelData.height;
  boardEl.style.setProperty('--cols', String(width));
  boardEl.setAttribute('aria-label', `${width} by ${height} puzzle tray`);
  boardEl.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = state.board[y]?.[x] ?? null;
      const cell = document.createElement('div');
      cell.className = 'board-cell';
      cell.dataset.x = String(x);
      cell.dataset.y = String(y);
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `${value ? 'Filled' : 'Empty'} cell, row ${y + 1}, column ${x + 1}`);
      if (value) {
        cell.classList.add('filled');
        const image = document.createElement('img');
        image.src = colorSrc(value);
        image.alt = '';
        image.draggable = false;
        image.loading = 'eager';
        cell.appendChild(image);
        if (state.justPlaced.has(cellKey(x, y))) cell.classList.add('just-placed');
      }
      fragment.appendChild(cell);
    }
  }
  boardEl.appendChild(fragment);
  applyPreview();
}

function renderTray() {
  trayEl.replaceChildren();
  document.body.classList.toggle('cut-mode', state.cutMode);
  if (!state.pieces.length) {
    const empty = document.createElement('div');
    empty.className = 'tray-empty';
    empty.textContent = 'The tray is empty.';
    trayEl.appendChild(empty);
    return;
  }
  for (const piece of state.pieces) {
    const cols = Math.max(...piece.cells.map((cell) => cell.x)) + 1;
    const rows = Math.max(...piece.cells.map((cell) => cell.y)) + 1;
    const pieceEl = document.createElement('div');
    pieceEl.className = 'piece';
    if (piece.id === state.selectedId) pieceEl.classList.add('selected');
    pieceEl.dataset.pieceId = piece.id;
    pieceEl.style.setProperty('--piece-cols', String(cols));
    pieceEl.style.setProperty('--piece-rows', String(rows));
    pieceEl.setAttribute('role', 'listitem');
    pieceEl.setAttribute('aria-label', `Block with ${piece.cells.length} cube${piece.cells.length === 1 ? '' : 's'}`);
    for (const cell of piece.cells) {
      const tile = document.createElement('div');
      tile.className = 'tray-cell';
      tile.dataset.pieceId = piece.id;
      tile.dataset.x = String(cell.x);
      tile.dataset.y = String(cell.y);
      tile.style.gridColumn = String(cell.x + 1);
      tile.style.gridRow = String(cell.y + 1);
      const image = document.createElement('img');
      image.src = colorSrc(piece.color);
      image.alt = '';
      image.draggable = false;
      tile.appendChild(image);
      pieceEl.appendChild(tile);
    }
    trayEl.appendChild(pieceEl);
  }
}

function render() {
  updateHud();
  renderBoard();
  renderTray();
}

function setPreview(preview) {
  state.preview = preview;
  applyPreview();
}

function hideOverlay() {
  overlay.hidden = true;
  overlay.classList.remove('start');
}

function showStart() {
  state.status = 'ready';
  state.selectedId = null;
  state.cutMode = false;
  state.preview = null;
  drag = null;
  overlay.hidden = false;
  overlay.className = 'overlay start';
  overlayKicker.textContent = 'Tappzo · Unofficial fan puzzle';
  overlayTitle.textContent = 'Block Puzzle Torture';
  overlayText.textContent = 'Fit every little block into the wooden tray. Cut away extra cubes with the scissors, send the offcuts to the bin, and fill every cell.';
  modePicker.hidden = false;
  fineprint.hidden = false;
  overlayStats.hidden = true;
  overlaySecondary.hidden = true;
  overlaySecondary.onclick = null;
  overlayPrimary.textContent = 'Start puzzle';
  overlayPrimary.onclick = startRun;
  syncModeButtons();
  render();
}

function startRun() {
  state.level = 1;
  state.score = 0;
  state.cuts = 0;
  emit('start');
  startLevel(1);
}

function startLevel(level) {
  state.level = clamp(level, 1, LEVEL_COUNT);
  state.levelData = generateLevel(state.level, state.mode);
  state.board = emptyBoard(state.levelData.width, state.levelData.height);
  state.pieces = state.levelData.pieces;
  state.selectedId = null;
  state.cutMode = false;
  state.status = 'playing';
  state.preview = null;
  state.justPlaced.clear();
  state.levelStartScore = state.score;
  state.levelStartCuts = state.cuts;
  hideOverlay();
  render();
}

function resetLevel() {
  if (state.status === 'ready') return;
  const wasFailed = state.status === 'failed';
  state.status = 'playing';
  state.score = state.levelStartScore;
  state.cuts = state.levelStartCuts;
  state.selectedId = null;
  state.cutMode = false;
  state.preview = null;
  startLevel(state.level);
  if (wasFailed) emit('start');
  toast('Tray reset.');
}

function nextLevel() {
  if (state.level >= LEVEL_COUNT) {
    state.score = 0;
    state.cuts = 0;
    startRun();
    return;
  }
  startLevel(state.level + 1);
}

function showWin() {
  state.status = 'won';
  state.pieces = [];
  state.selectedId = null;
  state.cutMode = false;
  state.preview = null;
  render();
  emit('level', { level: state.level, completed: 1 });
  const final = state.level >= LEVEL_COUNT;
  if (final) emit('complete');
  overlay.hidden = false;
  overlay.className = 'overlay';
  overlayKicker.textContent = final ? 'All clear' : 'Tray complete';
  overlayTitle.textContent = final ? 'Every tray is packed.' : `Level ${state.level} cleared!`;
  overlayText.textContent = final
    ? 'All eight trays are full. Play the run again, or switch between Torture and Friendly mode.'
    : 'The wooden tray is full. Keep going — the next tray gets a little bigger.';
  overlayStats.innerHTML = `<span class="stat">Score <b>${state.score}</b></span><span class="stat">Cuts <b>${state.cuts}</b></span><span class="stat">Level <b>${state.level}</b>/${LEVEL_COUNT}</span>`;
  overlayStats.hidden = false;
  modePicker.hidden = true;
  fineprint.hidden = true;
  overlaySecondary.hidden = false;
  if (final) {
    overlayPrimary.textContent = 'Play again';
    overlayPrimary.onclick = () => {
      state.score = 0;
      state.cuts = 0;
      startRun();
    };
    overlaySecondary.textContent = 'Change mode';
    overlaySecondary.onclick = showStart;
  } else {
    overlayPrimary.textContent = 'Next level';
    overlayPrimary.onclick = nextLevel;
    overlaySecondary.textContent = 'Replay level';
    overlaySecondary.onclick = resetLevel;
  }
}

function showFail() {
  state.status = 'failed';
  emit('over');
  state.selectedId = null;
  state.cutMode = false;
  state.preview = null;
  render();
  overlay.hidden = false;
  overlay.className = 'overlay';
  overlayKicker.textContent = 'Tray incomplete';
  overlayTitle.textContent = 'The tray has gaps.';
  overlayText.textContent = 'No blocks are left, but some cells are still empty. Reset the tray and try a different placement.';
  overlayStats.innerHTML = `<span class="stat">Score <b>${state.score}</b></span><span class="stat">Cuts <b>${state.cuts}</b></span><span class="stat">Level <b>${state.level}</b>/${LEVEL_COUNT}</span>`;
  overlayStats.hidden = false;
  modePicker.hidden = true;
  fineprint.hidden = true;
  overlayPrimary.textContent = 'Retry level';
  overlayPrimary.onclick = resetLevel;
  overlaySecondary.hidden = false;
  overlaySecondary.textContent = 'Back to start';
  overlaySecondary.onclick = showStart;
}

function checkEnd() {
  if (boardFull(state.board)) {
    state.score += 100;
    showWin();
    return true;
  }
  if (!state.pieces.length) {
    showFail();
    return true;
  }
  return false;
}

function placePiece(piece, originX, originY) {
  placeCells(state.board, piece.cells, originX, originY, piece.color);
  state.score += piece.cells.length * 10;
  for (const cell of piece.cells) {
    state.justPlaced.add(cellKey(originX + cell.x, originY + cell.y));
  }
  state.pieces = state.pieces.filter((item) => item.id !== piece.id);
  state.selectedId = null;
  state.preview = null;
  render();
  window.setTimeout(() => {
    state.justPlaced.clear();
    boardEl.querySelectorAll('.board-cell.just-placed').forEach((cell) => cell.classList.remove('just-placed'));
  }, 260);
  checkEnd();
}

function discardPiece(piece) {
  state.pieces = state.pieces.filter((item) => item.id !== piece.id);
  state.selectedId = null;
  state.preview = null;
  render();
  toast('Block sent to the bin.');
  checkEnd();
}

function rotateSelected() {
  if (state.status !== 'playing') return;
  if (!state.selectedId) {
    toast('Tap a block to select it first.');
    return;
  }
  const piece = getPiece(state.selectedId);
  if (!piece) return;
  piece.cells = rotateCells(piece.cells);
  render();
}

function toggleCutMode(force) {
  if (state.status !== 'playing') return;
  state.cutMode = typeof force === 'boolean' ? force : !state.cutMode;
  state.preview = null;
  updateHud();
  renderTray();
}

function cutFromTray(target) {
  if (state.status !== 'playing' || !state.cutMode) return;
  const piece = getPiece(target.dataset.pieceId);
  if (!piece) return;
  const x = Number(target.dataset.x);
  const y = Number(target.dataset.y);
  const next = cutCell(piece.cells, x, y);
  if (!next) {
    toast('That cut would split the block. Try a cube on the edge.');
    return;
  }
  piece.cells = next;
  state.cuts += 1;
  state.selectedId = piece.id;
  render();
}

function moveGhost(event) {
  if (!drag || !drag.ghost) return;
  drag.ghost.style.left = `${event.clientX - drag.grabX}px`;
  drag.ghost.style.top = `${event.clientY - drag.grabY}px`;
}

function updateDropTarget(event) {
  if (!drag) return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const boardCell = target?.closest?.('.board-cell') ?? null;
  const binTarget = target?.closest?.('.bin') ?? null;
  bin.classList.toggle('over', Boolean(binTarget));
  if (boardCell) {
    const piece = getPiece(drag.pieceId);
    if (!piece) return;
    const originX = Number(boardCell.dataset.x) - drag.x;
    const originY = Number(boardCell.dataset.y) - drag.y;
    const valid = canPlace(state.board, piece.cells, originX, originY);
    const keys = new Set();
    for (const cell of piece.cells) {
      const x = originX + cell.x;
      const y = originY + cell.y;
      if (x >= 0 && y >= 0 && x < state.board[0].length && y < state.board.length) {
        keys.add(cellKey(x, y));
      }
    }
    drag.origin = { x: originX, y: originY };
    drag.valid = valid;
    drag.overBoard = true;
    drag.overBin = false;
    setPreview({ keys, valid });
  } else if (binTarget) {
    drag.origin = null;
    drag.valid = false;
    drag.overBoard = false;
    drag.overBin = true;
    setPreview(null);
  } else {
    drag.origin = null;
    drag.valid = false;
    drag.overBoard = false;
    drag.overBin = false;
    setPreview(null);
  }
}

function cleanupDrag() {
  if (!drag) return;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);
  if (drag.ghost) drag.ghost.remove();
  if (drag.pieceEl) {
    drag.pieceEl.classList.remove('dragging-source');
    drag.pieceEl.classList.remove('selected');
  }
  bin.classList.remove('over');
  setPreview(null);
  state.preview = null;
  drag = null;
}

function onPointerMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const moved = Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY);
  if (!drag.active) {
    if (moved < 6) return;
    drag.active = true;
    state.selectedId = drag.pieceId;
    drag.pieceEl.classList.add('dragging-source');
    drag.pieceEl.classList.add('selected');
    const ghost = drag.pieceEl.cloneNode(true);
    ghost.classList.remove('selected', 'dragging-source');
    ghost.classList.add('drag-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    ghost.removeAttribute('role');
    drag.ghost = ghost;
    document.body.appendChild(ghost);
    updateHud();
  }
  event.preventDefault();
  moveGhost(event);
  updateDropTarget(event);
}

function onPointerUp(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const current = drag;
  if (!current.active) {
    cleanupDrag();
    state.selectedId = current.pieceId;
    render();
    return;
  }
  updateDropTarget(event);
  const overBin = current.overBin;
  const overBoard = current.overBoard;
  const valid = current.valid;
  const origin = current.origin;
  const piece = getPiece(current.pieceId);
  cleanupDrag();
  if (!piece) {
    render();
    return;
  }
  if (overBin) {
    discardPiece(piece);
    return;
  }
  if (overBoard && valid && origin) {
    placePiece(piece, origin.x, origin.y);
    return;
  }
  if (overBoard) {
    toast('That block does not fit. Cut away extra cubes first.');
  }
  state.selectedId = piece.id;
  render();
}

function onTrayPointerDown(event) {
  if (state.status !== 'playing' || state.cutMode) return;
  const target = event.target.closest?.('.tray-cell');
  if (!target) return;
  const piece = getPiece(target.dataset.pieceId);
  const pieceEl = target.closest('.piece');
  if (!piece || !pieceEl) return;
  const pieceRect = pieceEl.getBoundingClientRect();
  drag = {
    pointerId: event.pointerId,
    pieceId: piece.id,
    x: Number(target.dataset.x),
    y: Number(target.dataset.y),
    clientX: event.clientX,
    clientY: event.clientY,
    pieceEl,
    grabX: event.clientX - pieceRect.left,
    grabY: event.clientY - pieceRect.top,
    active: false,
    ghost: null,
    origin: null,
    valid: false,
    overBoard: false,
    overBin: false,
  };
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  try {
    target.setPointerCapture(event.pointerId);
  } catch {
    // Pointer capture is a convenience; document-level listeners still work without it.
  }
  event.preventDefault();
}

function onTrayClick(event) {
  if (state.status !== 'playing' || !state.cutMode) return;
  const target = event.target.closest?.('.tray-cell');
  if (!target) return;
  cutFromTray(target);
}

modePicker.addEventListener('click', (event) => {
  const button = event.target.closest?.('button[data-mode]');
  if (!button) return;
  state.mode = button.dataset.mode;
  syncModeButtons();
});

rotateBtn.addEventListener('click', rotateSelected);
cutBtn.addEventListener('click', () => toggleCutMode());
resetBtn.addEventListener('click', () => {
  if (state.status === 'playing') resetLevel();
});
trayEl.addEventListener('pointerdown', onTrayPointerDown);
trayEl.addEventListener('click', onTrayClick);

document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  if (event.key.toLowerCase() === 'r') {
    event.preventDefault();
    rotateSelected();
    return;
  }
  if (event.key.toLowerCase() === 'c') {
    event.preventDefault();
    toggleCutMode();
    return;
  }
  if (event.key === 'Escape' && state.cutMode) {
    event.preventDefault();
    toggleCutMode(false);
    return;
  }
  if (!overlay.hidden && (event.key === 'Enter' || event.key === ' ') && document.activeElement === document.body) {
    event.preventDefault();
    overlayPrimary.click();
  }
});

window.addEventListener('blur', () => {
  if (drag) cleanupDrag();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && drag) cleanupDrag();
});

// A small, read-only QA hook used by the project's browser tests.
window.__blockPuzzle = {
  getState: () => ({
    mode: state.mode,
    level: state.level,
    score: state.score,
    cuts: state.cuts,
    status: state.status,
    selectedId: state.selectedId,
    cutMode: state.cutMode,
    width: state.levelData.width,
    height: state.levelData.height,
    pieces: state.pieces.map((piece) => ({
      id: piece.id,
      color: piece.color,
      cells: piece.cells.map((cell) => ({ ...cell })),
      extras: piece.extras.map((cell) => ({ ...cell })),
      extraCount: piece.extraCount,
      solutionShape: piece.solutionShape.map((cell) => ({ ...cell })),
      solutionOrigin: { ...piece.solutionOrigin },
    })),
  }),
};

syncModeButtons();
showStart();
