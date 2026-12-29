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
const title = 'Daily Intuition Game',
  names = ['Count', 'Water', 'Angle', 'Flight', 'Time']
let order, index, day, random, scores, frame, timer, phase
const range = (a, b) => a + Math.floor(random() * (b - a + 1))
const scene = (art) =>
  `<svg class="scene" viewBox="0 0 500 268"><rect width="500" height="268" rx="24" fill="#081d3d"/>${art}</svg>`
const circle = (x, y, r = 9, c = '#84ffd8') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const line = (x, y, a, b, color = '#fff') =>
  `<path d="M${x} ${y}L${a} ${b}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`
function cancel() {
  phase = ''
  clearTimeout(timer)
  cancelAnimationFrame(frame)
}
function menu() {
  cancel()
  view(
    title,
    `<h1>Trust your senses</h1><p>Estimate five targets. Score up to 100 on each, then practise your weakest sense.</p>
 ${action('Daily five · ' + today(), 'daily') + action('New set', 'free', 'alt')}`,
  )
  $('daily').onclick = () => start(true)
  $('free').onclick = () => start(false)
}
function start(daily, only) {
  day = daily ? today() : ''
  random = randomFor(day)
  order = only === undefined ? [0, 1, 2, 3, 4] : [only]
  index = 0
  scores = []
  emit('start')
  question()
}
function question() {
  cancel()
  const k = order[index],
    unit = [' dots', '%', '°', '% across', ' s'][k]
  const max = [42, 100, 180, 100, 5][k],
    target = [range(12, 37), range(16, 86), range(20, 160), range(12, 89), range(20, 46) / 10][k]
  const note = [
    'Count the dots before they vanish.',
    'Estimate the percentage of water in the tank.',
    'Estimate the angle between the rays.',
    'Predict where the comet will hit the bottom edge, from 0% on the left to 100% on the right.',
    'Stop the hidden clock after ' + target.toFixed(1) + ' seconds.',
  ][k]
  const dots = shuffle(
    Array.from({ length: 60 }, (_, i) => i),
    random,
  ).slice(0, target)
  const origin = target < 50 ? range(65, 90) : range(10, 35)
  function picture(show = false, t = 0, guess = 50) {
    const theta = (target * Math.PI) / 180
    if (k === 0)
      return scene(
        show
          ? dots.map((i) => circle(38 + (i % 10) * 47, 27 + Math.floor(i / 10) * 42, 11)).join('')
          : circle(250, 134, 8),
      )
    if (k === 1)
      return scene(
        `<rect x="145" y="26" width="210" height="216" rx="10" fill="#15325b" stroke="#b4daff" stroke-width="4"/><rect x="149" width="202" y="${238 - target * 2.08}" height="${2.08 * target}" fill="#46c7e8"/><path stroke="#adfff0" stroke-width="5" d="M149 ${238 - target * 2.08}h202"/>`,
      )
    if (k === 2)
      return scene(
        line(250, 225, 431, 225) +
          line(250, 225, 250 + 184 * Math.cos(theta), 225 - 184 * Math.sin(theta), '#8bf5d8') +
          circle(250, 225),
      )
    if (k === 3)
      return scene(
        line(20, 243, 480, 243, '#4f87b6') +
          circle(20 + guess * 4.6, 243, 11, '#ffcf70') +
          (show
            ? line(20 + origin * 4.6, 24, 20 + target * 4.6, 243) + circle(20 + target * 4.6, 243, 10)
            : t < 0.46
              ? circle(20 + (origin + (target - origin) * t) * 4.6, 24 + t * 219, 13)
              : ''),
      )
    return scene(
      `<circle cx="250" cy="134" r="99" fill="none" stroke="#265375" stroke-width="9"/><text x="250" y="149" fill="#abffe6" font-size="50" text-anchor="middle" font-weight="800">${phase === 'timing' ? '•••' : target.toFixed(1) + 's'}</text>`,
    )
  }
  const header = names[k] + ' · ' + (index + 1) + ' / ' + order.length
  function screen(content) {
    view(
      title,
      `<div class="kicker">${header}</div><div id="picture">${picture()}</div><p>${note}</p>${content}`,
      day || 'Practice',
      menu,
    )
  }
  function accept(value) {
    cancel()
    const error = Math.abs(target - value)
    const points = Math.max(0, Math.round(100 - error * [8, 3, 2, 3, 100][k]))
    scores.push(points)
    signal('level', { level: index + 1 })
    screen(
      `<h2>+${points} / 100</h2><p>Your call · ${value}${unit} &nbsp; Target · <strong>${target}${unit}</strong></p>${action(index + 1 === order.length ? 'See results' : 'Next test →')}`,
    )
    $('picture').innerHTML = picture(true, 1, value)
    $('next').onclick = () => (++index === order.length ? finish() : question())
  }
  function estimate() {
    phase = 'estimate'
    screen(
      `<label for="estimate">Your guess · <strong id="value"></strong></label><input type="range" min="0" max="${max}" id="estimate">${action('Lock in', 'lock')}`,
    )
    const update = () => {
      $('value').textContent = $('estimate').value + unit
      if (k === 3) $('picture').innerHTML = picture(false, 1, +$('estimate').value)
    }
    $('estimate').oninput = update
    update()
    $('lock').onclick = () => accept(+$('estimate').value)
  }
  function ready() {
    cancel()
    screen(action(k === 0 ? 'Flash dots · 0.9s' : k === 3 ? 'Launch comet' : 'Start timer', 'go'))
    $('go').onclick = () => {
      const began = performance.now()
      $('go').disabled = true
      phase = 'preview'
      if (k === 0) {
        $('picture').innerHTML = picture(true)
        timer = setTimeout(estimate, 900)
      }
      if (k === 3) {
        function travel(now) {
          const t = (now - began) / 1550
          if (t >= 0.46) return estimate()
          $('picture').innerHTML = picture(false, t)
          frame = requestAnimationFrame(travel)
        }
        frame = requestAnimationFrame(travel)
      }
      if (k === 4) {
        phase = 'timing'
        $('picture').innerHTML = picture()
        $('go').textContent = 'Stop'
        $('go').disabled = false
        $('go').onclick = () => accept(Math.round((performance.now() - began) / 10) / 100)
      }
    }
  }
  document.onvisibilitychange = () => {
    if (document.hidden && ['timing', 'preview'].includes(phase)) ready()
  }
  if (k === 1 || k === 2) estimate()
  else ready()
}
function finish() {
  cancel()
  const sum = scores.reduce((a, b) => a + b, 0),
    weak = order[scores.indexOf(Math.min(...scores))]
  result(
    title,
    sum + ' / ' + 100 * order.length,
    `<div class="card">${scores.map((s, i) => '<div>' + names[order[i]] + ' · ' + s + '<div class="track"><span style="width:' + s + '%"></span></div></div>').join('')}</div>`,
    day,
    () => start(!!day),
    menu,
    action('Train ' + names[weak], 'train', 'alt'),
  )
  $('train').onclick = () => start(false, weak)
}
launch(start)
