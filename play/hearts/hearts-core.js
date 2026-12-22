// Hearts core rules — no DOM. Used by /play/hearts/ and Node tests.

export const SUITS = ['C', 'D', 'S', 'H'];
export const SUIT_NAMES = { C: 'Clubs', D: 'Diamonds', S: 'Spades', H: 'Hearts' };
export const RANK_NAMES = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const PLAYER_NAMES = ['You', 'West', 'North', 'East'];
export const PASS_DIRECTIONS = ['left', 'right', 'across', 'hold'];

export function cardId(card) {
  return card.suit + card.rank;
}

export function rankName(rank) {
  return RANK_NAMES[rank] ?? String(rank);
}

export function cardLabel(card) {
  return `${rankName(card.rank)} of ${SUIT_NAMES[card.suit]}`;
}

export function cardPoints(card) {
  if (card.suit === 'H') return 1;
  if (card.suit === 'S' && card.rank === 12) return 13;
  return 0;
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

export function passDirectionForHand(handNumber) {
  return PASS_DIRECTIONS[handNumber % 4];
}

export function passTarget(player, direction) {
  if (direction === 'left') return (player + 1) % 4;
  if (direction === 'right') return (player + 3) % 4;
  if (direction === 'across') return (player + 2) % 4;
  return player;
}

export function trickWinner(trick) {
  if (!trick || trick.length === 0) return null;
  const ledSuit = trick[0].card.suit;
  let winner = null;
  for (const play of trick) {
    if (play.card.suit !== ledSuit) continue;
    if (!winner || play.card.rank > winner.card.rank) winner = play;
  }
  return winner ? { player: winner.player, card: winner.card } : null;
}

export function trickPoints(trick) {
  return (trick || []).reduce((total, play) => total + cardPoints(play.card), 0);
}

export class HeartsGame {
  constructor(options = {}) {
    this.rng = options.rng ?? Math.random;
    this.scores = [0, 0, 0, 0];
    this.handNumber = 0;
    this.phase = 'idle';
    this.hands = [[], [], [], []];
    this.handPoints = [0, 0, 0, 0];
    this.passDirection = 'left';
    this.passedCards = [null, null, null, null];
    this.trick = [];
    this.trickWinner = null;
    this.lastTrick = null;
    this.lastTrickPoints = 0;
    this.lastTrickWinner = null;
    this.trickNumber = 0;
    this.currentPlayer = 0;
    this.heartsBroken = false;
    this.handSummary = null;
    this.winners = [];
    this.moonShooter = null;
    this.startHand();
  }

  startHand() {
    const deck = shuffle(createDeck(), this.rng);
    this.hands = [[], [], [], []];
    for (let i = 0; i < deck.length; i += 1) this.hands[i % 4].push(deck[i]);
    this.hands = this.hands.map(sortHand);
    this.handPoints = [0, 0, 0, 0];
    this.passDirection = passDirectionForHand(this.handNumber);
    this.passedCards = [null, null, null, null];
    this.trick = [];
    this.trickWinner = null;
    this.lastTrick = null;
    this.lastTrickPoints = 0;
    this.lastTrickWinner = null;
    this.trickNumber = 0;
    this.heartsBroken = false;
    this.handSummary = null;
    this.moonShooter = null;
    this.phase = 'passing';
    if (this.passDirection === 'hold') this.completePass();
  }

  passCards(player, cards) {
    if (this.phase !== 'passing') throw new Error('Not in the passing phase');
    if (player < 0 || player > 3) throw new Error('Bad player');
    if (this.passedCards[player]) throw new Error('Player already passed');
    if (!Array.isArray(cards) || cards.length !== 3) throw new Error('Pass exactly 3 cards');
    const handIds = new Set(this.hands[player].map(cardId));
    const ids = cards.map(cardId);
    if (new Set(ids).size !== 3) throw new Error('Passed cards must be different');
    if (!ids.every((id) => handIds.has(id))) throw new Error('Card not in that hand');
    this.passedCards[player] = cards.map((card) => ({ suit: card.suit, rank: card.rank }));
    if (this.passedCards.every(Boolean)) this.completePass();
  }

  completePass() {
    if (this.passDirection !== 'hold' && !this.passedCards.every(Boolean)) {
      throw new Error('Not everyone passed');
    }
    if (this.passDirection !== 'hold') {
      const outgoing = this.passedCards.map((cards) => cards.map((card) => ({ ...card })));
      const incoming = [[], [], [], []];
      for (let player = 0; player < 4; player += 1) {
        const target = passTarget(player, this.passDirection);
        incoming[target].push(...outgoing[player]);
      }
      this.hands = this.hands.map((hand, player) => {
        const sendIds = new Set(outgoing[player].map(cardId));
        return sortHand([...hand.filter((card) => !sendIds.has(cardId(card))), ...incoming[player]]);
      });
    }
    this.passedCards = [null, null, null, null];
    this.trickNumber = 1;
    this.trick = [];
    this.lastTrick = null;
    this.lastTrickPoints = 0;
    this.lastTrickWinner = null;
    this.heartsBroken = false;
    this.phase = 'playing';
    this.currentPlayer = this.twoClubHolder();
  }

  twoClubHolder() {
    return this.hands.findIndex((hand) => hand.some((card) => card.suit === 'C' && card.rank === 2));
  }

  legalPlays(player) {
    if (this.phase !== 'playing') return [];
    if (this.currentPlayer !== player) return [];
    const hand = this.hands[player];
    if (hand.length === 0) return [];
    if (this.trick.length === 0) {
      if (this.trickNumber === 1) {
        return hand.filter((card) => card.suit === 'C' && card.rank === 2);
      }
      if (!this.heartsBroken) {
        const nonHearts = hand.filter((card) => card.suit !== 'H');
        return nonHearts.length > 0 ? nonHearts : hand.slice();
      }
      return hand.slice();
    }
    const ledSuit = this.trick[0].card.suit;
    const follow = hand.filter((card) => card.suit === ledSuit);
    if (follow.length > 0) {
      // First trick: the led suit is clubs, so Q♠/hearts cannot be in the follow set.
      return follow;
    }
    if (this.trickNumber === 1) {
      const safe = hand.filter((card) => card.suit !== 'H' && !(card.suit === 'S' && card.rank === 12));
      return safe.length > 0 ? safe : hand.slice();
    }
    return hand.slice();
  }

  playCard(player, card) {
    if (this.phase !== 'playing') throw new Error('Not in the playing phase');
    if (this.currentPlayer !== player) throw new Error('Not that player\'s turn');
    const legal = this.legalPlays(player);
    if (!legal.some((item) => cardId(item) === cardId(card))) throw new Error('Illegal play');
    const index = this.hands[player].findIndex((item) => cardId(item) === cardId(card));
    const [played] = this.hands[player].splice(index, 1);
    this.trick.push({ player, card: played });
    if (played.suit === 'H') this.heartsBroken = true;
    if (this.trick.length === 4) {
      const winner = trickWinner(this.trick);
      this.trickWinner = winner.player;
      this.lastTrick = this.trick.map((play) => ({ player: play.player, card: { ...play.card } }));
      this.lastTrickPoints = trickPoints(this.trick);
      this.lastTrickWinner = winner.player;
      this.handPoints[winner.player] += this.lastTrickPoints;
      this.phase = 'trickOver';
      this.currentPlayer = winner.player;
      return { completed: true, winner: winner.player, points: this.lastTrickPoints };
    }
    this.currentPlayer = (player + 1) % 4;
    return { completed: false };
  }

  nextTrick() {
    if (this.phase !== 'trickOver') return;
    if (this.trickNumber >= 13) {
      this.finishHand();
      return;
    }
    this.trickNumber += 1;
    this.trick = [];
    this.phase = 'playing';
    this.currentPlayer = this.trickWinner;
    this.trickWinner = null;
  }

  finishHand() {
    const moon = this.handPoints.findIndex((points) => points === 26);
    const added = moon >= 0
      ? this.handPoints.map((_, player) => (player === moon ? 0 : 26))
      : this.handPoints.slice();
    this.moonShooter = moon >= 0 ? moon : null;
    this.scores = this.scores.map((score, player) => score + added[player]);
    this.handSummary = {
      handPoints: this.handPoints.slice(),
      added,
      scores: this.scores.slice(),
      moonShooter: this.moonShooter,
    };
    this.phase = 'handOver';
    this.winners = [];
    if (this.scores.some((score) => score >= 100)) {
      const low = Math.min(...this.scores);
      this.winners = this.scores.map((score, player) => (score === low ? player : -1)).filter((p) => p >= 0);
      this.phase = 'gameOver';
    }
  }

  nextHand() {
    if (this.phase !== 'handOver') return;
    this.handNumber += 1;
    this.startHand();
  }

  newGame() {
    this.scores = [0, 0, 0, 0];
    this.handNumber = 0;
    this.winners = [];
    this.startHand();
  }

  autoPassAI() {
    for (let player = 1; player < 4; player += 1) {
      if (this.phase !== 'passing') return;
      if (!this.passedCards[player]) this.passCards(player, this.choosePass(player));
    }
  }

  autoPassAll() {
    for (let player = 0; player < 4; player += 1) {
      if (this.phase !== 'passing') return;
      if (!this.passedCards[player]) this.passCards(player, this.choosePass(player));
    }
  }

  choosePass(player) {
    const danger = (card) => {
      if (card.suit === 'S' && card.rank === 12) return 1000;
      if (card.suit === 'H') return 100 + card.rank;
      if (card.suit === 'S') return 50 + card.rank;
      return card.rank;
    };
    return this.hands[player].slice().sort((a, b) => danger(b) - danger(a)).slice(0, 3);
  }

  aiChooseCard(player) {
    const legal = this.legalPlays(player);
    if (legal.length === 0) return null;
    if (this.trick.length === 0) {
      if (this.trickNumber === 1) return legal[0];
      const nonHearts = legal.filter((card) => card.suit !== 'H');
      const pool = nonHearts.length > 0 ? nonHearts : legal;
      return pool.slice().sort((a, b) => a.rank - b.rank || SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit))[0];
    }
    const ledSuit = this.trick[0].card.suit;
    const winner = trickWinner(this.trick);
    const currentWinningRank = winner ? winner.card.rank : -1;
    const isVoid = !this.hands[player].some((card) => card.suit === ledSuit);
    const canWin = (card) => card.suit === ledSuit && card.rank > currentWinningRank;
    const winnerIsMe = winner ? winner.player === player : false;
    if (winnerIsMe) {
      return legal.slice().sort((a, b) => cardPoints(a) - cardPoints(b) || a.rank - b.rank)[0];
    }
    const nonWinning = legal.filter((card) => !canWin(card) || isVoid);
    if (nonWinning.length > 0) {
      return nonWinning.slice().sort((a, b) => cardPoints(b) - cardPoints(a) || b.rank - a.rank)[0];
    }
    return legal.slice().sort((a, b) => cardPoints(a) - cardPoints(b) || a.rank - b.rank)[0];
  }
}

export function playAutoHand(game) {
  if (game.phase === 'passing') game.autoPassAll();
  let guard = 0;
  while (game.phase === 'playing' && guard < 100) {
    const player = game.currentPlayer;
    const card = game.aiChooseCard(player);
    if (!card) throw new Error('No legal card');
    game.playCard(player, card);
    guard += 1;
  }
  if (game.phase === 'trickOver') game.nextTrick();
  return game;
}

export function playAutoHandToEnd(game) {
  if (game.phase === 'passing') game.autoPassAll();
  let guard = 0;
  while (game.phase !== 'handOver' && game.phase !== 'gameOver' && guard < 500) {
    if (game.phase === 'playing') {
      const card = game.aiChooseCard(game.currentPlayer);
      if (!card) throw new Error('No legal card');
      game.playCard(game.currentPlayer, card);
    } else if (game.phase === 'trickOver') {
      game.nextTrick();
    } else {
      throw new Error(`Unexpected phase ${game.phase}`);
    }
    guard += 1;
  }
  if (guard >= 500) throw new Error('Hand did not finish');
  return game;
}
