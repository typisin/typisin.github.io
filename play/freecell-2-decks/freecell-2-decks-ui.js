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
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `card${card.suit === 'H' || card.suit === 'D' ? ' red' : ''}${selected ? ' selected' : ''}${hint ? ' hint-source' : ''}`;
  button.dataset.zone = zone;
  button.dataset.index = String(index);
  if (Number.isInteger(position)) button.dataset.position = String(position);
  button.dataset.card = card.id;
  button.setAttribute('aria-label', cardLabel(card));
  button.setAttribute('aria-pressed', String(Boolean(selected)));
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
  const targets = state.selection ? targetKeys(game.targetsFor(state.selection)) : new Set();
  renderStats();
  renderCells(targets);
  renderFoundations(targets);
  renderTableau(targets);
  winOverlay.hidden = !game.won;
  if (game.won) {
    winText.textContent = `All ${DECK_SIZE} cards are home in ${game.moves} moves.`;
    if (!state.resultSent) {
      state.resultSent = true;
      emitRound('win');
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

function afterMove(message) {
  state.selection = null;
  state.hint = null;
  writeSave();
  if (game.won) {
    say(`You win! All ${DECK_SIZE} cards are home in ${game.moves} moves.`);
  } else {
    say(message);
  }
  render();
}

function onZoneClick(hit) {
  if (!state.started || game.won) return;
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

app.addEventListener('click', (event) => {
  const element = event.target.closest('[data-zone]');
  if (!element || !app.contains(element)) return;
  const hit = {
    zone: element.dataset.zone,
    index: Number(element.dataset.index),
    position: element.dataset.position === undefined ? undefined : Number(element.dataset.position),
  };
  if (!Number.isInteger(hit.index)) return;
  onZoneClick(hit);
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
  say('New deal. Select a card, then choose where it goes.');
  render();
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
  render();
}

startButton.addEventListener('click', startNewGame);
newGameButton.addEventListener('click', startNewGame);
playAgainButton.addEventListener('click', startNewGame);
continueButton.addEventListener('click', continueSavedGame);

undoButton.addEventListener('click', () => {
  if (!state.started || game.won) return;
  if (game.undo()) {
    state.selection = null;
    state.hint = null;
    writeSave();
    say('Move undone.');
    render();
  }
});

hintButton.addEventListener('click', () => {
  if (!state.started || game.won) return;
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
  if (!state.started) return;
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
