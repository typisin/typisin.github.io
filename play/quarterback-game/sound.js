import { read, save } from '../_studio/arcade.js'

// The crowd recording ends with a separate swell used for a completion.
// Preload bytes on entry, then unlock and decode audio on the first snap.
const clips = {}
const files = ['crowd.mp3', 'clap.wav'].map(async (file) => {
  try {
    const response = await fetch('./' + file)
    if (response.ok) return await response.arrayBuffer()
  } catch {}
})
let context,
  bus,
  bed,
  noise,
  playing = false
export let muted = read('quarterback.mute', false)
export function toggle() {
  muted = !muted
  save('quarterback.mute', muted)
  if (bus) bus.gain.value = muted ? 0 : 0.58
}
function sample(buffer, gain, offset = 0, rate = 1, delay = 0) {
  if (!buffer) return
  const source = context.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate
  const volume = context.createGain()
  volume.gain.value = gain
  source.connect(volume).connect(bus)
  source.start(context.currentTime + delay, offset)
  return source
}
export function ambience(on) {
  playing = on
  if (bed) bed.stop()
  bed = null
  if (on && clips.crowd) {
    bed = sample(clips.crowd, 0.81, 0.1)
    bed.loopStart = 0.1
    bed.loopEnd = 5.48
    bed.loop = true
  }
}
export function kickoff() {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    bus = context.createGain()
    bus.gain.value = muted ? 0 : 0.58
    bus.connect(context.destination)
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    files.forEach(async (file, i) => {
      const bytes = await file
      if (!bytes) return
      try {
        const data = await context.decodeAudioData(bytes)
        if (i === 0) {
          clips.crowd = data
          if (playing) ambience(true)
        } else {
          clips.clap = data
          if (playing && context.currentTime < 0.15) cadence()
        }
      } catch {}
    })
  }
  context.resume().catch(() => {})
  ambience(true)
  cadence()
}
function cadence() {
  sample(clips.clap, 0.96, 0, 0.86)
  sample(clips.clap, 0.78, 0, 0.79, 0.127)
}
export function finish(caught) {
  ambience(false)
  if (caught) bed = sample(clips.crowd, 0.95, 5.62)
}
export function sound(frequency, seconds, gain = 1) {
  if (!context || muted) return
  const source = context.createBufferSource()
  source.buffer = noise
  const band = context.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = frequency
  band.Q.value = 0.7
  const volume = context.createGain()
  source.connect(band).connect(volume).connect(bus)
  volume.gain.setValueAtTime(gain, context.currentTime)
  volume.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds)
  source.start()
  source.stop(context.currentTime + seconds)
  if (frequency < 200) sample(clips.clap, 0.55, 0, 0.48)
}
