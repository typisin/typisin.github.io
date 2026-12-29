export const faces = [
  ['Ivy', '#ffccaa', '#843b40', '#ff766e'],
  ['June', '#b6734d', '#43274a', '#8276de'],
  ['Skye', '#e6a075', '#512a20', '#22bda6'],
]
export const clusters = [
  [
    [181, 126],
    [232, 110],
    [271, 131],
    [325, 104],
    [363, 135],
    [281, 90],
  ],
  [
    [160, 230],
    [193, 244],
    [214, 216],
    [325, 222],
    [357, 248],
    [382, 215],
  ],
  [
    [262, 177],
    [286, 188],
    [249, 205],
    [271, 215],
    [294, 210],
    [272, 243],
  ],
]
export function target(i, k, soft) {
  const width = soft ? 36 : 20
  const low = 14 + ((i * 17 + k * 13) % (80 - width))
  return [low, low + width]
}
export function portrait(person) {
  const [, skin, hair, wrap] = faces[person]
  return `<rect width="540" height="324" rx="28" fill="#f6d2c0"/>
 <path d="M0 220Q80 40 220 125T540 52V324H0" fill="${wrap}" opacity=".42"/>
 <ellipse cx="270" cy="197" rx="181" ry="206" fill="${hair}"/>
 <path d="M175 324Q267 249 365 324" fill="#fff5e9"/>
 <rect x="123" y="20" width="294" height="288" rx="142" fill="${skin}"/>
 <path d="M123 181Q104 46 145 48L391 27Q440 64 412 166Q393 71 312 69Q179 92 123 181" fill="${hair}"/>
 <path d="M123 86Q263 -8 417 86" stroke="${wrap}" fill="none" stroke-width="58" stroke-linecap="round"/>
 <path d="M125 82Q265 -5 409 81" fill="none" stroke="#ffffff65" stroke-width="8" stroke-linecap="round"/>
 <path d="M263 49Q181 -29 216 55Q233 84 269 50Q341 95 324 15Q317 1 263 49" fill="${wrap}" stroke="#fff6" stroke-width="3"/>
 <circle cx="268" cy="49" r="18" fill="#ffedac"/>
 <path d="M178 179q23 21 47 0m88 0q23 21 47 0M249 265q21 13 42 0" stroke="#562f37" stroke-width="7" stroke-linecap="round" fill="none"/>
 <path d="M172 156q30 -13 55 -1M312 155q26 -12 56 0" stroke="${hair}" stroke-width="8" stroke-linecap="round" fill="none"/>
 <path d="M267 198q-15 28 11 22" stroke="#a65b4980" stroke-width="5" fill="none"/>
 <ellipse cx="185" cy="213" rx="32" ry="17" fill="#ff67694a"/><ellipse cx="351" cy="213" rx="32" ry="17" fill="#ff67694a"/>`
}
export function spot(x, y, nose) {
  return `<g transform="translate(${x} ${y})"><circle r="14" fill="#e4676580"/><circle r="9" fill="${nose ? '#6e384b' : '#d54660'}"/><circle cx="-2" cy="-3" r="4" fill="#fff4d8"/></g>`
}
