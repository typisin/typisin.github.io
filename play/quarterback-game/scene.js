import * as T from './three.module.min.js'
import { stadium, lights } from './stadium.js'
import { group, player, football, glove } from './models.js'
import {
  clamp,
  mix,
  smooth,
  lineman,
  receiver,
  defender,
  quarterback,
  ballAt,
  snapTime,
  windup,
} from './routes.js'

const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
const vec = new T.Vector3()
const axis = new T.Vector3(1, 0, 0)

export function createScene(canvas, invalidate, context) {
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const field = new T.Scene(),
    hands = new T.Scene()
  const camera = new T.PerspectiveCamera(65, 1, 0.045, 180)
  const eyes = new T.PerspectiveCamera(60, 1, 0.026, 4)
  const patch = stadium(field, invalidate)
  lights(hands)
  const arm = group(hands),
    held = football(arm)
  const left = glove(hands, -1),
    right = glove(arm, 1)
  const spiral = group(field),
    ball = football(spiral)
  const lineup = [11, 86, 17, 24, 28, 33, 21, 72, 55, 68, 95, 99, 91].map((n, i) => {
    const pose = player(field, n, (i >= 3 && i < 7) || i >= 10, i >= 7)
    const shadow = patch()
    return (p, ...params) => {
      pose(p, ...params)
      shadow(p)
    }
  })
  let w, h
  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(1900000 / (w * h))))
    renderer.setSize(w, h, false)
    eyes.aspect = camera.aspect = w / h
    eyes.fov = (360 / Math.PI) * Math.atan(0.5 / Math.min(0.86, eyes.aspect * 0.89))
    eyes.updateProjectionMatrix()
  }
  function project(p, y) {
    vec.set(p.x, y, -p.z).project(camera)
    return { x: ((vec.x + 1) * w) / 2, y: ((1 - vec.y) * h) / 2 }
  }
  function poseTeam(play, t, x, pass, hit) {
    const targets = []
    const impact = pass && ballAt(pass, hit.time)
    for (let i = 0; i < 7; i++) {
      const offense = i < 3
      const spot = (time) => (offense ? receiver(play, i, time) : defender(play, i - 3, time))
      const p = spot(t),
        q = spot(t + 0.07)
      if (offense) targets.push(p)
      const speed = smooth(t / 0.3) * clamp(Math.hypot(q.x - p.x, q.z - p.z) / 0.46)
      const getsBall = pass && (hit.kind === 'INT' ? i === hit.defender + 3 : i === pass.i)
      const lift = getsBall ? smooth(1 - (hit.time - t) / 0.36) : 0
      if (lift && hit.kind !== 'Miss') {
        // Put the chest behind the actual contact point so the gloves, not
        // the centre of the body, meet the ball at the end of its flight.
        p.x = mix(p.x, impact.x, lift)
        p.z = mix(p.z, impact.z + 0.7, lift)
      }
      const angle = offense ? Math.atan2(q.x - p.x, q.z - p.z) : Math.PI
      const turn = Math.sign(angle || 1) * Math.PI
      const look = mix(angle, turn, Math.max(lift, offense && t > 1 ? 1 - speed : 0))
      lineup[i](
        p,
        look,
        t * 15 + i * 1.3,
        speed,
        0.19 + 0.28 * (1 - smooth(t / 0.4)) - 0.14 * lift,
        lift,
        lift ? clamp((impact.y - 1.56) * 2.4) : 0,
      )
    }
    for (let i = 0; i < 6; i++) {
      const rush = i >= 3
      const p = lineman(play, i % 3, pass ? Math.min(t, pass.release - windup) : t, x, rush)
      const broken = rush && i - 4 === play.edge ? smooth((t - 2.2) / 0.78) : 0
      const lean = (0.94 - 0.33 * smooth(t / 0.38) + 0.055 * Math.sin(t * 9 + i)) * (1 - 0.7 * broken)
      lineup[7 + i](
        p,
        rush ? Math.PI + broken * Math.atan2(p.x - x, 6.6 + p.z) : 0,
        t * 13 + i,
        broken || 0.17 * smooth(t),
        lean,
      )
    }
    return targets
  }

  function draw({ play, t, x, pass, hit, charge = 0, look = 0, rest = 0, sack = 0 }) {
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) resize()
    const targets = poseTeam(play, t, x, pass, hit)
    const qb = quarterback(t, x)
    const drop = smooth((t - 0.22) / 1.03)
    const breathe = motion ? Math.sin(rest * 2.1) * 0.013 : 0
    const step = motion ? Math.sin(t * 18) * 0.043 * Math.sin(drop * Math.PI) : 0
    const flying = pass && t >= pass.release
    const wind = pass ? smooth((t - pass.release + windup) / windup) : 0
    const track = pass ? smooth((t - pass.release + 0.18) / (hit.time - pass.release + 0.18)) : 0
    const point = pass && ballAt(pass, t)
    const f = mix(0.505, 0.91 + 0.16 * clamp(1 - w / h), smooth((t - 0.27) / 2.05))
    const focal = Math.min(f * w, 1.33 * h) * (1 + track * 1.4)
    camera.fov = (360 / Math.PI) * Math.atan(h / (2 * focal))
    camera.updateProjectionMatrix()
    camera.position.set(
      x,
      2.02 + step + breathe - 0.05 * drop + track * 0.35 - 0.46 * sack,
      -qb.z + 0.62 * sack,
    )
    let yaw = x * 0.071 - look * 0.103
    if (pass) {
      const aim = hit.kind === 'INT' ? ballAt(pass, hit.time) : pass.to
      yaw = mix(yaw, -Math.atan2(aim.x - x, aim.z - qb.z), Math.max(wind * 0.63, track))
    }
    let pitch = -Math.atan((h * 0.073) / focal)
    if (pass) {
      // Look a fraction ahead of the spiral as it leaves the throwing hand.
      const ahead = ballAt(pass, t + 0.1 * (1 - track))
      const angle = Math.atan2(ahead.y - camera.position.y, Math.hypot(ahead.x - x, ahead.z - qb.z))
      pitch = mix(pitch, angle - mix(0.12, 0.018, track), smooth((t - pass.release + 0.1) / 0.26))
    }
    camera.rotation.set(pitch - 0.22 * sack, yaw, step * 0.35 + 0.18 * sack, 'YXZ')
    camera.updateMatrixWorld()
    const exchange = smooth(t / snapTime)
    spiral.visible = flying || t < snapTime
    const narrow = clamp((1.22 - w / h) / 0.74)
    if (flying) {
      spiral.position.set(point.x, point.y, -point.z)
      // Match the ball in the hand camera to the field camera for the
      // first few feet of travel, even at a portrait field of view.
      const handoff = smooth((t - pass.release) / 0.12)
      if (handoff < 1) {
        const heldAt = vec.set(
          0.147 - 0.084 * narrow - 0.026 * look,
          0.235 - mix(0.167, 0.204, narrow) + step + breathe,
          -0.49 + 0.061 * narrow,
        )
        heldAt.multiplyScalar(focal / Math.min(0.86 * h, 0.89 * w))
        spiral.position.lerp(camera.localToWorld(heldAt), 1 - handoff)
      }
      const velocity = vec.set(
        pass.to.x - pass.from.x,
        pass.to.y - pass.from.y + 5.36 * pass.duration * (pass.duration - 2 * (t - pass.release)),
        pass.from.z - pass.to.z,
      )
      spiral.quaternion.setFromUnitVectors(axis, velocity.normalize())
      ball.rotation.x = (t - pass.release) * 61
      spiral.scale.setScalar(1.08 + track * 0.32)
    } else if (spiral.visible) {
      spiral.position.set(
        mix(0, x, exchange),
        mix(0.64, 1.62, exchange),
        mix(0.65, -qb.z - 0.55, exchange),
      )
      spiral.rotation.set(0, t * 14, 0)
      spiral.scale.setScalar(1)
    }
    renderer.clear()
    renderer.render(field, camera)
    const follow = flying ? clamp((t - pass.release) / 0.25) : 0
    if (follow < 1) {
      const lift = Math.sin(wind * Math.PI)
      const split = (1 - exchange) * 0.092
      arm.position.set(
        (0.147 - 0.084 * narrow) * exchange + 0.215 * lift - 0.026 * look,
        -mix(0.167, 0.204, narrow) -
          0.008 * (1 - exchange) +
          0.03 * charge +
          0.235 * wind -
          0.39 * follow +
          step +
          breathe,
        -0.49 + 0.061 * narrow + 0.074 * lift,
      )
      arm.rotation.set(
        -0.06 - 0.25 * wind,
        -0.1 * exchange - 0.93 * wind,
        exchange * (-0.29 - 0.18 * charge) - wind * 0.23,
      )
      held.rotation.x = -0.43
      left.position.set(-split - 0.023 * exchange, -0.012 * exchange, -0.018 * exchange)
      // Release the guide hand first. Its elbow drops while the right arm
      // cocks back, rotates through the release and follows across the body.
      left.position.applyQuaternion(arm.quaternion).add(arm.position)
      left.position.lerp(vec.set(-0.21, -0.4, -0.5), Math.sqrt(wind))
      left.quaternion.copy(arm.quaternion)
      left.rotateY(-0.08 * exchange - (1 - exchange) * 0.2 + wind)
      left.rotateZ(wind * 1.15)
      right.position.x = split + 0.1 * follow
      right.rotation.y = (1 - exchange) * 0.2 + follow
      right.position.z = -0.19 * follow
      right.rotation.x = -follow * 1.3
      held.visible = !flying && t >= snapTime
      renderer.clearDepth()
      renderer.render(hands, eyes)
    }
    return targets.map((p) => ({ ...project(p, 2.14), foot: project(p, 0).y }))
  }
  return { draw, project }
}
