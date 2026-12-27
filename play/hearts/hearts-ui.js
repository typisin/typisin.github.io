import {
  HeartsGame,
  PLAYER_NAMES,
  cardId,
  cardLabel,
  passTarget,
  rankName,
  trickPoints,
  trickWinner,
} from './hearts-core.js';

const SUIT_SYMBOL = { C: '♣', D: '♦', S: '♠', H: '♥' };

const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const startButton = document.getElementById('start-button');
const scoreboardEl = document.getElementById('scoreboard');
const opponentsEl = document.getElementById('opponents');
const trickEl = document.getElementById('trick');
const messageEl = document.getElementById('message');
const passControlsEl = document.getElementById('pass-controls');
const passLabelEl = document.getElementById('pass-label');
const passButton = document.getElementById('pass-button');
const handCountEl = document.getElementById('hand-count');
const handEl = document.getElementById('hand');
const summaryEl = document.getElementById('summary');
const actionsEl = document.getElementById('actions');
const newGameButton = document.getElementById('new-game');

const game = new HeartsGame();
window.__heartsGame = game;

let started = false;
let selected = new Set();
const timers = new Set();
let aiPending = false;
let trickPending = false;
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
  trickPending = false;
}

function cardFace(card) {
  const red = card.suit === 'H' || card.suit === 'D';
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

function cardDiv(card, { winning }) {
  const div = document.createElement('div');
  div.className = `card${card.suit === 'H' || card.suit === 'D' ? ' red' : ''}`;
  div.setAttribute('role', 'img');
  div.setAttribute('aria-label', cardLabel(card));
  div.innerHTML = cardFace(card);
  if (winning) div.classList.add('winning-card');
  return div;
}

function renderScoreboard() {
  const active = game.phase === 'playing'
    ? game.currentPlayer
    : game.phase === 'trickOver'
      ? game.lastTrickWinner
      : null;
  scoreboardEl.innerHTML = game.scores.map((score, player) => (
    `<span class="score-chip${active === player ? ' active' : ''}"><span>${PLAYER_NAMES[player]}</span><b>${score}</b></span>`
  )).join('');
}

function renderOpponents() {
  const active = game.phase === 'playing' ? game.currentPlayer : null;
  opponentsEl.innerHTML = [1, 2, 3].map((player) => {
    const count = game.hands[player].length;
    const backs = Array.from({ length: Math.min(3, count) }, () => '<span class="card-back" aria-hidden="true"></span>').join('');
    return `<div class="opponent${active === player ? ' active' : ''}"><div><div class="opponent-name">${PLAYER_NAMES[player]}</div><div class="opponent-meta">${count} card${count === 1 ? '' : 's'}</div></div><div class="opponent-cards"><div class="backs" aria-hidden="true">${backs}</div></div></div>`;
  }).join('');
}

function renderTrick() {
  const display = game.phase === 'trickOver' ? game.lastTrick : game.trick;
  const byPlayer = new Map();
  if (display) for (const play of display) byPlayer.set(play.player, play.card);
  const winner = display && display.length === 4
    ? game.phase === 'trickOver'
      ? game.lastTrickWinner
      : trickWinner(display)?.player
    : null;
  trickEl.innerHTML = [0, 1, 2, 3].map((player) => {
    const card = byPlayer.get(player);
    const slotClass = card && winner === player ? 'slot-card winning' : 'slot-card';
    return `<div class="slot"><span class="slot-label">${PLAYER_NAMES[player]}</span>${card ? `<div class="${slotClass}">${cardDiv(card, { winning: false }).outerHTML}</div>` : '<div class="slot-empty" aria-hidden="true"></div>'}</div>`;
  }).join('');
}

function renderHand() {
  const isPassing = game.phase === 'passing';
  const myTurn = game.phase === 'playing' && game.currentPlayer === 0;
  const legalIds = myTurn ? new Set(game.legalPlays(0).map(cardId)) : new Set();
  handEl.replaceChildren();
  for (const card of game.hands[0]) {
    const id = cardId(card);
    const isSelected = selected.has(id);
    const dim = !(isPassing || myTurn) || (!isPassing && !legalIds.has(id));
    handEl.append(cardButton(card, {
      selected: isSelected,
      dim,
      playable: myTurn && legalIds.has(id),
    }));
  }
  handCountEl.textContent = isPassing
    ? `${selected.size} of 3 selected`
    : `${game.hands[0].length} card${game.hands[0].length === 1 ? '' : 's'}`;
}

function renderMessage() {
  const hand = `Hand ${game.handNumber + 1}. `;
  let text = hand;
  if (game.phase === 'passing') {
    const direction = game.passDirection;
    const target = PLAYER_NAMES[passTarget(0, direction)];
    text += `Pass 3 cards to the ${direction} (${target}).`;
  } else if (game.phase === 'playing') {
    if (game.trickNumber === 1 && game.trick.length === 0) {
      text += game.currentPlayer === 0
        ? 'You have the 2 of clubs and lead it.'
        : `${PLAYER_NAMES[game.currentPlayer]} has the 2 of clubs and leads.`;
    } else if (game.currentPlayer === 0) {
      text += game.trick.length === 0 ? 'Your turn — lead a card.' : 'Your turn — play a card.';
    } else {
      text += game.trick.length === 0
        ? `${PLAYER_NAMES[game.currentPlayer]} leads.`
        : `${PLAYER_NAMES[game.currentPlayer]} is thinking…`;
    }
    if (game.heartsBroken) text += ' Hearts are broken.';
  } else if (game.phase === 'trickOver') {
    const points = game.lastTrickPoints;
    text += `Trick won by ${PLAYER_NAMES[game.lastTrickWinner]}${points > 0 ? ` (${points} point${points === 1 ? '' : 's'})` : ''}.`;
  } else if (game.phase === 'handOver') {
    const moon = game.handSummary?.moonShooter;
    text += moon != null
      ? `${PLAYER_NAMES[moon]} shot the moon — 0 points for ${PLAYER_NAMES[moon]}, 26 for everyone else.`
      : 'Hand complete. Choose Next hand to continue.';
  } else if (game.phase === 'gameOver') {
    const winners = game.winners;
    const score = winners.length ? game.scores[winners[0]] : 0;
    if (winners.includes(0) && winners.length === 1) text += `You win with ${score} points!`;
    else if (winners.length > 1) text += `Tie: ${winners.map((player) => PLAYER_NAMES[player]).join(' and ')} with ${score} points.`;
    else if (winners.length === 1) text += `${PLAYER_NAMES[winners[0]]} wins with ${score} points.`;
    else text += 'Game over.';
  }
  messageEl.textContent = text;
}

function renderSummary() {
  const summary = game.handSummary;
  if (!summary || !['handOver', 'gameOver'].includes(game.phase)) {
    summaryEl.hidden = true;
    summaryEl.innerHTML = '';
    return;
  }
  const rows = summary.handPoints.map((points, player) => (
    `<tr><td>${PLAYER_NAMES[player]}</td><td>${points}</td><td>${summary.added[player]}</td><td>${summary.scores[player]}</td></tr>`
  )).join('');
  const moon = summary.moonShooter != null
    ? `<p class="moon">${PLAYER_NAMES[summary.moonShooter]} shot the moon: 0 points for the shooter, 26 for the other three players.</p>`
    : '';
  summaryEl.innerHTML = `<table><thead><tr><th>Player</th><th>Hand points</th><th>Added</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>${moon}`;
  summaryEl.hidden = false;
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
  renderOpponents();
  renderTrick();
  renderMessage();
  passControlsEl.hidden = game.phase !== 'passing';
  if (game.phase === 'passing') {
    const target = PLAYER_NAMES[passTarget(0, game.passDirection)];
    passLabelEl.textContent = `Pass 3 cards to the ${game.passDirection} (${target})`;
    passButton.disabled = selected.size !== 3;
  }
  renderHand();
  renderSummary();
  renderActions();
  if (game.phase === 'gameOver' && !resultSent) {
    resultSent = true;
    emitRound(game.winners.includes(0) ? 'win' : 'over');
  }
  pump();
}

function pump() {
  if (!started) return;
  if (game.phase === 'playing' && game.currentPlayer !== 0) {
    if (aiPending) return;
    aiPending = true;
    later(() => {
      aiPending = false;
      if (!started || game.phase !== 'playing' || game.currentPlayer === 0) return;
      const player = game.currentPlayer;
      const card = game.aiChooseCard(player);
      if (card) game.playCard(player, card);
      renderGame();
    }, 620);
  } else if (game.phase === 'trickOver') {
    if (trickPending) return;
    trickPending = true;
    later(() => {
      trickPending = false;
      if (!started || game.phase !== 'trickOver') return;
      game.nextTrick();
      renderGame();
    }, 900);
  }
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
  if (game.phase === 'passing') {
    if (selected.has(id)) selected.delete(id);
    else if (selected.size < 3) selected.add(id);
    else return;
    renderGame();
  } else if (game.phase === 'playing' && game.currentPlayer === 0) {
    try {
      game.playCard(0, card);
    } catch {
      return;
    }
    renderGame();
  }
});

passButton.addEventListener('click', () => {
  if (game.phase !== 'passing' || selected.size !== 3) return;
  const cards = [...selected].map((id) => game.hands[0].find((card) => cardId(card) === id)).filter(Boolean);
  if (cards.length !== 3) return;
  game.passCards(0, cards);
  selected = new Set();
  game.autoPassAI();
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

// Avoid stale cards if a new game starts while a timer is pending.
window.addEventListener('pagehide', clearTimers);
