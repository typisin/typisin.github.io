import {
  view,
  emit,
  signal,
  $,
  today,
  shuffle,
  action,
  launch,
  result,
  read,
  save,
} from '../_studio/arcade.js'
import { puzzles, correct, normalize, dailySet } from './riddles.js'
const title = 'Hard Rebus Puzzles',
  banks = ['Warm up', 'Tricky', 'Hard']
let ids, day, index, score, misses, review, mode
function menu() {
  view(
    title,
    `<div class="kicker">30 picture riddles</div><h1>Read the layout</h1><p>Say what you see. Direction, spacing and the number of copies all matter.</p>
 ${action('Daily three · ' + today(), 'daily')}<div class="grid3">${banks.map((n, i) => action(n, 'bank' + i, 'alt')).join('')}</div>
 ${action('Shuffle all · 5', 'mix', 'alt')}${read('rebus.review', []).length ? action('Practise missed clues', 'review', 'quiet') : ''}`,
  )
  $('daily').onclick = () => start(true)
  $('mix').onclick = () => start(false)
  banks.forEach((_, i) => ($('bank' + i).onclick = () => start(false, i)))
  if ($('review')) $('review').onclick = () => start(false, 3)
}
function start(daily, which = -1) {
  day = daily ? today() : ''
  index = score = 0
  misses = []
  mode = which
  review = read('rebus.review', []).filter((i) => Number.isInteger(i) && puzzles[i])
  ids = daily
    ? dailySet(day)
    : which === 3
      ? review.slice()
      : shuffle(puzzles.map((_, i) => i).filter((i) => which < 0 || Math.floor(i / 10) === which)).slice(
          0,
          5,
        )
  if (!ids.length) return menu()
  emit('start')
  show()
}
function show() {
  const id = ids[index],
    p = puzzles[id],
    words = p[1].split(' ')
  let hints = 0
  const clue = `<div class="rink">${p[0]}</div>`
  const top = `<div class="kicker">${banks[Math.floor(id / 10)]} · ${index + 1} / ${ids.length}</div>`
  view(
    title,
    top +
      clue +
      `<p id="tip" role="status">What phrase do you see? · ${words.length} word${words.length > 1 ? 's' : ''}</p>
 <form id="guess"><input aria-label="Your answer" id="answer" autocomplete="off" maxlength="70" placeholder="Type a phrase" required>${action('Check', 'check')}</form>
 <div class="row">${action('Hint', 'hint', 'alt') + action('Word tiles', 'tiles', 'quiet') + action('Reveal', 'skip', 'quiet')}</div><div id="pieces" class="row"></div>`,
    score + ' pts',
    menu,
  )
  function resolve(ok) {
    const pts = ok ? 3 - hints : 0
    score += pts
    review = review.filter((j) => j !== id)
    if (!ok) {
      review.push(id)
      misses.push(id)
    }
    save('rebus.review', review)
    signal('level', { level: index + 1 })
    view(
      title,
      top +
        clue +
        `<h2>${p[1]}</h2><p>${p[3]}</p>${action(index + 1 === ids.length ? 'See results' : 'Next riddle →')}`,
      '+' + pts + ' pts',
      menu,
    )
    $('next').onclick = () => (++index === ids.length ? finish() : show())
  }
  $('hint').onclick = () => {
    hints++
    $('tip').textContent =
      hints === 1 ? p[2] : words.map((w) => w[0] + '_'.repeat(w.length - 1)).join(' ')
    $('hint').textContent = 'First letters'
    $('hint').disabled = hints === 2
  }
  $('skip').onclick = () => resolve(false)
  $('tiles').onclick = () => {
    hints = 2
    $('hint').disabled = true
    $('tiles').disabled = true
    $('pieces').innerHTML =
      shuffle([...words, 'before', 'around', 'above'])
        .map((w) => '<button class="quiet">' + w + '</button>')
        .join('') + action('Clear', 'clear', 'quiet')
    for (const b of $('pieces').children)
      b.onclick = () => {
        if (b.id === 'clear') {
          $('answer').value = ''
          for (const el of $('pieces').children) el.disabled = false
          return
        }
        $('answer').value = ($('answer').value + ' ' + b.textContent).trim()
        b.disabled = true
      }
    $('tip').textContent = 'Build the phrase, then check. Three tiles are extra. Worth 1 point.'
  }
  $('guess').onsubmit = (e) => {
    e.preventDefault()
    if (correct(p, $('answer').value)) return resolve(true)
    $('tip').textContent = 'Try a different phrase, or ask for a clue.'
    $('answer').select()
  }
}
function finish() {
  result(
    title,
    score + ' / ' + 3 * ids.length,
    `<p>${ids.length - misses.length} of ${ids.length} solved · 3 points unaided, 2 with a clue, 1 with letters or tiles.</p>`,
    day,
    () => start(!!day, mode),
    menu,
    misses.length ? action('Retry missed clues', 'retry', 'alt') : '',
  )
  if ($('retry')) $('retry').onclick = () => start(false, 3)
}
launch(start)
