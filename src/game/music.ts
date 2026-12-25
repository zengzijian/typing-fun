import { getAudioOutput } from './audio'

const STEP_SECONDS = 60 / 108 / 4
const STEPS_PER_BAR = 16
const LOOKAHEAD_SECONDS = 0.15
const TICK_MS = 40
/** Am – F – C – G，和音效共用 C 大调五声音阶，击杀音不会和配乐打架 */
const CHORDS = [
  [110, 130.81, 164.81],
  [87.31, 110, 130.81],
  [130.81, 164.81, 196],
  [98, 123.47, 146.83],
]
const ARP_PATTERN = [0, 1, 2, 1, 0, 2, 1, 2]

interface Tone {
  type: OscillatorType
  freq: number
  gain: number
  attack: number
  length: number
  cutoff: number
}

function tone(ac: BaseAudioContext, out: AudioNode, time: number, t: Tone) {
  const osc = ac.createOscillator()
  const filter = ac.createBiquadFilter()
  const gain = ac.createGain()
  osc.type = t.type
  osc.frequency.value = t.freq
  filter.type = 'lowpass'
  filter.frequency.value = t.cutoff
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(t.gain, time + t.attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + t.length)
  osc.connect(filter).connect(gain).connect(out)
  osc.start(time)
  osc.stop(time + t.length)
}

function kick(ac: BaseAudioContext, out: AudioNode, time: number) {
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.frequency.setValueAtTime(130, time)
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.12)
  gain.gain.setValueAtTime(0.22, time)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22)
  osc.connect(gain).connect(out)
  osc.start(time)
  osc.stop(time + 0.22)
}

/** 安排一个十六分音符；连击越高叠加的声部越多 */
export function scheduleMusicStep(ac: BaseAudioContext, out: AudioNode, step: number, time: number, combo: number) {
  const chord = CHORDS[Math.floor(step / STEPS_PER_BAR) % CHORDS.length]
  const beat = step % STEPS_PER_BAR
  if (beat === 0) {
    for (const freq of chord) tone(ac, out, time, { type: 'sawtooth', freq: freq * 2, gain: 0.022, attack: 0.5, length: STEP_SECONDS * 17, cutoff: 700 })
  }
  if (beat % 4 === 0 || beat === 10) {
    tone(ac, out, time, { type: 'sawtooth', freq: chord[0] / 2, gain: 0.11, attack: 0.01, length: 0.32, cutoff: 260 })
  }
  if (combo >= 5 && beat % 4 === 0) kick(ac, out, time)
  if (combo >= 5 && beat % 4 === 2) tone(ac, out, time, { type: 'square', freq: 7200, gain: 0.012, attack: 0.001, length: 0.05, cutoff: 12000 })
  if (combo >= 10) {
    const freq = chord[ARP_PATTERN[step % ARP_PATTERN.length]] * 4
    tone(ac, out, time, { type: 'triangle', freq, gain: 0.035, attack: 0.005, length: 0.2, cutoff: 5000 })
  }
  if (combo >= 20 && beat % 2 === 0) {
    const freq = chord[ARP_PATTERN[(step + 3) % ARP_PATTERN.length]] * 8
    tone(ac, out, time, { type: 'sine', freq, gain: 0.025, attack: 0.005, length: 0.3, cutoff: 8000 })
  }
}

/** 开始播放配乐，返回停止函数 */
export function startMusic(getCombo: () => number): () => void {
  let step = 0
  let nextTime = 0
  const tick = () => {
    const audio = getAudioOutput()
    if (!audio) return
    const now = audio.ac.currentTime
    // 切到后台再回来时跳过错过的拍子，不补播
    if (nextTime < now) nextTime = now + 0.05
    while (nextTime < now + LOOKAHEAD_SECONDS) {
      scheduleMusicStep(audio.ac, audio.out, step, nextTime, getCombo())
      nextTime += STEP_SECONDS
      step += 1
    }
  }
  const timer = window.setInterval(tick, TICK_MS)
  return () => window.clearInterval(timer)
}
