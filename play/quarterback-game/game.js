import {
  app,
  $,
  emit,
  signal,
  action,
  launch,
  result,
  view,
  shuffle,
  randomFor,
  today,
} from '../_studio/arcade.js'
import {
  clamp,
  routes,
  receiver,
  defender,
  snapTime,
  lobTime,
  deadline,
  throwPass,
  resolve,
} from './routes.js'
import { createScene } from './scene.js'
import { playbook } from './playbook.js'
import * as audio from './sound.js'

const name = 'Quarterback Game'
const labels = ['A', 'B', 'C']
const total = () => scores.reduce((sum, s) => sum + s.yards, 0)
const icons = {
  back: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
}
const icon = (id) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[id] + '</svg>'
const tool = (id, label) =>
  '<button class="icon" id="' +
  id +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(id) +
  '</button>'
let scene, day, practice, plays, scores, firstPass, state, mode, paused, frame, last, hold, slide, replay
let points = [],
  direction = 0,
  goal = 0,
  lastRead = 0,
  glance = 0

function menu() {
  stop()
  emit('reset')
  view(
    name,
    `<div class="kicker">First person · 7 on 7</div><h1>Run the offense</h1>
    <p>Gain 60 yards in six plays. Tap for a fast pass or hold to loft it over coverage. Slide away from the pass rush using the arrow keys or swipe the turf.</p>
    ${action('Play six throws', 'free') + action('Daily drive · ' + today(), 'daily', 'alt') + action('Practice with retries', 'practice', 'alt')}`,
  )
  $('free').onclick = () => start(false)
  $('daily').onclick = () => start(true)
  $('practice').onclick = () => start(false, true)
}
function start(daily, training = false) {
  day = daily ? today() : ''
  practice = training
  plays = shuffle(routes, randomFor(day)).slice(0, 6)
  scores = []
  firstPass = true
  emit('start')
  ready()
}

function resetInput() {
  hold = slide = null
  direction = glance = 0
  if (state) goal = state.x
}
function stop() {
  cancelAnimationFrame(frame)
  mode = 'off'
  paused = false
  audio.ambience(false)
  resetInput()
  app.className = ''
}
function chalk(play) {
  const paths = labels.map((_, i) => {
    const coords = Array.from({ length: 48 }, (_, j) => {
      const p = receiver(play, i, j / 10)
      return [(45 + p.x * 3.3).toFixed(1), (51 - p.z * 1.8).toFixed(1)].join(',')
    })
    return (
      '<polyline points="' +
      coords.join(' ') +
      '"/><circle cx="' +
      coords[0].split(',')[0] +
      '" cy="51" r="2.6" fill="#fff"/>'
    )
  })
  return (
    '<svg viewBox="0 0 90 58" fill="none" stroke="#91ddff" stroke-width="2" aria-hidden="true">' +
    paths.join('') +
    '</svg>'
  )
}
function ready() {
  cancelAnimationFrame(frame)
  const index = scores.length
  mode = 'ready'
  state = { play: plays[index], t: 0, x: 0, rest: 0, look: 0 }
  paused = false
  resetInput()
  app.className = 'game'
  app.innerHTML = `<div class="panel hud">
    <div id="danger" class="${state.play.edge > 0 ? 'right' : ''}"></div>
    <div class="top"><div class="stats">
      <div class="drive"><small>${practice ? 'Practice' : day ? 'Daily' : 'Drive'}</small><strong>${index + 1} / 6</strong></div>
      <div class="yardage"><strong id="yards">${total()}</strong> <small>/ 60 yd</small><div class="gauge"><i id="gain"></i></div></div>
    </div><div class="tools">${tool('sound', 'Mute') + tool('pause', 'Pause') + tool('back', 'Menu')}</div></div>
    <div class="clock" id="clock" hidden><small id="rush">Pocket</small> <span id="seconds"></span><div class="gauge"><i id="meter"></i></div></div>
    <div id="targets">${labels.map((letter, i) => `<button class="target" id="target${i}" data-pass="${i}" aria-label="Receiver ${letter}" disabled><span>${letter}</span><i></i></button>`).join('')}</div>
    <div id="aim" hidden></div>
    <div id="bottom">
      <div class="hint">Tap A, B or C for a bullet · Hold to lob</div>
      <div class="playbook">${chalk(state.play)}<div><small>Shotgun</small><strong>${state.play.name}</strong></div>
      ${action('Snap ball', 'snap')}</div>
    </div>
    <div id="overlay" hidden></div>
  </div>`
  $('gain').style.width = Math.min(total() / 60, 1) * 100 + '%'
  $('pause').hidden = true
  $('back').onclick = menu
  $('pause').onclick = pause
  function soundIcon() {
    const button = $('sound')
    button.innerHTML = icon(audio.muted ? 'mute' : 'sound')
    button.title = audio.muted ? 'Unmute' : 'Mute'
    button.setAttribute('aria-label', button.title)
  }
  soundIcon()
  $('sound').onclick = () => {
    audio.toggle()
    soundIcon()
  }
  $('snap').onclick = snap
  last = performance.now()
  app.focus({ preventScroll: true })
  render()
  frame = requestAnimationFrame(loop)
}
function snap() {
  if (mode !== 'ready') return
  mode = 'live'
  audio.kickoff()
  $('clock').hidden = $('pause').hidden = false
  $('bottom').innerHTML = `<div class="hint" id="hint">Green = space · Swipe turf to step</div>
    <div class="options">${labels
      .map(
        (
          letter,
          i,
        ) => `<button id="pick${i}" data-pass="${i}" class="pick"><span class="letter">${letter}</span>
      <div><b id="depth${i}"></b><small id="read${i}"></small></div></button>`,
      )
      .join('')}</div>`
  labels.forEach((_, i) => {
    $('target' + i).disabled = false
  })
  lastRead = -1
  last = performance.now()
  app.focus({ preventScroll: true })
  render()
}
function begin(i, id, x) {
  if (mode !== 'live' || paused || hold) return
  hold = { i, id, start: state.t, x, offset: 0 }
}
function aim(e) {
  if (hold?.id !== e.pointerId) return
  const dx = e.clientX - hold.x
  hold.offset = Math.sign(dx) * clamp((Math.abs(dx) - 10) / Math.min(72, innerWidth * 0.14), 0, 2.1)
}
function release(id) {
  if (!hold || id !== hold.id || paused || mode !== 'live') return
  const { i, start, offset } = hold
  const { play, t, x } = state
  const pass = throwPass(play, i, t, x, t - start >= lobTime, offset)
  state.pass = pass
  state.hit = resolve(play, pass)
  state.at = Math.max(t, snapTime)
  state.charge = 0
  resetInput()
  mode = 'flight'
  $('targets').hidden = $('clock').hidden = $('aim').hidden = true
  $('danger').style.opacity = 0
  $('bottom').innerHTML =
    '<div class="hint">' +
    (pass.lob ? 'Lob' : 'Bullet') +
    ' · ' +
    labels[i] +
    ' · ' +
    pass.yards +
    ' yd</div>'
  app.focus({ preventScroll: true })
}
function advice() {
  const { play, x, at } = state
  const options = labels.flatMap((_, i) =>
    [false, true].map((lob) => {
      const pass = throwPass(play, i, at, x, lob)
      return { pass, hit: resolve(play, pass) }
    }),
  )
  return options.sort((a, b) => b.hit.yards - a.hit.yards)[0]
}
function review() {
  mode = 'review'
  const { hit, pass } = state
  if (firstPass && pass) {
    signal('first_pass', { outcome: hit.yards ? 'caught' : 'blocked' })
    firstPass = false
  }
  audio.finish(hit.yards > 0)
  audio.sound(170, 0.18, 3.2)
  resetInput()
  $('targets').hidden = $('clock').hidden = $('pause').hidden = $('aim').hidden = true
  $('danger').style.opacity = 0
  $('yards').textContent = total() + hit.yards
  $('gain').style.width = Math.min((total() + hit.yards) / 60, 1) * 100 + '%'
  const other = pass ? advice() : null
  const better = other && other.hit.yards > hit.yards
  const tip = !pass
    ? 'Step away from the rush or throw earlier.'
    : better
      ? (other.pass.lob ? 'Lob to ' : 'Bullet to ') +
        labels[other.pass.i] +
        ' was open for ' +
        other.hit.yards +
        ' yd.'
      : hit.kind === 'Miss'
        ? 'Keep your lead closer to the receiver.'
        : hit.kind === 'INT'
          ? 'No clear lane. Change your timing.'
          : 'Best gain at release.'
  const title = {
    Catch: 'Caught  +' + hit.yards + ' yd',
    INT: 'Intercepted',
    Miss: 'Incomplete',
    Sack: 'Sacked',
  }[hit.kind]
  $('bottom').innerHTML =
    `<div class="readout"><div role="status"><small>${state.play.name}</small><strong>${title}</strong><span>${tip}</span></div>
    <div class="actions">${pass ? action(better ? 'See throw' : 'Replay', 'review', 'alt') : ''}
    ${practice ? action('Retry', 'retry', 'alt') : ''}
    ${action(scores.length === 5 ? 'Finish drive' : 'Next play')}</div></div>`
  if (pass)
    $('review').onclick = () => {
      replay = { ...state, ...(better ? other : {}), t: state.at, clock: state.at }
      mode = 'replay'
      $('review').disabled = true
      $('review').textContent = better ? 'Option ' + labels[other.pass.i] : 'Slow-mo'
      last = performance.now()
      frame = requestAnimationFrame(loop)
    }
  if (practice) $('retry').onclick = ready
  $('next').onclick = () => {
    scores.push(hit)
    signal('level', { level: scores.length })
    if (scores.length < 6) ready()
    else finish()
  }
  app.focus({ preventScroll: true })
}
function finish() {
  stop()
  const y = total()
  result(
    name,
    y + ' yd',
    `<h2>${y >= 60 ? 'Touchdown!' : 'Short by ' + (60 - y) + ' yards'}</h2><div class="grid3">
    ${scores.map((s, i) => `<div class="card">Play ${i + 1}<strong>${s.yards ? '+' + s.yards : s.kind}</strong></div>`).join('')}</div>`,
    day,
    () => start(!!day, practice),
    menu,
  )
}
function pause() {
  if (!['live', 'flight'].includes(mode) || paused) return
  paused = true
  cancelAnimationFrame(frame)
  resetInput()
  emit('pause')
  audio.ambience(false)
  $('overlay').hidden = false
  $('overlay').innerHTML =
    `<div class="sheet"><div class="kicker">Play ${scores.length + 1} · ${state.play.name}</div>
    <h2>Paused</h2><p>Tap a receiver for a bullet. Hold for a lob, then release. Drag slightly left or right while holding to lead the catch.</p>
    <p>Swipe open turf or use ← → to move in the pocket.</p>
    <div class="actions">${action('Resume', 'resume') + action('Menu', 'exit', 'alt')}</div></div>`
  $('resume').onclick = resume
  $('exit').onclick = menu
  $('resume').focus({ preventScroll: true })
}
function resume() {
  if (!paused) return
  paused = false
  $('overlay').hidden = true
  emit('resume')
  audio.ambience(true)
  last = performance.now()
  app.focus({ preventScroll: true })
  frame = requestAnimationFrame(loop)
}
function cues() {
  const { play, t, x } = state
  const limit = deadline(play, x)
  const left = Math.max(0, limit - t)
  $('clock').classList.toggle('warn', left < 1.3)
  $('rush').textContent = left < 1.3 ? (play.edge > 0 ? 'Rush right' : 'Rush left') : 'Pocket'
  $('seconds').textContent = left.toFixed(1) + ' s'
  $('meter').style.width = (left / limit) * 100 + '%'
  $('danger').style.opacity = clamp(1 - left / 1.35)
  if (t - lastRead < 0.06 && !hold) return
  lastRead = t
  const lob = hold && t - hold.start >= lobTime
  $('aim').hidden = !hold
  $('hint').textContent = hold
    ? (lob ? 'Lob' : 'Bullet') + ' · Release to throw · Drag to lead'
    : 'Green = space · Swipe turf to step'
  for (let i = 0; i < 3; i++) {
    const target = $('target' + i),
      button = $('pick' + i)
    const selected = hold?.i === i
    const pass = throwPass(play, i, t, x, selected && lob, selected ? hold.offset : 0)
    const arrival = pass.release + pass.duration
    const open = [0, 1, 2, 3].every((k) => {
      const d = defender(play, k, arrival)
      return Math.hypot(d.x - pass.to.x, d.z - pass.to.z) > 1.53
    })
    for (const node of [target, button]) {
      node.classList.toggle('selected', selected)
      node.classList.toggle('clear', open)
    }
    $('depth' + i).textContent = pass.yards + ' yd'
    $('read' + i).textContent = selected ? (lob ? 'Lob' : 'Bullet') : open ? 'Open' : 'Tight'
    if (selected) {
      const aim = scene.project(pass.to, pass.to.y)
      $('aim').style.transform = 'translate(' + (aim.x - 11) + 'px,' + (aim.y - 11) + 'px)'
    }
  }
}
function render() {
  if (!scene || mode === 'off') return
  const display = mode === 'replay' ? replay : state
  points = scene.draw(display)
  if (mode !== 'live' && mode !== 'ready') return
  // Keep all three touch targets reachable even on crossing routes.
  const used = []
  points.forEach((p, i) => {
    const x = clamp(p.x, 25, innerWidth - 25)
    let y = p.y - 26
    let pin = x
    for (const o of used) {
      if (Math.abs(pin - o.x) < 46) {
        const dx = pin >= o.x ? 46 : -46
        pin = clamp(o.x + dx, 24, innerWidth - 24)
      }
    }
    while (used.some((o) => Math.abs(pin - o.x) < 43 && Math.abs(y - o.y) < 41)) y -= 43
    used.push({ x: pin, y })
    const node = $('target' + i)
    node.style.translate = pin - 24 + 'px ' + (y - 24) + 'px'
    const line = node.querySelector('i')
    line.style.height = Math.hypot(x - pin, p.y - y - 15) + 'px'
    line.style.transform = 'rotate(' + Math.atan2(pin - x, p.y - y - 15) + 'rad)'
  })
  if (mode === 'live') cues()
}
function loop(now) {
  if (paused || mode === 'off') return
  const dt = clamp((now - last) / 1000, 0, 0.08)
  if (mode === 'ready' && dt < 1 / 24) {
    frame = requestAnimationFrame(loop)
    return
  }
  last = now
  if (mode === 'ready') state.rest += dt
  if (mode === 'live' || mode === 'flight') {
    const previous = state.t
    state.t += dt
    if (previous < snapTime && state.t >= snapTime) audio.sound(160, 0.23, 3)
    if (mode === 'live') {
      const focus = hold ? (points[hold.i].x / innerWidth - 0.5) * 3 : glance
      state.look += (clamp(focus, -1, 1) - state.look) * clamp(dt * 8)
      if (direction) goal = clamp(goal + direction * dt * 3.5, -1.8, 1.8)
      state.x += clamp(goal - state.x, -dt * 4, dt * 4)
      state.charge = hold ? clamp((state.t - hold.start) / lobTime) : 0
      if (state.t >= deadline(state.play, state.x)) {
        mode = 'sack'
        state.hit = { kind: 'Sack', yards: 0 }
        state.sack = 0
        audio.sound(75, 0.5, 5)
        $('targets').hidden = $('bottom').hidden = $('clock').hidden = $('aim').hidden = true
      }
    } else {
      if (previous < state.pass.release && state.t >= state.pass.release) audio.sound(1480, 0.28, 0.61)
      if (state.t >= state.hit.time) {
        state.t = state.hit.time
        review()
      }
    }
  } else if (mode === 'sack') {
    state.sack = clamp(state.sack + dt * 3.7)
    if (state.sack === 1) {
      $('bottom').hidden = false
      review()
    }
  } else if (mode === 'replay') {
    replay.clock += dt * 0.65
    if (replay.clock >= replay.hit.time + 0.24) {
      mode = 'review'
      $('review').disabled = false
      $('review').textContent = replay.pass === state.pass ? 'Replay' : 'See throw'
    } else replay.t = Math.min(replay.clock, replay.hit.time)
  }
  render()
  if (mode !== 'review') frame = requestAnimationFrame(loop)
}

app.addEventListener('pointerdown', (e) => {
  if (mode !== 'live' || paused || e.button !== 0) return
  const button = e.target.closest('button')
  if (button && !button.hasAttribute('data-pass')) return
  const i = button
    ? Number(button.dataset.pass)
    : points.findIndex(
        (p) => Math.abs(p.x - e.clientX) < 26 && e.clientY >= p.y - 10 && e.clientY <= p.foot + 8,
      )
  if (i >= 0) begin(i, e.pointerId, e.clientX)
  else slide = { id: e.pointerId, x: e.clientX, from: state.x }
  app.setPointerCapture(e.pointerId)
})
app.addEventListener('pointermove', (e) => {
  if (mode !== 'live' || paused) return
  if (e.pointerType === 'mouse') glance = clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1)
  if (slide?.id === e.pointerId)
    goal = clamp(slide.from + ((e.clientX - slide.x) * 7) / innerWidth, -1.8, 1.8)
  aim(e)
})
app.addEventListener('pointerup', (e) => {
  if (e.pointerId === slide?.id) slide = null
  release(e.pointerId)
})
app.addEventListener('pointercancel', resetInput)
app.addEventListener('contextmenu', (e) => {
  if (mode === 'live') e.preventDefault()
})
app.addEventListener('click', (e) => {
  const pass = e.target.closest('[data-pass]')
  if (pass && e.detail === 0) {
    begin(Number(pass.dataset.pass), 'click', 0)
    release('click')
  }
})
const keys = ['A', 'B', 'C', '1', '2', '3']
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.altKey || e.ctrlKey || mode === 'off') return
  const key = e.key.toUpperCase()
  if (key === 'P' || key === 'ESCAPE') return paused ? resume() : pause()
  if (paused) return
  if (e.code === 'Space' && !e.target.closest('button')) {
    e.preventDefault()
    if (mode === 'ready') snap()
    else if (mode === 'review') $('next').click()
  }
  if (mode !== 'live') return
  if (keys.includes(key)) begin(keys.indexOf(key) % 3, key, 0)
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    direction = e.key === 'ArrowLeft' ? -1 : 1
  }
})
document.addEventListener('keyup', (e) => {
  if (e.key.startsWith('Arrow')) direction = 0
  release(e.key.toUpperCase())
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', pause)
window.addEventListener('resize', () => {
  if (scene) render()
})
launch((daily) => {
  const canvas = $('field')
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  scene = gl ? createScene(canvas, render, gl) : playbook(canvas)
  canvas.addEventListener('webglcontextlost', pause)
  canvas.addEventListener('webglcontextrestored', render)
  start(daily)
})
