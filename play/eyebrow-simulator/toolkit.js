// The tray icons and the tools held over the face share their silhouettes.
// Local (0,0) is the contact point. The handle extends along the positive x axis.
const plum = '#722345', brass = '#955427', steel = '#564e68'
const enamel = ['#ba195d','#ff80a7','#fff1ec','#fc528f','#c30e55','#840c43']
const gold = ['#9c4d21','#ffda78','#fff7cc','#efa74a','#b45d22','#ffe393']
const silver = ['#686379','#bcd4ee','#ffffff','#bfc4d6','#726f8a','#f3f8ff']
const honey = ['#ce6711','#ffb21a','#ffe772','#ffac12','#ec6a06','#bd4111']
const gem = 'M-5 0Q-1 0 0-4Q1 0 5 0Q1 0 0 4Q-1 0-5 0'
const circle = r => `M${-r} 0a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`

function tweezers({path,group,shine}, grip) {
  // Two leaves hinge at the curved back. The jaws meet at the working tip.
  const spread = (1-grip)*.069
  for (const side of [1,-1]) {
    group(101,0,-side*spread,side,() => {
      path('M-101 0L-99 4L-79 9Q-32 13 -3 9Q8 8 8 0Z',shine(enamel,0,11),plum,1.3,true)
      path('M-101 0L-99 4L-79 9L-75 0Z',shine(gold,0,9),brass)
      path('M-100 1L-78 2L-76 0Z','#fff7d1')
      path('M-74 .5L-78 9L-75 9L-71 .5Z',shine(gold,0,10))
      path('M-70 2Q-38 3 -10 2L-64 4Z','#ffd5df')
      path('M-63 9Q-24 11 -4 7L-25 8Z','#ff8ca8')
      path('M-60 6h15m4 0h4',null,'#921149',1.3)
    })
  }
  group(99,0,0,1,()=>{
    path(circle(6),shine(gold,-6,6),brass)
    path(gem,plum)
  })
}

function pencil({path,group,shine}) {
  path('M0 0L25 -8H107Q112 -8 112 -3V3Q112 8 107 8H25Z',shine(enamel,-8,8),plum,1.4,true)
  path('M0 0L25 -8Q29 -6 26 -3Q31 0 26 3Q29 5 25 8Z','#f5ba81',brass)
  path('M3 0L25 -6L26 -3Z','#fff2c6')
  path('M0 0L9 -3Q12 -1 10 3Z','#43203b','#38152a',1.25)
  path('M31 -5H85L37 -3Z','#fff8ea')
  path('M30 3H86L35 6Z','#ad1042')
  path('M86 -8H106V8H86ZM82 -8H84V8H82Z',shine(gold,-8,8),brass,.8)
  group(96,0,0,1,()=>path(gem,plum))
}

function razor({path,group,shine}) {
  group(13,-6,-.18,1,()=>{
    path('M0 0C14 0 22 3 33 4Q52 5 84 1Q96 1 96 10Q96 17 84 17C60 19 27 20 12 11L0 10Z',
      shine(enamel,1,18),plum,1.35,true)
    path('M34 7Q61 7 81 4L77 7Q63 9 34 7','#fff4ee')
    path('M21 3L18 14L24 16L27 4Z',shine(gold,3,16),brass)
    for (let x=31; x<56; x+=5) path('M'+x+' 11l-1 3',null,'#861448',1.6)
    group(85,9,0,1,()=>path(gem,'#ffdf9c'))
  })
  path('M-22 -5Q-22 -10 -17 -10H23Q29 -10 29 -4V5H-22Z',shine(enamel,-10,5),plum,1.3,true)
  path('M-20 -4H25V4L22 6H-18L-20 4Z',shine(silver,-4,6),steel,1.1)
  path('M-19 4H23',null,'#fff',1.4)
  for (let x=-15; x<24; x+=4) path('M'+x+' -3v5',null,steel,.85)
  path('M-17 -7H21',null,'#fff0cf',1.5)
}

function scissors({path,group,shine}, grip) {
  for (const side of [1,-1]) {
    group(36,0,side*(1-grip)*.27,side,()=>{
      path('M-44 0L-1 -6Q7 -6 10 1L13 5L0 4Q-26 4 -44 0Z',shine(silver,-6,4),steel,1.25,true)
      path('M-42 0L-6 -2L-4 0Z','#fff')
      path('M5 2Q18 12 34 9L36 17Q17 18 3 7Z',shine(gold,3,16),brass,1.1)
      path('M31 5C42 -7 65 0 65 15C65 33 30 34 27 17Q26 10 31 5Z'+
        'M36 10C31 20 53 26 57 16C61 6 43 3 36 10Z',shine(enamel,-1,29),plum,1.5,true)
      path('M32 11Q38 -2 56 5M37 23Q48 28 58 21',null,'#ffdec7',1.6)
    })
  }
  group(36,0,0,1,()=>{
    path(circle(6),shine(gold,-6,6),brass,1.4)
    path('M-2 2L2 -2',null,'#805025',1.8)
  })
}

function spatula({path,group,shine}) {
  path('M-9 -10Q-16 -1 -10 8Q-6 14 19 10L44 7H100C114 7 114 -7 100 -7H44L19 -11Q-1 -14 -9 -10Z',
    shine(enamel,-8,8),plum,1.25,true)
  path('M-8 -10Q-17 0 -8 9L20 10L44 7V-7L20 -10Z',shine(gold,-10,10),brass)
  path('M-10 -10Q-18 -6 -13 7Q-10 16 1 12C10 10 13 15 20 9Q28 1 18 -9Q15 -12 7 -11T-10 -10Z',
    shine(honey,-13,13),'#b9560c',1.35)
  path('M-10 -4Q-8 -10 2 -8M7 -8L11 -8',null,'#fff5bc',2.5)
  path('M-7 8Q2 6 12 9',null,'#ffcb43',1.4)
  path('M26 -8V8M40 -7V7M47 -7V7',null,brass)
  path('M50 -4H93L64 -2Z','#ffebea')
  group(98,0,0,1,()=>path(gem,'#ffe9b2'))
}

const shapes = {pluck:tweezers, trim:scissors, razor, fill:pencil, wax:spatula}

export function drawTool(ctx,tool,x,y,{grip=0,scale=1,flip=false,angle=0,peel=false,hair=false}={}) {
  const draw = tool==='wax' && peel ? tweezers : shapes[tool]
  if (!draw) return
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(flip ? -scale : scale,scale)
  ctx.rotate(-Math.PI/5)
  ctx.lineJoin=ctx.lineCap='round'
  const brush = {
    path(d,fill,stroke,width=1,shadow=false) {
      const shape = new Path2D(d)
      if (shadow) {
        ctx.save()
        ctx.translate(-2,4)
        ctx.fillStyle='#53203333'
        ctx.fill(shape,'evenodd')
        ctx.restore()
      }
      if (fill) { ctx.fillStyle=fill; ctx.fill(shape,'evenodd') }
      if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke(shape) }
    },
    group(x,y,a,side,paint) {
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(a)
      ctx.scale(1,side)
      paint()
      ctx.restore()
    },
    shine(colors,top,bottom) {
      const gradient=ctx.createLinearGradient(0,top,0,bottom)
      colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c))
      return gradient
    },
  }
  if (hair) brush.path('M3 -4Q-2 -2 -5 7T-17 21Q-8 19 -3 8L3 -4Z','#462336')
  draw(brush,Math.max(0,Math.min(1,grip)))
  ctx.restore()
}

// Solid tones keep tiny icons legible without document-wide SVG paint IDs.
export function toolIcon(tool) {
  if (!shapes[tool]) return ''
  const [x,y,size] = {pluck:[5,35,.39],wax:[7.5,32.5,.38],trim:[6,34,.35],razor:[11,31.5,.33],fill:[4,36,.4]}[tool]
  let svg = '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill-rule="evenodd" stroke-linejoin="round" stroke-linecap="round">'
  svg += `<g transform="translate(${x} ${y}) rotate(-45) scale(${size})">`
  shapes[tool]({
    path(d,fill,stroke,width=1) {
      svg += `<path d="${d}" fill="${fill||'none'}" stroke="${stroke||'none'}" stroke-width="${width*1.55}"/>`
    },
    group(x,y,a,side,paint) {
      svg += `<g transform="translate(${x} ${y}) rotate(${a*180/Math.PI}) scale(1 ${side})">`
      paint()
      svg += '</g>'
    },
    shine: colors=>colors[3],
  },0)
  return svg+'</g></svg>'
}

// Create the context on the first gesture only. Reuse a short noise bed for
// the varied brush, scrape and peel transients, even during long drags.
let audio, noise
const intervals = {fill:.065, wax:.09, trim:.065, razor:.075, grab:.06, miss:.16, pluck:.025}
const last = new Map()

export function sound(kind) {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Audio) return
  try {
    if (!audio || audio.state==='closed') {
      audio = new Audio()
      noise = audio.createBuffer(1, Math.ceil(audio.sampleRate*.24), audio.sampleRate)
      const data = noise.getChannelData(0)
      for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1
      last.clear()
    }
    if (audio.state==='suspended') audio.resume().catch(()=>{})
    const now = audio.currentTime
    if (now-(last.get(kind)??-1)<(intervals[kind]||0)) return
    last.set(kind,now)

    function play(source,node,volume,length,delay) {
      const g=audio.createGain(), t=now+delay
      g.gain.setValueAtTime(0,t)
      g.gain.linearRampToValueAtTime(volume,t+.004)
      g.gain.exponentialRampToValueAtTime(.0001,t+length)
      node.connect(g).connect(audio.destination)
      source.start(t)
      source.stop(t+length+.005)
    }
    function tone(from,to,volume,length,delay=0) {
      const src=audio.createOscillator()
      src.frequency.setValueAtTime(from,now+delay)
      src.frequency.exponentialRampToValueAtTime(to,now+delay+length*.75)
      play(src,src,volume,length,delay)
    }
    function rustle(freq,volume,length,delay=0) {
      const src=audio.createBufferSource(), filter=audio.createBiquadFilter()
      src.buffer=noise
      filter.type='bandpass'
      filter.frequency.value=freq
      filter.Q.value=1.4
      src.connect(filter)
      play(src,filter,volume,length,delay)
    }

    switch(kind) {
      case 'grab': tone(1200,700,.035,.03); break
      case 'pluck':
        tone(360,920,.09,.078)
        tone(910,370,.035,.07,.028)
        break
      case 'wax':
        rustle(620,.18,.17)
        tone(170,285,.045,.12)
        break
      case 'peel':
        for(let i=0;i<7;i++) rustle(1250+330*i,.22,.078,i*.023)
        tone(275,685,.09,.09,.14)
        break
      case 'razor': rustle(2750,.17,.155); break
      case 'trim':
        rustle(4100,.21,.065)
        rustle(2600,.19,.058,.05)
        tone(1375,1020,.026,.04,.05)
        break
      case 'fill': rustle(1300,.105,.125); break
      case 'miss': tone(285,190,.05,.06); break
      case 'finish':
        [523,659,784,1047].forEach((hz,i)=>tone(hz,hz,.069,.32,i*.078))
        break
    }
  } catch {
    // Browsers can disable audio entirely. The gesture still completes.
  }
}
