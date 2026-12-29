import {
  view,
  emit,
  signal,
  $,
  today,
  shuffle,
  randomFor,
  action,
  launch,
  result,
} from '../_studio/arcade.js'
import { field, resolve, routes } from './routes.js'
const name = 'Quarterback Game',
  labels = 'ABC'
let plays, index, day, practice, frame, elapsed, paused, last, mode, thrown, scores, attempt
const grass = `<rect width="540" height="382" fill="#16705a"/>
<rect width="540" height="39" fill="#093f39"/>
<text x="270" y="27" font-size="19" fill="#d3fcb7" letter-spacing="10" font-weight="900">END ZONE</text>
${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${40 + i * 38}H540" stroke="white" opacity=".23"/><rect y="${40 + i * 38}" width="540" height="38" fill="white" opacity="${i % 2 ? 0.05 : 0}"/>`).join('')}
<path d="M140 40V380M400 40V380" stroke-width="7" stroke="#fff7" stroke-dasharray="2 10"/>`
const football =
  '<g transform="rotate(-25)"><path d="M-24 0Q0 -29 24 0Q0 29 -24 0" fill="#bf6135" stroke="white" stroke-width="3"/><path d="M-10 0H10M-5 -4V4M0 -4V4M5 -4V4" stroke="white" stroke-width="2"/></g>'
function menu() {
  cancelAnimationFrame(frame)
  mode = 'menu'
  view(
    name,
    `<div class="kicker">Six throws · 60 yards</div><h1>Find the open lane</h1><p>Tap a green receiver when the dotted pass clears every red circle. The first play waits for you.</p>
 ${action('Play six throws', 'free') + action('Daily drive · ' + today(), 'daily', 'alt') + action('Practice with retries', 'practice', 'alt')}`,
  )
  $('free').onclick = () => start(false)
  $('daily').onclick = () => start(true)
  $('practice').onclick = () => start(false, true)
}
function start(daily, training = false) {
  day = daily ? today() : ''
  practice = training
  index = 0
  scores = []
  attempt = false
  plays = shuffle(routes, randomFor(day)).slice(0, 6)
  emit('start')
  snap()
}
function snap() {
  cancelAnimationFrame(frame)
  mode = 'ready'
  elapsed = 0
  paused = false
  thrown = false
  const route = plays[index],
    staticPlay = index === 0
  view(
    name,
    `<div class="kicker">${practice ? 'Practice' : day || 'Drive'} · Pass ${index + 1}/6</div>
 <div class="board"><svg id="field" class="scene" viewBox="0 0 540 382" text-anchor="middle" aria-label="Pass routes with red interception zones">
 ${grass}<g id="runners"></g><g id="flight"></g><g id="ball" transform="translate(270 338)">${football}</g></svg><div id="ghost" hidden>${action('Resume', 'resume')}</div></div>
 <p role="status" id="report">${staticPlay ? 'Pick a dotted lane that misses every red circle. Tap A, B or C.' : 'Start the play. Throw when the dotted line clears the red zones.'}</p>
 <div id="buttons"></div>`,
    scores.reduce((a, b) => a + b, 0) + ' / 60 yd',
    menu,
  )
  function show() {
    const state = field(route, elapsed, staticPlay)
    $('runners').innerHTML =
      state.team
        .map(
          (
            { x, y, yards },
            i,
          ) => `<path d="M270 338L${x} ${y}" stroke="#eefffe" stroke-width="3" stroke-dasharray="6 6"/>
   <g class="tap-zone" data-i="${i}" transform="translate(${x} ${y})"><circle r="30" fill="#cefc7e" stroke="white" stroke-width="4"/><text class="jersey" y="6">${labels[i]}</text><text y="-37" fill="white" font-weight="800" font-size="19">${yards} yd</text></g>`,
        )
        .join('') +
      state.defense
        .map(
          ({ x, y }) =>
            `<g transform="translate(${x} ${y})"><circle r="21" fill="#ff725f" stroke="#ffc1ad" stroke-width="2"/><path d="M-7 -7L7 7M-7 7L7 -7" stroke="#722332" stroke-width="5"/></g>`,
        )
        .join('')
  }
  function run() {
    mode = 'run'
    $('buttons').innerHTML =
      '<div class="grid3">' +
      route
        .slice(0, 3)
        .map((y, i) => action(labels[i] + ' · ' + y + ' yd', 'pick' + i))
        .join('') +
      '</div>' +
      (staticPlay ? '' : action('Pause', 'pause', 'quiet'))
    for (let i = 0; i < 3; i++) $('pick' + i).onclick = () => pass(i)
    $('field').onpointerdown = (e) => {
      const target = e.target.closest('[data-i]')
      if (target) pass(+target.dataset.i)
    }
    if (!staticPlay) {
      $('report').textContent = 'Watch the red circles. Tap a receiver to throw.'
      const loop = (now) => {
        elapsed += Math.min(80, now - last) / 1000
        last = now
        show()
        frame = requestAnimationFrame(loop)
      }
      $('pause').onclick = () => {
        if (paused) return
        paused = true
        emit('pause')
        cancelAnimationFrame(frame)
        $('ghost').hidden = false
      }
      $('resume').onclick = () => {
        paused = false
        emit('resume')
        $('ghost').hidden = true
        last = performance.now()
        frame = requestAnimationFrame(loop)
      }
      last = performance.now()
      frame = requestAnimationFrame(loop)
    }
  }
  function pass(i) {
    if (paused || mode !== 'run' || thrown) return
    cancelAnimationFrame(frame)
    thrown = true
    mode = 'flight'
    const state = field(route, elapsed, staticPlay),
      hit = resolve(state, i)
    const best = state.team.map((_, k) => resolve(state, k).yards),
      open = best.indexOf(Math.max(...best))
    if (!attempt) {
      signal('first_pass', { outcome: hit.yards ? 'caught' : 'blocked' })
      attempt = true
    }
    $('buttons').innerHTML = ''
    const begin = performance.now()
    function animate(now) {
      const t = Math.min(1, (now - begin) / 360),
        x = 270 + (hit.x - 270) * t,
        y = 338 + (hit.y - 338) * t
      $('flight').innerHTML =
        `<path d="M270 338L${x} ${y}" stroke="${hit.yards ? '#e9fb72' : '#ffb0a4'}" stroke-width="6"/>`
      $('ball').setAttribute(
        'transform',
        `translate(${x} ${y}) scale(${1 + 0.45 * Math.sin(t * Math.PI)})`,
      )
      if (t < 1) frame = requestAnimationFrame(animate)
      else {
        mode = 'review'
        $('report').textContent =
          (hit.yards ? 'Caught! +' + hit.yards + ' yd. ' : 'Intercepted at the ball. ') +
          (open === i
            ? 'Best available throw.'
            : best[open]
              ? 'Try ' + labels[open] + ' for ' + best[open] + ' yards.'
              : 'All routes covered. Wait a beat.')
        $('buttons').innerHTML =
          '<div class="row">' +
          action(index === 5 ? 'Finish drive' : 'Next play →') +
          action('Show route', 'review', 'alt') +
          (practice ? action('Retry', 'retry', 'quiet') : '') +
          '</div>'
        $('review').onclick = () => {
          const p = state.team[open]
          if (!best[open]) {
            $('report').textContent = 'No opening on this frame. Wait until a defender moves away.'
            return
          }
          $('flight').innerHTML =
            `<path d="M270 338 L${p.x} ${p.y}" stroke="#fff477" stroke-width="7" stroke-dasharray="9 5"><animate attributeName="stroke-dashoffset" from="0" to="-42" dur=".75s" repeatCount="indefinite"/></path>`
        }
        if (practice) $('retry').onclick = snap
        $('next').onclick = () => {
          scores.push(hit.yards)
          index++
          signal('level', { level: index })
          if (index < 6) snap()
          else finish()
        }
      }
    }
    frame = requestAnimationFrame(animate)
  }
  show()
  if (staticPlay) run()
  else {
    $('buttons').innerHTML = action('Snap the ball', 'snap')
    $('snap').onclick = run
  }
}
function finish() {
  mode = 'done'
  const y = scores.reduce((a, b) => a + b, 0)
  result(
    name,
    y + ' yd',
    `<h2>${y >= 60 ? 'Touchdown!' : 'Short by ' + (60 - y) + ' yards'}</h2><div class="grid3">${scores.map((v, i) => '<div class="card">Pass ' + (i + 1) + '<strong>' + (v ? '+' + v : 'INT') + '</strong></div>').join('')}</div>`,
    day,
    () => start(!!day, practice),
    menu,
  )
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'run') $('pause')?.click()
})
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey) return
  const k = e.key.toUpperCase()
  if (k === 'P' && mode === 'run') $(paused ? 'resume' : 'pause')?.click()
  if (k.length === 1 && labels.includes(k) && mode === 'run') $('pick' + labels.indexOf(k))?.click()
})
launch(start)
