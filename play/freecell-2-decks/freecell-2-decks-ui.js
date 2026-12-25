import {
  COLUMN_COUNT,
  DECK_SIZE,
  FOUNDATION_COUNT,
  FOUNDATION_SUITS,
  FREE_CELL_COUNT,
  FreeCell2Game,
  SUIT_SYMBOLS,
  cardLabel,
  cardShort,
  isValidState,
  rankName,
} from './freecell-2-decks-core.js';

const STORAGE_KEY = 'tappzo:freecell-2-decks:v1';

const app = document.getElementById('fc2-app');
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const startButton = document.getElementById('start-button');
const continueButton = document.getElementById('continue-button');
const undoButton = document.getElementById('undo-button');
const hintButton = document.getElementById('hint-button');
const newGameButton = document.getElementById('new-game');
const playAgainButton = document.getElementById('play-again');
const messageEl = document.getElementById('message');
const cellsEl = document.getElementById('cells');
const foundationsEl = document.getElementById('foundations');
const tableauEl = document.getElementById('tableau');
const movesEl = document.getElementById('stat-moves');
const homeEl = document.getElementById('stat-home');
const freeCellsEl = document.getElementById('stat-cells');
const winOverlay = document.getElementById('win-overlay');
const winText = document.getElementById('win-text');

const game = new FreeCell2Game();
window.__freecell2Game = game;

const state = {
  started: false,
  selection: null,
  hint: null,
  resultSent: false,
};

function emitRound(action) {
  try {
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action } }));
  } catch {
    // Analytics hooks are optional.
  }
}

function say(text) {
  messageEl.textContent = text;
}

function readSave() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return isValidState(data) ? data : null;
  } catch {
    return null;
  }
}

function writeSave() {
  try {
    if (game.won) {
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(game.toJSON()));
  } catch {
    // Storage is optional; the game still works without it.
  }
}

function clearSave() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function cardFace(card) {
  const rank = rankName(card.rank);
  const symbol = SUIT_SYMBOLS[card.suit];
  return `<span class="top"><span class="rank">${rank}</span><span class="suit">${symbol}</span></span><span class="big-suit" aria-hidden="true">${symbol}</span>`;
}

function cardElement(card, { zone, index, position, selected = false, hint = false }) {
  const button = document.createElement(zone === 'column' ? 'button' : 'span');
  if (zone === 'column') button.type = 'button';
  button.className = `card${card.suit === 'H' || card.suit === 'D' ? ' red' : ''}${selected ? ' selected' : ''}${hint ? ' hint-source' : ''}`;
  button.dataset.zone = zone;
  button.dataset.index = String(index);
  if (Number.isInteger(position)) button.dataset.position = String(position);
  button.dataset.card = card.id;
  button.setAttribute('aria-label', cardLabel(card));
  if (zone === 'column') button.setAttribute('aria-pressed', String(Boolean(selected)));
  button.innerHTML = cardFace(card);
  return button;
}

function isSelectedSource(source, zone, index, position) {
  if (!source || source.zone !== zone || source.index !== index) return false;
  if (zone === 'column') return source.position === position;
  return true;
}

function targetKeys(targets) {
  return new Set(targets.map((target) => `${target.zone}:${target.index}`));
}

function renderStats() {
  document.getElementById('progress').style.transform = `scaleX(${game.cardsHome / DECK_SIZE})`;
  movesEl.textContent = String(game.moves);
  homeEl.textContent = String(game.cardsHome);
  freeCellsEl.textContent = String(game.emptyCells);
  undoButton.disabled = !game.canUndo || game.won;
  hintButton.disabled = game.won;
}

function renderCells(targets) {
  cellsEl.replaceChildren();
  const label = document.createElement('span');
  label.className = 'slot-group-label';
  label.textContent = 'Free cells';
  cellsEl.append(label);
  for (let index = 0; index < FREE_CELL_COUNT; index += 1) {
    const card = game.cells[index];
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = `slot${card ? ' occupied' : ''}${targets.has(`cell:${index}`) ? ' target' : ''}`;
    slot.dataset.zone = 'cell';
    slot.dataset.index = String(index);
    if (card) {
      slot.dataset.card = card.id;
      slot.setAttribute('aria-label', `Free cell ${index + 1}: ${cardLabel(card)}`);
      slot.append(cardElement(card, {
        zone: 'cell',
        index,
        selected: isSelectedSource(state.selection, 'cell', index),
        hint: Boolean(state.hint && state.hint.source.zone === 'cell' && state.hint.source.index === index),
      }));
    } else {
      slot.setAttribute('aria-label', `Free cell ${index + 1}: empty`);
    }
    cellsEl.append(slot);
  }
}

function renderFoundations(targets) {
  foundationsEl.replaceChildren();
  const label = document.createElement('span');
  label.className = 'slot-group-label';
  label.textContent = 'Foundations';
  foundationsEl.append(label);
  for (let index = 0; index < FOUNDATION_COUNT; index += 1) {
    const pile = game.foundations[index];
    const top = pile.length ? pile[pile.length - 1] : null;
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = `slot${top ? ' occupied' : ''}${targets.has(`foundation:${index}`) ? ' target' : ''}`;
    slot.dataset.zone = 'foundation';
    slot.dataset.index = String(index);
    const suitName = FOUNDATION_SUITS[index];
    if (top) {
      slot.dataset.card = top.id;
      slot.setAttribute('aria-label', `Foundation ${index + 1}: ${cardLabel(top)}`);
      slot.append(cardElement(top, {
        zone: 'foundation',
        index,
        position: pile.length - 1,
        hint: Boolean(state.hint && state.hint.target.zone === 'foundation' && state.hint.target.index === index),
      }));
    } else {
      slot.textContent = SUIT_SYMBOLS[suitName];
      slot.setAttribute('aria-label', `Foundation ${index + 1}: empty, ${suitName}`);
    }
    foundationsEl.append(slot);
  }
}

function renderTableau(targets) {
  tableauEl.replaceChildren();
  for (let index = 0; index < COLUMN_COUNT; index += 1) {
    const column = game.columns[index];
    const wrapper = document.createElement('div');
    wrapper.className = `fc-col${targets.has(`column:${index}`) ? ' target' : ''}`;
    wrapper.dataset.zone = 'column';
    wrapper.dataset.index = String(index);
    wrapper.setAttribute('role', 'group');
    wrapper.setAttribute('aria-label', `Column ${index + 1}, ${column.length} card${column.length === 1 ? '' : 's'}`);
    if (!column.length) {
      const empty = document.createElement('div');
      empty.className = 'fc-empty';
      wrapper.append(empty);
    }
    column.forEach((card, position) => {
      const selected = state.selection
        && state.selection.zone === 'column'
        && state.selection.index === index
        && position >= state.selection.position;
      const hinted = Boolean(
        state.hint
          && state.hint.source.zone === 'column'
          && state.hint.source.index === index
          && position >= state.hint.source.position,
      );
      wrapper.append(cardElement(card, { zone: 'column', index, position, selected, hint: hinted }));
    });
    tableauEl.append(wrapper);
  }
}

function render() {
  // Finish any previous flight before replacing its destination.
  document.querySelectorAll('.flight').forEach(el => el.remove());
  const targets = state.selection ? targetKeys(game.targetsFor(state.selection)) : targetKeys(state.hint ? [state.hint.target] : []);
  renderStats();
  renderCells(targets);
  renderFoundations(targets);
  renderTableau(targets);
  fitTable();
  winOverlay.hidden = !game.won;
  if (game.won) {
    winText.textContent = `All ${DECK_SIZE} cards are home in ${game.moves} moves.`;
    if (!state.resultSent) {
      state.resultSent = true;
      emitRound('win');
      if (!reduced.matches) winOverlay.querySelector('.overlay-card').animate([
        { transform: 'translateY(18px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }
      ], { duration: 360, easing: 'ease-out' });
    }
  }
}

// Clicking a buried card selects the first movable run at or below it, so a
// click never dead-ends on a stack that cannot travel as a group.
function sourceFromHit(hit) {
  if (hit.zone === 'column') {
    const column = game.columns[hit.index];
    if (!column || !column.length) return null;
    const start = Number.isInteger(hit.position) ? hit.position : column.length - 1;
    for (let position = start; position < column.length; position += 1) {
      const source = { zone: 'column', index: hit.index, position };
      if (game.runFrom(source).length) return source;
    }
    return null;
  }
  if (hit.zone === 'cell') {
    return game.cells[hit.index] ? { zone: 'cell', index: hit.index } : null;
  }
  return null;
}

function sameTarget(target, hit) {
  return Boolean(target) && target.zone === hit.zone && target.index === hit.index;
}

function moveLabel(run) {
  return run.length === 1 ? cardShort(run[0]) : `${run.length} cards`;
}

function describeSelection(source) {
  const run = game.runFrom(source);
  if (run.length === 1) return `Selected ${cardShort(run[0])}.`;
  return `Selected ${run.length} cards from ${cardShort(run[0])}.`;
}

const sound = document.getElementById('sound');
let audio;
function playNote(hz, delay = 0, duration = .13) {
  if (!audio || sound.ariaPressed !== 'true') return;
  const start = audio.currentTime + delay;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.frequency.value = hz;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(.045, start + .006);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  tone.connect(gain).connect(audio.destination);
  tone.start(start);
  tone.stop(start + duration);
}
sound.hidden = !window.AudioContext;
sound.onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  sound.ariaPressed = String(sound.ariaPressed !== 'true');
  playNote(523);
};

function afterMove(message, before = positions()) {
  const gained = game.cardsHome - Number(homeEl.textContent);
  if (game.won) [523,659,784,1047].forEach((hz,i) => playNote(hz, i * .105, .35));
  else if (gained) {
    playNote(659);
    playNote(880, .07, .23);
  } else playNote(196, 0, .075);
  if (gained) message += ` +${gained} home`;
  state.selection = null;
  state.hint = null;
  writeSave();
  if (game.won) {
    say(`You win! All ${DECK_SIZE} cards are home in ${game.moves} moves.`);
  } else {
    say(message);
  }
  render();
  fly(before);
}

function onZoneClick(hit) {
  if (!state.started || game.won || drag?.stack) return;
  if (!state.selection) {
    // A hint is a ready-made move: clicking its destination performs it.
    if (state.hint && sameTarget(state.hint.target, hit)) {
      const run = game.runFrom(state.hint.source);
      if (run.length && game.move(state.hint.source, state.hint.target)) {
        afterMove(`Moved ${moveLabel(run)}.`);
        return;
      }
    }
    const source = sourceFromHit(hit);
    if (!source) return;
    state.selection = source;
    state.hint = null;
    say(`${describeSelection(source)} Choose a destination.`);
    render();
    return;
  }

  const selection = state.selection;
  if (
    hit.zone === selection.zone
    && hit.index === selection.index
    && (selection.zone !== 'column' || hit.position === selection.position)
  ) {
    state.selection = null;
    say('Selection cleared.');
    render();
    return;
  }

  const target = { zone: hit.zone, index: hit.index };
  if (game.canMove(selection, target)) {
    const run = game.runFrom(selection);
    if (game.move(selection, target)) {
      afterMove(`Moved ${moveLabel(run)}.`);
      return;
    }
  }

  const source = sourceFromHit(hit);
  if (source && game.runFrom(source).length) {
    state.selection = source;
    state.hint = null;
    say(`${describeSelection(source)} Choose a destination.`);
    render();
    return;
  }
  say('That move is not allowed.');
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let drag;
let lastTap;
let suppressClick = false;

function fitTable() {
  if (!state.started) return;
  const first = tableauEl.querySelector('.card');
  if (!first) return;
  const room = innerHeight - tableauEl.getBoundingClientRect().top - first.offsetHeight - (innerHeight <= 460 ? 34 : 54);
  const depth = Math.max(1, ...game.columns.map(column => column.length - 1));
  const step = Math.max(14, Math.min(38, Math.floor(room / depth), first.offsetHeight * .74));
  app.style.setProperty('--step', step + 'px');
}

// Snapshot the visible faces before rebuilding the layout, including auto-home moves.
function positions() {
  const map = new Map();
  if (!reduced.matches) {
    for (const card of app.querySelectorAll('.card:not(.flight)')) map.set(card.dataset.card, card.getBoundingClientRect());
    for (const card of document.querySelectorAll('.drag-stack .card')) map.set(card.dataset.card, card.getBoundingClientRect());
  }
  return map;
}

function fly(before) {
  let delay = 0;
  for (const card of app.querySelectorAll('.card')) {
    const from = before.get(card.dataset.card);
    if (!from) continue;
    const to = card.getBoundingClientRect();
    const x = from.left - to.left, y = from.top - to.top;
    if (Math.abs(x) + Math.abs(y) < 3) continue;
    const home = card.dataset.zone === 'foundation';
    // Animate a copy. Fast taps always hit the final card, even during Undo.
    const copy = card.cloneNode(true);
    copy.classList.add('flight');
    copy.tabIndex = -1;
    copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, { top: to.top + 'px', left: to.left + 'px', width: to.width + 'px', height: to.height + 'px' });
    card.style.opacity = '0';
    app.append(copy);
    const animation = copy.animate([
      { transform: `translate(${x}px,${y}px) scale(${from.width / to.width})`, transformOrigin: 'top left', zIndex: 4 },
      { transform: 'none', transformOrigin: 'top left', zIndex: 4 },
    ], { duration: home ? 290 : 190, delay: home ? (delay += 45) : 0, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' });
    animation.onfinish = animation.oncancel = () => {
      card.style.opacity = '';
      copy.remove();
    };
  }
}

function hitOf(element) {
  const { zone, index, position } = element.dataset;
  return { zone, index: Number(index), position: position === undefined ? undefined : Number(position) };
}

function stopDrag() {
  if (!drag) return;
  drag.stack?.remove();
  app.classList.remove('dragging');
  app.querySelector('.over')?.classList.remove('over');
  if (app.hasPointerCapture(drag.id)) app.releasePointerCapture(drag.id);
  drag = null;
}

app.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  const face = event.target.closest('.card');
  if (!face || game.won || drag) return;
  const source = sourceFromHit(hitOf(face));
  if (!source || (source.zone === 'column' && source.position !== Number(face.dataset.position))) return;
  drag = { source, id: event.pointerId, x: event.clientX, y: event.clientY };
});

function dropZone(event) {
  return document.elementFromPoint(event.clientX, event.clientY)?.closest('.slot, .fc-col');
}

window.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  const { source } = drag;
  if (!drag.stack) {
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    suppressClick = true;
    lastTap = null;
    app.setPointerCapture(drag.id);
    state.selection = source;
    state.hint = null;
    render();
    const stack = document.createElement('div');
    stack.className = 'drag-stack';
    stack.setAttribute('aria-hidden', 'true');
    const cards = [...app.querySelectorAll('.card.selected')];
    const rect = cards[0].getBoundingClientRect();
    drag.dx = Math.min(rect.width, Math.max(0, drag.x - rect.left));
    drag.dy = Math.min(rect.height, Math.max(0, drag.y - rect.top));
    for (const face of cards) {
      const copy = face.cloneNode(true);
      copy.tabIndex = -1;
      copy.style.top = (face.getBoundingClientRect().top - rect.top) + 'px';
      stack.append(copy);
    }
    app.classList.add('dragging');
    document.body.append(stack);
    drag.stack = stack;
    say('Drop on a mint outline.');
  }
  drag.stack.style.left = (event.clientX - drag.dx) + 'px';
  drag.stack.style.top = (event.clientY - drag.dy) + 'px';
  const zone = dropZone(event);
  app.querySelector('.over')?.classList.remove('over');
  if (zone?.classList.contains('target')) zone.classList.add('over');
});

window.addEventListener('pointerup', event => {
  if (!drag || drag.id !== event.pointerId) return;
  if (!drag.stack) return stopDrag();
  const zone = dropZone(event);
  const source = drag.source;
  const run = game.runFrom(source);
  const before = positions();
  stopDrag();
  if (zone && game.move(source, hitOf(zone))) {
    afterMove(`Moved ${moveLabel(run)}.`, before);
  } else {
    render();
    fly(before);
    say('Choose a mint outline or tap the card to cancel.');
  }
});

function cancelDrag() {
  stopDrag();
  lastTap = null;
}
window.addEventListener('pointercancel', cancelDrag);
window.addEventListener('blur', cancelDrag);
window.addEventListener('resize', () => { cancelDrag(); fitTable(); });

app.addEventListener('click', event => {
  if (suppressClick && event.detail) return;
  const element = event.target.closest('[data-zone]');
  if (!element || !app.contains(element)) return;
  const hit = hitOf(element);
  const now = performance.now();
  const source = sourceFromHit(hit);
  if (event.detail && lastTap && now - lastTap.time < 340 && element.dataset.card === lastTap.card &&
      source && sameTarget(state.selection, source) && game.runFrom(source).length === 1 &&
      (source.zone === 'cell' || source.position === hit.position)) {
    lastTap = null;
    const options = game.targetsFor(source);
    const target = options.find(t => t.zone === 'foundation') ??
      (source.zone === 'column' && options.find(t => t.zone === 'cell'));
    if (target && game.move(source, target)) {
      afterMove(target.zone === 'cell' ? 'Parked in a free cell.' : 'Sent home.');
      return;
    }
  }
  onZoneClick(hit);
  lastTap = event.detail && element.dataset.card && state.selection ? { card: element.dataset.card, time: now } : null;
});

function showGame() {
  state.started = true;
  state.resultSent = false;
  state.selection = null;
  state.hint = null;
  emitRound('start');
  startScreen.hidden = true;
  gameScreen.hidden = false;
  render();
}

function startNewGame() {
  game.newDeal();
  clearSave();
  showGame();
  say('Drag or tap to move. Double-tap to send home or park.');
  if (!reduced.matches) {
    for (const column of tableauEl.children) {
      column.animate([{ transform: 'translateY(-24px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 230, delay: Number(column.dataset.index) * 26, fill: 'backwards', easing: 'ease-out' });
    }
  }
}

function continueSavedGame() {
  const saved = readSave();
  if (!saved) {
    startNewGame();
    return;
  }
  try {
    game.restore(saved);
  } catch {
    startNewGame();
    return;
  }
  showGame();
  say(`Saved game restored with ${game.moves} moves.`);
}

startButton.addEventListener('click', startNewGame);
const restart = document.getElementById('restart');
newGameButton.addEventListener('click', () => {
  if (drag?.stack) return;
  if (!game.moves) return startNewGame();
  restart.returnValue = 'cancel';
  restart.showModal();
});
restart.addEventListener('close', () => {
  if (restart.returnValue === 'deal') startNewGame();
});
document.addEventListener('tappzo:launch', () => {
  if (!state.started) continueSavedGame();
});
playAgainButton.addEventListener('click', startNewGame);
continueButton.addEventListener('click', continueSavedGame);

undoButton.addEventListener('click', () => {
  if (!state.started || game.won || drag?.stack) return;
  const before = positions();
  if (game.undo()) {
    state.selection = null;
    state.hint = null;
    writeSave();
    playNote(147, 0, .075);
    say('Move undone.');
    render();
    fly(before);
  }
});

hintButton.addEventListener('click', () => {
  if (!state.started || game.won || drag?.stack) return;
  const hint = game.hint();
  state.selection = null;
  if (!hint) {
    state.hint = null;
    say('No obvious move. Try Undo or free a cell.');
    render();
    return;
  }
  state.hint = hint;
  const run = game.runFrom(hint.source);
  const label = run.length === 1 ? cardShort(run[0]) : `${run.length} cards from ${cardShort(run[0])}`;
  const where = hint.target.zone === 'foundation'
    ? 'a foundation'
    : hint.target.zone === 'cell'
      ? 'a free cell'
      : `column ${hint.target.index + 1}`;
  say(`Hint: move ${label} to ${where}.`);
  render();
});

document.addEventListener('keydown', (event) => {
  if (!state.started || restart.open) return;
  if (drag) {
    if (event.key === 'Escape') cancelDrag();
    else return;
  }
  if (event.key === 'Escape' && state.selection) {
    state.selection = null;
    say('Selection cleared.');
    render();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    undoButton.click();
  }
});

const saved = readSave();
if (saved) {
  continueButton.hidden = false;
  continueButton.textContent = `Continue saved game (${saved.moves ?? 0} moves)`;
}
