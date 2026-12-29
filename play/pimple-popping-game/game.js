import { view, signal, emit, $, action, launch, result, read, save } from '../_studio/arcade.js'
import { faces, clusters, portrait, spot, target } from './spa.js'
let soft = true,
  level,
  zone,
  aim,
  finished,
  stage,
  wiped,
  active,
  frame,
  tries,
  hits,
  combo,
  sound = false,
  audio,
  selected
const name = 'Pimple Popping Game',
  zones = ['Forehead', 'Cheeks', 'Nose']
function cancel() {
  cancelAnimationFrame(frame)
  active = false
}
function menu() {
  cancel()
  view(
    name,
    `<h1>Pick your spa visit</h1><p>Each visit covers three areas. Clear six spots and swipe away the foam in each one.</p>
 <div class="grid3">${faces.map(([n], i) => `<button id="c${i}" class="alt"><svg viewBox="80 0 380 324" width="100%">${portrait(i)}</svg>${n}<small>${read('spa.' + i, 0)} of 3 stars</small></button>`).join('')}</div>
 ${action(soft ? 'Mode · Relaxed' : 'Mode · Precision', 'mode', 'alt')}<small>Relaxed gives you a wider green zone. Choose a face to play.</small>`,
  )
  $('mode').onclick = () => {
    soft = !soft
    menu()
  }
  faces.forEach((_, i) => ($('c' + i).onclick = () => start(i)))
}
function start(i) {
  level = i
  zone = tries = hits = combo = 0
  emit('start')
  area()
}
function area() {
  stage = 0
  aim = 0
  finished = new Set()
  wiped = new Set()
  view(
    name,
    `<div class="kicker">${faces[level][0]} · ${zones[zone]} · ${zone + 1} / 3</div>
 <div class="board"><svg class="scene" id="face" viewBox="0 0 540 324" aria-label="Cartoon spa treatment">${portrait(level)}<g id="spots"></g></svg></div>
 <p id="note" role="status">Hold, then release inside the green zone.</p>
 <div id="meter" style="height:18px;background:#20172f;border-radius:14px;position:relative"><div id="range" style="height:100%;position:absolute;background:#a1fa8c;border-radius:14px"></div><div id="pin" style="position:absolute;top:-4px;height:26px;width:6px;border-radius:5px;background:white"></div></div>
 ${action('Hold to pop', 'pressure')}<div class="row">${action('Next spot', 'select', 'quiet') + action('Sound off', 'audio', 'quiet')}<small id="points"></small></div>`,
    soft ? 'Relaxed' : 'Precision',
    () => {
      cancel()
      menu()
    },
  )
  const b = $('pressure')
  $('audio').textContent = sound ? 'Sound on' : 'Sound off'
  $('audio').onclick = () => {
    sound = !sound
    if (sound && window.AudioContext) {
      audio ??= new AudioContext()
      audio.resume()
    }
    $('audio').textContent = sound ? 'Sound on' : 'Sound off'
  }
  function change() {
    if (active || stage > 0 || finished.size === 6) return
    do {
      aim = (aim + 1) % 6
    } while (finished.has(aim))
    draw()
  }
  $('select').onclick = change
  const coords = clusters[zone]
  function draw() {
    const [lo, hi] = target(aim + level, stage + zone, soft)
    $('range').style.left = lo + '%'
    $('range').style.width = hi - lo + '%'
    $('pin').style.left = '0'
    $('points').textContent = finished.size + '/6 · Streak ' + combo
    $('spots').innerHTML = coords
      .map(([x, y], i) => {
        if (finished.has(i))
          return `<path transform="translate(${x} ${y})" d="M0 -13L4 -4L12 0L4 4L0 13L-4 4L-13 0L-4 -4Z" fill="#fffad2"/>`
        return (
          spot(x, y, zone === 2) +
          (aim === i
            ? `<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="6 4"/>`
            : '')
        )
      })
      .join('')
    if (finished.size === 6) {
      $('meter').hidden = true
      $('select').hidden = true
      b.textContent = 'Wipe one patch'
      $('note').textContent = 'Swipe over the six bubbles to rinse, or tap Wipe.'
      $('spots').innerHTML = coords
        .map(([x, y], i) =>
          wiped.has(i)
            ? ''
            : `<g transform="translate(${x} ${y})"><circle r="24" fill="#f1ffffeb"/><circle cy="-8" cx="-6" r="10" fill="#b9eaff"/></g>`,
        )
        .join('')
      if (wiped.size === 6) {
        signal('level', { level: zone + 1 })
        $('note').textContent = 'All clear. Compare the two looks.'
        $('spots').innerHTML =
          `<defs><clipPath id="clip"><rect id="before" width="270" height="324"/></clipPath></defs><g clip-path="url(#clip)">${coords.map(([x, y]) => spot(x, y, zone === 2)).join('')}</g><path id="line" d="M270 0V324" stroke="white" stroke-width="4"/>`
        $('meter').hidden = false
        $('meter').style.cssText = 'height:auto'
        $('meter').innerHTML = '<input type="range" aria-label="Before and after" value="50">'
        $('meter').firstChild.oninput = (e) => {
          const x = e.target.value * 5.4
          $('before').setAttribute('width', x)
          $('line').setAttribute('d', 'M' + x + ' 0V324')
        }
        b.textContent = zone === 2 ? 'Finish visit' : 'Next area'
      }
    }
  }
  function point(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('face').getScreenCTM().inverse())
    return coords.findIndex(
      ([x, y], i) =>
        !(finished.size === 6 ? wiped : finished).has(i) && Math.hypot(x - p.x, y - p.y) < 31,
    )
  }
  $('face').onpointerdown = (e) => {
    if (active || stage || wiped.size === 6) return
    let i = point(e)
    if (i < 0) return
    if (finished.size === 6) {
      $('face').setPointerCapture(e.pointerId)
      wiped.add(i)
    } else aim = i
    draw()
  }
  $('face').onpointermove = (e) => {
    if (!e.buttons || finished.size !== 6 || wiped.size === 6) return
    const i = point(e)
    if (i >= 0) {
      wiped.add(i)
      draw()
    }
  }
  let blockClick = false,
    began
  function begin() {
    if (active || finished.size === 6) return
    active = true
    began = performance.now()
    function tick() {
      if (!active) return
      $('pin').style.left = Math.min(99, (performance.now() - began) / 15) + '%'
      frame = requestAnimationFrame(tick)
    }
    tick()
  }
  function release() {
    if (!active) return
    const v = (performance.now() - began) / 15,
      [lo, hi] = target(aim + level, stage + zone, soft)
    cancel()
    const ok = v >= lo && v <= hi
    if (!tries) signal('first_clean', { outcome: ok ? 'hit' : 'miss' })
    tries++
    if (ok) {
      hits++
      combo++
      if (sound && audio) {
        const o = audio.createOscillator(),
          g = audio.createGain()
        o.frequency.value = 680
        o.frequency.exponentialRampToValueAtTime(170, audio.currentTime + 0.1)
        g.gain.setValueAtTime(0.08, audio.currentTime)
        g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.1)
        o.connect(g).connect(audio.destination)
        o.start()
        o.stop(audio.currentTime + 0.11)
      }
      if (zone === 2 && !stage) {
        stage = 1
        $('note').textContent = 'Halfway! Hit the new green zone to lift this blackhead.'
      } else {
        stage = 0
        finished.add(aim)
        $('note').textContent = 'Pop! Your next target is circled.'
        if (finished.size < 6) change()
      }
    } else {
      combo = 0
      $('note').textContent = v < lo ? 'Too soon. Hold a little longer.' : 'Too far. Let go sooner.'
    }
    draw()
  }
  b.onpointerdown = (e) => {
    blockClick = false
    if (finished.size < 6 && e.isPrimary) {
      b.setPointerCapture(e.pointerId)
      begin()
    }
  }
  b.onpointerup = (e) => {
    if (e.isPrimary && active) {
      blockClick = true
      release()
    }
  }
  b.onpointercancel = cancel
  b.oncontextmenu = (e) => e.preventDefault()
  b.onkeydown = (e) => {
    if ([' ', 'Enter'].includes(e.key) && finished.size < 6) {
      e.preventDefault()
      if (!e.repeat) begin()
    }
  }
  b.onkeyup = (e) => {
    if (active) {
      e.preventDefault()
      release()
    }
  }
  b.onclick = (e) => {
    if (e.detail && blockClick) {
      blockClick = false
      return
    }
    if (finished.size < 6) return
    if (wiped.size < 6) {
      wiped.add(coords.findIndex((_, i) => !wiped.has(i)))
      draw()
    } else if (++zone < 3) area()
    else {
      const accuracy = Math.round((100 * hits) / tries),
        stars = accuracy >= 90 ? 3 : accuracy >= 65 ? 2 : 1
      save('spa.' + level, Math.max(stars, read('spa.' + level, 0)))
      result(
        name,
        '★'.repeat(stars) + ' · ' + accuracy + '%',
        `<p>${faces[level][0]} · 18 spots cleared. You landed ${hits} of ${tries} pressure checks.</p>`,
        '',
        () => start(level),
        menu,
      )
    }
  }
  draw()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancel()
})
launch(() => start(0))
