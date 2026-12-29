export * from './ui.js'
import { view, action, share, emit, $, today } from './ui.js'
export const signal = (action, fields = {}) =>
  document.dispatchEvent(new CustomEvent('tappzo:round', { detail: { action, ...fields } }))
export const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('tappzo.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export const save = (key, value) => {
  try {
    localStorage.setItem('tappzo.' + key, JSON.stringify(value))
  } catch {}
}
export function launch(play) {
  const init = () => play(new URLSearchParams(location.search).get('daily') === 'today')
  if (window.top === window.self) init()
  else {
    let started = false
    const run = () => {
      if (!started) {
        started = true
        init()
      }
    }
    document.addEventListener('tappzo:launch', run, { once: true })
    setTimeout(run, 1200)
  }
}
export function result(title, score, story, day, again, menu, extra = '') {
  emit('complete')
  const key = location.pathname + '.first'
  if (day && read(key, { day: '' }).day !== day) save(key, { day, score })
  const first = day ? read(key, {}) : {}
  view(
    title,
    `<div class="kicker">${day || 'Round complete'}</div><h1>${score}</h1>${story}
  ${first.score ? '<small>First score today · ' + first.score + '</small>' : ''}
  ${extra}<div class="row">${action('Play again') + action('Share score', 'share', 'alt') + action('Menu', 'menu', 'quiet')}</div>`,
    'Results',
  )
  $('next').onclick = again
  $('menu').onclick = menu
  share(title + ' ' + day + ' · ' + score, !!day)
}
