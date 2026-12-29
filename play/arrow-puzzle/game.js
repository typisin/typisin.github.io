import {
  view,
  emit,
  signal,
  $,
  today,
  randomFor,
  action,
  launch,
  result,
  read,
  save,
} from '../_studio/arcade.js'
import { directions, blocker, open, makeBoard } from './engine.js'
const title = 'Arrow Puzzle Game'
let level, day, n, board, stack, startTime, penalty, original, anim
const arrow = (d) =>
  `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 50V10L11 29M30 10L49 29" transform="rotate(${90 * d} 30 30)" stroke="#172d54" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`
function menu() {
  clearTimeout(anim)
  const cleared = read('arrow.cleared', [])
  view(
    title,
    `<h1>Choose a board</h1><p>Tap an arrow if its entire path to the edge is clear. Empty squares stay open.</p>
 ${action('Daily · ' + today(), 'daily')}<div class="grid3">${Array.from({ length: 12 }, (_, i) => action((cleared.includes(i) ? '✓ ' : '') + 'Level ' + (i + 1), 'l' + i, 'alt')).join('')}</div>`,
  )
  $('daily').onclick = () => start(true)
  for (let i = 0; i < 12; i++) $('l' + i).onclick = () => start(false, i)
}
function start(daily, id = 0) {
  clearTimeout(anim)
  level = id
  day = daily ? today() : ''
  n = daily ? 5 : 4 + Math.floor(level / 4)
  stack = []
  penalty = 0
  startTime = performance.now()
  board = makeBoard(n, randomFor(day || String(72301 + level * 47))).board
  original = board.slice()
  emit('start')
  view(
    title,
    `<div class="kicker">${day || 'Level ' + (level + 1)} · <span id="remaining"></span></div><div id="puzzle" style="grid-template-columns:repeat(${n},1fr);grid-template-rows:repeat(${n},1fr)"></div>
 <p id="note" role="status">Tap any arrow with a clear path to the edge.</p>
 <div class="grid3">${action('Undo', 'undo', 'alt') + action('Hint', 'hint') + action('Restart', 'reset', 'alt')}</div>`,
    n + ' × ' + n,
    menu,
  )
  $('hint').onclick = () => {
    const i = open(board, n)[0]
    if (i === undefined) return
    paint()
    $('puzzle').children[i].classList.add('tip')
    penalty += 5
    $('note').textContent = 'The gold arrow can slide ' + directions[board[i]].toLowerCase() + '. +5s'
  }
  $('undo').onclick = () => {
    const i = stack.pop()
    if (i === undefined) return
    board[i] = original[i]
    paint()
    $('note').textContent = 'Last arrow restored.'
  }
  $('reset').onclick = () => start(daily, id)
  paint()
}
function paint() {
  $('remaining').textContent = board.filter((d) => d >= 0).length + ' left'
  $('undo').disabled = !stack.length
  $('puzzle').innerHTML = board
    .map((d, i) =>
      d < 0
        ? '<div class="empty"></div>'
        : `<button data-cell="${i}" aria-label="Row ${Math.floor(i / n) + 1} column ${(i % n) + 1} ${directions[d]}">${arrow(d)}</button>`,
    )
    .join('')
  for (const b of $('puzzle').querySelectorAll('button')) b.onclick = () => move(+b.dataset.cell, b)
}
function move(i, b) {
  const d = board[i]
  if (d < 0) return
  const stop = blocker(board, n, i),
    cells = $('puzzle').children
  for (const item of cells) item.classList.remove('tip', 'block')
  if (stop !== -1) {
    cells[stop].classList.add('block')
    penalty += 2
    $('note').textContent = 'The coral arrow blocks that lane. +2s'
    return
  }
  stack.push(i)
  board[i] = -1
  b.style.setProperty('--tx', [0, 100 * n, 0, -100 * n][d] + '%')
  b.style.setProperty('--ty', [-100 * n, 0, 100 * n, 0][d] + '%')
  b.classList.add('out')
  b.disabled = true
  $('remaining').textContent = board.filter((d) => d >= 0).length + ' left'
  $('undo').disabled = false
  $('note').textContent = 'Path clear! · Penalties ' + penalty + 's'
  if (board.every((x) => x < 0)) {
    const seconds = Math.ceil((performance.now() - startTime) / 1000) + penalty
    $('undo').disabled = true
    if (!day) save('arrow.cleared', [...new Set([...read('arrow.cleared', []), level])])
    signal('level', { level: level + 1 })
    anim = setTimeout(() => {
      result(
        title,
        seconds + ' seconds',
        `<p>${stack.length} arrows cleared · includes ${penalty}s in penalties.</p>`,
        day,
        () => start(!!day, level),
        menu,
        !day && level < 11 ? action('Next level →', 'advance') : '',
      )
      if ($('advance')) $('advance').onclick = () => start(false, level + 1)
    }, 170)
  }
}
launch(start)
