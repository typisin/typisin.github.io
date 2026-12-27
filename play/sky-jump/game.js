(() => {
  const canvas = document.getElementById('game');
  const scene = new SkyScene(canvas);
  const audio = new JumpSound();
  const soundBtn = document.getElementById('sound');
  const pauseBtn = document.getElementById('pause');
  const modes = document.getElementById('modes');
  const back = document.getElementById('back');
  const touch = document.querySelector('.touch');
  let hard = false, tick = 0, surge = 534, hitStop = 0;
  let lastBeat = 0, beat = 0, launched = false;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const W = 960, H = 540;
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const startBtn = document.getElementById('startBtn');
  const heightEl = document.getElementById('height');
  const bestEl = document.getElementById('best');
  const hud = document.querySelector('.hud');
  const pointsEl = document.getElementById('points');
  const comboEl = document.getElementById('combo');
  const modeEl = document.getElementById('mode');
  const factorEl = document.getElementById('factor');
  const power = document.getElementById('power');
  const eyebrow = document.getElementById('eyebrow');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let recordKey = 'bgh-sky-jump-best';

  const START_Y = 460;
  let platforms = [];
  const player = { x: 400, y: START_Y - 30, w: 26, h: 30, vx: 0, vy: 0, face: 1 };
  const GRAVITY = .67;
  const JUMP = -13.8;
  const SPEED = 6.6;
  const keys = { left: false, right: false };
  let state = 'ready';
  let milestoneReached = false;
  const GOAL_M = 100;
  let cameraY = 0, cameraX = 0;
  // Keep physical distances identical in narrow and wide viewports.
  function resizeView() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const aspect = rect.width / rect.height;
    scene.resize(Math.max(H * aspect, 454), scale);
    followX(true);
  }
  function followX(snap = false) {
    const center = player.x + player.w/2 - scene.width/2;
    const left = scene.width >= W ? (W-scene.width)/2 : clamp(center, 0, W-scene.width);
    cameraX = snap ? left : cameraX + (left-cameraX)*.12;
  }
  window.addEventListener('resize', resizeView);
  let nextSpawnY;
  let heightM = 0, bounces = 0, best = 0;
  let lastPlatform = null;

  let charge = 0, targetX = null, pointer = null;
  const ENERGY_MAX = 6, FEVER_JUMPS = 4;
  const PERFECT_WIDTH = .34;
  const number = new Intl.NumberFormat('en-US');
  const format = n => number.format(n);
  let run;
  let bestScore = 0, bestChain = 0;

  function newRun() {
    return { score:0, combo:0, longest:0, perfects:0, highest:0, energy:0, fever:0 };
  }

  function multiplier(chain) {
    return Math.max(1, Math.min(chain, 5)) * (run.fever ? 2 : 1);
  }

  function updateHud() {
    pointsEl.textContent = format(run.score) + ' pts';
    comboEl.textContent = run.combo ? run.combo + ' combo' : '';
    hud.classList.toggle('fever', !!run.fever);
    modeEl.textContent = run.fever ? 'FEVER · ' + run.fever : 'FEVER';
    factorEl.textContent = 'Next ×' + multiplier(run.combo + 1);
    const length = run.fever ? FEVER_JUMPS : ENERGY_MAX;
    const filled = run.fever || run.energy;
    if (power.childElementCount !== length) {
      power.replaceChildren(...Array.from({length}, () => document.createElement('i')));
    }
    [...power.children].forEach((segment, i) => segment.classList.toggle('lit', i < filled));
    power.setAttribute('aria-label', run.fever ? filled + ' Fever jumps left' : 'Fever charge ' + filled + ' of 6');
  }

  function updateRecords() {
    bestEl.textContent = best + ' m';
    document.getElementById('bestScore').textContent = format(bestScore);
    document.getElementById('bestChain').textContent = bestChain;
    document.getElementById('records').hidden = !best && !bestScore;
  }

  function saveRecords() {
    best = Math.max(best, heightM);
    bestScore = Math.max(bestScore, run.score);
    bestChain = Math.max(bestChain, run.longest);
    try {
      localStorage.setItem(recordKey, best);
      localStorage.setItem(recordKey + '-points', bestScore);
      localStorage.setItem(recordKey + '-combo', bestChain);
    } catch {}
    updateRecords();
  }

  function updateSound() {
    soundBtn.setAttribute('aria-pressed', String(audio.enabled));
  }
  soundBtn.onclick = () => {
    audio.toggle();
    updateSound();
    if (state === 'playing') canvas.focus();
  };

  function showGame(playing) {
    overlay.querySelector('[data-embed-return]')?.remove();
    hud.hidden = touch.hidden = chargeEl.hidden = pauseBtn.hidden = !playing;
    overlay.hidden = playing;
    overlay.classList.toggle('intro', state === 'ready');
    modes.hidden = state !== 'ready';
    back.hidden = state === 'ready';
    if (playing) canvas.focus({preventScroll:true});
  }

  function breakChain() {
    run.combo = run.energy = run.fever = 0;
    updateHud();
  }

  function land(p) {
    const cx = p.x + p.w/2;
    const x = player.x + player.w/2;
    if (p.fragile) p.broken = true;
    // Returning to a lower ledge costs the chain and can never farm points.
    if (p.level <= run.highest) {
      scene.impact(x, p, 0, false, false, run.combo ? 'RESET' : '', 0);
      audio.hit(0);
      breakChain();
      hitStop = 1;
      return;
    }
    const perfect = Math.abs(player.x + player.w/2 - cx) <= p.w * PERFECT_WIDTH/2;
    run.highest = p.level;
    run.combo++;
    run.longest = Math.max(run.longest, run.combo);
    if (perfect) run.perfects++;
    const earned = (perfect ? 200 : 100) * multiplier(run.combo);
    run.score += earned;
    const hot = run.fever > 0;
    let label = perfect ? 'PERFECT' : p.boost ? 'BOOST' : 'CLEAN';
    if (run.fever) {
      run.fever--;
    } else {
      run.energy += perfect ? 2 : 1;
      if (run.energy >= ENERGY_MAX) {
        run.energy = 0;
        run.fever = FEVER_JUMPS;
        label = 'FEVER';
      }
    }
    hitStop = label === 'FEVER' ? 4 : perfect || p.boost ? 3 : 1;
    scene.impact(x, p, run.combo, perfect, hot || run.fever > 0, label, earned);
    audio.hit(run.combo, perfect, p.boost, hot, label === 'FEVER');
    updateHud();
  }

  const chargeEl = document.getElementById('charge');
  function setCharge(value) {
    charge = value;
    chargeEl.textContent = value === 3 ? '★ Save' : '★ ' + value + '/3';
  }

  function release() {
    keys.left = keys.right = false;
    pointer = targetX = null;
  }

  function pause() {
    if (state !== 'playing') return;
    release();
    state = 'paused';
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action: 'pause' } }));
    eyebrow.textContent = format(run.score) + ' pts · ' + run.combo + ' combo';
    overlayTitle.textContent = 'Paused';
    overlayText.textContent = 'Aim for bright centers. Gold rails launch you higher. Cracked rails break after one jump. Three stars give you a rescue.';
    startBtn.textContent = 'Resume';
    showGame(false);
    startBtn.focus({preventScroll:true});
  }
  pauseBtn.onclick = pause;
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  function aim(e) {
    if (pointer !== e.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    targetX = cameraX + (e.clientX - rect.left) * scene.width / rect.width;
  }
  canvas.onpointerdown = e => {
    if (state !== 'playing') return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    aim(e);
  };
  canvas.onpointermove = aim;
  canvas.onlostpointercapture = e => { if (pointer === e.pointerId) release(); };

  function selectMode(overdrive) {
    hard = overdrive;
    recordKey = 'bgh-sky-jump-best' + (hard ? '-overdrive' : '');
    document.getElementById('hard').setAttribute('aria-pressed', String(hard));
    document.getElementById('rush').setAttribute('aria-pressed', String(!hard));
    overlayText.textContent = hard
      ? 'Drag or use ← →. Narrower rails, faster surge. Watch for cracked platforms from jump two.'
      : 'Drag or use ← → to outrun the red surge. Hit glowing centers to build Fever.';
    best = bestScore = bestChain = 0;
    try {
      best = Number(localStorage.getItem(recordKey)) || 0;
      bestScore = Number(localStorage.getItem(recordKey + '-points')) || 0;
      bestChain = Number(localStorage.getItem(recordKey + '-combo')) || 0;
    } catch {}
    updateRecords();
  }
  document.getElementById('hard').onclick = () => selectMode(true);
  document.getElementById('rush').onclick = () => selectMode(false);
  back.onclick = () => {
    saveRecords();
    reset();
    selectMode(hard);
    showGame(false);
    overlayTitle.innerHTML = 'Sky <span>Jump</span>';
    eyebrow.textContent = 'Orbital ascent / 100 m';
    startBtn.textContent = 'Start climb';
  };

  function difficulty(level) {
    return Math.min(1, (hard ? .56 : 0) + level / (hard ? 23 : 25));
  }

  function makePlatform(y, isStart = false) {
    const level = isStart ? 0 : lastPlatform.level + 1;
    const d = difficulty(level);
    const w = isStart ? 142 : Math.round(126 - 64*d);
    const boost = level > 0 && level % 6 === 0;
    const fragile = !boost && level >= (hard ? 2 : 4) && level % (hard ? 3 : 5) === (hard ? 2 : 4);
    const moving = !boost && level >= (hard ? 2 : 3) && !lastPlatform.amplitude &&
      (level % 4 === 3 || Math.random() < .25 + .32*d);
    const amplitude = moving ? 15 + d*10 : 0;
    const previous = isStart ? W/2 : lastPlatform.baseX + lastPlatform.w/2;
    const direction = previous < 235 ? 1 : previous > W-235 ? -1 : Math.random() < .5 ? -1 : 1;
    // Reserve steering distance for a direction reversal and either end of a moving rail.
    const travel = 94 + Math.random()*22 + d*22;
    const center = isStart ? W/2 : previous + direction * Math.min(travel, 143 - amplitude - lastPlatform.amplitude);
    const x = center - w/2;
    const platform = { x, y, w, h:14, level, baseX:x, isStart, amplitude,
      vx:0, phase: Math.random()*Math.PI*2, speed:.052 + .045*d,
      star:level % (hard ? 4 : 3) === 1, boost, fragile, broken:false };
    lastPlatform = platform;
    return platform;
  }

  function initPlatforms() {
    platforms = [makePlatform(START_Y, true)];

    nextSpawnY = START_Y;
    spawnAbove(0);
  }

  function spawnAbove(top) {
    // A normal jump reaches about 135 px. Keep every gap within reach.
    while (nextSpawnY > top - H) {
      const gap = 96 + Math.random() * 18;
      nextSpawnY -= gap;
      platforms.push(makePlatform(nextSpawnY));
    }
  }

  function reset() {
    release();
    milestoneReached = false;
    run = newRun();
    tick = hitStop = lastBeat = beat = 0;
    launched = false;
    surge = 534;
    scene.reset();
    updateHud();
    setCharge(0);
    lastPlatform = null;
    initPlatforms();
    player.x = (W-player.w)/2; player.y = START_Y - 30; player.vx = 0; player.vy = 0; player.face = 1;
    followX(true);
    cameraY = 0; heightM = 0; bounces = 0;
    state = 'ready';
    heightEl.textContent = '0 m';
  }

  function start(forceRestart = false) {
    const action = forceRestart ? 'start' : state === 'paused' ? 'resume' : state === 'won' ? 'continue' : 'start';
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action } }));
    audio.unlock();
    updateSound();
    if (forceRestart) saveRecords();
    if (forceRestart || (state !== 'paused' && state !== 'won')) {
      reset();
      player.vy = JUMP;
      audio.note(220,660,.13,.26);
    }
    state = 'playing';
    showGame(true);
  }

  function finish(won = false) {
    document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action: won ? 'win' : 'over' } }));
    release();
    state = won ? 'won' : 'dead';
    const record = run.score > bestScore;
    saveRecords();
    showGame(false);
    audio.finish(won);
    milestoneReached ||= won;
    eyebrow.textContent = (hard ? 'Overdrive' : 'Rush') + ' · ' + heightM + ' m' + (record ? ' · New high score' : '');
    overlayTitle.textContent = won ? '100 m cleared!' : format(run.score) + ' pts';
    overlayText.textContent = (won ? format(run.score) + ' pts · ' : '') +
      'Best combo ' + run.longest + ' · ' + run.perfects + ' perfect landings. ' +
      (won ? 'Keep your streak going in endless mode.' :
        run.longest < 3 ? 'Stay ahead of the surge. Three perfect landings unlock Fever.' :
        'Can you land a ' + (bestChain + 1) + ' combo?');
    startBtn.textContent = won ? 'Keep going' : 'Try again';
    window.tappzoEmbedReturn?.(overlay);
    startBtn.focus({preventScroll:true});
  }

  window.addEventListener('pagehide', saveRecords);

  function setKey(k, v) { keys[k] = v; }
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'm') {
      if (!e.repeat) soundBtn.click();
      return;
    }
    if ((e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) && [' ', 'Enter'].includes(e.key)) {
      if (e.repeat) e.preventDefault();
      return;
    }
    if ([' ', 'Enter', 'p', 'P', 'r', 'R'].includes(e.key)) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.key.toLowerCase() === 'r') { start(true); }
      else if (state === 'playing') pause();
      else start();
      return;
    }
    if (['ArrowLeft' , 'ArrowRight', 'a', 'd', 'A', 'D'].includes(e.key)) e.preventDefault();
    if (state !== 'playing') return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setKey('left', true);
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setKey('right', true);
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setKey('left', false);
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setKey('right', false);
  });
  function bindTouch(id, k) {
    const el = document.getElementById(id);
    const on = (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); setKey(k, true); };
    const off = (e) => { e.preventDefault(); setKey(k, false); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }
  bindTouch('leftBtn', 'left'); bindTouch('rightBtn', 'right');
  startBtn.addEventListener('click', () => start());

  // Read-only QA hook used by the automated game checks (not linked in the UI).
  window.__skyDebug = () => ({
    state, hard, tick, surge, hitStop, charge, heightM, bounces, milestoneReached, ...run, nextMultiplier: multiplier(run.combo + 1), cameraX, cameraY,
    player: { x: player.x, y: player.y, w: player.w, h: player.h, vx: player.vx, vy: player.vy },
    platforms: platforms.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, vx: p.vx, isStart: p.isStart, level:p.level, star:p.star, boost:p.boost, fragile:p.fragile, broken:p.broken })),
  });

  function step() {
    if (hitStop > 0) { hitStop--; return; }
    tick++;
    scene.advance(player);
    // steering
    const dir = targetX === null ? Number(keys.right) - Number(keys.left)
      : Math.max(-1, Math.min(1, (targetX-player.x-player.w/2)/24));
    if (dir !== 0) player.face = dir;
    player.vx += (dir * SPEED - player.vx) * .32;
    player.x += player.vx;
    player.x = Math.max(6, Math.min(W - player.w - 6, player.x));

    // moving platforms
    for (const p of platforms) {
      if (p.broken || p.y >= surge) continue;
      if (p.amplitude) {
        const next = p.baseX + Math.sin(tick * p.speed + p.phase) * p.amplitude;
        p.vx = next - p.x;
        p.x = next;
      }
      if (p.star && Math.hypot(player.x+player.w/2-p.x-p.w/2, player.y+player.h/2-p.y+36) < (run.fever ? 135 : 34)) {
        p.star = false;
        setCharge(Math.min(charge+1, 3));
        const bonus = run.fever ? 100 : 50;
        run.score += bonus;
        updateHud();
        audio.note(1244, 1661, .085, .19);
        scene.pickup(p.x+p.w/2, p.y-36, bonus);
      }
    }

    // physics
    const prevBottom = player.y + player.h;
    player.vy = Math.min(player.vy + GRAVITY, 18);
    player.y += player.vy;

    // landing: auto bounce
    if (player.vy > 0) {
      for (const p of platforms) {
        if (p.broken || p.y >= surge) continue;
        const bottom = player.y + player.h;
        const wasAbove = prevBottom <= p.y + 2;
        const isBelow = bottom >= p.y;
        const overlap = player.x + player.w > p.x + 2 && player.x < p.x + p.w - 2;
        if (wasAbove && isBelow && overlap) {
          player.y = p.y - player.h;
          launched = p.boost && p.level > run.highest;
          player.vy = p.boost ? -18.5 : JUMP;
          bounces++;
          land(p);
          break;
        }
      }
    }

    followX();
    // camera follows upward only
    const target = Math.min(0, player.y - H * .53);
    if (target < cameraY) cameraY += (target - cameraY) * 0.12;

    // spawn above and cull below
    spawnAbove(cameraY);
    platforms = platforms.filter(p => p.y - cameraY < H + 180);

    const meters = Math.round((START_Y - player.y - player.h) / 10);
    if (meters > heightM) {
      heightM = meters;
      heightEl.textContent = `${heightM} m`;
    }

    if (!milestoneReached && heightM >= GOAL_M) {
      finish(true);
      return;
    }

    // Pressure follows the climb. Repeating a jump burns through the remaining headroom.
    // Gold launches stay airborne longer. Slow the surge for that flight so the
    // first rail above a spring stays reachable even without skipping a level.
    const rate = 1.5 + difficulty(run.highest)*1.18 + (hard ? .34 : 0);
    const speed = launched ? rate * .55 : rate;
    if (tick > (hard ? 26 : 48)) surge = Math.min(surge-speed, cameraY + H-22);
    const clearance = surge - player.y - player.h;
    const danger = clamp(1 - clearance/165, 0, 1);
    if (tick - lastBeat >= 36 - 18*danger - (run.fever ? 9 : 0)) {
      audio.pulse(danger, beat++, run.fever);
      lastBeat = tick;
    }
    if (clearance <= 0 || player.y - cameraY > H) {
      if (charge < 3) { finish(); return; }
      const safe = platforms.find(p => !p.broken && p.y-cameraY < H-102 && p.y < surge-30);
      if (!safe) { finish(); return; }
      setCharge(0);
      breakChain();
      release();
      surge = safe.y + 175;
      launched = false;
      player.x = safe.x + (safe.w-player.w)/2;
      player.y = safe.y-player.h;
      player.vx = 0;
      player.vy = JUMP;
      followX(true);
      scene.impact(player.x+player.w/2, safe, 0, true, true, 'RESCUE', 0);
      audio.note(196, 1175, .23, .44);
    }
  }

  let last = performance.now(), acc = 0;
  function loop(now) {
    const dt = clamp((now - last) / (1000/60), 0, 4);
    last = now;
    if (state === 'playing') {
      acc += dt;
      while (acc >= 1 && state === 'playing') { step(); acc--; }
    } else acc = 0;
    scene.draw({state, player, platforms, cameraX, cameraY, surge, run, tick, now, hard,
      perfectWidth:PERFECT_WIDTH, reduced:reducedMotion.matches});
    requestAnimationFrame(loop);
  }

  selectMode(false);
  updateSound();
  resizeView();
  reset();
  modes.inert = false;
  soundBtn.disabled = false;
  startBtn.textContent = 'Start climb';
  startBtn.disabled = false;
  requestAnimationFrame(loop);
})();
