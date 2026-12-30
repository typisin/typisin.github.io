import * as T from './three.module.min.js'
import { mesh, texture, box, group } from './models.js'

export function lights(scene) {
  scene.add(new T.HemisphereLight(0xe5efff, 0x91a1b6, 1.55))
  const key = new T.DirectionalLight(0xfff3e5, 2.1)
  key.position.set(-9, 18, 5)
  const rim = new T.DirectionalLight(0xb3deff, 2.5)
  rim.position.set(9, 10, -14)
  scene.add(key, rim)
  return key
}

function turf(ctx, w, h) {
  ctx.fillStyle = '#30774a'
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.scale(w / 54, h / 54)
  ctx.translate(27, 40)
  ctx.fillStyle = '#133a94'
  ctx.fillRect(-26.67, -40, 53.34, 10)
  ctx.fillStyle = '#fff'
  ctx.font = '1000 7px Impact, Arial Black, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('B O L T S', 0, -32.4, 44)
  for (let z = -30; z < 14; z++) {
    if (z % 10 === 0) {
      ctx.fillStyle = '#000e2115'
      ctx.fillRect(-27, z, 54, 5)
    }
    ctx.fillStyle = '#f3f3e0ed'
    if (z % 5 === 0) ctx.fillRect(-27, z, 54, 0.104)
    else for (const x of [-25.8, -3.35, 3.35, 25.8]) ctx.fillRect(x - 0.31, z, 0.62, 0.112)
    if (z % 10 === 0 && z !== -30)
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.translate(s * 17.5, z)
        ctx.rotate((-s * Math.PI) / 2)
        ctx.font = '900 2.55px Arial Black, sans-serif'
        ctx.fillText(Math.abs(3 + z / 10), -1.15, 0.83)
        ctx.fillText('0', 1.15, 0.83)
        ctx.restore()
      }
  }
  for (const x of [-27, 26.45]) ctx.fillRect(x, -40, 0.55, 54)
  ctx.fillRect(-27, -40, 54, 0.35)
  ctx.restore()
  const pixels = ctx.getImageData(0, 0, w, h)
  let seed = 87
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    const noise = (seed / 2147483648) * 28
    pixels.data[i] += noise
    pixels.data[i + 1] += noise
    pixels.data[i + 2] += noise
  }
  ctx.putImageData(pixels, 0, 0)
}

export function stadium(scene, onLoad) {
  scene.background = new T.Color(0x0e2755)
  const key = lights(scene)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 19, bottom: -19, near: 0.1, far: 60 })
  key.target.position.z = -6
  scene.add(key.target)
  key.shadow.normalBias = 0.03
  key.shadow.bias = -0.00035
  const map = new T.TextureLoader().load('./stands.webp', (loaded) => {
    // Blend the last strip into the night sky before texture clamping on
    // tall screens, where the camera can see well beyond the roof.
    const img = loaded.image
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const shade = ctx.createLinearGradient(0, 0, 0, img.height * 0.12)
    shade.addColorStop(0, '#102d61')
    shade.addColorStop(1, '#102d6100')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, img.width, img.height * 0.12)
    loaded.image = canvas
    loaded.needsUpdate = true
    onLoad()
  })
  map.colorSpace = T.SRGBColorSpace
  // Curved seating bowl with extra sky above the image on tall phones.
  const bowl = new T.CylinderGeometry(77, 77, 122, 96, 1, true, Math.PI - 1.72, 3.44)
  const uv = bowl.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 0.5 + (0.5 - uv.getX(i)) * 1.68, uv.getY(i) * 2.35)
  }
  mesh(scene, bowl, new T.MeshBasicMaterial({ map, side: T.BackSide }), 0, 60, -2)
  const field = mesh(
    scene,
    new T.PlaneGeometry(54, 54),
    new T.MeshLambertMaterial({ map: texture(2048, 2048, turf) }),
    0,
    0,
    -13,
  )
  field.rotation.x = -Math.PI / 2
  field.receiveShadow = true
  const blades = texture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 42000; i++) {
      ctx.fillStyle = i % 2 ? '#08180945' : '#b9ff7966'
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 5)
    }
  })
  blades.wrapS = blades.wrapT = T.RepeatWrapping
  blades.repeat.set(15, 15)
  field.material.aoMap = blades
  field.material.aoMapIntensity = 0.58
  const base = mesh(scene, new T.PlaneGeometry(160, 160), 0x20573f, 0, -0.065, 0)
  base.rotation.x = -Math.PI / 2
  const gold = new T.MeshBasicMaterial({ color: 0xffd72c })
  const posts = group(scene, 0, 0, -40)
  box(posts, gold, 0, 1.65, 0, 0.16, 3.3, 0.16)
  box(posts, 0x092576, 0, 0.96, 0, 0.53, 1.92, 0.53)
  box(posts, gold, 0, 3.34, 0, 6.28, 0.14, 0.14)
  for (const s of [-1, 1]) {
    box(posts, gold, 3.08 * s, 8.9, 0, 0.125, 11.2, 0.125)
    box(posts, 0xef491a, 3.08 * s - 0.17, 14.44, 0, 0.44, 0.2, 0.1)
    for (const z of [-30, -40]) box(scene, 0xff6212, s * 26.5, 0.25, z, 0.2, 0.5, 0.2)
  }
  const ads = texture(1024, 80, (ctx, w, h) => {
    ctx.fillStyle = '#09275b'
    ctx.fillRect(0, 0, w, h)
    ctx.font = 'italic 1000 52px Arial Black, sans-serif'
    ctx.fillStyle = '#fafaff'
    ctx.fillText('TAPPZO', 50, 59)
    ctx.fillStyle = '#6fdfff'
    ctx.fillText('///', 314, 59)
    ctx.fillText('///', 900, 59)
    ctx.fillText('B O L T S', 498, 59)
  })
  ads.wrapS = T.RepeatWrapping
  ads.repeat.x = 6
  const banners = new T.MeshBasicMaterial({ map: ads })
  mesh(scene, new T.PlaneGeometry(116, 1.6), banners, 0, 0.82, -45)
  for (const s of [-1, 1]) {
    mesh(scene, new T.PlaneGeometry(116, 1.6), banners, 33 * s, 0.82, 0).rotation.y = (-s * Math.PI) / 2
  }
  const contact = texture(64, 64, (ctx) => {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, '#001119cf')
    grad.addColorStop(1, '#00111900')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
  })
  const material = new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false })
  const patch = new T.PlaneGeometry(1.8, 1.2)
  return () => {
    const shadow = mesh(scene, patch, material)
    shadow.rotation.x = -Math.PI / 2
    return (p) => shadow.position.set(p.x, 0.012, -p.z)
  }
}
