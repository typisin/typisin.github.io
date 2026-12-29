(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const combat = combatArt(ctx);
  const light = battlefieldLighting(false);
  const W = 960, H = 540, TAU = Math.PI * 2;

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const startBtn = document.getElementById('startBtn');
  const startWaveBtn = document.getElementById('startWave');
  const upgradeBtn = document.getElementById('upgradeBtn');
  const rallyBtn = document.getElementById('rallyBtn');
  const novaBtn = document.getElementById('novaBtn');
  const rallyState = document.getElementById('rallyState');
  const novaState = document.getElementById('novaState');
  const speedBtn = document.getElementById('speedBtn');
  const soundBtn = document.getElementById('soundBtn');
  const eventChip = document.getElementById('eventChip');
  const eventChipIcon = document.getElementById('eventChipIcon');
  const eventChipText = document.getElementById('eventChipText');
  const eventBanner = document.getElementById('eventBanner');
  const bannerKicker = document.getElementById('bannerKicker');
  const bannerTitle = document.getElementById('bannerTitle');
  const bannerDesc = document.getElementById('bannerDesc');
  const hintEl = document.getElementById('hint');
  const goldEl = document.getElementById('gold');
  const livesEl = document.getElementById('lives');
  const waveEl = document.getElementById('wave');
  const bgm = document.getElementById('bgm');
  const towerButtons = [...document.querySelectorAll('.tower-btn')];

  // ---------------------------------------------------------------------------
  // Content / balance
  // ---------------------------------------------------------------------------
  const PATH = [[-40, 100], [195, 100], [195, 325], [430, 325], [430, 150], [700, 150], [700, 405], [880, 405], [882, 405]];
  const SPOTS = [
    { x: 517, y: 76 }, { x: 86, y: 211 }, { x: 265, y: 209 }, { x: 538, y: 247 }, { x: 757, y: 264 },
    { x: 897, y: 305 }, { x: 269, y: 415 }, { x: 362, y: 457 }, { x: 584, y: 470 }, { x: 810, y: 491 }
  ];
  const SPOT_RX = 36, SPOT_RY = 19;
  const SPOT_HIT_RX = 46, SPOT_HIT_RY = 39;
  const TOTAL_WAVES = 6;
  const START_GOLD = 260;
  const START_LIVES = 15;

  const TYPES = {
    arrow: {
      key: 'archer', name: 'Arrow', cost: 40, range: 140, damage: 10, rate: 0.38, projSpeed: 720,
      color: '#b7ffea', icon: '➤', desc: 'Fast single-target. Level 3 fires a double shot.'
    },
    frost: {
      key: 'frost', name: 'Frost', cost: 60, range: 124, damage: 7, rate: 0.62, projSpeed: 580,
      slow: 0.56, slowDur: 1.5, color: '#7bd8ff', icon: '❄', desc: 'Chills enemies and slows them. Higher levels splash.'
    },
    cannon: {
      key: 'cannon', name: 'Cannon', cost: 70, range: 124, damage: 30, rate: 0.95, projSpeed: 460,
      splash: 42, color: '#ffb347', icon: '●', desc: 'Splash damage. Level 3 adds a stun.'
    },
    flame: {
      key: 'flame', name: 'Flame', cost: 80, range: 112, damage: 7, rate: 0.2, projSpeed: 0,
      burn: 5, cone: 0.52, color: '#ff7a30', icon: '▲', desc: 'Burns a cone of enemies with stacking fire damage.'
    },
    tesla: {
      key: 'tesla', name: 'Tesla', cost: 85, range: 122, damage: 20, rate: 0.78, projSpeed: 0,
      chain: 3, color: '#b9a4ff', icon: '⚡', desc: 'Chain lightning. Extra damage against armoured enemies.'
    }
  };

  const ENEMY_STATS = {
    goblin: { hp: 1, speed: 1, reward: 1, size: 44, radius: 11, name: 'Goblin', walkFps: 9, barLift: 31 },
    wolf: { hp: 0.64, speed: 1.58, reward: 0.85, size: 60, radius: 10, name: 'Wolf', walkFps: 13, barLift: 11 },
    orc: { hp: 1.8, speed: 0.9, reward: 1.55, size: 50, radius: 14, name: 'Orc', armor: true, walkFps: 8, barLift: 34 },
    ogre: { hp: 26, speed: 0.66, reward: 7, size: 84, radius: 20, name: 'Ogre Warlord', armor: true, boss: true, walkFps: 7, barLift: 47 }
  };

  const WAVE_GROUPS = {
    1: [['goblin', 9]],
    2: [['goblin', 8], ['wolf', 5]],
    3: [['goblin', 7], ['wolf', 5], ['orc', 4]],
    4: [['wolf', 5], ['orc', 9]],
    5: [['goblin', 9], ['wolf', 6], ['orc', 7]],
    6: [['goblin', 8], ['wolf', 4], ['orc', 7]]
  };

  const EVENTS = {
    supplyDrop: {
      id: 'supplyDrop', name: 'Supply Drop', icon: '✚', color: '#ffd166',
      desc: '+70 gold now — build while the road is quiet.'
    },
    wolfPack: {
      id: 'wolfPack', name: 'Wolf Pack', icon: '➤', color: '#d8e2ff',
      desc: 'Extra wolves join the hunt and spawns come faster.'
    },
    meteorShower: {
      id: 'meteorShower', name: 'Meteor Shower', icon: '☄', color: '#ff9b42',
      desc: 'Meteors hammer the road every few seconds.'
    },
    goldRush: {
      id: 'goldRush', name: 'Gold Rush', icon: '◆', color: '#ffe27a',
      desc: 'Every enemy drops 60% more gold.'
    },
    manaSurge: {
      id: 'manaSurge', name: 'Mana Surge', icon: '⚡', color: '#a78bfa',
      desc: 'All towers fire 30% faster.'
    },
    bloodMoon: {
      id: 'bloodMoon', name: 'Blood Moon', icon: '☾', color: '#ff6b6b',
      desc: 'The Ogre Warlord arrives. He enrages at half health.'
    }
  };

  // ---------------------------------------------------------------------------
  // Assets
  // ---------------------------------------------------------------------------
  const IMG = {};
  function loadAsset(key, src) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    IMG[key] = img;
  }
  loadAsset('map', 'assets/map-meadow.webp');
  loadAsset('gate', 'assets/gatehouse.png');
  loadAsset('pad', 'assets/pad-rune.png');
  for (const type of ['archer', 'cannon', 'frost', 'flame', 'tesla']) {
    for (let lvl = 1; lvl <= 3; lvl++) loadAsset(`tower-${type}-l${lvl}`, `assets/towers/tower-${type}-l${lvl}.png`);
  }
  // Enemies use independent per-frame walk sprites. The old static images stay as a fallback.
  const ENEMY_FRAMES = {};
  for (const kind of ['goblin', 'wolf', 'orc', 'ogre']) {
    loadAsset(`enemy-${kind}`, `assets/enemies/enemy-${kind}.png`);
    ENEMY_FRAMES[kind] = [];
    for (let i = 0; i < 6; i++) {
      const img = new Image();
      img.decoding = 'async';
      img.src = `assets/enemies/${kind}/walk-${i}.png`;
      ENEMY_FRAMES[kind].push(img);
    }
  }
  for (let i = 1; i <= 8; i++) loadAsset(`fx-${i}`, `assets/fx/upgrade-${String(i).padStart(2, '0')}.png`);

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  let gold = START_GOLD;
  let lives = START_LIVES;
  let wave = 0;
  let waveActive = false;
  let waveQueue = [];
  let spawnIndex = 0;
  let spawnTimer = 0;
  let spawnInterval = 0.42;
  let nextWaveTimer = 8;
  let gameState = 'ready';
  let selectedType = 'arrow';
  let selectedTower = null;
  let towers = [];
  let enemies = [];
  let projectiles = [];
  let particles = [];
  let rings = [];
  let beams = [];
  let cones = [];
  let floaters = [];
  let meteors = [];
  let effects = [];
  let waveEvents = ['supplyDrop', 'wolfPack', 'meteorShower', 'goldRush', 'manaSurge', 'bloodMoon'];
  let currentEvent = null;
  let eventTimer = 0;
  let rallyTime = 0, rallyCooldown = 0, novaCooldown = 0;
  let speed = 1;
  let nowSec = 0;
  let shake = 0;
  let novaFlash = 0;
  let hoverSpot = null;
  let hoverTower = null;
  let hudTick = 0;
  let status = '';
  let totalKills = 0;
  let goldEarned = 0;
  let bannerTimer = null;

  // ---------------------------------------------------------------------------
  // Audio
  // ---------------------------------------------------------------------------
  let soundOn = true;
  let AC = null;
  let masterGain = null;
  let noiseBuffer = null;
  const sfxLast = {};

  function ensureAudio() {
    if (!AC) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      AC = new Ctx();
      masterGain = AC.createGain();
      masterGain.gain.value = soundOn ? 0.55 : 0;
      masterGain.connect(AC.destination);
      const len = AC.sampleRate;
      noiseBuffer = AC.createBuffer(1, len, AC.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended') AC.resume().catch(() => {});
  }

  function tone(freq, endFreq, dur, type = 'triangle', vol = 0.04, delay = 0) {
    if (!AC) return;
    const t = AC.currentTime + delay;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(masterGain);
    o.start(t);
    o.stop(t + dur + 0.04);
  }

  function noise(dur, vol = 0.04, freq = 1000, q = 0.8, delay = 0) {
    if (!AC || !noiseBuffer) return;
    const t = AC.currentTime + delay;
    const src = AC.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = AC.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(masterGain);
    src.start(t);
    src.stop(t + dur + 0.04);
  }

  const SFX_GATES = { arrow: 0.06, flame: 0.07, hit: 0.035, coin: 0.045, frost: 0.09, tesla: 0.12, cannon: 0.13 };
  function sfx(name) {
    if (!soundOn) return;
    ensureAudio();
    if (!AC) return;
    const t = AC.currentTime;
    const gap = SFX_GATES[name] ?? 0.04;
    if (t - (sfxLast[name] || 0) < gap) return;
    sfxLast[name] = t;
    switch (name) {
      case 'arrow': tone(920, 480, 0.08, 'triangle', 0.022); break;
      case 'hit': tone(340, 170, 0.06, 'square', 0.018); break;
      case 'crit': tone(1300, 1700, 0.09, 'triangle', 0.04); break;
      case 'cannon':
        tone(150, 42, 0.32, 'sine', 0.12);
        noise(0.22, 0.07, 240, 0.5);
        break;
      case 'frost':
        tone(1400, 1050, 0.16, 'sine', 0.028);
        tone(1900, 1500, 0.12, 'triangle', 0.018, 0.025);
        break;
      case 'tesla':
        tone(1350, 260, 0.16, 'sawtooth', 0.035);
        tone(700, 1800, 0.09, 'square', 0.018, 0.02);
        noise(0.12, 0.03, 2400, 1.2);
        break;
      case 'flame':
        noise(0.15, 0.045, 720, 0.7);
        tone(140, 70, 0.12, 'sine', 0.02);
        break;
      case 'coin':
        tone(900, 1500, 0.12, 'sine', 0.025);
        tone(1500, 1800, 0.08, 'sine', 0.012, 0.04);
        break;
      case 'build':
        tone(330, 660, 0.16, 'triangle', 0.04);
        noise(0.12, 0.02, 500, 0.6);
        break;
      case 'upgrade':
        tone(523, 523, 0.12, 'triangle', 0.04);
        tone(659, 659, 0.12, 'triangle', 0.04, 0.1);
        tone(784, 1046, 0.22, 'triangle', 0.045, 0.2);
        break;
      case 'event':
        tone(220, 220, 0.4, 'sawtooth', 0.035);
        tone(330, 330, 0.4, 'triangle', 0.035);
        tone(440, 660, 0.55, 'sine', 0.04, 0.12);
        break;
      case 'meteor':
        tone(110, 32, 0.45, 'sawtooth', 0.08);
        noise(0.4, 0.11, 180, 0.5);
        break;
      case 'rally':
        tone(196, 392, 0.3, 'sawtooth', 0.045);
        tone(294, 587, 0.25, 'sawtooth', 0.03, 0.18);
        break;
      case 'nova':
        tone(1200, 1800, 0.25, 'sine', 0.05);
        tone(900, 600, 0.35, 'triangle', 0.04, 0.12);
        noise(0.3, 0.035, 1800, 1.5);
        break;
      case 'boss':
        tone(74, 44, 0.65, 'sawtooth', 0.09);
        noise(0.5, 0.06, 150, 0.6);
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.055, i * 0.13));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.4, 'triangle', 0.055, i * 0.16));
        break;
      case 'click': tone(700, 500, 0.05, 'triangle', 0.015); break;
      default: break;
    }
  }

  function startMusic() {
    if (!soundOn || !bgm) return;
    bgm.volume = 0.36;
    bgm.muted = false;
    bgm.play().catch(() => {});
  }

  function toggleSound() {
    soundOn = !soundOn;
    if (bgm) {
      bgm.muted = !soundOn;
      if (soundOn) startMusic();
    }
    if (masterGain) masterGain.gain.value = soundOn ? 0.55 : 0;
    if (soundBtn) {
      soundBtn.textContent = soundOn ? '♪' : '×';
      soundBtn.classList.toggle('muted', !soundOn);
      soundBtn.setAttribute('aria-label', soundOn ? 'Mute music and sound' : 'Enable music and sound');
      soundBtn.title = soundOn ? 'Music and sound: on' : 'Music and sound: off';
    }
    if (soundOn) ensureAudio();
  }

  // ---------------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------------
  function setHint(text) {
    status = text;
    hintEl.textContent = text;
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function interleaveGroups(groups) {
    const copy = groups.map(([kind, count]) => ({ kind, count }));
    const out = [];
    while (copy.some(g => g.count > 0)) {
      for (const g of copy) {
        if (g.count > 0) { out.push(g.kind); g.count--; }
      }
    }
    return out;
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function imgReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  function towerImage(baseKey, level) {
    const direct = IMG[`tower-${baseKey}-l${level}`];
    if (imgReady(direct)) return direct;
    const fallback = IMG[`tower-${baseKey}-l1`];
    return imgReady(fallback) ? fallback : null;
  }

  function enemySprite(kind) {
    return IMG[`enemy-${kind}`];
  }

  function makeEventSequence() {
    return ['supplyDrop', ...shuffle(['wolfPack', 'meteorShower', 'goldRush', 'manaSurge']), 'bloodMoon'];
  }

  function buildWaveQueue(waveNo, ev) {
    let queue = interleaveGroups(WAVE_GROUPS[waveNo] || []);
    if (waveNo === TOTAL_WAVES) queue.push('ogre');
    if (ev && ev.id === 'wolfPack') queue.push('wolf', 'wolf', 'wolf', 'wolf', 'wolf');
    return queue;
  }

  function upgradeCost(t) {
    return Math.round(t.base.cost * (t.level === 1 ? 0.8 : 1.25));
  }

  function statsFor(base, level) {
    const lv = level - 1;
    return {
      range: base.range + lv * 14,
      damage: Math.round(base.damage * [1, 1.55, 2.25][lv]),
      rate: base.rate * [1, 0.9, 0.8][lv],
      splash: base.splash ? base.splash + lv * 6 : 0,
      slow: base.slow || 0,
      slowDur: base.slowDur ? base.slowDur + lv * 0.25 : 0,
      burn: base.burn ? base.burn + lv * 1.6 : 0,
      chain: base.chain ? base.chain + lv : 0,
      stun: base.key === 'cannon' && level >= 3 ? 0.35 : 0,
      multi: base.key === 'archer' && level >= 3 ? 2 : 1
    };
  }

  function towerRateMult() {
    let mult = 1;
    if (waveActive && currentEvent && currentEvent.id === 'manaSurge') mult *= 0.7;
    if (rallyTime > 0) mult *= 0.6;
    return mult;
  }

  // ---------------------------------------------------------------------------
  // HUD / overlay / banner / audio controls
  // ---------------------------------------------------------------------------
  const pauseButton = setupDefensePause(canvas, () => gameState === 'playing', paused => {
    gameState = paused ? 'paused' : 'playing';
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action: paused ? 'pause' : 'resume' } }));
    last = performance.now();
    if (paused) bgm?.pause(); else startMusic();
    updateHud();
  });

  function updateHud() {
    pauseButton.hidden = gameState !== 'playing';
    goldEl.textContent = String(Math.floor(gold));
    livesEl.textContent = String(lives);
    waveEl.textContent = `${wave}/${TOTAL_WAVES}`;

    if (gameState !== 'playing') startWaveBtn.disabled = true;
    else if (waveActive) { startWaveBtn.disabled = true; startWaveBtn.textContent = `Wave ${wave} in progress`; }
    else if (wave >= TOTAL_WAVES) { startWaveBtn.disabled = true; startWaveBtn.textContent = 'All waves cleared'; }
    else {
      startWaveBtn.disabled = false;
      startWaveBtn.textContent = nextWaveTimer > 0.05
        ? `Start wave ${wave + 1} · ${Math.max(1, Math.ceil(nextWaveTimer))}s`
        : `Start wave ${wave + 1}`;
    }

    towerButtons.forEach(b => {
      b.classList.toggle('selected', b.dataset.type === selectedType);
      b.disabled = gameState !== 'playing' || gold < TYPES[b.dataset.type].cost;
    });

    if (selectedTower) {
      const cost = upgradeCost(selectedTower);
      upgradeBtn.disabled = gameState !== 'playing' || selectedTower.level >= 3 || gold < cost;
      upgradeBtn.textContent = selectedTower.level >= 3 ? 'Max level' : `Upgrade $${cost}`;
    } else {
      upgradeBtn.disabled = true;
      upgradeBtn.textContent = 'Upgrade';
    }

    const playing = gameState === 'playing';
    rallyBtn.disabled = !playing || rallyCooldown > 0;
    novaBtn.disabled = !playing || novaCooldown > 0;
    rallyState.textContent = rallyCooldown > 0
      ? `Q · ${Math.ceil(rallyCooldown)}s`
      : (rallyTime > 0 ? `Q · active ${Math.ceil(rallyTime)}s` : 'Q · ready');
    novaState.textContent = novaCooldown > 0 ? `W · ${Math.ceil(novaCooldown)}s` : 'W · ready';

    if (currentEvent) {
      eventChip.hidden = false;
      eventChipIcon.textContent = currentEvent.icon;
      eventChipText.textContent = currentEvent.name;
      eventChip.title = currentEvent.desc;
      eventChip.style.borderColor = currentEvent.color + '66';
    } else {
      eventChip.hidden = true;
    }
  }

  function showBanner(kicker, title, desc, duration = 3400) {
    bannerKicker.textContent = kicker;
    bannerTitle.textContent = title;
    bannerDesc.textContent = desc;
    eventBanner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => eventBanner.classList.remove('show'), duration);
  }

  function hideBanner() {
    clearTimeout(bannerTimer);
    eventBanner.classList.remove('show');
  }

  function setEventChip(ev) {
    if (ev) {
      currentEvent = ev;
      eventChip.hidden = false;
      eventChipIcon.textContent = ev.icon;
      eventChipText.textContent = ev.name;
      eventChip.title = ev.desc;
    } else {
      eventChip.hidden = true;
    }
  }

  // ---------------------------------------------------------------------------
  // Run lifecycle
  // ---------------------------------------------------------------------------
  function reset() {
    combat.reset();
    gold = START_GOLD;
    lives = START_LIVES;
    wave = 0;
    waveActive = false;
    waveQueue = [];
    spawnIndex = 0;
    spawnTimer = 0;
    spawnInterval = 0.42;
    nextWaveTimer = 8;
    gameState = 'playing';
    selectedType = 'arrow';
    selectedTower = null;
    towers = [];
    enemies = [];
    projectiles = [];
    particles = [];
    rings = [];
    beams = [];
    cones = [];
    floaters = [];
    meteors = [];
    effects = [];
    currentEvent = null;
    eventTimer = 0;
    rallyTime = 0;
    rallyCooldown = 0;
    novaCooldown = 0;
    shake = 0;
    novaFlash = 0;
    hoverSpot = null;
    hoverTower = null;
    totalKills = 0;
    goldEarned = 0;
    waveEvents = makeEventSequence();
    hideBanner();
    setEventChip(null);
    setHint('Build now — wave 1 starts in 8s, or call it early for bonus gold.');
    updateHud();
    draw(nowSec);
  }

  function start() {
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action: 'start' } }));
    startBtn.blur();
    ensureAudio();
    startMusic();
    reset();
    overlay.classList.add('hidden');
    sfx('click');
  }

  function end(won) {
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action: won ? 'win' : 'over' } }));
    gameState = won ? 'won' : 'lost';
    waveActive = false;
    hideBanner();
    overlay.classList.remove('hidden');
    overlayTitle.textContent = won ? 'The gate holds!' : 'The gate has fallen';
    overlayText.textContent = won
      ? `You survived all ${TOTAL_WAVES} waves with ${lives} lives and ${totalKills} kills. The road belongs to Emberwatch.`
      : `The enemies broke through on wave ${wave}. Mix tower types and call a tide event early to keep the pressure on.`;
    startBtn.textContent = 'Play again';
    updateHud();
    sfx(won ? 'win' : 'lose');
  }

  // ---------------------------------------------------------------------------
  // Spawning / combat
  // ---------------------------------------------------------------------------
  function spawnEnemy(kind, waveNo, opts = {}) {
    const stats = ENEMY_STATS[kind];
    if (!stats) return;
    const baseHp = 28 + waveNo * 18;
    const baseSpeed = 76 + waveNo * 7;
    const baseReward = 5 + waveNo;
    let hp = baseHp * stats.hp;
    let spd = baseSpeed * stats.speed;
    let reward = Math.max(2, Math.round(baseReward * stats.reward));
    if (opts.bossBoost) hp *= 1.14;
    if (currentEvent && currentEvent.id === 'goldRush') reward = Math.max(2, Math.round(reward * 1.6));
    if (currentEvent && currentEvent.id === 'bloodMoon') spd *= 1.06;
    const x = opts.x ?? PATH[0][0];
    const y = opts.y ?? PATH[0][1];
    const wp = opts.wp ?? 1;
    enemies.push({
      x, y, wp, hp, maxHp: hp, speed: spd, reward, kind, radius: stats.radius,
      armor: !!stats.armor, boss: !!stats.boss, enraged: false,
      slowUntil: 0, slowFactor: 0.5, burnUntil: 0, burnDps: 0, stunUntil: 0,
      dist: opts.dist ?? 0, dead: false, reached: false, hitFlash: 0,
      size: stats.size, walkTime: Math.random() * 10, walkFps: stats.walkFps || 8, barLift: stats.barLift || 31,
      bobOffset: Math.random() * 10, burnFxTimer: Math.random() * 0.2,
      reachedLifeLoss: stats.boss ? 4 : 1
    });
  }

  function killEnemy(e, now) {
    if (e.dead) return;
    e.dead = true;
    combat.defeat(e, now);
    totalKills++;
    gold += e.reward;
    goldEarned += e.reward;
    addFloater(e.x, e.y - 18, `+${e.reward}`, '#ffd166', 13);
    spawnParticles(e.x, e.y, e.boss ? 36 : 10, {
      color: e.boss ? '#ff8a5c' : '#ffd166',
      speed: e.boss ? 190 : 90,
      life: e.boss ? 0.95 : 0.55,
      size: e.boss ? 5 : 3,
      gravity: 50,
      glow: true
    });
    if (e.boss) {
      shake = Math.max(shake, 16);
      addRing(e.x, e.y, 20, 160, 'rgba(255,135,95,.75)', 0.8, 5);
      sfx('boss');
    }
    sfx('coin');
    updateHud();
  }

  function bossEnrage(e, now) {
    if (e.enraged) return;
    e.enraged = true;
    e.speed *= 1.32;
    e.slowUntil = 0;
    addRing(e.x, e.y, 24, 140, 'rgba(255,90,80,.8)', 0.65, 5);
    shake = Math.max(shake, 9);
    showBanner('Boss phase', 'Ogre Warlord enrages!', 'He summons guards and moves faster.', 2600);
    sfx('boss');
    for (let i = 0; i < 4; i++) {
      spawnEnemy('goblin', wave, {
        x: e.x + Math.cos(i * Math.PI / 2) * 26,
        y: e.y + Math.sin(i * Math.PI / 2) * 26,
        wp: e.wp, dist: e.dist
      });
    }
  }

  function damageEnemy(e, amount, type, now, opts = {}) {
    if (e.dead) return 0;
    let dmg = amount;
    if (e.armor) {
      if (type === 'physical') dmg *= 0.72;
      else if (type === 'magic') dmg *= 1.35;
    }
    dmg = Math.max(0.1, dmg);
    e.hp -= dmg;
    e.hitFlash = Math.max(e.hitFlash, 0.11);
    if (opts.slow) {
      e.slowUntil = Math.max(e.slowUntil, now + (opts.slowDur || 1.4));
      e.slowFactor = Math.min(e.slowFactor, opts.slow);
    }
    if (opts.burn) {
      e.burnDps = Math.max(e.burnDps, opts.burn.dps);
      e.burnUntil = Math.max(e.burnUntil, now + opts.burn.dur);
    }
    if (opts.stunUntil) e.stunUntil = Math.max(e.stunUntil, opts.stunUntil);
    if (opts.showDamage) {
      addFloater(e.x + (Math.random() * 14 - 7), e.y - 22, opts.crit ? `✦ ${Math.round(dmg)}` : String(Math.round(dmg)), opts.crit ? '#fff2a8' : '#f4f8ff', opts.crit ? 14 : 11);
    }
    if (e.boss && !e.enraged && e.hp <= e.maxHp * 0.5) bossEnrage(e, now);
    if (e.hp <= 0) killEnemy(e, now);
    return dmg;
  }

  function damageAt(x, y, radius, amount, type, now, opts = {}, hitSet = null) {
    let hits = 0;
    for (const e of enemies) {
      if (e.dead) continue;
      if (hitSet && hitSet.has(e)) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy <= (radius + e.radius) * (radius + e.radius)) {
        if (hitSet) hitSet.add(e);
        damageEnemy(e, amount, type, now, opts);
        hits++;
      }
    }
    return hits;
  }

  function findTarget(t, exclude = null, maxRange = t.range) {
    let target = null, best = -Infinity;
    const rangeSq = maxRange * maxRange;
    for (const e of enemies) {
      if (e.dead || e === exclude) continue;
      const dx = e.x - t.x, dy = e.y - t.y;
      if (dx * dx + dy * dy > rangeSq) continue;
      if (e.dist > best) { best = e.dist; target = e; }
    }
    return target;
  }

  function spawnParticles(x, y, count, opts = {}) {
    const {
      color = '#ffd166', speed = 80, life = 0.5, size = 3, gravity = 0, glow = false,
      spread = TAU, angle = 0, random = true
    } = opts;
    for (let i = 0; i < count; i++) {
      const a = random ? Math.random() * TAU : angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.35 + Math.random() * 0.8);
      particles.push({
        x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opts.up || 0),
        life: life * (0.65 + Math.random() * 0.65), max: life,
        size: size * (0.6 + Math.random() * 0.7), color, gravity, glow
      });
    }
    if (particles.length > 620) particles.splice(0, particles.length - 620);
  }

  function addRing(x, y, r0, r1, color, life = 0.45, width = 2.5, fill = false) {
    rings.push({ x, y, r0, r1, color, life, max: life, width, fill });
  }

  function addFlash(x, y, radius, color, life = 0.22) {
    rings.push({ x, y, r0: radius * 0.25, r1: radius, color, life, max: life, width: 0, fill: true });
  }

  function addBeam(x1, y1, x2, y2, color, width = 2, life = 0.16) {
    const points = [{ x: x1, y: y1 }];
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist, ny = dx / dist;
    const segments = Math.max(3, Math.floor(dist / 24));
    for (let i = 1; i < segments; i++) {
      const f = i / segments;
      const jitter = (Math.random() - 0.5) * 16;
      points.push({ x: x1 + dx * f + nx * jitter, y: y1 + dy * f + ny * jitter });
    }
    points.push({ x: x2, y: y2 });
    beams.push({ points, color, width, life, max: life });
  }

  function addFloater(x, y, text, color = '#fff', size = 12) {
    floaters.push({ x, y, text, color, size, life: 0.8, max: 0.8, vy: -28 });
    if (floaters.length > 90) floaters.splice(0, floaters.length - 90);
  }

  // ---------------------------------------------------------------------------
  // Waves / events
  // ---------------------------------------------------------------------------
  function callWave(early = false) {
    if (gameState !== 'playing' || waveActive || wave >= TOTAL_WAVES) return;
    if (early && nextWaveTimer > 0.8) {
      gold += 15;
      addFloater(335, 70, '+15 early call', '#ffd166', 22);
      addRing(335, 70, 12, 60, 'rgba(255,209,102,.65)', 0.5, 2.5);
    }
    wave++;
    currentEvent = EVENTS[waveEvents[wave - 1]];
    waveQueue = buildWaveQueue(wave, currentEvent);
    spawnIndex = 0;
    spawnTimer = 0.2;
    spawnInterval = Math.max(0.24, 0.44 - wave * 0.022) * (currentEvent.id === 'wolfPack' ? 0.72 : 1);
    waveActive = true;
    nextWaveTimer = 0;
    eventTimer = currentEvent.id === 'meteorShower' ? 1.4 : 0;
    setEventChip(currentEvent);

    if (currentEvent.id === 'supplyDrop') {
      gold += 70;
      addFloater(335, 110, '+70 supply', '#ffe08a', 22);
      for (let i = 0; i < 20; i++) {
        particles.push({
          x: 335 + (Math.random() - 0.5) * 90, y: 105 + Math.random() * 30,
          vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 80,
          life: 0.9 + Math.random() * 0.4, max: 1.1, size: 3 + Math.random() * 2,
          color: '#ffd166', gravity: 90, glow: true
        });
      }
    }
    if (currentEvent.id === 'bloodMoon') {
      shake = Math.max(shake, 5);
      sfx('boss');
    }

    showBanner(`Tide event · Wave ${wave}`, `${currentEvent.icon} ${currentEvent.name}`, currentEvent.desc, 3900);
    setHint(`Wave ${wave} incoming — ${currentEvent.name}.`);
    updateHud();
    sfx('event');
  }

  function triggerMeteor(now) {
    const alive = enemies.filter(e => !e.dead);
    if (!alive.length) return;
    const target = alive[Math.floor(Math.random() * alive.length)];
    const tx = target.x + (Math.random() - 0.5) * 24;
    const ty = target.y + (Math.random() - 0.5) * 16;
    meteors.push({ sx: tx + 150, sy: ty - 280, tx, ty, t: 0, dur: 0.72, radius: 66, damage: 36 });
  }

  // ---------------------------------------------------------------------------
  // Abilities
  // ---------------------------------------------------------------------------
  function useRally() {
    if (gameState !== 'playing' || rallyCooldown > 0) return;
    rallyTime = 6;
    rallyCooldown = 24;
    for (const t of towers) addRing(t.x, t.y, 10, 42, 'rgba(255,209,102,.65)', 0.55, 2);
    addFloater(W / 2, 120, 'RALLY!', '#ffe08a', 19);
    setHint('Rally! All towers fire 60% faster for 6 seconds.');
    showBanner('Heroic order', 'Rally!', 'All towers fire 60% faster for 6 seconds.', 1800);
    sfx('rally');
    updateHud();
  }

  function useNova() {
    if (gameState !== 'playing' || novaCooldown > 0) return;
    novaCooldown = 28;
    novaFlash = 0.8;
    for (const e of enemies) {
      if (e.dead) continue;
      e.slowUntil = Math.max(e.slowUntil, nowSec + 2.7);
      e.slowFactor = Math.min(e.slowFactor, 0.32);
    }
    addRing(W / 2, H / 2, 40, 720, 'rgba(123,216,255,.8)', 0.7, 4);
    addFloater(W / 2, 110, 'FROST NOVA!', '#bde6ff', 19);
    setHint('Frost Nova! Every enemy is frozen in place for a moment.');
    showBanner('Heroic order', 'Frost Nova!', 'All enemies are chilled and slowed.', 1800);
    shake = Math.max(shake, 3);
    sfx('nova');
    updateHud();
  }

  // ---------------------------------------------------------------------------
  // Tower actions
  // ---------------------------------------------------------------------------
  function buildTower(spot) {
    const base = TYPES[selectedType];
    if (!base) return;
    if (gold < base.cost) { setHint(`Not enough gold for ${base.name}.`); return; }
    if (towers.some(t => t.spot === spot)) return;
    gold -= base.cost;
    const t = {
      spot, x: spot.x, y: spot.y, base, level: 1, cooldown: 0.15,
      ...statsFor(base, 1)
    };
    towers.push(t);
    selectedTower = t;
    addRing(spot.x, spot.y, 8, 42, 'rgba(255,209,102,.75)', 0.45, 2);
    spawnParticles(spot.x, spot.y + 10, 8, { color: '#ffd166', speed: 55, life: 0.4, size: 2.5, up: 12 });
    setHint(`${base.name} built. Click another spot, or upgrade it below.`);
    sfx('build');
    updateHud();
  }

  function upgradeSelected() {
    if (!selectedTower || selectedTower.level >= 3) return;
    const t = selectedTower;
    const cost = upgradeCost(t);
    if (gold < cost) { setHint('Not enough gold for that upgrade.'); return; }
    gold -= cost;
    const oldRange = t.range;
    t.upgradeFrom = t.level;
    t.level++;
    t.upgradeStart = nowSec;
    Object.assign(t, statsFor(t.base, t.level));

    // Range ring grows to the new radius, then the burst/beam/label make the upgrade read clearly.
    rings.push({ x: t.x, y: t.y, r0: oldRange, r1: t.range, color: 'rgba(255,231,150,.78)', life: 0.9, max: 0.9, width: 2.3 });
    addRing(t.x, t.y, 14, 70, 'rgba(255,218,120,.9)', 0.68, 3.4);
    addFlash(t.x, t.y - 20, 54, 'rgba(255,235,160,.42)', 0.34);
    spawnParticles(t.x, t.y - 22, 28, {
      color: '#ffe08a', speed: 100, life: 1.05, size: 3.1, gravity: -48, glow: true, up: 112
    });
    spawnParticles(t.x, t.y - 12, 12, {
      color: t.base.color, speed: 75, life: 0.85, size: 2.7, gravity: -22, glow: true, up: 78
    });
    shake = Math.max(shake, 5);
    setHint(`${t.base.name} upgraded to level ${t.level}${t.level === 3 ? ' — MAX LEVEL!' : '.'}`);
    sfx('upgrade');
    updateHud();
  }

  const firePoints = { archer: .64, cannon: .57, frost: .64, tesla: .73, flame: .56 };
  function launchHeight(t) {
    return t.y - towerHeight(t, t.level) * firePoints[t.base.key];
  }

  function fireTower(t, now) {
    if (t.base.key === 'tesla') return fireTesla(t, now);
    if (t.base.key === 'flame') return fireFlame(t, now);
    const target = findTarget(t);
    if (!target) return false;

    const muzzle = launchHeight(t);
    if (t.base.key === 'archer') {
      const targets = [target];
      if (t.multi > 1) targets.push(findTarget(t, target) || target);
      targets.forEach((tg, i) => {
        projectiles.push({
          x: t.x + (i === 0 ? -8 : 8), y: muzzle - i * 5, target: tg,
          damage: t.damage, splash: 0, slow: 0, slowDur: 0, speed: t.base.projSpeed,
          color: t.base.color, type: 'archer', stun: 0, trailTimer: 0, offset: i * 0.03
        });
      });
      spawnParticles(t.x, muzzle, 2, { color: '#e8fff8', speed: 35, life: 0.18, size: 1.6, random: false, angle: -1.1, spread: 1.6 });
      sfx('arrow');
      return true;
    }

    if (t.base.key === 'cannon') {
      projectiles.push({
        x: t.x, y: muzzle, target, damage: t.damage, splash: t.splash, slow: 0, slowDur: 0,
        speed: t.base.projSpeed, color: t.base.color, type: 'cannon', stun: t.stun, trailTimer: 0, offset: 0
      });
      spawnParticles(t.x, muzzle, 6, { color: '#ffcf87', speed: 70, life: 0.3, size: 2.2, up: 14 });
      sfx('cannon');
      return true;
    }

    if (t.base.key === 'frost') {
      projectiles.push({
        x: t.x, y: muzzle, target, damage: t.damage, splash: t.splash, slow: t.slow,
        slowDur: t.slowDur, speed: t.base.projSpeed, color: t.base.color, type: 'frost',
        stun: 0, trailTimer: 0, offset: 0
      });
      spawnParticles(t.x, muzzle, 3, { color: '#b9ecff', speed: 34, life: 0.25, size: 1.8, random: false, angle: -1.4, spread: 1.2 });
      sfx('frost');
      return true;
    }
    return false;
  }

  // Wolf frames have a low torso and transparent space above the back.
  function aimY(enemy) {
    return enemy.y + (enemy.kind === 'wolf' ? 10 : -7);
  }

  function fireTesla(t, now) {
    const first = findTarget(t);
    if (!first) return false;
    const hit = new Set();
    let current = first;
    let damage = t.damage;
    let fromX = t.x, fromY = launchHeight(t);
    const maxHops = t.chain || 3;
    for (let hop = 0; hop < maxHops && current; hop++) {
      hit.add(current);
      addBeam(fromX, fromY, current.x, aimY(current), '#c4b5fd', 4.2, 0.26);

      addFlash(current.x, aimY(current), 26, 'rgba(210,196,255,.55)', 0.16);
      damageEnemy(current, damage, 'magic', now, { showDamage: hop === 0 });
      spawnParticles(current.x, aimY(current), 5, { color: '#d8c8ff', speed: 55, life: 0.25, size: 2 });
      fromX = current.x; fromY = aimY(current);
      damage *= 0.72;
      let next = null, best = Infinity;
      for (const e of enemies) {
        if (e.dead || hit.has(e)) continue;
        const d = Math.hypot(e.x - current.x, e.y - current.y);
        if (d <= 86 && d < best) { best = d; next = e; }
      }
      current = next;
    }
    addRing(t.x, launchHeight(t), 8, 36, 'rgba(185,164,255,.75)', 0.25, 2);
    spawnParticles(t.x, launchHeight(t), 4, { color: '#e2d9ff', speed: 60, life: 0.2, size: 2 });
    sfx('tesla');
    return true;
  }

  function fireFlame(t, now) {
    const target = findTarget(t, null, t.range + 8);
    if (!target) return false;
    const ox = t.x, oy = launchHeight(t);
    const angle = Math.atan2(target.y - oy, target.x - ox);
    const range = t.range + 14;
    const spread = t.base.cone || 0.52;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - ox, dy = e.y - oy;
      const d = Math.hypot(dx, dy);
      if (d > range + e.radius) continue;
      let da = Math.atan2(dy, dx) - angle;
      while (da > Math.PI) da -= TAU;
      while (da < -Math.PI) da += TAU;
      if (Math.abs(da) <= spread / 2 + Math.atan2(e.radius, Math.max(24, d))) {
        damageEnemy(e, t.damage, 'fire', now, { burn: { dps: t.burn, dur: 2.2 } });
      }
    }
    cones.push({ x: ox, y: oy, angle, range, spread, life: 0.42, max: 0.42, color: t.base.color });
    for (let i = 0; i < 5; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const d = 18 + Math.random() * range * 0.8;
      particles.push({
        x: ox + Math.cos(a) * d * 0.35, y: oy + Math.sin(a) * d * 0.35,
        vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 20,
        life: 0.3 + Math.random() * 0.35, max: 0.65, size: 2.2 + Math.random() * 2.6,
        color: Math.random() < 0.5 ? '#ff7a30' : '#ffd166', gravity: -18, glow: true
      });
    }
    sfx('flame');
    return true;
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------
  function update(dt, now) {
    if (gameState !== 'playing') return;

    hudTick -= dt;
    if (hudTick <= 0) { hudTick = 0.16; updateHud(); }

    rallyTime = Math.max(0, rallyTime - dt);
    rallyCooldown = Math.max(0, rallyCooldown - dt);
    novaCooldown = Math.max(0, novaCooldown - dt);
    shake = Math.max(0, shake - dt * 22);
    novaFlash = Math.max(0, novaFlash - dt * 2.2);

    // Auto-start the next wave after a short breather.
    if (!waveActive && wave < TOTAL_WAVES) {
      nextWaveTimer -= dt;
      if (nextWaveTimer <= 0) callWave(false);
    }

    // Spawning.
    if (waveActive && spawnIndex < waveQueue.length) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy(waveQueue[spawnIndex++], wave, { bossBoost: waveQueue[spawnIndex - 1] === 'ogre' });
        spawnTimer = spawnInterval;
      }
    }

    // Meteor event.
    if (waveActive && currentEvent && currentEvent.id === 'meteorShower') {
      eventTimer -= dt;
      if (eventTimer <= 0) {
        eventTimer = 2.2;
        triggerMeteor(now);
      }
    }

    // Enemy movement + burn.
    for (const e of enemies) {
      if (e.dead) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.burnUntil > now) {
        const burnDmg = e.burnDps * dt;
        e.hp -= burnDmg;
        e.burnFxTimer -= dt;
        if (e.burnFxTimer <= 0) {
          e.burnFxTimer = 0.16;
          particles.push({
            x: e.x + (Math.random() - 0.5) * 14, y: e.y - 12,
            vx: (Math.random() - 0.5) * 18, vy: -38 - Math.random() * 24,
            life: 0.35, max: 0.35, size: 2 + Math.random() * 1.5,
            color: Math.random() < 0.5 ? '#ff8a3d' : '#ffd06a', gravity: -10, glow: true
          });
        }
        if (e.hp <= 0) { killEnemy(e, now); continue; }
      } else {
        e.burnDps = 0;
      }
      const chilled = e.slowUntil > now;
      const stunned = e.stunUntil > now;
      const move = stunned ? 0 : e.speed * (chilled ? e.slowFactor : 1) * dt;
      if (move > 0) e.walkTime += dt * (chilled ? e.slowFactor : 1);
      let remaining = move;
      while (remaining > 0 && !e.dead) {
        const dest = PATH[e.wp];
        if (!dest) {
          e.dead = true;
          e.reached = true;
          lives -= e.reachedLifeLoss;
          addFloater(e.x, e.y - 16, `-${e.reachedLifeLoss} life`, '#ff7a7a', 14);
          addRing(e.x, e.y, 8, 44, 'rgba(255,107,107,.75)', 0.4, 2.5);
          updateHud();
          if (lives <= 0) { end(false); return; }
          break;
        }
        const dx = dest[0] - e.x, dy = dest[1] - e.y;
        const d = Math.hypot(dx, dy);
        if (d <= remaining) {
          e.x = dest[0]; e.y = dest[1]; e.wp++;
          e.dist += d; remaining -= d;
        } else if (d > 0) {
          e.x += dx / d * remaining; e.y += dy / d * remaining; e.dist += remaining; remaining = 0;
        } else {
          e.wp++;
        }
      }
    }

    // Towers.
    for (const t of towers) {
      t.cooldown -= dt;
      if (t.cooldown > 0) continue;
      const fired = fireTower(t, now);
      if (fired) {
        t.cooldown = t.rate * towerRateMult();
        t.lastFire = now;
      } else {
        t.cooldown = 0;
      }
    }

    // Projectiles.
    for (const p of projectiles) {
      p.offset -= dt;
      if (p.offset > 0) continue;
      if (!p.target || p.target.dead) { p.dead = true; continue; }
      const tx = p.target.x, ty = aimY(p.target);
      const dx = tx - p.x, dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      const move = p.speed * dt;
      p.travel = (p.travel || 0) + move;
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = p.type === 'cannon' ? 0.035 : (p.type === 'frost' ? 0.045 : 0.06);
        particles.push({
          x: p.x, y: p.y, vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16,
          life: p.type === 'cannon' ? 0.35 : 0.22, max: p.type === 'cannon' ? 0.35 : 0.22,
          size: p.type === 'cannon' ? 3.2 : 1.9, color: p.color, gravity: p.type === 'cannon' ? -8 : 0, glow: true
        });
      }
      if (d <= move + 4) {
        p.x = tx; p.y = ty; p.dead = true;
        if (p.type === 'cannon') {
          damageAt(p.x, p.y, p.splash, p.damage, 'physical', now, { showDamage: true, stunUntil: p.stun ? now + p.stun : 0 });
          addFlash(p.x, p.y, p.splash + 14, 'rgba(255,205,120,.55)', 0.22);
          addRing(p.x, p.y, 10, p.splash + 28, 'rgba(255,183,71,.9)', 0.56, 4);
          addRing(p.x, p.y, 4, p.splash * 0.7, 'rgba(255,240,190,.95)', 0.38, 2.8);
          spawnParticles(p.x, p.y, 28, { color: '#ffb347', speed: 210, life: 0.65, size: 4, gravity: 85, glow: true });
          spawnParticles(p.x, p.y, 12, { color: '#9aa7bd', speed: 90, life: 0.85, size: 5, gravity: -22 });
          shake = Math.max(shake, p.stun ? 10 : 7);
          sfx('cannon');
        } else if (p.type === 'frost') {
          if (p.splash > 0) damageAt(p.x, p.y, p.splash, p.damage, 'cold', now, { slow: p.slow, slowDur: p.slowDur });
          else damageEnemy(p.target, p.damage, 'cold', now, { slow: p.slow, slowDur: p.slowDur });
          addFlash(p.x, p.y, (p.splash || 22) + 4, 'rgba(160,232,255,.5)', 0.2);
          addRing(p.x, p.y, 5, (p.splash || 18) + 26, 'rgba(123,216,255,.9)', 0.52, 3);
          addRing(p.x, p.y, 12, (p.splash || 18) + 8, 'rgba(225,248,255,.85)', 0.3, 2);
          spawnParticles(p.x, p.y, 18, { color: '#b9ecff', speed: 120, life: 0.55, size: 2.8, gravity: 35, glow: true });
        } else {
          const crit = Math.random() < 0.14;
          damageEnemy(p.target, p.damage * (crit ? 1.8 : 1), 'physical', now, { showDamage: crit, crit });
          spawnParticles(p.x, p.y, crit ? 16 : 8, { color: crit ? '#fff2a8' : '#c8fff0', speed: crit ? 155 : 95, life: 0.34, size: crit ? 3.2 : 2.2, glow: true });
          addFlash(p.x, p.y, crit ? 22 : 13, crit ? 'rgba(255,242,168,.6)' : 'rgba(200,255,240,.42)', 0.16);
          sfx(crit ? 'crit' : 'hit');
        }
      } else {
        p.x += dx / d * move; p.y += dy / d * move;
      }
    }

    // Meteors.
    for (const m of meteors) {
      m.t += dt;
      if (m.t >= m.dur && !m.done) {
        m.done = true;
        damageAt(m.tx, m.ty, m.radius, m.damage, 'fire', now, { showDamage: true, burn: { dps: 4, dur: 2.2 } });
        addFlash(m.tx, m.ty, m.radius + 10, 'rgba(255,185,90,.55)', 0.26);
        addRing(m.tx, m.ty, 12, m.radius + 42, 'rgba(255,150,64,.95)', 0.7, 5);
        addRing(m.tx, m.ty, 5, m.radius * 0.7, 'rgba(255,240,180,.95)', 0.42, 3);
        spawnParticles(m.tx, m.ty, 26, { color: Math.random() < 0.5 ? '#ff9b42' : '#ffe08a', speed: 210, life: 0.7, size: 3.8, gravity: 65, glow: true });
        spawnParticles(m.tx, m.ty, 10, { color: '#8d91a3', speed: 80, life: 0.9, size: 5, gravity: -25 });
        shake = Math.max(shake, 10);
        sfx('meteor');
      }
    }

    // Fx lifetimes.
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt;
    }
    for (const r of rings) r.life -= dt;
    for (const b of beams) b.life -= dt;
    for (const c of cones) c.life -= dt;
    for (const f of floaters) { f.life -= dt; f.y += f.vy * dt; }
    for (const fx of effects) fx.life -= dt;

    effects = effects.filter(fx => fx.life > 0);
    particles = particles.filter(p => p.life > 0);
    rings = rings.filter(r => r.life > 0);
    beams = beams.filter(b => b.life > 0);
    cones = cones.filter(c => c.life > 0);
    floaters = floaters.filter(f => f.life > 0);
    meteors = meteors.filter(m => !m.done);
    projectiles = projectiles.filter(p => !p.dead);
    enemies = enemies.filter(e => !e.dead);

    if (lives <= 0 && gameState === 'playing') { end(false); return; }

    if (waveActive && spawnIndex >= waveQueue.length && enemies.length === 0) {
      waveActive = false;
      document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action: 'level', level: wave } }));
      if (wave >= TOTAL_WAVES) { updateHud(); end(true); return; }
      nextWaveTimer = 5;
      const nextEv = EVENTS[waveEvents[wave]];
      setHint(`Wave ${wave} cleared! Next: ${nextEv.name} — call it early for +15 gold.`);
      addRing(W / 2, H / 2, 24, 220, 'rgba(183,255,138,.5)', 0.6, 2.5);
      updateHud();
      sfx('upgrade');
    }
  }

  // ---------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawFallbackPath() {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 54;
    ctx.beginPath(); ctx.moveTo(PATH[0][0], PATH[0][1]); for (let i = 1; i < PATH.length; i++) ctx.lineTo(PATH[i][0], PATH[i][1]); ctx.stroke();
    ctx.strokeStyle = '#2e4062'; ctx.lineWidth = 46;
    ctx.beginPath(); ctx.moveTo(PATH[0][0], PATH[0][1]); for (let i = 1; i < PATH.length; i++) ctx.lineTo(PATH[i][0], PATH[i][1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(201,255,122,.45)'; ctx.lineWidth = 2; ctx.setLineDash([10, 12]);
    ctx.beginPath(); ctx.moveTo(PATH[0][0], PATH[0][1]); for (let i = 1; i < PATH.length; i++) ctx.lineTo(PATH[i][0], PATH[i][1]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawGate(now) {
    const img = IMG.gate;
    const anchorX = 882, groundY = 450;
    ctx.save();
    if (imgReady(img)) {
      const h = 115;
      const w = h * img.naturalWidth / img.naturalHeight;
      light.cast(ctx, img, anchorX, groundY - 14, h);
      light.contact(ctx, anchorX, groundY - 14, w * .58, 24);
      ctx.drawImage(img, anchorX - w / 2, groundY - h, w, h);
      const flicker = 0.5 + 0.5 * Math.sin(now * 9.3);
      for (const [dx, dy, r] of [[-38, -42, 21], [40, -44, 19]]) {
        const gx = anchorX + dx, gy = groundY + dy;
        const glow = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
        glow.addColorStop(0, `rgba(255,206,120,${0.34 + flicker * 0.16})`);
        glow.addColorStop(0.45, 'rgba(255,145,55,.14)');
        glow.addColorStop(1, 'rgba(255,100,30,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill();
      }
    } else {
      // Simple procedural fallback if the gate sprite fails to load.
      const gx = 905, gy = 405;
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath(); ctx.ellipse(gx, gy + 35, 52, 13, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4d5670'; roundRect(gx - 44, gy - 42, 88, 88, 12); ctx.fill();
      ctx.fillStyle = '#202a40'; roundRect(gx - 17, gy - 8, 34, 52, 8); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(gx - 32, gy - 48, 64, 6);
    }
    ctx.restore();
  }

  function drawMap(now) {
    const mapReady = imgReady(IMG.map);
    if (mapReady) {
      ctx.drawImage(IMG.map, 0, 0, W, H);
      // Subtle twilight grade keeps the painted map readable but less flat.
      const grade = ctx.createLinearGradient(0, 0, W, H);
      grade.addColorStop(0, 'rgba(255,183,100,.11)');
      grade.addColorStop(0.45, 'rgba(4,14,28,.06)');
      grade.addColorStop(1, 'rgba(30,62,110,.22)');
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = grade; ctx.fillRect(0, 0, W, H); ctx.restore();
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0d1c28'); bg.addColorStop(0.55, '#102a2c'); bg.addColorStop(1, '#0a1420');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(23,199,182,.06)';
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(80 + i * 110, 60 + (i % 3) * 150, 80, 38, 0.3, 0, TAU); ctx.fill(); }
      drawFallbackPath();
    }
    drawGate(now);

    // Animated spawn portal at the top-left road entrance.
    const px = 8, py = 100;
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(now * 4.2);
    const portalGlow = ctx.createRadialGradient(px, py, 2, px, py, 54);
    portalGlow.addColorStop(0, `rgba(255,220,160,${0.75 + pulse * 0.15})`);
    portalGlow.addColorStop(0.35, 'rgba(255,107,107,.55)');
    portalGlow.addColorStop(1, 'rgba(255,60,90,0)');
    ctx.fillStyle = portalGlow;
    ctx.beginPath(); ctx.ellipse(px, py, 46, 66, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,206,124,${0.55 + pulse * 0.3})`;
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(px, py, 20 + pulse * 2, 38, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,110,110,.65)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(px, py, 11, 23, Math.sin(now * 1.2) * 0.25, 0, TAU); ctx.stroke();
    ctx.restore();

    // Fireflies / drifting motes.
    ctx.save();
    for (let i = 0; i < 34; i++) {
      const bx = (i * 137.7 + now * (6 + (i % 5) * 3)) % W;
      const by = 66 + (i * 83.3) % (H - 96) + Math.sin(now * 1.4 + i) * 9;
      const a = 0.14 + 0.24 * (0.5 + 0.5 * Math.sin(now * 2.2 + i * 1.9));
      ctx.fillStyle = currentEvent && currentEvent.id === 'bloodMoon'
        ? `rgba(255,118,108,${a})`
        : `rgba(210,255,165,${a})`;
      ctx.beginPath(); ctx.arc(bx, by, 1.1 + (i % 3) * 0.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawBuildSpots(now) {
    for (const s of SPOTS) {
      if (imgReady(IMG.pad)) {
        const padW = 105, padH = padW * IMG.pad.naturalHeight / IMG.pad.naturalWidth;
        ctx.save();
        light.contact(ctx, s.x + 3, s.y + 6, 56, 28);
        ctx.drawImage(light.tint(IMG.pad, true), s.x - padW / 2, s.y - padH / 2 + 3, padW, padH);
        ctx.restore();
      }
      if (towers.some(t => t.spot === s)) continue;
      const active = selectedType != null;
      const hovered = hoverSpot === s;
      const pulse = active ? 0.5 + 0.5 * Math.sin(now * 5) : 0;
      if (hovered) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,236,170,.95)';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = 'rgba(255,209,102,.8)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, SPOT_RX + pulse * 2, SPOT_RY + pulse, 0, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,209,102,.16)';
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = active || hovered ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.45)';
      ctx.shadowColor = '#001832'; ctx.shadowBlur = 5;
      ctx.fillRect(s.x - 2, s.y - 9, 4, 18);
      ctx.fillRect(s.x - 9, s.y - 2, 18, 4);
      ctx.restore();
    }
  }

  function drawRangePreview() {
    if (!selectedTower) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,236,170,.85)';
    ctx.fillStyle = 'rgba(255,236,170,.07)';
    ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.arc(selectedTower.x, selectedTower.y, selectedTower.range, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawUpgradeAura(t, upAge, now) {
    const beamAlpha = clamp(upAge / 0.12, 0, 1) * clamp((1.35 - upAge) / 0.55, 0, 1);
    if (beamAlpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = beamAlpha * 0.82;
    const grad = ctx.createLinearGradient(0, t.y - 172, 0, t.y + 34);
    grad.addColorStop(0, 'rgba(255,235,170,0)');
    grad.addColorStop(0.3, 'rgba(255,224,130,.38)');
    grad.addColorStop(0.6, 'rgba(255,250,220,.85)');
    grad.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(t.x - 25, t.y + 32);
    ctx.lineTo(t.x - 15, t.y - 170);
    ctx.lineTo(t.x + 15, t.y - 170);
    ctx.lineTo(t.x + 25, t.y + 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,235,.7)';
    ctx.fillRect(t.x - 3.2, t.y - 166, 6.4, 196);

    ctx.translate(t.x, t.y + 10);
    ctx.rotate(now * 1.9);
    ctx.globalAlpha = beamAlpha * 0.85;
    ctx.strokeStyle = 'rgba(255,224,130,.95)';
    ctx.lineWidth = 2.1;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.ellipse(0, 0, 48, 32, 0, 0, TAU); ctx.stroke();
    ctx.rotate(-now * 3.4);
    ctx.strokeStyle = 'rgba(255,255,235,.7)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 7]);
    ctx.beginPath(); ctx.ellipse(0, 0, 38, 25, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function towerHeight(t, level) {
    const base = { archer: 95, cannon: 80, frost: 85, flame: 91, tesla: 96 };
    return Math.min(base[t.base.key] + 4 * (level - 1), t.y / .82);
  }

  function drawTower(t, now) {
    const upAge = t.upgradeStart != null ? now - t.upgradeStart : 999;
    const upgrading = upAge >= 0 && upAge < 1.35;
    let showLevel = t.level;
    if (upgrading && upAge < 0.32) showLevel = t.upgradeFrom || t.level;
    const spr = towerImage(t.base.key, showLevel);
    // Keep each footprint inside the stone rim, including the wider cannons.
    const height = towerHeight(t, showLevel);
    light.cast(ctx, spr, t.x, t.y, height);
    light.contact(ctx, t.x + 1, t.y, 32, 15);

    if (selectedTower === t) {
      ctx.save();
      ctx.strokeStyle = upgrading ? 'rgba(255,240,180,1)' : 'rgba(255,248,210,.95)';
      ctx.lineWidth = upgrading ? 3 : 2.5;
      ctx.shadowColor = 'rgba(255,209,102,.65)'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.ellipse(t.x, t.y, 36, 19, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    if ((currentEvent && currentEvent.id === 'manaSurge' && waveActive) || rallyTime > 0) {
      ctx.save();
      ctx.strokeStyle = rallyTime > 0 ? 'rgba(255,209,102,.45)' : 'rgba(167,139,250,.5)';
      ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.ellipse(t.x, t.y + 8, 37 + Math.sin(now * 5 + t.x) * 2, 26, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    if (upgrading) drawUpgradeAura(t, upAge, now);

    ctx.save();
    ctx.translate(t.x, t.y);
    if (upgrading) {
      ctx.shadowColor = 'rgba(255,225,145,.95)';
      ctx.shadowBlur = 20 * clamp((1.3 - upAge) / 0.8, 0, 1);
    }
    if (spr) {
      ctx.drawImage(light.tint(spr), -height / 2, -height * .86, height, height);
    } else {
      ctx.translate(0, -30);
      ctx.shadowColor = t.base.color; ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(10,18,32,.96)'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = t.base.color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.stroke();
      ctx.fillStyle = t.base.color; ctx.font = '800 20px ui-sans-serif, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t.base.icon, 0, 1);
    }
    ctx.restore();

    if (t.lastFire != null) {
      const cannon = t.base.key === 'cannon';
      combat.launch(t.x, launchHeight(t), now - t.lastFire, cannon ? '#ffaf49' : t.base.color,
        cannon ? 32 : t.base.key === 'archer' ? 11 : 21);
    }

    // Level pips; the new pip pops during the upgrade.
    for (let i = 0; i < t.level; i++) {
      const isNewPip = upgrading && i === t.level - 1;
      const pop = isNewPip && upAge >= 0.32 && upAge < 0.9
        ? 1 + 1.6 * Math.max(0, 1 - Math.abs((upAge - 0.55) / 0.28))
        : 1;
      ctx.save();
      ctx.fillStyle = isNewPip && upAge >= 0.32 ? '#fff9dc' : '#ffe9a3';
      ctx.shadowColor = 'rgba(255,209,102,.9)'; ctx.shadowBlur = isNewPip ? 8 : 1;
      ctx.beginPath(); ctx.arc(t.x - (t.level - 1) * 4 + i * 8, t.y + 16, 2.6 * pop, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // 8-frame upgrade burst.
    if (upAge >= 0 && upAge < 1.05) {
      const idx = Math.min(7, Math.floor(upAge / 0.08));
      const fx = IMG[`fx-${idx + 1}`];
      if (imgReady(fx)) {
        ctx.save();
        ctx.globalAlpha = clamp(1 - Math.max(0, upAge - 0.72) / 0.32, 0, 1);
        const fxSize = 220;
        ctx.drawImage(fx, t.x - fxSize / 2, t.y - 68, fxSize, fxSize);
        ctx.restore();
      }
    }

    // Floating LEVEL label, kept on-screen for towers at the very top.
    if (upgrading) {
      const label = t.level === 3 ? 'MAX LEVEL' : `LEVEL ${t.level}`;
      const rise = Math.min(26, Math.max(0, upAge - 0.32) * 46);
      const labelY = t.y > 130 ? t.y - 88 - rise : t.y + 74 + rise;
      ctx.save();
      ctx.globalAlpha = clamp((1.35 - upAge) / 0.32, 0, 1);
      ctx.font = '900 18px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(18,11,4,.92)';
      ctx.strokeText(label, t.x, labelY);
      const textGrad = ctx.createLinearGradient(0, labelY - 18, 0, labelY + 4);
      textGrad.addColorStop(0, '#fffce6');
      textGrad.addColorStop(0.55, '#ffe08a');
      textGrad.addColorStop(1, '#ff9c3a');
      ctx.fillStyle = textGrad;
      ctx.fillText(label, t.x, labelY);
      ctx.font = '800 9px ui-sans-serif, system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeText('UPGRADE COMPLETE', t.x, labelY + 18);
      ctx.fillStyle = 'rgba(255,244,204,.92)';
      ctx.fillText('UPGRADE COMPLETE', t.x, labelY + 18);
      ctx.restore();
    }

    if (upgrading && upAge > 1.3) t.upgradeStart = null;
  }

  function drawEnemy(e, now) {
    const slowed = e.slowUntil > now;
    const enraged = e.boss && e.enraged;
    const frames = ENEMY_FRAMES[e.kind];
    let spr = enemySprite(e.kind);
    if (frames && frames.length) {
      const fi = ((Math.floor((e.walkTime || 0) * (e.walkFps || 8)) % frames.length) + frames.length) % frames.length;
      if (imgReady(frames[fi])) spr = frames[fi];
    }
    const size = e.size || (e.boss ? 84 : 46);
    const feet = e.y + size * .42;
    ctx.save();
    light.cast(ctx, spr, e.x, feet, size);
    light.contact(ctx, e.x, feet, size * .4, size * .12);

    if (enraged) {
      const aura = ctx.createRadialGradient(e.x, e.y, 6, e.x, e.y, 58);
      aura.addColorStop(0, 'rgba(255,90,72,.38)'); aura.addColorStop(1, 'rgba(255,90,72,0)');
      ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(e.x, e.y, 58, 0, TAU); ctx.fill();
    }
    if (slowed) {
      ctx.fillStyle = 'rgba(123,216,255,.16)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y - size * 0.08, size * 0.36, size * 0.4, 0, 0, TAU); ctx.fill();
    }

    if (imgReady(spr)) {
      e.pose = { sprite: spr, feet, size };
      if (e.hitFlash > 0 && !combat.reduced.matches) ctx.filter = 'brightness(1.45) saturate(1.1)';
      ctx.drawImage(spr, e.x - size / 2, feet - size * .93, size, size);
      ctx.filter = 'none';
    } else {
      ctx.translate(e.x, e.y);
      ctx.fillStyle = e.boss ? '#ff6b6b' : (slowed ? '#7cc7ff' : '#c9ff7a');
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0b1222';
      ctx.beginPath(); ctx.arc(-4, -2, 1.8, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(4, -2, 1.8, 0, TAU); ctx.fill();
    }

    if (slowed) {
      const power = Math.min(1, (e.slowUntil-now)*4);
      ctx.save();
      ctx.globalAlpha = power;
      combat.glow(e.x, feet-4, size*.42, '#58cfff', .45);
      for (let i=-2; i<=2; i++) {
        const x = e.x + i*size*.13;
        const y = feet + (2-Math.abs(i))*1.6;
        const h = size * (i%2 ? .27 : .17);
        ctx.fillStyle = '#7dd6f4ce';
        ctx.beginPath(); ctx.moveTo(x-4,y); ctx.lineTo(x+i*2,y-h); ctx.lineTo(x+4,y); ctx.fill();
        ctx.strokeStyle = '#e0faff'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(x-4,y); ctx.lineTo(x+i*2,y-h); ctx.stroke();
      }
      ctx.restore();
    }
    if (e.burnUntil > now) {
      combat.glow(e.x, feet-9, size*.5, '#ff6718', .38);
      if (!combat.reduced.matches) for (let i=0;i<4;i++) {
        const phase = (now*2.5+i*.23+e.bobOffset)%1;
        ctx.fillStyle = i%2 ? '#ffac33' : '#ffe49a';
        ctx.fillRect(e.x+Math.sin(i*4+phase)*size*.24,feet-4-phase*size*.7,2,4);
      }
    }

    ctx.restore();
  }

  function drawHealth(e) {
    if (!e.boss && e.hp === e.maxHp) return;
    ctx.save();
    // HP bar.
    const barW = e.boss ? 58 : 30;
    const barH = e.boss ? 7 : 5;
    const barY = e.y - (e.barLift || (e.boss ? 47 : 31));
    ctx.fillStyle = 'rgba(5,10,17,.78)';
    roundRect(e.x - barW / 2 - 1, barY - 1, barW + 2, barH + 2, 3); ctx.fill();
    const hpRatio = clamp(e.hp / e.maxHp, 0, 1);
    const barColor = e.boss ? '#ff7b6e' : (hpRatio > 0.35 ? '#c9ff7a' : '#ff6b6b');
    ctx.fillStyle = barColor;
    ctx.fillRect(e.x - barW / 2, barY, barW * hpRatio, barH);
    if (e.armor) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(e.x - barW / 2 - 6, barY - 2);
      ctx.lineTo(e.x - barW / 2 - 2, barY - 3.5);
      ctx.lineTo(e.x - barW / 2 + 2, barY - 2);
      ctx.lineTo(e.x - barW / 2, barY + 3);
      ctx.closePath(); ctx.fill();
    }
    if (e.boss) {
      ctx.fillStyle = '#ffe0c2';
      ctx.font = '800 10px ui-sans-serif, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(e.enraged ? 'OGRE WARLORD · ENRAGED' : 'OGRE WARLORD', e.x, barY - 7);
    }
    ctx.restore();
  }

  function drawProjectiles() {
    for (const p of projectiles) {
      if (p.offset > 0) continue;
      const angle = Math.atan2(p.target ? aimY(p.target) - p.y : 0, p.target ? p.target.x - p.x : 1);
      ctx.save();
      combat.trail(p.x, p.y, angle, Math.min(p.travel || 0, 34), p.color);
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      if (p.type === 'archer') {
        ctx.shadowColor = p.color; ctx.shadowBlur = 12;
        ctx.strokeStyle = p.color; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
        ctx.fillStyle = '#f8fffd'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(4, -3.2); ctx.lineTo(4, 3.2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(183,255,234,.6)'; ctx.fillRect(-18, -1, 10, 2);
      } else if (p.type === 'frost') {
        ctx.shadowColor = p.color; ctx.shadowBlur = 14;
        ctx.fillStyle = '#dff6ff'; ctx.rotate(nowSec * 5);
        ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 0); ctx.lineTo(0, 7); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = p.color; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        ctx.shadowColor = p.color; ctx.shadowBlur = 16;
        ctx.fillStyle = '#15110d'; ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, TAU); ctx.fill();
        ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawEffectsAndParticles(now) {
    // Ground rings.
    for (const r of rings) {
      const a = clamp(r.life / r.max, 0, 1);
      const radius = r.r0 + (r.r1 - r.r0) * (1 - a);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width;
      ctx.beginPath(); ctx.arc(r.x, r.y, radius, 0, TAU);
      if (r.fill) { ctx.fillStyle = r.color; ctx.fill(); }
      ctx.stroke();
      ctx.restore();
    }

    // The damage cone stays in simulation space. Render separate tapered jets.
    for (const c of cones) {
      const age = 1 - clamp(c.life / c.max, 0, 1);
      const fade = (1 - age) ** 1.4;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      const count = combat.reduced.matches ? 3 : 9;
      for (let i = 0; i < count; i++) {
        const side = (i / (count - 1) - .5) * 2;
        const phase = age * 10 + i * 2.4;
        const length = c.range * (.9 + .09*Math.cos(phase) - .09*Math.abs(side));
        const tip = length * Math.tan(c.spread * side * .47);
        const bend = tip * .56 + 6*Math.sin(phase);
        const width = (4 + 3*Math.cos(phase*.7)) * (1 + age);
        const jet = ctx.createLinearGradient(0,0,length,0);
        jet.addColorStop(0,'#fff7c5');
        jet.addColorStop(.28,'#ffbb39');
        jet.addColorStop(.66,'#ff5723c0');
        jet.addColorStop(1,'#ca2e0b00');
        ctx.fillStyle = jet;
        ctx.globalAlpha = fade * .78;
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.bezierCurveTo(length*.25, tip*.16-width, length*.6, bend-width*2, length, tip);
        ctx.bezierCurveTo(length*.6, bend+width*2, length*.28, tip*.2+width, 0, 0);
        ctx.fill();
        ctx.globalAlpha = fade;
        combat.glow(length*.54, bend, 12+width, '#ff7821', .21);
      }
      ctx.restore();
    }

    // Lightning beams.
    for (const b of beams) {
      const a = clamp(b.life / b.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.shadowColor = b.color; ctx.shadowBlur = 14;
      ctx.strokeStyle = b.color; ctx.lineWidth = b.width;
      ctx.beginPath();
      b.points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Meteors.
    for (const m of meteors) {
      const p = clamp(m.t / m.dur, 0, 1);
      const x = m.sx + (m.tx - m.sx) * p;
      const y = m.sy + (m.ty - m.sy) * p;
      ctx.save();
      // Telegraph.
      ctx.globalAlpha = 0.35 + 0.35 * p;
      ctx.strokeStyle = 'rgba(255,154,72,.9)'; ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.ellipse(m.tx, m.ty, m.radius * (0.75 + p * 0.25), m.radius * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      // Streak.
      const tailX = x + (m.sx - m.tx) * 0.28;
      const tailY = y + (m.sy - m.ty) * 0.28;
      const g = ctx.createLinearGradient(x, y, tailX, tailY);
      g.addColorStop(0, 'rgba(255,244,196,1)'); g.addColorStop(0.35, 'rgba(255,144,55,.9)'); g.addColorStop(1, 'rgba(255,82,30,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 9 * (0.7 + p * 0.5); ctx.lineCap = 'round';
      ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tailX, tailY); ctx.stroke();
      ctx.fillStyle = '#fff3c4'; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.arc(x, y, 7 + p * 3, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // Particles.
    for (const p of particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.glow) { ctx.shadowColor = p.color; ctx.shadowBlur = 8; }
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.7 + a * 0.3), 0, TAU); ctx.fill();
      ctx.restore();
    }

    // Floating combat text.
    for (const f of floaters) {
      const a = clamp(f.life / f.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.font = `800 ${f.size}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,7,14,.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (!combat.reduced.matches && shake > 0 && gameState === 'playing') {
      const sx = (Math.random() - 0.5) * shake;
      const sy = (Math.random() - 0.5) * shake;
      ctx.translate(sx - shake, sy - shake);
      ctx.scale(1 + 2 * shake / W, 1 + 2 * shake / H);
    }

    drawMap(now);
    drawBuildSpots(now);
    drawRangePreview();
    combat.drawFallen(now);
    // Occlusion follows ground contact, not spawn order. Keep health bars above roofs.
    const units = towers.map(t => ({ foot: t.y, tower: t }));
    for (const e of enemies) {
      if (!e.dead) units.push({ foot: e.y + e.size * .42, enemy: e });
    }
    units.sort((a, b) => a.foot - b.foot);
    for (const unit of units) {
      if (unit.tower) drawTower(unit.tower, now);
      else drawEnemy(unit.enemy, now);
    }
    for (const e of enemies) if (!e.dead) drawHealth(e);
    drawProjectiles();
    drawEffectsAndParticles(now);
    ctx.restore();

    // Blood Moon tint.
    if (currentEvent && currentEvent.id === 'bloodMoon' && waveActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(128,10,32,.12)';
      ctx.fillRect(0, 0, W, H);
      const moon = ctx.createRadialGradient(W - 92, 76, 4, W - 92, 76, 120);
      moon.addColorStop(0, 'rgba(255,94,80,.22)'); moon.addColorStop(1, 'rgba(255,60,60,0)');
      ctx.fillStyle = moon; ctx.beginPath(); ctx.arc(W - 92, 76, 120, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (novaFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, novaFlash * 0.6);
      ctx.fillStyle = '#bde6ff';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Vignette.
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, H * 0.98);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.24)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  function pointerToCanvas(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (W / rect.width),
      y: (ev.clientY - rect.top) * (H / rect.height)
    };
  }

  function findSpotAt(x, y) {
    return SPOTS.find(s => {
      const dx = (s.x - x) / SPOT_HIT_RX, dy = (s.y - y) / SPOT_HIT_RY;
      return dx * dx + dy * dy <= 1;
    }) || null;
  }

  canvas.addEventListener('pointerdown', (ev) => {
    if (gameState !== 'playing') return;
    const { x, y } = pointerToCanvas(ev);
    const spot = findSpotAt(x, y);
    if (spot) {
      const existing = towers.find(t => t.spot === spot);
      if (existing) {
        selectedTower = existing;
        selectedType = null;
        setHint(`${existing.base.name} level ${existing.level}. Upgrade it or pick another spot.`);
      } else if (selectedType) {
        buildTower(spot);
      } else {
        setHint('Pick a tower from the bar, then click a spot.');
      }
      updateHud();
      return;
    }
    const hitTower = towers.find(t => Math.abs(t.x - x) <= 36 && y >= t.y - 78 && y <= t.y + 26);
    if (hitTower) {
      selectedTower = hitTower;
      selectedType = null;
      setHint(`${hitTower.base.name} level ${hitTower.level}.`);
    } else {
      selectedTower = null;
    }
    updateHud();
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (gameState !== 'playing') return;
    const { x, y } = pointerToCanvas(ev);
    hoverSpot = findSpotAt(x, y);
    hoverTower = towers.find(t => Math.abs(t.x - x) <= 36 && y >= t.y - 78 && y <= t.y + 26) || null;
  });

  canvas.addEventListener('pointerleave', () => { hoverSpot = null; hoverTower = null; });

  towerButtons.forEach(btn => btn.addEventListener('click', () => {
    if (gameState !== 'playing') return;
    selectedType = btn.dataset.type;
    selectedTower = null;
    const base = TYPES[selectedType];
    setHint(`${base.name} selected ($${base.cost}). Click a glowing spot to build.`);
    sfx('click');
    updateHud();
  }));

  upgradeBtn.addEventListener('click', upgradeSelected);
  startWaveBtn.addEventListener('click', () => callWave(true));
  startBtn.addEventListener('click', start);
  rallyBtn.addEventListener('click', useRally);
  novaBtn.addEventListener('click', useNova);
  speedBtn.addEventListener('click', () => {
    speed = speed === 1 ? 2 : 1;
    speedBtn.textContent = `${speed}×`;
    speedBtn.title = speed === 1 ? 'Game speed: 1×' : 'Game speed: 2×';
    sfx('click');
  });
  soundBtn.addEventListener('click', toggleSound);

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const key = ev.key.toLowerCase();
    if (gameState !== 'playing') {
      if (key === 'enter' || key === ' ') { ev.preventDefault(); start(); }
      return;
    }
    if (key >= '1' && key <= '5') {
      const btn = towerButtons[Number(key) - 1];
      if (btn && !btn.disabled) btn.click();
    } else if (key === 'q') useRally();
    else if (key === 'w') useNova();
    else if (key === ' ') { ev.preventDefault(); if (!startWaveBtn.disabled) callWave(true); }
  });

  // ---------------------------------------------------------------------------
  // Main loop + boot
  // ---------------------------------------------------------------------------
  let last = performance.now();
  function loop(ts) {
    const rawDt = Math.min(0.05, (ts - last) / 1000); last = ts;
    const dt = rawDt * (gameState === 'playing' ? speed : 1);
    if (gameState !== 'paused') nowSec += dt;
    if (gameState === 'playing') update(dt, nowSec);
    draw(nowSec);
    requestAnimationFrame(loop);
  }

  reset();
  gameState = 'ready';
  overlay.classList.remove('hidden');
  updateHud();
  draw(nowSec);
  requestAnimationFrame(loop);
})();
