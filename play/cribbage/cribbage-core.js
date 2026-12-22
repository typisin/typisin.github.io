// Cribbage core rules — no DOM. Used by /play/cribbage/ and Node tests.
// Two-player rules with the computer; the guide covers 2/3/4-player variants.

export const SUITS = ['C', 'D', 'S', 'H'];
export const SUIT_NAMES = { C: 'Clubs', D: 'Diamonds', S: 'Spades', H: 'Hearts' };
export const RANK_NAMES = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const PLAYER_NAMES = ['You', 'Computer'];

export function cardId(card) {
  return card.suit + card.rank;
}

export function rankName(rank) {
  return RANK_NAMES[rank] ?? String(rank);
}

export function cardLabel(card) {
  return `${rankName(card.rank)} of ${SUIT_NAMES[card.suit]}`;
}

export function cardValue(card) {
  if (card.rank >= 10) return 10;
  return card.rank;
}

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank += 1) deck.push({ suit, rank });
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

export function sortHand(hand) {
  return hand.slice().sort((a, b) => {
    const suitOrder = SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
    if (suitOrder !== 0) return suitOrder;
    return b.rank - a.rank;
  });
}

/**
 * Score a 4-card hand or crib with the starter card.
 * Returns { fifteens, pairs, runs, flush, nobs, total }.
 */
export function scoreCards(cards, starter, isCrib = false) {
  if (cards.length !== 4) throw new Error('Cribbage hands and cribs have 4 cards');
  const all = [...cards, starter];
  const values = all.map(cardValue);
  const ranks = all.map((card) => card.rank);

  let fifteens = 0;
  for (let mask = 1; mask < (1 << all.length); mask += 1) {
    let sum = 0;
    for (let i = 0; i < all.length; i += 1) if (mask & (1 << i)) sum += values[i];
    if (sum === 15) fifteens += 2;
  }

  const rankCounts = new Map();
  for (const rank of ranks) rankCounts.set(rank, (rankCounts.get(rank) || 0) + 1);
  let pairs = 0;
  for (const count of rankCounts.values()) pairs += count * (count - 1);

  const uniqueRanks = [...rankCounts.keys()].sort((a, b) => a - b);
  let runs = 0;
  let groupStart = 0;
  for (let i = 0; i < uniqueRanks.length; i += 1) {
    if (i > 0 && uniqueRanks[i] !== uniqueRanks[i - 1] + 1) groupStart = i;
    const group = uniqueRanks.slice(groupStart, i + 1);
    if (group.length >= 3) {
      let multiplier = 1;
      for (const rank of group) multiplier *= rankCounts.get(rank);
      runs = Math.max(runs, group.length * multiplier);
    }
  }

  let flush = 0;
  const suit = cards[0].suit;
  if (cards.every((card) => card.suit === suit)) {
    if (isCrib) {
      flush = starter.suit === suit ? 5 : 0;
    } else {
      flush = starter.suit === suit ? 5 : 4;
    }
  }

  let nobs = 0;
  if (!isCrib) {
    if (cards.some((card) => card.rank === 11 && card.suit === starter.suit)) nobs = 1;
  }

  return { fifteens, pairs, runs, flush, nobs, total: fifteens + pairs + runs + flush + nobs };
}

export function scoreHand(hand, starter) {
  return scoreCards(hand, starter, false);
}

export function scoreCrib(crib, starter) {
  return scoreCards(crib, starter, true);
}

/**
 * Points earned by the player who just played the last card of a pegging pile.
 * Does not include the "go" / last-card point.
 */
export function peggingPoints(pile) {
  const count = pile.reduce((total, card) => total + cardValue(card), 0);
  const last = pile[pile.length - 1];
  let fifteen = 0;
  let thirtyOne = 0;
  let pairs = 0;
  let runs = 0;
  if (count === 15) fifteen = 2;
  if (count === 31) thirtyOne = 2;

  let same = 0;
  for (let i = pile.length - 1; i >= 0; i -= 1) {
    if (pile[i].rank !== last.rank) break;
    same += 1;
  }
  if (same === 2) pairs = 2;
  else if (same === 3) pairs = 6;
  else if (same === 4) pairs = 12;

  for (let length = pile.length; length >= 3; length -= 1) {
    const suffix = pile.slice(-length).map((card) => card.rank);
    if (new Set(suffix).size !== length) continue;
    const sorted = suffix.slice().sort((a, b) => a - b);
    if (sorted[length - 1] - sorted[0] === length - 1) {
      runs = length;
      break;
    }
  }

  return { fifteen, thirtyOne, pairs, runs, total: fifteen + thirtyOne + pairs + runs };
}

export class CribbageGame {
  constructor(options = {}) {
    this.rng = options.rng ?? Math.random;
    this.scores = [0, 0];
    this.dealer = 0;
    this.handNumber = 0;
    this.phase = 'idle';
    this.hands = [[], []];
    this.keptHands = [[], []];
    this.crib = [];
    this.starter = null;
    this.humanDiscardCards = [];
    this.aiDiscardCards = [];
    this.turn = null;
    this.count = 0;
    this.pile = [];
    this.passed = null;
    this.lastPlayer = null;
    this.lastPegging = null;
    this.lastGo = null;
    this.showResults = [];
    this.winner = null;
    this.winners = [];
    this.log = [];
    this.startHand();
  }

  startHand() {
    const deck = shuffle(createDeck(), this.rng);
    this.hands = [sortHand(deck.slice(0, 6)), sortHand(deck.slice(6, 12))];
    this.stock = deck.slice(12);
    this.keptHands = [[], []];
    this.crib = [];
    this.starter = null;
    this.humanDiscardCards = [];
    this.aiDiscardCards = [];
    this.turn = null;
    this.count = 0;
    this.pile = [];
    this.passed = null;
    this.lastPlayer = null;
    this.lastPegging = null;
    this.lastGo = null;
    this.showResults = [];
    this.winner = null;
    this.winners = [];
    this.phase = 'discard';
    this.log = [`Hand ${this.handNumber + 1}. ${this.dealer === 0 ? 'Your crib' : 'Computer\'s crib'}.`];
  }

  aiDiscardChoice(hand) {
    const scored = hand.map((card) => {
      let score = 0;
      for (const other of hand) {
        if (other === card) continue;
        if (other.rank === card.rank) score += 3;
        if (Math.abs(other.rank - card.rank) <= 2) score += 1;
        if (cardValue(other) + cardValue(card) === 15) score += 2;
        if (cardValue(card) === 5) score += 1;
      }
      return { card, score };
    });
    scored.sort((a, b) => a.score - b.score || cardValue(a.card) - cardValue(b.card) || a.card.rank - b.card.rank);
    return scored.slice(0, 2).map((item) => item.card);
  }

  chooseDiscard(player) {
    return this.aiDiscardChoice(this.hands[player]);
  }

  humanDiscard(cards) {
    if (this.phase !== 'discard') throw new Error('Not in the discard phase');
    if (!Array.isArray(cards) || cards.length !== 2) throw new Error('Discard exactly 2 cards');
    const ids = cards.map(cardId);
    if (new Set(ids).size !== 2) throw new Error('Discarded cards must be different');
    const handIds = new Set(this.hands[0].map(cardId));
    if (!ids.every((id) => handIds.has(id))) throw new Error('Card not in your hand');
    this.humanDiscardCards = cards.map((card) => ({ suit: card.suit, rank: card.rank }));
    this.hands[0] = sortHand(this.hands[0].filter((card) => !ids.includes(cardId(card))));
    this.keptHands[0] = this.hands[0].slice();
    this.crib.push(...this.humanDiscardCards);
    this.log.push('You discarded 2 cards to the crib.');

    const aiCards = this.aiDiscardChoice(this.hands[1]);
    this.aiDiscardCards = aiCards.map((card) => ({ suit: card.suit, rank: card.rank }));
    const aiIds = new Set(aiCards.map(cardId));
    this.hands[1] = sortHand(this.hands[1].filter((card) => !aiIds.has(cardId(card))));
    this.keptHands[1] = this.hands[1].slice();
    this.crib.push(...this.aiDiscardCards);
    this.log.push('Computer discarded 2 cards to the crib.');
    this.finishDiscard();
  }

  finishDiscard() {
    this.starter = this.stock.pop();
    this.log.push(`Starter: ${cardLabel(this.starter)}.`);
    if (this.starter.rank === 11) {
      this.scores[this.dealer] += 2;
      this.log.push(`His heels: 2 points to ${PLAYER_NAMES[this.dealer]}.`);
      if (this.scores[this.dealer] >= 121) {
        this.finishGame(this.dealer);
        return;
      }
    }
    this.phase = 'pegging';
    this.turn = 1 - this.dealer;
    this.count = 0;
    this.pile = [];
    this.passed = null;
    this.lastPlayer = null;
    this.lastPegging = null;
    this.lastGo = null;
  }

  legalCards(player) {
    if (this.phase !== 'pegging') return [];
    const room = 31 - this.count;
    return this.hands[player].filter((card) => cardValue(card) <= room);
  }

  legalPlays(player) {
    if (this.phase !== 'pegging' || this.turn !== player) return [];
    return this.legalCards(player);
  }

  choosePlay(player) {
    const legal = this.legalCards(player);
    if (legal.length === 0) return null;
    const scored = legal.map((card) => {
      const points = peggingPoints([...this.pile, card]).total;
      return { card, points, value: cardValue(card) };
    });
    scored.sort((a, b) => b.points - a.points || a.value - b.value || a.card.rank - b.card.rank);
    return scored[0].card;
  }

  playCard(player, card) {
    if (this.phase !== 'pegging') throw new Error('Not in the pegging phase');
    if (this.turn !== player) throw new Error('Not that player\'s turn');
    const legal = this.legalCards(player);
    if (!legal.some((item) => cardId(item) === cardId(card))) throw new Error('Illegal play');
    const index = this.hands[player].findIndex((item) => cardId(item) === cardId(card));
    const [played] = this.hands[player].splice(index, 1);
    this.pile.push(played);
    this.count += cardValue(played);
    const points = peggingPoints(this.pile);
    this.scores[player] += points.total;
    this.lastPlayer = player;
    this.lastPegging = { player, card: played, points, count: this.count };
    const parts = [];
    if (points.fifteen) parts.push(`${points.fifteen} for fifteen`);
    if (points.thirtyOne) parts.push(`${points.thirtyOne} for thirty-one`);
    if (points.pairs) parts.push(`${points.pairs} for pair`);
    if (points.runs) parts.push(`${points.runs} for run`);
    this.log.push(`${PLAYER_NAMES[player]} played ${cardLabel(played)} (count ${this.count})${parts.length ? `: ${parts.join(', ')}` : ': no points'}.`);
    if (this.scores[player] >= 121) {
      this.finishGame(player);
      return;
    }
    this.afterPlay(player);
  }

  afterPlay(player) {
    const other = 1 - player;
    if (this.count === 31) {
      this.endSequence(player, 0);
      return;
    }
    const currentHas = this.legalCards(player).length > 0;
    const otherHas = this.legalCards(other).length > 0;
    if (this.passed === other) {
      if (currentHas) this.turn = player;
      else this.endSequence(player, 1);
      return;
    }
    if (this.passed === player) {
      this.endSequence(player, 1);
      return;
    }
    if (otherHas) {
      if (!currentHas) {
        this.passed = player;
        this.lastGo = { player };
        this.log.push(`${PLAYER_NAMES[player]} said go.`);
      }
      this.turn = other;
      return;
    }
    if (currentHas) {
      this.passed = other;
      this.lastGo = { player: other };
      this.log.push(`${PLAYER_NAMES[other]} said go.`);
      this.turn = player;
      return;
    }
    this.endSequence(player, 1);
  }

  endSequence(lastPlayer, goPoint) {
    if (goPoint > 0) {
      this.scores[lastPlayer] += goPoint;
      this.log.push(`${PLAYER_NAMES[lastPlayer]} scored ${goPoint} for the last card.`);
      if (this.scores[lastPlayer] >= 121) {
        this.finishGame(lastPlayer);
        return;
      }
    }
    this.count = 0;
    this.pile = [];
    this.passed = null;
    this.lastGo = null;
    const nonLast = 1 - lastPlayer;
    if (this.hands[nonLast].length > 0) {
      this.turn = nonLast;
      this.phase = 'pegging';
    } else if (this.hands[lastPlayer].length > 0) {
      this.turn = lastPlayer;
      this.phase = 'pegging';
    } else {
      this.finishPegging();
    }
  }

  finishPegging() {
    this.phase = 'show';
    this.scoreShow();
  }

  scoreShow() {
    const nonDealer = 1 - this.dealer;
    const results = [];
    const addScore = (owner, type, cards, isCrib) => {
      const breakdown = isCrib ? scoreCrib(cards, this.starter) : scoreHand(cards, this.starter);
      const before = this.scores[owner];
      this.scores[owner] += breakdown.total;
      const after = this.scores[owner];
      results.push({ owner, type, cards: cards.map((card) => ({ ...card })), breakdown, before, after });
      this.log.push(`${PLAYER_NAMES[owner]} ${type === 'crib' ? 'crib' : 'hand'}: ${breakdown.total} points.`);
      return after >= 121;
    };

    if (addScore(nonDealer, 'hand', this.keptHands[nonDealer], false)) {
      this.showResults = results;
      this.finishGame(nonDealer);
      return;
    }
    if (addScore(this.dealer, 'hand', this.keptHands[this.dealer], false)) {
      this.showResults = results;
      this.finishGame(this.dealer);
      return;
    }
    if (addScore(this.dealer, 'crib', this.crib, true)) {
      this.showResults = results;
      this.finishGame(this.dealer);
      return;
    }
    this.showResults = results;
    this.phase = 'handOver';
  }

  finishGame(winner) {
    this.phase = 'gameOver';
    this.winner = winner;
    this.winners = [winner];
    this.log.push(`${PLAYER_NAMES[winner]} wins with ${this.scores[winner]} points.`);
  }

  nextHand() {
    if (this.phase !== 'handOver') return;
    this.handNumber += 1;
    this.dealer = 1 - this.dealer;
    this.startHand();
  }

  newGame() {
    this.scores = [0, 0];
    this.handNumber = 0;
    this.dealer = 0;
    this.startHand();
  }

  autoPlayHand() {
    if (this.phase === 'discard') this.humanDiscard(this.chooseDiscard(0));
    let guard = 0;
    while (this.phase === 'pegging' && guard < 100) {
      const player = this.turn;
      const card = this.choosePlay(player);
      if (!card) throw new Error('No legal play');
      this.playCard(player, card);
      guard += 1;
    }
    if (guard >= 100) throw new Error('Pegging did not finish');
    return this;
  }
}
