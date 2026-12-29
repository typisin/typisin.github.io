// Each row gives the depth of the three routes, the safety's lane and the pressure direction.
export const routes = [
  [12, 17, 9, 0, 1],
  [18, 12, 8, 1, -1],
  [10, 21, 14, 2, 1],
  [17, 14, 9, 0, -1],
  [8, 16, 20, 1, 1],
  [12, 8, 22, 2, -1],
  [13, 21, 10, 0, 1],
  [9, 18, 14, 2, 1],
  [18, 11, 8, 1, -1],
  [16, 13, 12, 0, -1],
  [11, 14, 22, 2, 1],
  [18, 16, 10, 1, 1],
]
export function field(route, time, still = false) {
  const [a, b, c, s, d] = route
  const t = still ? 0 : time
  const team = [a, b, c].map((yards, i) => {
    const x = 90 + i * 180 + Math.sin(t * 1.9 + i) * 32 * d,
      y = 240 - yards * 7
    return { x, y, yards }
  })
  const defense = team.map(({ x, y }, i) => {
    const off =
      i === s ? 38 + Math.sin(t * 1.4) * 24 : Math.sin(t * 2.2 + (i === (s + 1) % 3 ? 0 : 2)) * 39
    return { x: 270 + (x - 270) * 0.62 + off * d, y: 338 + (y - 338) * 0.62 }
  })
  return { team, defense }
}
export function resolve({ team, defense }, i) {
  const p = team[i]
  let stop = 1
  for (const r of defense) {
    const dx = p.x - 270,
      dy = p.y - 338
    const t = ((r.x - 270) * dx + (r.y - 338) * dy) / (dx * dx + dy * dy)
    if (t > 0 && t < stop && Math.hypot(r.x - 270 - t * dx, r.y - 338 - t * dy) < 21) stop = t
  }
  return { yards: stop === 1 ? p.yards : 0, x: 270 + (p.x - 270) * stop, y: 338 + (p.y - 338) * stop }
}
