export function makeSerpentAudio() {
  let ctx, output, noise, timer, nextBar = 0, bar = 0, step = 0;
  let sound = true, music = false, paused = false, away = false, pauseTail = 0;
  const voices = new Set();
  const hz = note => 440 * 2 ** ((note - 69) / 12);

  function voice(type, startHz, endHz, offset, duration, volume, attack = .006, bg = false) {
    const t = ctx.currentTime + offset;
    const env = ctx.createGain();
    const src = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    let pitch;
    if (type === 'noise') {
      src.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      pitch = filter.frequency;
      src.connect(filter).connect(env);
    } else {
      src.type = type;
      pitch = src.frequency;
      src.connect(env);
    }
    pitch.setValueAtTime(startHz, t);
    pitch.exponentialRampToValueAtTime(endHz, t + duration * .52);
    env.gain.value = 0;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + attack);
    env.gain.exponentialRampToValueAtTime(.0001, t + duration);
    env.connect(output);
    const handle = {src, env, bg};
    voices.add(handle);
    src.onended = () => {
      voices.delete(handle);
      env.disconnect();
      src.disconnect();
    };
    src.start(t);
    src.stop(t + duration + .01);
  }

  function silence(bg, immediate = false) {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const handle of voices) {
      if (handle.bg !== bg) continue;
      const {src, env} = handle;
      const level = env.gain.value;
      env.gain.cancelScheduledValues(now);
      env.gain.setValueAtTime(level, now);
      env.gain.linearRampToValueAtTime(0, now + .012);
      src.stop(immediate ? now : now + .013);
      voices.delete(handle);
    }
  }

  function bell(note, delay, duration, volume, bg = false) {
    const f = hz(note);
    voice('sine', f * 1.013, f, delay, duration, volume, bg ? .035 : .008, bg);
    voice('sine', f * 2.012, f * 2, delay, duration * .42, volume * .2, .005, bg);
  }

  // Four short phrases with rests between notes. Only queue one bar at a time.
  const bars = [[50, 69, 74, 76], [47, 66, 71], [43, 67, 74, 69], [45, 64, 69]];
  function tune() {
    timer = null;
    if (!ctx || !music || paused || away || document.hidden || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (nextBar < now + .1) {
      const dt = Math.max(.02, nextBar - now);
      const [bass, ...notes] = bars[bar++ % bars.length];
      voice('triangle', hz(bass), hz(bass), dt, 2.6, .043, .14, true);
      notes.forEach((n, i) => bell(n, dt + [.04, .85, 1.67][i], 1.18, .032, true));
      nextBar = now + dt + 3.25;
    }
    timer = setTimeout(tune, Math.max(100, (nextBar - now - .07) * 1000));
  }
  function update() {
    if (!ctx) return;
    if (music && !paused && !away && !document.hidden && ctx.state === 'running') {
      if (timer == null) tune();
    } else {
      clearTimeout(timer);
      timer = null;
      nextBar = 0;
      silence(true, away);
    }
    if (!sound || away || (paused && ctx.currentTime >= pauseTail)) silence(false, away);
  }
  function leave() {
    away = true;
    pauseTail = 0;
    update();
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  }
  function wake() {
    if (!ctx || document.hidden) return;
    away = false;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    update();
  }
  function unlock() {
    if (document.hidden) return;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        output = ctx.createGain();
        output.gain.value = .74;
        output.connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .45), ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        ctx.onstatechange = update;
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) leave();
          else if (document.hasFocus()) wake();
        });
        window.addEventListener('blur', leave);
        window.addEventListener('focus', wake);
        window.addEventListener('pagehide', leave);
        window.addEventListener('pageshow', wake);
      }
      if (away || ctx.state !== 'running') wake();
      else if (music && timer == null) update();
    } catch { /* The prototype remains playable without audio. */ }
  }

  function play(type, chain = 1) {
    if (!ctx || !output || !sound || away || document.hidden || paused || ctx.state === 'closed') return;
    const run = (notes, interval, volume) => notes.forEach((n, i) => bell(n, i * interval, .34, volume));
    switch (type) {
      case 'move':
        voice('sine', step++ % 2 ? 225 : 205, 145, 0, .079, .085);
        break;
      case 'bite':
        voice('sine', 195, 570, 0, .135, .18);
        voice('sine', 510, 370, .054, .105, .105);
        break;
      case 'merge': {
        const level = Math.max(1, Math.min(7, Math.floor(Number(chain) || 1)));
        const n = [62, 64, 66, 69, 71, 74, 78][level - 1];
        voice('triangle', hz(n) * .58, hz(n), 0, .135, .13);
        bell(n, .03, .29, .184);
        if (level >= 3) bell(n + 7, .092, .26, .076);
        break;
      }
      case 'level':
        run([66, 69, 74, 78], .082, .147);
        bell(81, .363, .58, .094);
        break;
      case 'select':
        run([69, 76], .06, .124);
        break;
      case 'magnet':
        voice('sine', 230, 820, 0, .33, .121, .07);
        voice('sine', 340, 1220, .041, .28, .055, .07);
        bell(81, .208, .24, .094);
        break;
      case 'shield':
        voice('sine', 375, 175, 0, .27, .174);
        [74, 81, 86].forEach((n, i) => bell(n, .043 * i, .48, .098));
        break;
      case 'blast':
        voice('noise', 3800, 240, 0, .35, .243);
        voice('triangle', 225, 52, 0, .36, .29);
        break;
      case 'hurt':
        voice('triangle', 355, 92, 0, .43, .22);
        voice('sine', 220, 79, .105, .46, .146);
        break;
      case 'win':
        run([62, 66, 69, 74, 78, 81], .103, .15);
        [74, 78, 81, 86].forEach((n, i) => bell(n, .75 + i * .042, .96, .099));
        break;
      case 'pause':
        silence(false);
        pauseTail = ctx.currentTime + .26;
        bell(74, 0, .16, .11);
        bell(69, .067, .18, .105);
        break;
      case 'resume':
        pauseTail = 0;
        run([69, 74], .07, .101);
        break;
    }
  }
  return {
    unlock, play,
    set(soundOn, musicOn) { sound = !!soundOn; music = !!musicOn; update(); },
    suspend(value) { paused = !!value; update(); }
  };
}
