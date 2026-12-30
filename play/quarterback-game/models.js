import * as T from './three.module.min.js'
import { clamp, mix } from './routes.js'

export function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group()
  parent.add(node)
  node.position.set(x, y, z)
  return node
}
export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const materials = new Map()
export function paint(color, shine = 18) {
  const key = color + '-' + shine
  if (!materials.has(key))
    materials.set(
      key,
      new T.MeshPhongMaterial({
        color,
        shininess: shine,
        specular: shine > 40 ? 0x858595 : 0x17191e,
      }),
    )
  return materials.get(key)
}
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material.isMaterial ? material : paint(material))
  parent.add(m)
  m.position.set(x, y, z)
  return m
}
const sphere = new T.SphereGeometry(1, 16, 12)
const cube = new T.BoxGeometry()
function oval(parent, color, x, y, z, w, h, d) {
  const obj = mesh(parent, sphere, color, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
export function box(parent, color, x, y, z, w, h, d) {
  const obj = mesh(parent, cube, color, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
export function cord(parent, color, radius, points, steps = 10) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return mesh(parent, new T.TubeGeometry(curve, steps, radius, 6), color)
}

// Cross sections [height, half width, half depth, forward offset] allow
// seams, pads and fitted clothing to follow the body through a joint.
function profile(parent, color, rows, segments = 14) {
  const vertices = [],
    indices = []
  for (const [k, [y, w, d = w, z = 0]] of rows.entries()) {
    const base = k * segments
    for (let j = 0; j < segments; j++) {
      const a = (j * Math.PI * 2) / segments
      vertices.push(w * Math.sin(a), y, z + d * Math.cos(a))
      if (k) {
        const i = base + j,
          n = base + ((j + 1) % segments)
        indices.push(i - segments, n - segments, i, i, n - segments, n)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return mesh(parent, g, color)
}

const ivory = 0xf3f7fa,
  ink = 0x071229,
  royal = 0x0b47ce,
  sky = 0x30cfff,
  red = 0xe2172b
const uniforms = new Map()
function digits(number, defense) {
  if (!uniforms.has(number)) {
    const map = texture(256, 240, (ctx, w, h) => {
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = '900 29px Arial'
      ctx.fillText(defense ? 'V I P E R S' : 'B O L T S', w / 2, 34)
      ctx.scale(1, 1.26)
      ctx.font = '1000 184px Impact, Arial Black, sans-serif'
      ctx.lineWidth = 12
      ctx.strokeStyle = '#031431'
      ctx.strokeText(number, w / 2, 180, w - 18)
      ctx.fillText(number, w / 2, 180, w - 18)
    })
    uniforms.set(number, new T.MeshPhongMaterial({ map, alphaTest: 0.4 }))
  }
  return uniforms.get(number)
}

// Bake the static parts of each limb into one vertex-coloured draw call.
const fabric = new T.MeshPhongMaterial({ vertexColors: true, shininess: 14 })
function batch(node) {
  const positions = [],
    normals = [],
    colors = [],
    indices = []
  for (const m of [...node.children]) {
    if (!m.isMesh || m.material.map || m.material.shininess > 40 || m.material === fabric) continue
    m.updateMatrix()
    const g = m.geometry.clone().applyMatrix4(m.matrix)
    const base = positions.length / 3
    positions.push(...g.attributes.position.array)
    normals.push(...g.attributes.normal.array)
    for (const id of g.index.array) indices.push(id + base)
    const { r, g: green, b } = m.material.color
    for (let j = 0; j < g.attributes.position.count; j++) colors.push(r, green, b)
    node.remove(m)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  mesh(node, geometry, fabric)
}

function helmet(head, defense, skin) {
  const shell = defense ? ink : ivory,
    trim = defense ? red : royal
  oval(head, paint(shell, 74), 0, 0, 0, 0.159, 0.175, 0.192)
  oval(head, ink, 0, -0.043, -0.106, 0.146, 0.128, 0.131)
  oval(head, skin, 0, -0.067, -0.119, 0.123, 0.114, 0.125)
  oval(head, paint(0x092139, 64), 0, -0.011, -0.139, 0.145, 0.066, 0.122)
  oval(head, ivory, 0, -0.158, -0.18, 0.08, 0.042, 0.072)
  for (const s of [-1, 1]) {
    oval(head, shell, s * 0.122, -0.072, -0.005, 0.041, 0.11, 0.106)
    oval(head, ink, s * 0.162, -0.061, 0, 0.005, 0.028, 0.028)
    box(head, trim, s * 0.156, 0.018, 0, 0.01, 0.026, 0.104).rotation.x = -0.44
    cord(head, shell, 0.009, [
      [s * 0.149, -0.035, -0.085],
      [s * 0.163, -0.115, -0.17],
      [s * 0.064, -0.15, -0.252],
    ])
    cord(head, ink, 0.008, [
      [s * 0.09, -0.063, -0.254],
      [s * 0.09, -0.138, -0.242],
    ])
  }
  for (const y of [-0.066, -0.129]) {
    cord(head, ink, 0.009, [
      [-0.15, y, -0.08],
      [-0.145, y, -0.208],
      [0, y, -0.274],
      [0.145, y, -0.208],
      [0.15, y, -0.08],
    ])
  }
  for (const x of [-0.032, 0, 0.032]) {
    const path = Array.from({ length: 14 }, (_, i) => {
      const a = i * 0.25 - 0.98
      return [x, 0.175 * Math.cos(a), 0.192 * Math.sin(a)]
    })
    cord(head, x === 0 ? trim : defense ? ivory : sky, x === 0 ? 0.02 : 0.006, path, 18)
  }
  box(head, ink, 0, -0.09, 0.157, 0.15, 0.043, 0.024)
  batch(head)
}

export function player(scene, number, defense, line = false) {
  const root = group(scene),
    hip = group(root),
    body = group(hip)
  const color = defense ? red : royal,
    trim = defense ? ink : sky
  const pants = defense ? ink : ivory
  const skin = [0x653622, 0x9c5530, 0xc48057, 0x502a1b][number % 4]
  if (line) root.scale.set(1.15, 1.02, 1.13)
  profile(body, color, [
    [-0.05, 0.17, 0.14],
    [0.09, 0.2, 0.137],
    [0.24, 0.202, 0.148],
    [0.42, 0.25, 0.172],
    [0.53, 0.296, 0.177],
    [0.624, 0.309, 0.15],
    [0.685, 0.252, 0.126],
    [0.71, 0.09, 0.1],
  ])
  box(body, trim, 0, 0.138, 0.143, 0.22, 0.02, 0.009)
  profile(body, skin, [
    [0.64, 0.109],
    [0.82, 0.088],
  ])
  profile(body, trim, [
    [0.673, 0.161, 0.14],
    [0.715, 0.119, 0.122],
  ])
  oval(hip, pants, 0, 0, 0, 0.215, 0.155, 0.164)
  profile(hip, ink, [
    [0.05, 0.216, 0.167],
    [0.098, 0.21, 0.157],
  ])
  box(hip, ivory, 0.095, -0.018, 0.164, 0.074, 0.24, 0.016).rotation.z = 0.14
  const head = group(body, 0, 0.865, -0.046)
  helmet(head, defense, skin)
  const limbs = [-1, 1].map((s) => {
    const tag = mesh(
      body,
      new T.PlaneGeometry(0.345, 0.35),
      digits(number, defense),
      0,
      0.465,
      s * 0.181,
    )
    if (s < 0) tag.rotation.y = Math.PI
    const upper = group(body, s * 0.31, 0.543)
    const elbow = group(upper, 0, -0.335)
    profile(upper, skin, [
      [-0.38, 0.056],
      [-0.32, 0.081],
      [-0.224, 0.102],
      [-0.1, 0.097],
    ])
    oval(upper, color, 0, -0.025, 0, 0.139, 0.173, 0.163)
    profile(upper, color, [
      [-0.18, 0.109],
      [-0.11, 0.13, 0.151],
      [0.005, 0.134, 0.148],
    ])
    profile(upper, ivory, [
      [-0.136, 0.128, 0.145],
      [-0.109, 0.134, 0.155],
    ])
    profile(upper, trim, [
      [-0.176, 0.115, 0.12],
      [-0.152, 0.124, 0.137],
    ])
    oval(elbow, ink, 0, 0, 0, 0.088, 0.09, 0.09)
    profile(elbow, skin, [
      [-0.315, 0.048],
      [-0.112, 0.079],
      [0, 0.072],
    ])
    profile(elbow, ivory, [
      [-0.314, 0.06],
      [-0.23, 0.061],
    ])
    oval(elbow, defense ? ink : ivory, 0, -0.375, 0, 0.056, 0.115, 0.069)
    oval(elbow, trim, s * 0.036, -0.365, 0, 0.025, 0.068, 0.054)
    const thigh = group(hip, s * 0.12, 0)
    const knee = group(thigh, 0, -0.47)
    profile(thigh, pants, [
      [-0.52, 0.073],
      [-0.4, 0.106],
      [-0.19, 0.137],
      [-0.08, 0.134],
      [0.04, 0.095],
    ])
    cord(thigh, color, 0.022, [
      [s * 0.088, 0.05, 0],
      [s * 0.123, -0.2, 0],
      [s * 0.09, -0.43, 0],
    ])
    oval(knee, pants, 0, 0, 0, 0.104, 0.121, 0.119)
    profile(knee, defense ? ivory : royal, [
      [-0.46, 0.064],
      [-0.31, 0.077],
      [-0.18, 0.095, 0.1, 0.02],
      [-0.048, 0.085],
    ])
    profile(knee, defense ? red : ivory, [
      [-0.34, 0.075],
      [-0.31, 0.085],
    ])
    oval(knee, ink, 0, -0.455, -0.06, 0.091, 0.086, 0.175)
    oval(knee, ivory, 0, -0.51, -0.071, 0.094, 0.035, 0.179)
    box(knee, trim, s * 0.077, -0.452, -0.105, 0.025, 0.032, 0.099).rotation.x = -0.21
    for (const part of [upper, elbow, thigh, knee]) batch(part)
    return { s, upper, elbow, thigh, knee }
  })
  batch(body)
  batch(hip)
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  // Positive tilt leans the chest toward the direction of motion (-Z).
  return (p, yaw, phase, speed, lean, catchAmount = 0, high = 0) => {
    root.position.set(p.x, 0, -p.z)
    root.rotation.y = -yaw
    const crouch = line ? lean : lean * 0.36
    const swing = Math.cos(phase) * speed
    hip.position.y = 0.97 - crouch * 0.28 + (0.038 - 0.074 * Math.abs(swing)) * speed
    body.rotation.set(-lean, swing * 0.18, swing * 0.054)
    head.rotation.set(lean * 0.83, -swing * 0.22, 0)
    for (const { s, upper, elbow, thigh, knee } of limbs) {
      const stride = s * swing
      thigh.rotation.set(0.31 + crouch * 0.88 + stride * 0.75, 0, s * (0.08 + crouch * 0.26))
      knee.rotation.x = -0.57 - crouch * 0.93 - speed * clamp(-s * Math.sin(phase)) * 0.92
      upper.rotation.set(
        mix(line ? 1.42 : 0.12 - stride * 0.92, 1.51 + high * 0.61, catchAmount),
        0,
        s * mix(0.21, -0.39, catchAmount),
      )
      elbow.rotation.x = mix(line ? 0.72 : 0.63 + speed * 0.88, 0.42, catchAmount)
    }
  }
}

// A tapered prolate shell with a pebbled leather bump map, four panel seams
// and raised leather lacing. Local X runs tip to tip.
export function football(parent) {
  const ball = group(parent)
  const radius = (x) => 0.094 * Math.max(0, 1 - (x / 0.158) ** 2) ** 0.68
  const shape = Array.from({ length: 53 }, (_, i) => {
    const x = 0.158 * (i / 26 - 1)
    return new T.Vector2(radius(x), x)
  })
  const grain = texture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#444'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < h; i += 6)
      for (let j = 0; j < w; j += 6) {
        const l = 155 + Math.random() * 90
        ctx.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
        ctx.beginPath()
        ctx.arc(j + Math.random() * 2, i + Math.random() * 2, 2.7, 0, Math.PI * 2)
        ctx.fill()
      }
  })
  const leather = new T.MeshPhongMaterial({
    color: 0x99411d,
    specular: 0x57332c,
    shininess: 30,
    bumpMap: grain,
    bumpScale: 0.09,
    map: texture(1024, 512, (ctx, w, h) => {
      ctx.fillStyle = '#fff5ed'
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 0.26
      ctx.drawImage(grain.image, 0, 0)
    }),
  })
  mesh(ball, new T.LatheGeometry(shape, 72), leather).rotation.z = -Math.PI / 2
  for (let j = 0; j < 4; j++) {
    const panel = group(ball)
    panel.rotation.x = (Math.PI / 2) * j
    const path = shape.map(({ x, y }) => [y, 0, x - 0.0005])
    cord(panel, 0x38160e, 0.0018, path, 52)
  }
  for (const side of [-1, 1]) {
    const stripe = shape.filter((p) => p.y * side >= 0.097 && p.y * side < 0.119)
    mesh(
      ball,
      new T.LatheGeometry(
        stripe.map((p) => new T.Vector2(p.x + 0.0005, p.y)),
        48,
        -1.48,
        2.96,
      ),
      0xfff2da,
    ).rotation.z = -Math.PI / 2
  }
  for (const y of [-0.003, 0.003]) {
    cord(
      ball,
      0xf2dfbf,
      0.003,
      shape.slice(16, 37).map((p) => [p.y, y, p.x + 0.002]),
    )
  }
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.0145,
      r = radius(x)
    for (const s of [-1, 1]) oval(ball, 0x431707, x, s * 0.016, r - 0.002, 0.005, 0.005, 0.002)
    cord(ball, 0xfff3d7, 0.0033, [
      [x, -0.016, r - 0.003],
      [x, -0.011, r + 0.004],
      [x, 0, r + 0.008],
      [x, 0.011, r + 0.004],
      [x, 0.016, r - 0.003],
    ])
  }
  return ball
}

// View model in metres. Hands move independently through the exchange and release.
export function glove(parent, side) {
  const hand = group(parent)
  const s = side
  const wrist = group(hand, s * 0.135, -0.078, 0.01)
  wrist.rotation.z = s * 0.61
  wrist.rotation.x = -0.45
  profile(
    wrist,
    royal,
    [
      [-0.64, 0.09],
      [-0.28, 0.072],
      [-0.15, 0.061],
      [-0.04, 0.047],
      [0, 0.048],
    ],
    28,
  )
  for (const [start, end, color, r] of [
    [-0.133, -0.122, sky, 0.061],
    [-0.117, -0.108, ivory, 0.059],
    [-0.097, -0.025, ink, 0.057],
    [-0.027, 0.012, ivory, 0.059],
    [-0.022, -0.015, royal, 0.061],
  ])
    profile(
      wrist,
      color,
      [
        [start, r],
        [end, r * 0.94],
      ],
      28,
    )
  oval(hand, ivory, s * 0.118, -0.032, 0.028, 0.054, 0.075, 0.047).rotation.z = s * 0.35
  oval(hand, paint(0x163b87), s * 0.117, -0.041, 0.07, 0.036, 0.042, 0.01).rotation.z = s * 0.4
  for (let i = 0; i < 3; i++) {
    cord(hand, i === 2 ? sky : ivory, 0.0026, [
      [s * (0.098 + 0.009 * i), -0.05, 0.079],
      [s * (0.108 + 0.009 * i), -0.033, 0.08],
      [s * (0.13 + 0.009 * i), -0.039, 0.079],
    ])
  }
  // Index through little finger curl over the nose. Smaller dark piping at
  // each joint separates the pads even under the stadium lights.
  for (let i = 0; i < 4; i++) {
    const x = s * (0.024 + i * 0.029)
    const y = 0.068 - i * i * 0.0039
    const z = 0.102 - i * 0.008
    const path = [
      [s * (0.085 + i * 0.021), -0.031, 0.056],
      [x + s * 0.036, 0.009, z - 0.011],
      [x + s * 0.012, y * 0.84, z],
      [x, y + 0.012, z - 0.021],
      [x - s * 0.008, y + 0.025, z - 0.049],
    ]
    const r = 0.0138 - 0.00057 * i
    cord(hand, ivory, r, path, 24)
    for (let k = 0; k < path.length - 1; k++) {
      const p = path[k],
        q = path[k + 1]
      const pad = oval(
        hand,
        ivory,
        ...p.map((v, j) => (v + q[j]) / 2),
        r * 1.07,
        r * 1.07,
        Math.hypot(...p.map((v, j) => v - q[j])) * 0.42,
      )
      pad.quaternion.setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        new T.Vector3(...q).sub(new T.Vector3(...p)).normalize(),
      )
    }
    cord(hand, royal, 0.0023, [
      [x + s * 0.035, 0.011, z + 0.003],
      [x + s * 0.014, y * 0.84, z + r],
      [x + s * 0.004, y + 0.019, z - 0.009],
    ])
    oval(hand, ivory, ...path[4], r, r, r)
  }
  cord(hand, ivory, 0.019, [
    [s * 0.125, -0.047, 0.02],
    [s * 0.088, -0.068, 0.039],
    [s * 0.053, -0.068, 0.059],
    [s * 0.033, -0.063, 0.062],
  ])
  oval(hand, ivory, s * 0.033, -0.063, 0.062, 0.021, 0.018, 0.019)
  batch(hand)
  batch(wrist)
  return hand
}
