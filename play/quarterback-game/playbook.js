import { quarterback, lineman, receiver, defender, ballAt } from './routes.js'

// The same drill remains playable in browsers without a WebGL 2 context.
export function playbook(canvas) {
  const ctx = canvas.getContext('2d')
  let w, h
  function project(p) {
    return { x: w * (0.5 + p.x / 29), y: h * (0.676 - p.z * 0.016) }
  }
  function dot(p, team, r) {
    const { x, y } = project(p)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = team
    ctx.fill()
    ctx.strokeStyle = 'white'
    ctx.lineWidth = 1.6
    ctx.stroke()
    return { x, y: y - r, foot: y + r }
  }
  function draw({ play, t, x, pass }) {
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * 2
      canvas.height = h * 2
      ctx.scale(2, 2)
    }
    ctx.fillStyle = '#15533e'
    ctx.fillRect(0, 0, w, h)
    for (let z = -20; z <= 40; z += 5) {
      const { y } = project({ x: 0, z })
      ctx.fillStyle = z === 0 ? '#ffdb54' : '#ffffff50'
      ctx.fillRect(0, y, w, 2)
    }
    ctx.font = 'bold 12px system-ui'
    ctx.fillStyle = '#ffffffcc'
    ctx.fillText('PLAYBOOK  /  3D requires WebGL 2', 12, h - 10)
    const qb = quarterback(t, x)
    const r = Math.min(11, w / 50)
    for (const rush of [true, false]) {
      for (let i = 0; i < 3; i++) dot(lineman(play, i, t, x, rush), rush ? '#bd1329' : '#0643a9', r)
    }
    for (let i = 0; i < 4; i++) dot(defender(play, i, t), '#e52734', r)
    const targets = [0, 1, 2].map((i) => dot(receiver(play, i, t), '#084fd4', r))
    dot(qb, '#09285d', r * 1.4)
    const ball = pass && t >= pass.release ? ballAt(pass, t) : qb
    dot(ball, '#894221', r * 0.66 + (ball.y || 0))
    return targets
  }
  return { draw, project }
}
