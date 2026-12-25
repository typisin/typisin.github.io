// FreeCell 2 Decks core rules — no DOM. Used by /play/freecell-2-decks/ and Node tests.
//
// Variant implemented: two standard decks (104 cards), 10 tableau columns
// (the first four hold 11 cards, the rest 10), 8 free cells and 8 foundations
// (two per suit). Columns build down in alternating colours, foundations build
// up by suit from Ace to King, and an empty column accepts any card or run.

export const SUITS = ['C', 'D', 'S', 'H'];
export const SUIT_NAMES = { C: 'Clubs', D: 'Diamonds', S: 'Spades', H: 'Hearts' };
export const SUIT_SYMBOLS = { C: '♣', D: '♦', S: '♠', H: '♥' };
export const RANK_NAMES = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
export const COLUMN_COUNT = 10;
export const FREE_CELL_COUNT = 8;
export const FOUNDATION_COUNT = 8;
export const FOUNDATION_SUITS = ['C', 'D', 'S', 'H', 'C', 'D', 'S', 'H'];
export const EXTRA_CARD_COLUMNS = 4;
export const DECK_SIZE = 104;
export const MAX_HISTORY = 400;

export function isRed(suit) {
  return suit === 'H' || suit === 'D';
}

export function rankName(rank) {
  return RANK_NAMES[rank] ?? String(rank);
}

export function cardLabel(card) {
  return `${rankName(card.rank)} of ${SUIT_NAMES[card.suit]}`;
}

export function cardShort(card) {
  return `${rankName(card.rank)}${SUIT_SYMBOLS[card.suit]}`;
}

export function makeCard(suit, rank, copy = 0) {
  return { id: `${suit}${rank}-${copy}`, suit, rank, copy };
}

export function createDoubleDeck() {
  const deck = [];
  for (let copy = 0; copy < 2; copy += 1) {
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank += 1) deck.push(makeCard(suit, rank, copy));
    }
  }
  return deck;
}

export function shuffle(deck, rng = Math.random) {
  const copy = deck.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Deal round-robin so the first four columns hold 11 cards and the rest 10.
export function dealColumns(deck) {
  const columns = Array.from({ length: COLUMN_COUNT }, () => []);
  let index = 0;
  for (let round = 0; round <= 10; round += 1) {
    for (let column = 0; column < COLUMN_COUNT; column += 1) {
      if (round === 10 && column >= EXTRA_CARD_COLUMNS) continue;
      if (index >= deck.length) break;
      columns[column].push(deck[index]);
      index += 1;
    }
  }
  return columns;
}

// A card may sit on a target that is one rank higher and the opposite colour.
// `target` is null for an empty column, which accepts anything.
export function canStackOn(card, target) {
  if (!target) return true;
  return target.rank === card.rank + 1 && isRed(target.suit) !== isRed(card.suit);
}

// cards[0] is the deepest card of the run, cards[last] the exposed one.
export function isRun(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return false;
  for (let i = 1; i < cards.length; i += 1) {
    if (!canStackOn(cards[i], cards[i - 1])) return false;
  }
  return true;
}

// Standard supermove capacity: (free cells + 1) * 2^(empty columns).
export function maxMovable(emptyCells, emptyColumns) {
  return (emptyCells + 1) * Math.pow(2, Math.max(0, emptyColumns));
}

export function foundationSlotsForSuit(suit) {
  const slots = [];
  for (let i = 0; i < FOUNDATION_COUNT; i += 1) {
    if (FOUNDATION_SUITS[i] === suit) slots.push(i);
  }
  return slots;
}

function topRank(pile) {
  return pile.length ? pile[pile.length - 1].rank : 0;
}

// Conservative autoplay rule: a card may leave for a foundation when it can no
// longer be needed as a tableau base, i.e. every opposite-colour foundation
// slot has reached rank - 1.
export function safeToFoundation(card, foundations) {
  if (card.rank === 1) return true;
  for (let i = 0; i < FOUNDATION_COUNT; i += 1) {
    const suit = FOUNDATION_SUITS[i];
    if (isRed(suit) === isRed(card.suit)) continue;
    if (topRank(foundations[i]) < card.rank - 1) return false;
  }
  return true;
}

function cloneCard(card) {
  return { id: card.id, suit: card.suit, rank: card.rank, copy: card.copy };
}

function isCard(value) {
  return Boolean(
    value
      && typeof value.id === 'string'
      && SUITS.includes(value.suit)
      && Number.isInteger(value.rank)
      && value.rank >= 1
      && value.rank <= 13
      && (value.copy === 0 || value.copy === 1),
  );
}

// A state is valid when it holds the full double deck exactly once.
export function isValidState(state) {
  if (!state || typeof state !== 'object') return false;
  if (!Array.isArray(state.columns) || state.columns.length !== COLUMN_COUNT) return false;
  if (!Array.isArray(state.cells) || state.cells.length !== FREE_CELL_COUNT) return false;
  if (!Array.isArray(state.foundations) || state.foundations.length !== FOUNDATION_COUNT) return false;
  const seen = new Set();
  const note = (card) => {
    if (!isCard(card) || seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  };
  for (const column of state.columns) {
    if (!Array.isArray(column)) return false;
    for (const card of column) if (!note(card)) return false;
  }
  for (const card of state.cells) {
    if (card === null) continue;
    if (!note(card)) return false;
  }
  for (let i = 0; i < FOUNDATION_COUNT; i += 1) {
    const pile = state.foundations[i];
    if (!Array.isArray(pile)) return false;
    for (let rank = 0; rank < pile.length; rank += 1) {
      const card = pile[rank];
      if (!note(card)) return false;
      if (card.suit !== FOUNDATION_SUITS[i] || card.rank !== rank + 1) return false;
    }
  }
  return seen.size === DECK_SIZE;
}

export class FreeCell2Game {
  constructor(options = {}) {
    this.rng = options.rng ?? Math.random;
    this.history = [];
    if (options.state) {
      this.restore(options.state);
    } else {
      this.newDeal(options.deck);
    }
  }

  newDeal(deck) {
    const cards = deck ? deck.map(cloneCard) : shuffle(createDoubleDeck(), this.rng);
    if (!Array.isArray(cards) || cards.length !== DECK_SIZE || new Set(cards.map((card) => card.id)).size !== DECK_SIZE) {
      throw new Error('A deal needs 104 unique cards');
    }
    this.columns = dealColumns(cards);
    this.cells = new Array(FREE_CELL_COUNT).fill(null);
    this.foundations = Array.from({ length: FOUNDATION_COUNT }, () => []);
    this.moves = 0;
    this.won = false;
    this.history = [];
    this.autoFoundation();
    return this;
  }

  get emptyCells() {
    return this.cells.filter((card) => card === null).length;
  }

  get emptyColumns() {
    return this.columns.filter((column) => column.length === 0).length;
  }

  get cardsHome() {
    return this.foundations.reduce((total, pile) => total + pile.length, 0);
  }

  get canUndo() {
    return this.history.length > 0;
  }

  locate(cardId) {
    for (let index = 0; index < this.columns.length; index += 1) {
      const position = this.columns[index].findIndex((card) => card.id === cardId);
      if (position >= 0) return { zone: 'column', index, position };
    }
    for (let index = 0; index < this.cells.length; index += 1) {
      if (this.cells[index] && this.cells[index].id === cardId) return { zone: 'cell', index };
    }
    for (let index = 0; index < this.foundations.length; index += 1) {
      const position = this.foundations[index].findIndex((card) => card.id === cardId);
      if (position >= 0) return { zone: 'foundation', index, position };
    }
    return null;
  }

  // Cards that would travel for a given source, or [] when the source cannot move.
  runFrom(source) {
    if (!source) return [];
    if (source.zone === 'cell') {
      const card = this.cells[source.index];
      return card ? [card] : [];
    }
    if (source.zone === 'column') {
      const column = this.columns[source.index];
      if (!column) return [];
      const start = Number.isInteger(source.position) ? source.position : column.length - 1;
      if (start < 0 || start >= column.length) return [];
      const run = column.slice(start);
      return isRun(run) ? run : [];
    }
    return [];
  }

  foundationSlotFor(card) {
    let empty = -1;
    for (const index of foundationSlotsForSuit(card.suit)) {
      const pile = this.foundations[index];
      if (pile.length === 0) {
        if (card.rank === 1 && empty < 0) empty = index;
        continue;
      }
      if (topRank(pile) === card.rank - 1) return index;
    }
    return empty;
  }

  canMove(source, target) {
    if (!target) return false;
    const run = this.runFrom(source);
    if (run.length === 0) return false;
    const card = run[0];
    if (target.zone === 'cell') {
      if (run.length !== 1) return false;
      if (source.zone === 'cell' && source.index === target.index) return false;
      return this.cells[target.index] === null;
    }
    if (target.zone === 'foundation') {
      if (run.length !== 1) return false;
      if (FOUNDATION_SUITS[target.index] !== card.suit) return false;
      const pile = this.foundations[target.index];
      if (pile.length === 0) return card.rank === 1;
      return topRank(pile) === card.rank - 1;
    }
    if (target.zone === 'column') {
      if (source.zone === 'column' && source.index === target.index) return false;
      const column = this.columns[target.index];
      if (!column) return false;
      const top = column.length ? column[column.length - 1] : null;
      if (!canStackOn(card, top)) return false;
      const usableEmptyColumns = this.emptyColumns - (column.length === 0 ? 1 : 0);
      return run.length <= maxMovable(this.emptyCells, usableEmptyColumns);
    }
    return false;
  }

  // Every legal destination for a source, used for highlighting.
  targetsFor(source) {
    const targets = [];
    for (let index = 0; index < FREE_CELL_COUNT; index += 1) {
      const target = { zone: 'cell', index };
      if (this.canMove(source, target)) targets.push(target);
    }
    for (let index = 0; index < FOUNDATION_COUNT; index += 1) {
      const target = { zone: 'foundation', index };
      if (this.canMove(source, target)) targets.push(target);
    }
    for (let index = 0; index < COLUMN_COUNT; index += 1) {
      const target = { zone: 'column', index };
      if (this.canMove(source, target)) targets.push(target);
    }
    return targets;
  }

  applyMove(source, target) {
    const run = this.runFrom(source);
    if (source.zone === 'cell') {
      this.cells[source.index] = null;
    } else {
      const column = this.columns[source.index];
      const start = Number.isInteger(source.position) ? source.position : column.length - 1;
      column.splice(start);
    }
    if (target.zone === 'cell') this.cells[target.index] = run[0];
    else if (target.zone === 'foundation') this.foundations[target.index].push(run[0]);
    else this.columns[target.index].push(...run);
  }

  // A player move: recorded in history, then safe cards go home automatically.
  move(source, target) {
    if (this.won) return false;
    if (!this.canMove(source, target)) return false;
    this.history.push(this.snapshot());
    if (this.history.length > MAX_HISTORY) this.history.shift();
    this.applyMove(source, target);
    this.moves += 1;
    this.autoFoundation();
    this.won = this.cardsHome === DECK_SIZE;
    return true;
  }

  autoFoundation() {
    let moved = true;
    while (moved) {
      moved = false;
      for (let index = 0; index < this.columns.length; index += 1) {
        const column = this.columns[index];
        if (!column.length) continue;
        const card = column[column.length - 1];
        const slot = this.foundationSlotFor(card);
        if (slot >= 0 && safeToFoundation(card, this.foundations)) {
          this.applyMove({ zone: 'column', index, position: column.length - 1 }, { zone: 'foundation', index: slot });
          moved = true;
        }
      }
      for (let index = 0; index < this.cells.length; index += 1) {
        const card = this.cells[index];
        if (!card) continue;
        const slot = this.foundationSlotFor(card);
        if (slot >= 0 && safeToFoundation(card, this.foundations)) {
          this.applyMove({ zone: 'cell', index }, { zone: 'foundation', index: slot });
          moved = true;
        }
      }
    }
    return moved;
  }

  snapshot() {
    return JSON.stringify({
      columns: this.columns,
      cells: this.cells,
      foundations: this.foundations,
      moves: this.moves,
      won: this.won,
    });
  }

  restore(state) {
    const data = typeof state === 'string' ? JSON.parse(state) : state;
    if (!isValidState(data)) throw new Error('Invalid FreeCell 2 Decks state');
    this.columns = data.columns.map((column) => column.map(cloneCard));
    this.cells = data.cells.map((card) => (card ? cloneCard(card) : null));
    this.foundations = data.foundations.map((pile) => pile.map(cloneCard));
    this.moves = Number.isInteger(data.moves) ? data.moves : 0;
    this.won = this.cardsHome === DECK_SIZE;
    this.history = [];
    return this;
  }

  undo() {
    const previous = this.history.pop();
    if (!previous) return false;
    const data = JSON.parse(previous);
    this.columns = data.columns;
    this.cells = data.cells;
    this.foundations = data.foundations;
    this.moves = data.moves;
    this.won = Boolean(data.won);
    return true;
  }

  // A simple, legal suggestion: foundations first, then a run onto a card,
  // then a single card into a free cell.
  hint() {
    const sources = [];
    for (let index = 0; index < this.columns.length; index += 1) {
      const column = this.columns[index];
      for (let position = 0; position < column.length; position += 1) {
        const source = { zone: 'column', index, position };
        if (this.runFrom(source).length) sources.push(source);
      }
    }
    for (let index = 0; index < this.cells.length; index += 1) {
      if (this.cells[index]) sources.push({ zone: 'cell', index });
    }
    for (const source of sources) {
      for (let index = 0; index < FOUNDATION_COUNT; index += 1) {
        const target = { zone: 'foundation', index };
        if (this.canMove(source, target)) return { source, target };
      }
    }
    for (const source of sources) {
      if (source.zone !== 'column') continue;
      for (let index = 0; index < this.columns.length; index += 1) {
        if (index === source.index || this.columns[index].length === 0) continue;
        const target = { zone: 'column', index };
        if (this.canMove(source, target)) return { source, target };
      }
    }
    for (const source of sources) {
      const run = this.runFrom(source);
      if (run.length !== 1) continue;
      for (let index = 0; index < this.cells.length; index += 1) {
        const target = { zone: 'cell', index };
        if (this.canMove(source, target)) return { source, target };
      }
    }
    return null;
  }

  toJSON() {
    return {
      version: 1,
      columns: this.columns,
      cells: this.cells,
      foundations: this.foundations,
      moves: this.moves,
    };
  }
}
