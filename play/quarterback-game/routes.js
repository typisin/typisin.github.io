// X is lateral, Z is yards beyond the line of scrimmage, Y is height.
// Each play calls two outside routes and one slot route. The last two
// parameters identify the safety's first read and the side of the edge rush.
const calls = [
  ['Seam read', 'in', 'go', 'curl', 1, 1],
  ['Flood right', 'post', 'out', 'go', 2, -1],
  ['Quick slants', 'slant', 'corner', 'slant', 0, 1],
  ['Deep cross', 'go', 'cross', 'in', 0, -1],
  ['Curl flat', 'curl', 'go', 'out', 1, -1],
  ['Post corner', 'post', 'corner', 'curl', 2, 1],
  ['Levels', 'in', 'cross', 'go', 1, 1],
  ['Double posts', 'post', 'curl', 'post', 0, 1],
  ['Slot fade', 'out', 'corner', 'slant', 1, -1],
  ['Clear out', 'go', 'out', 'in', 2, -1],
  ['Switch', 'slant', 'cross', 'go', 2, 1],
  ['Verticals', 'go', 'go', 'go', 0, -1],
]
export const routes = calls.map(([name, a, b, c, safety, edge], id) => ({
  name,
  patterns: [a, b, c],
  safety,
  edge,
  id,
}))

// Break depth, lateral run after the cut (positive = outside), final depth.
const cuts = {
  in: [9, -6, 12],
  go: [12, 1, 24],
  curl: [13, -1.5, 11],
  cross: [5, -8, 13],
  slant: [4, -6, 12],
  out: [6, 6, 9],
  corner: [8, 8, 19],
  post: [10, -7, 21],
}
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(x) {
  const f = clamp(x)
  return f * f * (3 - 2 * f)
}
export const windup = 0.18
export const snapTime = 0.34
export const lobTime = 0.32
export function quarterback(t, x) {
  return { x, z: -4.8 - 1.7 * smooth((t - 0.2) / 0.95) }
}

export function receiver(play, i, t) {
  const [breakAt, across, depth] = cuts[play.patterns[i]]
  const side = i === 0 ? -1 : 1
  const startX = [-3.9, 0.86, 3.9][i]
  const stemX = i === 1 ? 0.45 : 6.1 * side
  const distance = Math.max(0, t - 0.1) * (i === 1 ? 7.5 : 7.9)
  const straight = Math.hypot(breakAt, stemX - startX)
  const run = clamp(distance / straight)
  const cut = clamp((distance - straight) / Math.hypot(across, depth - breakAt))
  return {
    x: mix(startX, stemX, run) + side * across * cut,
    z: breakAt * run + (depth - breakAt) * cut,
  }
}

export function defender(play, i, t) {
  if (i === 3) {
    const target = receiver(play, play.safety, t + 0.42)
    return {
      x: mix(-play.edge * 1.7, target.x, smooth((t - 0.7) / 2.1)),
      z: 14 + clamp(target.z - 13, 0, 10) * smooth((t - 1) / 2),
    }
  }
  // A corner cushions the release, then turns to trail the cut. Different
  // leverage and recovery times give each route a different throwing window.
  const phase = (play.id * 5 + i * 3) % 7
  const p = receiver(play, i, Math.max(0, t - (0.22 + phase * 0.038)))
  const side = i === 0 ? -1 : i === 2 ? 1 : play.edge
  const closing = smooth((t - 0.35) / (1.35 + phase * 0.18))
  return {
    x: p.x + side * (1.7 * Math.sin(t * 2.32 + phase * 1.7) - 0.32),
    z: p.z + mix(4.4 + phase * 0.19, 0.65, closing),
  }
}

// The free edge closes faster on a quarterback who steps toward it.
export function deadline(play, x) {
  return 4.12 + (play.id % 3) * 0.14 - play.edge * x * 0.34
}
export function lineman(play, i, t, x, rush) {
  const side = i - 1
  const engage = smooth(t / 0.6)
  const breach = side === play.edge ? smooth((t - 2.12) / (deadline(play, x) - 2.12)) : 0
  const spot = side * (1.76 + 0.74 * engage) + Math.sin(t * 5 + i) * 0.1 * engage
  if (!rush) return { x: spot - side * breach * 0.4, z: -0.82 * engage - breach }
  return {
    x: mix(spot + side * 0.28, x, breach * breach) + side * Math.sin(breach * Math.PI) * 1.35,
    z: 2.05 - 1.41 * engage - 6.52 * breach,
  }
}

// Lead the runner by solving time of flight against the future route, including
// the throwing motion. The vertical velocity satisfies the catch height.
export function throwPass(play, i, t, x, lob = false, offset = 0) {
  const release = Math.max(t, snapTime) + windup
  const qb = quarterback(release, x)
  const from = { x: qb.x + 0.32, y: 2.26, z: qb.z + 0.28 }
  let duration = 0.65
  let to
  for (let step = 0; step < 8; step++) {
    const p = receiver(play, i, release + duration)
    to = { x: p.x + offset, y: lob ? 1.98 : 1.56, z: p.z }
    const range = Math.hypot(to.x - from.x, to.z - from.z)
    duration = lob ? 0.45 + range / 19 : Math.max(0.33, range / 25)
  }
  return { i, lob, offset, from, to, release, duration, yards: Math.round(to.z) }
}

export function ballAt(pass, time) {
  const u = clamp((time - pass.release) / pass.duration)
  return {
    x: mix(pass.from.x, pass.to.x, u),
    y: mix(pass.from.y, pass.to.y, u) + 5.36 * pass.duration ** 2 * u * (1 - u),
    z: mix(pass.from.z, pass.to.z, u),
  }
}

// Sample in simulation time so a dropped render frame can never skip a pick.
// Live flight and film review use the same collision test.
export function resolve(play, pass) {
  const steps = Math.ceil(pass.duration * 100)
  for (let j = 1; j <= steps; j++) {
    const time = pass.release + (pass.duration * j) / steps
    const ball = ballAt(pass, time)
    if (ball.y > 2.65) continue
    for (let i = 0; i < 4; i++) {
      const d = defender(play, i, time)
      const reach = Math.hypot(d.x - ball.x, d.z - ball.z, Math.max(0, ball.y - 1.7) * 1.3)
      if (reach < 1.23) return { kind: 'INT', time, defender: i, yards: 0 }
    }
  }
  const caught = Math.abs(pass.offset) <= 1.24
  return {
    kind: caught ? 'Catch' : 'Miss',
    time: pass.release + pass.duration,
    yards: caught ? pass.yards : 0,
  }
}
