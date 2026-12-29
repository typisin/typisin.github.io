import {
  spareCells, suggestedMove,
  LEVEL_COUNT,
  generateLevel,
  canPlace, touchPlacement,
  placeCells,
  boardFull,
  rotateCells,
  cutCell,
} from './puzzle-core.js?v=4';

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
const pieceTools = $('#pieceTools');
const trayPanel = $('.tray-panel');
const dockTools = matchMedia('(max-width: 700px), (pointer: coarse)');
let lastTap = null;
const resetBtn = $('#resetBtn');
const overlay = $('#overlay');
const overlayKicker = $('#overlayKicker');
const overlayTitle = $('#overlayTitle');
const overlayText = $('#overlayText');
const overlayStats = $('#overlayStats');
const overlayPrimary = $('#overlayPrimary');
const dailyInvite = $('#dailyInvite');
const inviteStatus = $('#inviteStatus');
const overlaySecondary = $('#overlaySecondary');
const modePicker = $('#modePicker');
const fineprint = $('#fineprint');
const bin = $('#bin');

const state = {
  mode: 'torture',
  level: 1,
  levelData: { width: 4, height: 4, pieces: [] },
  board: [],
  pieces: [],
  score: 0,
  placed: [],
  seed: 0,
  hints: 0,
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

const undo = [];
// Practice on the dedicated page must never replace the main game's saved run.
const friendlyOnly = new URLSearchParams(location.search).get('entry') === 'friendly';
const ja = friendlyOnly && new URLSearchParams(location.search).get('lang') === 'ja';
const vi = !ja && friendlyOnly && navigator.language.toLowerCase().split('-')[0] === 'vi';
const copy = (en, vietnamese, japanese) => ja ? japanese : vi ? vietnamese : en;
if (ja) {
  document.documentElement.lang = 'ja';
  document.title = 'ブロックパズル フレンドリーバージョン';
  levelEl.parentElement.firstChild.textContent = 'ステージ ';
  scoreEl.parentElement.firstChild.textContent = 'スコア ';
  $('.hud-stats').setAttribute('aria-label', 'ゲームの状況');
  $('#sound').textContent = '音オフ';
  $('#menu').textContent = 'ステージ選択';
  $('#undoBtn').textContent = '戻す';
  $('#hintBtn').textContent = 'ヒント';
  resetBtn.textContent = 'リセット';
  rotateBtn.querySelector('svg').nextSibling.textContent = ' 回転 ';
  rotateBtn.title = '選んだピースを回転（Rキーまたはダブルタップ）';
  $('#trayTitle').textContent = '手元のピース';
  trayEl.setAttribute('aria-label', '置けるピース');
  pieceTools.setAttribute('aria-label', '選んだピース');
}
if (vi) {
  document.documentElement.lang = 'vi';
  levelEl.parentElement.firstChild.textContent = 'Màn ';
  scoreEl.parentElement.firstChild.textContent = 'Điểm ';
  $('#sound').textContent = 'Tắt âm';
  $('#menu').textContent = 'Chọn màn';
  $('#undoBtn').textContent = 'Hoàn tác';
  $('#hintBtn').textContent = 'Gợi ý';
  resetBtn.textContent = 'Đặt lại';
  rotateBtn.querySelector('svg').nextSibling.textContent = ' Xoay ';
  rotateBtn.title = 'Xoay khối đã chọn (R hoặc chạm hai lần)';
  $('#trayTitle').textContent = 'Các khối';
}
const saveKey = friendlyOnly ? 'tappzo:block-puzzle:friendly:v1' : 'tappzo:block-puzzle:v1';
const levels = $('#levels');
const spare = () => spareCells(state.board, state.pieces);
const mode = () => state.seed ? 'daily' : state.mode;
let firstPlacement = true;
let missedDrops = 0;
let previewOnly = false;
let restoredRun = false;

function emit(action, extra = {}) {
  document.dispatchEvent(new CustomEvent('tappzo:round', {
    detail: { action, mode: mode(), level: state.level, ...extra },
  }));
}

function snapshot() {
  const { board, pieces, placed, cuts, score } = state;
  return JSON.stringify({ board, pieces, placed, cuts, score });
}

function checkpoint() {
  undo.push(snapshot());
  if (undo.length > 40) undo.shift();
}

function restore(data) {
  const { board, pieces, placed, cuts, score } = JSON.parse(data);
  if (!Array.isArray(placed) || !Array.isArray(pieces) || !Number.isFinite(score) ||
      !Number.isInteger(cuts) || board.length !== state.levelData.height ||
      board.some(row => row.length !== state.levelData.width) || spareCells(board, pieces) < 0) {
    throw new Error('Invalid puzzle save');
  }
  Object.assign(state, { board, pieces, placed, cuts, score, selectedId: null, cutMode: false });
  state.justPlaced.clear();
}

function save() {
  if (previewOnly || state.status !== 'playing' || state.seed) return;
  const { mode, level, levelStartScore, levelStartCuts, hints } = state;
  try {
    localStorage.setItem(saveKey, JSON.stringify({
      mode, level, levelStartScore, levelStartCuts, hints, current: snapshot(), undo: undo.slice(-8),
    }));
  } catch { /* Play remains available without storage. */ }
}

function launch(choice) {
  let saved;
  if (choice === 'continue') {
    try {
      saved = JSON.parse(localStorage.getItem(saveKey));
      if (!['friendly', 'torture'].includes(saved.mode) || !Number.isInteger(saved.level)
          || saved.level < 1 || saved.level > LEVEL_COUNT) throw Error();
      if (![saved.levelStartScore, saved.levelStartCuts].every(Number.isInteger)) throw Error();
      if (friendlyOnly && saved.mode !== 'friendly') throw Error();
      choice = saved.mode;
    } catch {
      if (friendlyOnly) {
        launch('friendly');
        toast(ja ? '保存データが見つからないため、ステージ1から始めます。' : 'Save unavailable. Starting at level 1.');
        return;
      }
      overlayText.textContent = 'Save unavailable. Choose a mode to play.';
      return;
    }
  }
  if (friendlyOnly) choice = 'friendly';
  const date = document.documentElement.dataset.daily || new Date().toISOString().slice(0, 10);
  state.seed = choice === 'daily' ? Number(date.replaceAll('-', '')) : 0;
  state.mode = choice === 'friendly' ? 'friendly' : 'torture';
  startRun(saved?.level || (state.seed ? 5 : 1), saved);
}

let audio;
function chime(hz, delay = 0) {
  if (!audio || $('#sound').ariaPressed !== 'true') return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = hz;
  const start = audio.currentTime + delay;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(.055, start + .008);
  gain.gain.exponentialRampToValueAtTime(.001, start + .22);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + .22);
}

// Animate a copy so the remaining cubes can be picked up immediately.
function animateCut(tile) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !tile.animate) return;
  const from = tile.getBoundingClientRect();
  const to = bin.querySelector('svg').getBoundingClientRect();
  const dx = to.x + (to.width - from.width) / 2 - from.x;
  const dy = to.y + (to.height - from.height) / 2 - from.y;
  const cube = tile.querySelector('img').cloneNode();
  cube.className = 'offcut';
  Object.assign(cube.style, { left: from.x + 'px', top: from.y + 'px', width: from.width + 'px' });
  document.body.append(cube);
  const frames = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const y = dy * t - 4 * Math.min(72, from.top) * t * (1 - t);
    return {
      transform: `translate(${dx * t}px, ${y}px) rotate(${t * 300}deg) scale(${1 - t ** 3 * .8})`,
      opacity: Math.min(1, 4 * (1 - t)),
    };
  });
  cube.animate(frames, 340).finished.then(() => cube.remove(), () => cube.remove());
}

function fitTray() {
  if (!trayEl.clientWidth || !state.pieces.length) return;
  // Pack the current shapes without forcing a scroll during a touch drag.
  for (let size = 40; size >= 14; size--) {
    let width = 0, height = 0, line = 0;
    for (const { cells } of state.pieces) {
      const w = (Math.max(...cells.map(c => c.x)) + 1) * size + 6;
      const h = (Math.max(...cells.map(c => c.y)) + 1) * size + 6;
      if (width + w > trayEl.clientWidth - 8) {
        height += line + 5;
        width = line = 0;
      }
      width += w + 5;
      line = Math.max(line, h);
    }
    if (height + line <= trayEl.clientHeight - 8 || size === 14) {
      document.documentElement.style.setProperty('--cell', size + 'px');
      break;
    }
  }
}
// Use the dock on touch screens and as a fallback in crowded trays.
// Keep the dock's height constant so selecting a block never moves it.
function positionTools() {
  pieceTools.removeAttribute('data-side');
  const selected = trayEl.querySelector('.selected');
  if (dockTools.matches || !selected || drag?.active || !trayPanel.contains(pieceTools)) return;
  const panel = trayPanel.getBoundingClientRect();
  const tray = trayEl.getBoundingClientRect();
  const piece = selected.getBoundingClientRect();
  const w = pieceTools.offsetWidth, h = pieceTools.offsetHeight;
  if (!w || w > tray.width - 8) return;
  const middle = piece.left + piece.width / 2;
  const x = clamp(middle - w / 2, tray.left + 4, tray.right - w - 4);
  const bounds = [...trayEl.children].map(el => el.getBoundingClientRect());
  for (const [side, y] of [['below', piece.bottom + 9], ['above', piece.top - h - 9]]) {
    if (y < tray.top + 3 || y + h > tray.bottom - 3) continue;
    if (bounds.some(r => r.right > x - 3 && r.left < x + w + 3 &&
        r.bottom > y - 3 && r.top < y + h + 3)) continue;
    pieceTools.style.setProperty('--tip', clamp(middle - x, 14, w - 14) + 'px');
    pieceTools.style.setProperty('--tool-x', x - panel.left - trayPanel.clientLeft + 'px');
    pieceTools.style.setProperty('--tool-y', y - panel.top - trayPanel.clientTop + 'px');
    pieceTools.dataset.side = side;
    break;
  }
}

new ResizeObserver(() => { fitTray(); positionTools(); }).observe(trayEl);
dockTools.addEventListener('change', positionTools);

// Feedback shares the instruction line rather than covering a control.
function toast(message) {
  window.clearTimeout(toastTimer);
  hint.textContent = message;
  hint.classList.add('feedback');
  toastTimer = window.setTimeout(updateHud, 2200);
}

function syncModeButtons() {
  modePicker.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  });
}

function updateHud() {
  window.clearTimeout(toastTimer);
  hint.classList.remove('feedback');
  levelEl.textContent = String(state.level);
  levelTotalEl.textContent = String(LEVEL_COUNT);
  scoreEl.textContent = String(state.score);
  const friendly = state.mode === 'friendly';
  const playing = state.status === 'playing';
  const left = spare();
  cutsEl.textContent = left;
  modeBadge.textContent = state.seed ? 'Daily' : friendly ? (ja ? 'フレンドリー' : 'Friendly') : 'Torture';
  levelEl.parentElement.hidden = !!state.seed;
  $('#budget').hidden = cutBtn.hidden = friendly;
  bin.hidden = friendly;
  bin.setAttribute('aria-disabled', String(!left));
  if (friendly || !left) state.cutMode = false;
  rotateBtn.disabled = !playing || !state.selectedId;
  cutBtn.disabled = !playing || friendly || !left || !state.selectedId;
  pieceTools.classList.toggle('has-selection', Boolean(state.selectedId));
  cutBtn.setAttribute('aria-pressed', String(state.cutMode));
  $('#undoBtn').disabled = !playing || !undo.length;
  $('#hintBtn').disabled = resetBtn.disabled = $('#menu').disabled = !playing;
  const total = state.board.length * (state.board[0]?.length || 0);
  const filled = state.board.flat().filter(Boolean).length;
  $('#boardTitle').textContent = state.status === 'won' ? copy('Tray complete', 'Đã xếp kín khay', '完成しました') : copy('Fill every cell', 'Lấp đầy các ô', '枠を埋めよう');
  boardNote.textContent = total ? `${filled} / ${total}` + copy(' filled',' ô', ' マス') : '';
  if (state.status === 'won') {
    hint.textContent = state.hints ? copy('Solve without hints for three stars.', 'Không dùng gợi ý để nhận ba sao.', 'ヒントを使わずにクリアすると星3つ！') : copy('Three stars · No hints used!', 'Ba sao · Không dùng gợi ý!', 'ヒントなしで星3つ！');
    return;
  }
  hint.textContent = state.cutMode ? 'Tap a marked cube to trim it. Tap Scissors to cancel.' :
    state.selectedId ? copy('Tap a square to place. Double-tap the block to rotate.', 'Chạm vào ô để đặt. Chạm hai lần vào khối để xoay.', '空きマスで配置、ピースをダブルタップで回転。') :
    state.placed.length ? copy('Tap a placed block to pick it back up.', 'Chạm vào khối đã đặt để lấy lại.', '置いたピースはタップで外せます。') : copy('Drag a block here, or tap a block then a square.', 'Kéo khối vào đây hoặc chạm vào khối rồi chạm vào ô.', 'ピースをドラッグするか、選んでから置くマスをタップ。');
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
  boardEl.style.setProperty('--rows', String(height));
  boardEl.style.setProperty('--cols', String(width));
  boardEl.setAttribute('aria-label', ja ? `${width} × ${height} の盤面` : `${width} by ${height} puzzle tray`);
  boardEl.classList.toggle('celebrating', state.status === 'won');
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
      cell.setAttribute('aria-label', ja ? `${y+1}行${x+1}列、${value?'配置済み':'空き'}` : `${value ? 'Filled' : 'Empty'} cell, row ${y + 1}, column ${x + 1}`);
      if (value) {
        cell.classList.add('filled');
        if (state.status === 'won') cell.style.setProperty('--wave', (x + y) * 50 + 'ms');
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
  state.justPlaced.clear();
  applyPreview();
}

function renderTray() {
  trayEl.replaceChildren();
  document.body.classList.toggle('cut-mode', state.cutMode);
  if (!state.pieces.length) {
    const empty = document.createElement('div');
    empty.className = 'tray-empty';
    empty.textContent = ja ? '残りのピースはありません。' : 'The tray is empty.';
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
    pieceEl.setAttribute('aria-label', ja ? `${piece.cells.length}マスのピース` : `Block with ${piece.cells.length} cube${piece.cells.length === 1 ? '' : 's'}`);
    for (const cell of piece.cells) {
      const tile = document.createElement('div');
      tile.className = 'tray-cell';
      tile.style.setProperty('--beat', (cell.x + cell.y) * 32 + 'ms');
      if (state.cutMode && piece.id === state.selectedId && cutCell(piece.cells, cell.x, cell.y)) {
        tile.classList.add('cuttable');
      }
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
  rotateBtn.classList.remove('turn-guide');
  updateHud();
  renderBoard();
  renderTray();
  fitTray();
  positionTools();
  save();
  if (state.status !== 'playing' || state.seed || state.hints) return;
  const selected = getPiece(state.selectedId);
  if (state.level === 3 && state.mode === 'friendly') {
    showTurnGuide();
  } else if (state.level === 3 && !selected && !state.placed.length && !undo.length) {
    hint.textContent = 'Try a quarter turn. Double-tap a block to rotate it.';
  }
  if (state.level !== 1 || state.cuts) return;
  if (selected && selected.cells.length > selected.solutionShape.length) {
    const cut = suggestedMove(selected.cells, selected.solutionShape)?.cut;
    if (!cut) return;
    if (state.cutMode) {
      trayEl.querySelector(`.selected [data-x="${cut.x}"][data-y="${cut.y}"]`)?.classList.add('trim');
      hint.textContent = 'Tap the gold cube to snip it off. Undo brings it back.';
    } else {
      hint.textContent = 'One cube sticks out. Use Scissors to trim it.';
    }
  } else if (!state.cutMode && !state.placed.length && !undo.length) {
    const starter = state.pieces.find(piece => !piece.extraCount && piece.cells.length > 1);
    if (starter && (!state.selectedId || state.selectedId === starter.id)) {
      const { solutionOrigin: pos, cells } = starter;
      if (!canPlace(state.board, cells, pos.x, pos.y)) return;
      trayEl.querySelector(`[data-piece-id="${starter.id}"]`).classList.add('starter');
      for (const c of cells) boardEl.querySelector(`[data-x="${pos.x + c.x}"][data-y="${pos.y + c.y}"]`).classList.add('starter');
      hint.textContent = copy('Try the mint outline first. Drag or tap to place.', 'Chạm vào khối viền xanh rồi chạm vào ô viền xanh.', '緑の枠のピースを選んで、左上の枠に置こう。');
    }
  }
}

// Keep the cue when the player moves the squares first.
function showTurnGuide() {
  const piece = state.pieces.find(p => suggestedMove(p.cells, p.solutionShape)?.turns === 1);
  if (!piece) return;
  const tile = trayEl.querySelector(`[data-piece-id="${piece.id}"]`);
  if (!tile) return;
  tile.classList.add('turn-guide');
  if (!state.selectedId) hint.textContent = copy('Double-tap the marked block to turn it once.', 'Chạm hai lần vào khối có mũi tên để xoay.', '矢印のピースをダブルタップして回そう。');
  if (state.selectedId === piece.id) {
    rotateBtn.classList.add('turn-guide');
    hint.textContent = copy('Tap Rotate once to turn this block.', 'Nhấn Xoay một lần để xoay khối này.', '「回転」を1回タップしよう。');
  }
}

function setPreview(preview) {
  state.preview = preview;
  applyPreview();
}

function hideOverlay() {
  overlay.hidden = true;
  dailyInvite.hidden = true;
  inviteStatus.replaceChildren();
  overlay.className = 'overlay';
  if (overlay.parentElement === trayPanel) $('.app').append(overlay);
}

function showStart() {
  hideOverlay();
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
  overlayPrimary.onclick = () => launch(state.mode);
  syncModeButtons();
  render();
}

function startRun(level = 1, saved = null) {
  levels.hidden = true;
  state.score = saved?.levelStartScore ?? 0;
  state.cuts = saved?.levelStartCuts ?? 0;
  firstPlacement = true;
  restoredRun = Boolean(saved);
  startLevel(level, saved);
  if (!previewOnly) beginRun();
}

function beginRun() {
  emit('start');
  emit('mode_select');
  if (restoredRun) emit('return_play');
  beginAttempt();
}

function beginAttempt() {
  emit('level_start');
  if (trayEl.querySelector('.turn-guide')) emit('tutorial_shown');
}

function startLevel(level, saved = null) {
  missedDrops = 0;
  cleanupDrag();
  lastTap = null;
  undo.length = 0;
  state.level = clamp(level, 1, LEVEL_COUNT);
  state.levelData = generateLevel(state.level, state.mode, state.seed);
  state.board = emptyBoard(state.levelData.width, state.levelData.height);
  state.pieces = state.levelData.pieces;
  state.placed = [];
  state.hints = 0;
  state.selectedId = null;
  state.cutMode = false;
  state.status = 'playing';
  state.preview = null;
  state.justPlaced.clear();
  state.levelStartScore = state.score;
  state.levelStartCuts = state.cuts;
  if (saved?.current) {
    try {
      restore(saved.current);
      undo.push(...saved.undo);
      state.hints = saved.hints;
    } catch {
      restoredRun = false;
      startLevel(level);
      toast(ja ? '保存データを読めないため、ステージをやり直します。' : 'Save unavailable. Level restarted.');
      return;
    }
  }
  hideOverlay();
  render();
}

function resetLevel() {
  if (state.status !== 'playing' && state.status !== 'won') return;
  if (state.status === 'won') emit('resume');
  emit('level_reset');
  state.score = state.levelStartScore;
  state.cuts = state.levelStartCuts;
  startLevel(state.level);
  beginAttempt();
  toast(copy('Tray reset.', 'Đã đặt lại khay.', 'このステージをリセットしました。'));
}

function nextLevel() {
  emit('next_level_click');
  startLevel(state.level + 1);
  emit('resume');
  beginAttempt();
}

function progressKey() {
  return 'tappzo:bpt:stars:' + mode() + (state.seed || '');
}

function stars(level) {
  try { return Math.min(3, Math.max(0, Number(localStorage.getItem(progressKey() + ':' + level)))) || 0; }
  catch { return 0; }
}

function showWin() {
  state.status = 'won';
  state.pieces = [];
  state.selectedId = null;
  state.cutMode = false;
  state.preview = null;
  render();
  emit('level', { level: state.level, completed: 1 });
  const final = Boolean(state.seed) || state.level >= LEVEL_COUNT;
  const rating = Math.max(1, 3 - state.hints);
  [523, 659, 784, 1047].forEach((note, i) => chime(note, .08 * i));
  try {
    localStorage.setItem(progressKey() + ':' + state.level, String(Math.max(stars(state.level), rating)));
    if (!state.seed) {
      if (final) localStorage.removeItem(saveKey);
      else localStorage.setItem(saveKey, JSON.stringify({
        mode: state.mode, level: state.level + 1, levelStartScore: state.score, levelStartCuts: state.cuts,
      }));
    }
  } catch { /* Storage may be disabled. */ }
  if (final) emit('complete');
  else emit('pause');
  trayPanel.append(overlay);
  overlay.className = state.seed ? 'overlay result daily-result' : 'overlay result';
  dailyInvite.hidden = !state.seed;
  overlay.hidden = false;
  overlayKicker.textContent = '★'.repeat(rating) + '☆'.repeat(3 - rating);
  overlayTitle.textContent = state.seed ? 'Daily puzzle cleared!' : final ? copy('Final tray packed!', 'Đã xong màn cuối!', '全ステージクリア！') : copy(`Level ${state.level} cleared!`, `Đã qua màn ${state.level}!`, `ステージ${state.level}クリア！`);
  overlayText.textContent = copy('+100 clear bonus', '+100 điểm thưởng', 'クリアボーナス +100');
  overlayStats.textContent = copy('Score ', 'Điểm ', 'スコア ') + state.score + (state.mode === 'friendly' ? '' : ` · Cuts ${state.cuts}`);
  if (!state.seed) {
    const progress = document.createElement('span');
    progress.className = 'level-progress';
    progress.setAttribute('role', 'img');
    let count = 0;
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const dot = document.createElement('i');
      if (n === state.level || stars(n)) {
        dot.className = n === state.level ? 'current' : 'cleared';
        count++;
      }
      progress.append(dot);
    }
    progress.setAttribute('aria-label', copy(`${count} of ${LEVEL_COUNT} levels cleared`, `Đã qua ${count}/${LEVEL_COUNT} màn`, `全${LEVEL_COUNT}ステージ中${count}ステージクリア`));
    overlayStats.prepend(progress);
  }
  overlayStats.hidden = false;
  modePicker.hidden = true;
  fineprint.hidden = true;
  overlaySecondary.hidden = false;
  if (final) {
    overlaySecondary.hidden = friendlyOnly;
    overlayPrimary.textContent = state.seed ? 'Replay' : copy('Play again', 'Chơi lại từ đầu', '最初から遊ぶ');
    overlayPrimary.onclick = () => startRun(state.seed ? state.level : 1);
    overlaySecondary.textContent = state.seed ? 'Modes' : 'Change mode';
    overlaySecondary.onclick = () => { state.seed = 0; showStart(); };
  } else {
    overlayPrimary.textContent = copy('Next level', 'Màn tiếp theo', '次のステージ');
    overlayPrimary.onclick = nextLevel;
    overlaySecondary.textContent = copy('Replay level', 'Chơi lại', 'もう一度');
    overlaySecondary.onclick = resetLevel;
  }
}

function placePiece(piece, originX, originY, input = 'tap') {
  missedDrops = 0;
  checkpoint();
  state.placed.push({ piece, originX, originY });
  if (firstPlacement) emit('first_block_placed');
  firstPlacement = false;
  emit('block_placed', { input });
  placeCells(state.board, piece.cells, originX, originY, piece.color);
  state.score += piece.cells.length * 10;
  for (const cell of piece.cells) {
    state.justPlaced.add(cellKey(originX + cell.x, originY + cell.y));
  }
  state.pieces = state.pieces.filter((item) => item.id !== piece.id);
  state.selectedId = null;
  state.preview = null;
  if (boardFull(state.board)) {
    state.score += 100;
    showWin();
    return;
  }
  const notes = [392, 440, 523, 587, 659, 784, 880];
  chime(notes[Math.min(state.placed.length, notes.length) - 1]);
  render();
}

function discardPiece(piece) {
  if (piece.cells.length > spare()) {
    render();
    toast('Keep this block to fill the tray.');
    return;
  }
  checkpoint();
  state.pieces = state.pieces.filter((item) => item.id !== piece.id);
  state.selectedId = null;
  state.preview = null;
  render();
  toast('Block sent to the bin.');
}

function rotateSelected() {
  if (state.status !== 'playing' || drag) return;
  if (!state.selectedId) {
    toast(copy('Tap a block to select it first.', 'Chọn một khối trước.', 'ピースを選んでください。'));
    return;
  }
  const piece = getPiece(state.selectedId);
  if (!piece) return;
  const rotated = rotateCells(piece.cells);
  if (piece.cells.every((c, i) => c.x === rotated[i].x && c.y === rotated[i].y)) {
    toast(copy('This block is symmetric.', 'Khối này đối xứng.', '回しても同じ形です。'));
    return;
  }
  checkpoint();
  state.cutMode = false;
  piece.cells = rotated;
  emit('block_rotate');
  chime(410);
  render();
}

function toggleCutMode(force) {
  if (cutBtn.disabled || drag) return;
  if (getPiece(state.selectedId)?.cells.length === 1) {
    toast('Drag a spare single cube to the bin.');
    return;
  }
  state.cutMode = typeof force === 'boolean' ? force : !state.cutMode;
  state.preview = null;
  render();
}

function cutFromTray(target) {
  if (state.status !== 'playing' || !state.cutMode || !spare()) return;
  const piece = getPiece(target.dataset.pieceId);
  if (!piece) return;
  if (piece.id !== state.selectedId) {
    state.selectedId = piece.id;
    state.cutMode = false;
    render();
    return;
  }
  const x = Number(target.dataset.x);
  const y = Number(target.dataset.y);
  const next = cutCell(piece.cells, x, y);
  if (!next) {
    toast('That splits the block. Try a marked cube.');
    return;
  }
  checkpoint();
  state.cutMode = false;
  emit('block_cut');
  animateCut(target);
  chime(740);
  chime(370, .045);
  piece.cells = next;
  state.cuts += 1;
  state.selectedId = piece.id;
  render();
}

function moveGhost(event) {
  if (!drag || !drag.ghost) return;
  drag.ghost.style.left = `${event.clientX - drag.grabX}px`;
  drag.ghost.style.top = `${event.clientY - drag.grabY - (event.pointerType === 'touch' ? 42 : 0)}px`;
}

function updateDropTarget(event) {
  if (!drag) return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const rect = boardEl.getBoundingClientRect();
  const y = event.pointerType === 'touch' && event.clientY >= rect.top ? Math.max(rect.top, event.clientY - 42) : event.clientY;
  let boardCell = document.elementFromPoint(event.clientX, y)?.closest('.board-cell');
  if (!boardCell && event.clientX >= rect.left && event.clientX <= rect.right && y >= rect.top && y <= rect.bottom) {
    // Snap across the narrow gutters between cells.
    const xIndex = Math.floor((event.clientX - rect.left) * state.levelData.width / rect.width);
    const yIndex = Math.floor((y - rect.top) * state.levelData.height / rect.height);
    boardCell = boardEl.querySelector(`[data-x="${xIndex}"][data-y="${yIndex}"]`);
  }
  const binTarget = target?.closest?.('.bin') ?? null;
  bin.classList.toggle('over', Boolean(binTarget));
  if (boardCell && !binTarget) {
    const piece = getPiece(drag.pieceId);
    if (!piece) return;
    const rawX = Number(boardCell.dataset.x) - drag.x;
    const rawY = Number(boardCell.dataset.y) - drag.y;
    let placement = null;
    if (event.pointerType === 'touch') {
      const box = boardCell.getBoundingClientRect();
      placement = touchPlacement(state.board, piece.cells, rawX, rawY,
        (event.clientX - box.left) / box.width - .5, (y - box.top) / box.height - .5);
    }
    const originX = placement?.x ?? rawX;
    const originY = placement?.y ?? rawY;
    drag.snapped = rawX !== originX || rawY !== originY;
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
  trayPanel.classList.remove('dragging');
}

function onPointerMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const moved = Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY);
  if (!drag.active) {
    if (moved < 6) return;
    drag.active = true;
    lastTap = null;
    trayPanel.classList.add('dragging');
    state.selectedId = drag.pieceId;
    drag.pieceEl.classList.add('dragging-source');
    drag.pieceEl.classList.add('selected');
    document.querySelectorAll('.starter').forEach(el => el.classList.remove('starter'));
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
  if (event.type === 'pointercancel') { cleanupDrag(); render(); return; }
  const current = drag;
  if (!current.active) {
    cleanupDrag();
    // Rendering replaces the tiles, so native dblclick has no stable target.
    const { pieceId, clientX, clientY } = current;
    const now = performance.now();
    const twice = lastTap && lastTap.pieceId === pieceId && now - lastTap.time < 350 &&
      Math.hypot(clientX - lastTap.clientX, clientY - lastTap.clientY) < 22;
    state.selectedId = pieceId;
    lastTap = twice ? null : { pieceId, clientX, clientY, time: now };
    if (twice) rotateSelected();
    else render();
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
    placePiece(piece, origin.x, origin.y, current.snapped ? 'snap' : 'drag');
    return;
  }
  state.selectedId = piece.id;
  render();
  if (overBoard) {
    const edge = piece.cells.some(c => state.board[origin.y + c.y]?.[origin.x + c.x] === undefined);
    rejectDrop(edge ? 'edge' : 'occupied', 'drag');
  }
}

function onTrayPointerDown(event) {
  if (event.button !== 0 || drag || state.status !== 'playing' || state.cutMode) return;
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
  if (state.status !== 'playing' || !state.cutMode || !spare()) return;
  const target = event.target.closest?.('.tray-cell');
  if (!target) return;
  cutFromTray(target);
}

dailyInvite.onclick = () => {
  if (state.status !== 'won' || !state.seed) return;
  // The player may have crossed midnight while solving this board.
  const seed = String(state.seed);
  const date = seed.slice(0, 4) + '-' + seed.slice(4, 6) + '-' + seed.slice(6);
  document.dispatchEvent(new CustomEvent('tappzo:invite', { detail: { date, score: state.score } }));
};

document.addEventListener('tappzo:launch', event => {
  if (state.status !== 'ready') return;
  previewOnly = friendlyOnly && document.documentElement.dataset.inline === 'true';
  if (previewOnly) $('.hud-actions').prepend(pieceTools);
  launch(event.detail);
});

// A visible board stays idle until the player uses a piece or a game control.
function activatePreview(event) {
  if (!previewOnly || !event.isTrusted) return;
  if (event.type === 'pointerdown' && (event.button !== 0 || !event.target.closest('.tray-cell'))) return;
  if (event.type === 'click' && !event.target.closest('.board-cell.filled, .hud-actions button, #menu, #pieceTools button')) return;
  previewOnly = false;
  beginRun();
}
document.addEventListener('pointerdown', activatePreview, true);
document.addEventListener('click', activatePreview, true);

$('#sound').onclick = () => {
  const sound = $('#sound');
  const on = sound.ariaPressed !== 'true';
  if (on) {
    if (!window.AudioContext) return toast(ja ? '音声を再生できません。' : 'Audio unavailable.');
    audio ??= new AudioContext();
    audio.resume();
  }
  sound.ariaPressed = String(on);
  sound.textContent = on ? copy('Sound on', 'Bật âm', '音オン') : copy('Sound off', 'Tắt âm', '音オフ');
  chime(610);
};

$('#undoBtn').onclick = () => {
  if (!undo.length || drag || state.status !== 'playing') return;
  restore(undo.pop());
  emit('undo_used');
  render();
};

function rejectDrop(reason, input) {
  emit('invalid_drop', {reason, input});
  missedDrops++;
  trayEl.querySelector('.selected')?.classList.add('rejected');
  if (missedDrops >= 2 && input === 'drag') toast(copy('Block selected. Tap an empty square to place it.', 'Đã chọn khối. Chạm vào ô trống để đặt.', 'ピースを選択中。空きマスをタップして置けます。'));
  else if (rotateBtn.classList.contains('turn-guide')) toast(copy('Try Rotate once, then tap an empty square.', 'Nhấn Xoay một lần rồi chạm vào ô trống.', '1回回転させて、空きマスをタップしてみよう。'));
  else if (reason === 'edge') toast(copy('Keep the whole block inside the tray.', 'Đặt toàn bộ khối vào trong khay.', 'ピースが枠からはみ出しています。'));
  else if (reason === 'occupied') toast(copy('Blocks overlap. Try an open space.', 'Các khối chồng lên nhau. Hãy thử ô trống.', 'ほかのピースと重なっています。空きマスに置こう。'));
  else toast(copy('No space here. Try rotating the block.', 'Không đủ chỗ. Thử xoay khối.', 'ここには入りません。向きを変えてみよう。'));
}

boardEl.addEventListener('click', event => {
  if (state.status !== 'playing' || drag) return;
  const cell = event.target.closest('.board-cell');
  if (!cell) return;
  const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
  const placed = state.placed.find(({ piece, originX, originY }) =>
    piece.cells.some(c => originX + c.x === x && originY + c.y === y));
  if (placed) {
    checkpoint();
    const { piece, originX, originY } = placed;
    for (const c of piece.cells) state.board[originY + c.y][originX + c.x] = null;
    state.placed.splice(state.placed.indexOf(placed), 1);
    state.pieces.push(piece);
    state.selectedId = piece.id;
    state.score -= piece.cells.length * 10;
    state.cutMode = false;
    render();
    return;
  }
  const piece = getPiece(state.selectedId);
  if (!piece) return toast(copy('Select a block first.', 'Chọn một khối trước.', '先にピースを選んでください。'));
  const { solutionOrigin: pos } = piece;
  const target = piece.cells.find(c => pos.x + c.x === x && pos.y + c.y === y);
  const anchor = target && canPlace(state.board, piece.cells, pos.x, pos.y)
    ? target : piece.cells.find(c => canPlace(state.board, piece.cells, x - c.x, y - c.y));
  if (anchor) placePiece(piece, x - anchor.x, y - anchor.y);
  else {
    rejectDrop('no_fit', 'tap');
  }
});

$('#hintBtn').onclick = () => {
  if (drag) return;
  const candidates = state.pieces.map(piece => {
    const { solutionOrigin: pos, solutionShape: shape } = piece;
    const move = suggestedMove(piece.cells, shape);
    return { piece, pos, shape, move };
  });
  const available = candidates.filter(({ move, shape, pos }) => move && canPlace(state.board, shape, pos.x, pos.y));
  const item = available.find(({piece}) => piece.id === state.selectedId) ?? available[0];
  emit('hint_used');
  state.hints++;
  if (!item) {
    hint.textContent = copy('Try Undo or lift a placed block to open more space.', 'Nhấn Hoàn tác hoặc lấy một khối ra để có thêm chỗ.', '「戻す」か、置いたピースを外してみましょう。');
    save();
    return;
  }
  const { piece, pos, shape, move } = item;
  state.selectedId = piece.id;
  state.cutMode = Boolean(move.cut && spare());
  render();
  if (move.cut) {
    if (!spare()) {
      hint.textContent = 'Undo a cut to recover the missing cube.';
      return;
    }
    trayEl.querySelector(`[data-piece-id="${piece.id}"][data-x="${move.cut.x}"][data-y="${move.cut.y}"]`)?.classList.add('trim');
    hint.textContent = 'Tap the gold cube to trim it. Scissors are on.';
  } else {
    for (const c of shape) boardEl.querySelector(`[data-x="${pos.x + c.x}"][data-y="${pos.y + c.y}"]`).classList.add('preview-extra');
    hint.textContent = move.turns ? copy(`Rotate ${move.turns}× to fit the gold outline.`, `Xoay ${move.turns} lần để khớp viền vàng.`, `${move.turns}回回して金色の枠に置こう。`) : copy('Drag the selected block to the gold outline.', 'Kéo khối đã chọn đến vùng viền vàng.', '選んだピースを金色の枠に置こう。');
  }
};

$('#menu').onclick = () => {
  cleanupDrag();
  emit('pause');
  state.status = 'menu';
  overlay.hidden = false;
  levels.hidden = Boolean(state.seed);
  overlayKicker.textContent = (ja ? 'フレンドリー' : mode()) + copy(' · best stars', ' · số sao cao nhất', ' · 最高評価');
  overlayTitle.textContent = state.seed ? 'Daily puzzle' : copy('Choose a level', 'Chọn màn', 'ステージ選択');
  overlayText.textContent = copy('Resume to keep playing. Choosing a level starts a fresh run.', 'Nhấn Tiếp tục để chơi tiếp. Chọn màn để chơi lại từ đầu.', '今の盤面を続けるには「再開」を押してください。ステージを選ぶと最初から始まります。');
  overlayStats.hidden = fineprint.hidden = modePicker.hidden = true;
  levels.replaceChildren();
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    if (ja) btn.setAttribute('aria-label', 'ステージ'+n+'、星'+stars(n)+'つ');
    btn.textContent = n + ' ' + '★'.repeat(stars(n));
    btn.onclick = () => startRun(n);
    levels.appendChild(btn);
  }
  overlayPrimary.textContent = copy('Resume', 'Tiếp tục', '再開');
  overlayPrimary.onclick = () => {
    levels.hidden = true;
    hideOverlay();
    state.status = 'playing';
    emit('resume');
  };
  overlaySecondary.hidden = friendlyOnly;
  overlaySecondary.textContent = 'Change mode';
  overlaySecondary.onclick = () => {
    levels.hidden = true;
    emit('reset');
    state.seed = 0;
    showStart();
  };
};

window.addEventListener('pagehide', () => {
  if (!previewOnly && (state.status === 'playing' || state.status === 'menu')) emit('level_exit');
});

modePicker.addEventListener('click', (event) => {
  const button = event.target.closest?.('button[data-mode]');
  if (!button) return;
  state.mode = button.dataset.mode;
  syncModeButtons();
});

document.addEventListener('pointerdown', event => {
  if (!trayEl.contains(event.target) || state.cutMode) lastTap = null;
}, true);
rotateBtn.addEventListener('click', rotateSelected);
cutBtn.addEventListener('click', () => toggleCutMode());
resetBtn.addEventListener('click', () => {
  if (state.status === 'playing') resetLevel();
});
trayEl.addEventListener('pointerdown', onTrayPointerDown);
trayEl.addEventListener('click', onTrayClick);

document.addEventListener('keydown', (event) => {
  lastTap = null;
  if (drag || state.status === 'menu') return;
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
  if (drag) { cleanupDrag(); render(); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && drag) { cleanupDrag(); render(); }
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
if (!friendlyOnly) showStart();
else if (window === window.top) launch('friendly');
else {
  // The localized parent launches the saved level. Keep the English mode picker out of view.
  hideOverlay();
  document.documentElement.dataset.friendlyReady = 'true';
  document.documentElement.dataset.inlineReady = 'true';
}
