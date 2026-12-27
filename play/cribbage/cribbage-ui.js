import {
  CribbageGame,
  PLAYER_NAMES,
  cardId,
  cardLabel,
  cardValue,
  rankName,
} from './cribbage-core.js';

const SUIT_SYMBOL = { C: '♣', D: '♦', S: '♠', H: '♥' };

const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const startButton = document.getElementById('start-button');
const newGameButton = document.getElementById('new-game');
const scoreboardEl = document.getElementById('scoreboard');
const messageEl = document.getElementById('message');
const opponentCountEl = document.getElementById('opponent-count');
const opponentBacksEl = document.getElementById('opponent-backs');
const cribLabelEl = document.getElementById('crib-label');
const cribCardsEl = document.getElementById('crib-cards');
const starterEl = document.getElementById('starter-card');
const pegPanel = document.getElementById('peg-panel');
const pegCountEl = document.getElementById('peg-count');
const pegBarFill = document.getElementById('peg-bar-fill');
const pegPileEl = document.getElementById('peg-pile');
const pegLogEl = document.getElementById('peg-log');
const discardControls = document.getElementById('discard-controls');
const discardLabel = document.getElementById('discard-label');
const discardButton = document.getElementById('discard-button');
const handLabelRow = document.getElementById('hand-label-row');
const handCountEl = document.getElementById('hand-count');
const handEl = document.getElementById('hand');
const showPanel = document.getElementById('show-panel');
const actionsEl = document.getElementById('actions');

const game = new CribbageGame();
window.__cribbageGame = game;

let started = false;
let selected = new Set();
const timers = new Set();
let aiPending = false;
let resultSent = false;

function later(fn, ms) {
  const id = setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
}

function clearTimers() {
  for (const id of timers) clearTimeout(id);
  timers.clear();
  aiPending = false;
}

function cardFace(card) {
  const rank = rankName(card.rank);
  const sym = SUIT_SYMBOL[card.suit];
  return `<span class="top"><span class="rank">${rank}</span><span class="suit">${sym}</span></span><span class="big-suit" aria-hidden="true">${sym}</span><span class="bottom"><span class="rank">${rank}</span><span class="suit">${sym}</span></span>`;
}

function cardButton(card, { selected: isSelected, dim, playable }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `card${card.suit === 'H' || card.suit === 'D' ? ' red' : ''}${isSelected ? ' selected' : ''}${dim ? ' dim' : ''}${playable ? ' playable' : ''}`;
  button.dataset.card = cardId(card);
  button.setAttribute('aria-label', cardLabel(card));
  button.setAttribute('aria-pressed', String(Boolean(isSelected)));
  button.disabled = Boolean(dim);
  button.innerHTML = cardFace(card);
  return button;
}

function cardDiv(card) {
  const div = document.createElement('div');
  div.className = `card${card.suit === 'H' || card.suit === 'D' ? ' red' : ''}`;
  div.setAttribute('role', 'img');
  div.setAttribute('aria-label', cardLabel(card));
  div.innerHTML = cardFace(card);
  return div;
}

function isShowPhase() {
  return game.phase === 'handOver' || game.phase === 'gameOver';
}

function renderScoreboard() {
  const active = game.phase === 'pegging' ? game.turn : game.phase === 'discard' ? 0 : null;
  scoreboardEl.innerHTML = game.scores.map((score, player) => (
    `<span class="score-chip${active === player ? ' active' : ''}"><span>${PLAYER_NAMES[player]}</span><b>${score}</b>${game.dealer === player ? '<small>dealer</small>' : ''}</span>`
  )).join('');
}

function renderTop() {
  const show = isShowPhase();
  const count = game.hands[1].length;
  opponentCountEl.textContent = show ? 'Show' : `${count} card${count === 1 ? '' : 's'}`;
  opponentBacksEl.innerHTML = show ? '' : Array.from({ length: Math.min(3, count) }, () => '<span class="card-back"></span>').join('');
  cribLabelEl.textContent = game.dealer === 0 ? 'Your crib' : 'Computer\'s crib';
  cribCardsEl.replaceChildren();
  if (show) {
    for (const card of game.crib) cribCardsEl.append(cardDiv(card));
  } else {
    for (let i = 0; i < 4; i += 1) {
      const back = document.createElement('span');
      back.className = 'card-back';
      cribCardsEl.append(back);
    }
  }
  starterEl.replaceChildren();
  if (game.starter) starterEl.append(cardDiv(game.starter));
  else {
    const empty = document.createElement('div');
    empty.className = 'starter-empty';
    starterEl.append(empty);
  }
}

function renderPeg() {
  pegPanel.hidden = game.phase !== 'pegging';
  if (game.phase !== 'pegging') return;
  pegCountEl.textContent = `${game.count} / 31`;
  pegBarFill.style.width = `${Math.min(100, (game.count / 31) * 100)}%`;
  pegPileEl.replaceChildren();
  const pile = game.pile.slice(-6);
  if (pile.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'peg-empty';
    empty.textContent = 'No cards played yet.';
    pegPileEl.append(empty);
  } else {
    for (const card of pile) pegPileEl.append(cardDiv(card));
  }
  pegLogEl.replaceChildren();
  for (const line of game.log.slice(-4)) {
    const row = document.createElement('div');
    row.textContent = line;
    pegLogEl.append(row);
  }
  pegLogEl.scrollTop = pegLogEl.scrollHeight;
}

function renderHand() {
  const show = isShowPhase();
  discardControls.hidden = game.phase !== 'discard';
  handLabelRow.hidden = show;
  handEl.hidden = show;
  if (show) {
    handEl.replaceChildren();
    return;
  }
  const isDiscard = game.phase === 'discard';
  const myTurn = game.phase === 'pegging' && game.turn === 0;
  const legalIds = myTurn ? new Set(game.legalPlays(0).map(cardId)) : new Set();
  handEl.replaceChildren();
  for (const card of game.hands[0]) {
    const id = cardId(card);
    const isSelected = selected.has(id);
    const dim = isDiscard ? false : (!myTurn || !legalIds.has(id));
    handEl.append(cardButton(card, {
      selected: isSelected,
      dim,
      playable: myTurn && legalIds.has(id),
    }));
  }
  handCountEl.textContent = `${game.hands[0].length} card${game.hands[0].length === 1 ? '' : 's'}`;
  if (game.phase === 'discard') {
    discardLabel.textContent = `Discard 2 cards to ${game.dealer === 0 ? 'your' : 'the computer\'s'} crib`;
    discardButton.disabled = selected.size !== 2;
  }
}

function renderMessage() {
  const hand = `Hand ${game.handNumber + 1}. `;
  let text = hand;
  if (game.phase === 'discard') {
    text += `${game.dealer === 0 ? 'Your crib' : "Computer's crib"}. Discard 2 cards to the crib.`;
  } else if (game.phase === 'pegging') {
    if (game.turn === 0) {
      text += game.passed === 1
        ? 'Computer said go. Your turn — play a card.'
        : 'Your turn — play a card.';
    } else {
      text += game.passed === 0
        ? 'You said go. Computer continues.'
        : 'Computer is thinking…';
    }
  } else if (game.phase === 'handOver') {
    text += 'Hand complete. Choose Next hand.';
  } else if (game.phase === 'gameOver') {
    const winner = game.winner;
    text += winner === 0
      ? `You win with ${game.scores[0]} points!`
      : `Computer wins with ${game.scores[1]} points.`;
  }
  messageEl.textContent = text;
}

function showResultLabel(result) {
  return `${result.owner === 0 ? 'Your' : 'Computer\'s'} ${result.type === 'crib' ? 'crib' : 'hand'}`;
}

function renderShow() {
  const show = isShowPhase();
  showPanel.hidden = !show;
  if (!show) {
    showPanel.replaceChildren();
    return;
  }
  showPanel.replaceChildren();
  if (game.showResults.length === 0) {
    const note = document.createElement('p');
    note.className = 'show-note';
    note.textContent = 'The hand ended at the cut (his heels) before the show.';
    showPanel.append(note);
    return;
  }
  for (const result of game.showResults) {
    const row = document.createElement('div');
    row.className = 'show-result';
    const head = document.createElement('div');
    head.className = 'show-head';
    const title = document.createElement('b');
    title.textContent = showResultLabel(result);
    const score = document.createElement('span');
    score.className = 'show-score';
    score.textContent = `Score ${result.before} → ${result.after}`;
    head.append(title, score);
    const cards = document.createElement('div');
    cards.className = 'show-cards';
    for (const card of result.cards) cards.append(cardDiv(card));
    const breakdown = document.createElement('div');
    breakdown.className = 'show-breakdown';
    const b = result.breakdown;
    breakdown.textContent = `Fifteens ${b.fifteens} · Pairs ${b.pairs} · Runs ${b.runs} · Flush ${b.flush} · Nobs ${b.nobs} = ${b.total} points`;
    row.append(head, cards, breakdown);
    showPanel.append(row);
  }
  if (game.phase === 'gameOver' && game.showResults.length < 3) {
    const note = document.createElement('p');
    note.className = 'show-note';
    note.textContent = 'The game ended before the remaining hand or crib was counted.';
    showPanel.append(note);
  }
}

function renderActions() {
  if (game.phase === 'handOver') {
    actionsEl.innerHTML = '<button class="btn" type="button" data-action="next-hand">Next hand</button>';
  } else if (game.phase === 'gameOver') {
    actionsEl.innerHTML = '<button class="btn" type="button" data-action="play-again">Play again</button>';
    window.tappzoEmbedReturn?.(actionsEl);
  } else {
    actionsEl.innerHTML = '';
  }
}

function emitRound(action) {
  try {
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action } }));
  } catch {
    // Analytics hooks are optional.
  }
}

function renderGame() {
  renderScoreboard();
  renderTop();
  renderMessage();
  renderPeg();
  renderHand();
  renderShow();
  renderActions();
  if (game.phase === 'gameOver' && !resultSent) {
    resultSent = true;
    emitRound(game.winner === 0 ? 'win' : 'over');
  }
  pump();
}

function pump() {
  if (!started) return;
  if (game.phase !== 'pegging' || game.turn !== 1) return;
  if (aiPending) return;
  aiPending = true;
  later(() => {
    aiPending = false;
    if (!started || game.phase !== 'pegging' || game.turn !== 1) return;
    const card = game.choosePlay(1);
    if (card) game.playCard(1, card);
    renderGame();
  }, 700);
}

function showGame() {
  started = true;
  resultSent = false;
  emitRound('start');
  startScreen.hidden = true;
  gameScreen.hidden = false;
  renderGame();
}

function startNewGame() {
  clearTimers();
  game.newGame();
  selected = new Set();
  showGame();
}

startButton.addEventListener('click', showGame);
startButton.textContent = 'Play Game';
startButton.disabled = false;
newGameButton.addEventListener('click', startNewGame);

handEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-card]');
  if (!button || button.disabled) return;
  const id = button.dataset.card;
  const card = game.hands[0].find((item) => cardId(item) === id);
  if (!card) return;
  if (game.phase === 'discard') {
    if (selected.has(id)) selected.delete(id);
    else if (selected.size < 2) selected.add(id);
    else return;
    renderGame();
  } else if (game.phase === 'pegging' && game.turn === 0) {
    try {
      game.playCard(0, card);
    } catch {
      return;
    }
    renderGame();
  }
});

discardButton.addEventListener('click', () => {
  if (game.phase !== 'discard' || selected.size !== 2) return;
  const cards = [...selected].map((id) => game.hands[0].find((card) => cardId(card) === id)).filter(Boolean);
  if (cards.length !== 2) return;
  game.humanDiscard(cards);
  selected = new Set();
  renderGame();
});

actionsEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  if (button.dataset.action === 'next-hand') {
    clearTimers();
    game.nextHand();
    selected = new Set();
    renderGame();
  } else if (button.dataset.action === 'play-again') {
    startNewGame();
  }
});

window.addEventListener('pagehide', clearTimers);
