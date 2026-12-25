export type SoundEvent =
  | 'keystroke'
  | 'hit'
  | 'error'
  | 'kill'
  | 'kill_boss'
  | 'combo5'
  | 'combo10'
  | 'combo20'
  | 'center_hit'
  | 'game_over'
  | 'victory'
  | 'upgrade'
  | 'area_bomb'
  | 'freeze'
  | 'absorb'
  | 'firework'
  | 'shield_break'
  | 'core_break'

let _ctx: AudioContext | null = null
let _muted = localStorage.getItem('typing-fun-muted') === 'true'

function ctx(): AudioContext {
  if (!_ctx) _ctx = new AudioContext()
  if (_ctx.state === 'suspended') _ctx.resume()
  return _ctx
}

let _output: AudioNode | null = null
let _master: GainNode | null = null
const MASTER_GAIN = 0.75

/** 多个声音叠加时用压缩器防止爆音 */
function output(ac: AudioContext): AudioNode {
  if (!_output) {
    const compressor = ac.createDynamicsCompressor()
    compressor.threshold.value = -14
    const master = ac.createGain()
    master.gain.value = MASTER_GAIN
    _master = master
    compressor.connect(master)
    master.connect(ac.destination)
    _output = compressor
  }
  return _output
}

function osc(
  ac: AudioContext,
  type: OscillatorType,
  freq: number,
  gainPeak: number,
  attackMs: number,
  releaseMs: number,
  startOffset = 0,
): void {
  const g = ac.createGain()
  const o = ac.createOscillator()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0, ac.currentTime + startOffset / 1000)
  g.gain.linearRampToValueAtTime(gainPeak, ac.currentTime + startOffset / 1000 + attackMs / 1000)
  g.gain.exponentialRampToValueAtTime(
    0.0001,
    ac.currentTime + startOffset / 1000 + (attackMs + releaseMs) / 1000,
  )
  o.connect(g)
  g.connect(output(ac))
  o.start(ac.currentTime + startOffset / 1000)
  o.stop(ac.currentTime + startOffset / 1000 + (attackMs + releaseMs) / 1000)
}

function sweep(
  ac: AudioContext,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  gainPeak: number,
  durationMs: number,
  startOffset = 0,
): void {
  const g = ac.createGain()
  const o = ac.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freqStart, ac.currentTime + startOffset / 1000)
  o.frequency.linearRampToValueAtTime(freqEnd, ac.currentTime + startOffset / 1000 + durationMs / 1000)
  g.gain.setValueAtTime(gainPeak, ac.currentTime + startOffset / 1000)
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + startOffset / 1000 + durationMs / 1000)
  o.connect(g)
  g.connect(output(ac))
  o.start(ac.currentTime + startOffset / 1000)
  o.stop(ac.currentTime + startOffset / 1000 + durationMs / 1000)
}

function noise(ac: AudioContext, gainPeak: number, cutoff: number, durationMs: number): void {
  const buf = ac.createBuffer(1, ac.sampleRate * (durationMs / 1000), ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = ac.createBufferSource()
  src.buffer = buf
  const filt = ac.createBiquadFilter()
  filt.type = 'lowpass'
  filt.frequency.value = cutoff
  const g = ac.createGain()
  g.gain.setValueAtTime(gainPeak, ac.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + durationMs / 1000)
  src.connect(filt)
  filt.connect(g)
  g.connect(output(ac))
  src.start(ac.currentTime)
  src.stop(ac.currentTime + durationMs / 1000)
}

function arpeggio(ac: AudioContext, freqs: number[], stepMs: number, gainPeak: number): void {
  freqs.forEach((freq, i) => osc(ac, 'triangle', freq, gainPeak, 10, stepMs - 10, i * stepMs))
}

interface SoundContext {
  combo: number
  /** 当前单词已打对的字母数 */
  progress: number
}

const PENTATONIC = [0, 2, 4, 7, 9]

/** 沿五声音阶上行，step 越大音越高，封顶两个八度 */
function scaleUp(base: number, step: number): number {
  const s = Math.min(step, PENTATONIC.length * 2)
  return base * 2 ** ((PENTATONIC[s % PENTATONIC.length] + 12 * Math.floor(s / PENTATONIC.length)) / 12)
}

const SYNTHS: Record<SoundEvent, (ac: AudioContext, sc: SoundContext) => void> = {
  // 一个词越打音越高，打完时主炮落地
  keystroke: (ac, { progress }) => {
    osc(ac, 'square', scaleUp(523.25, progress), 0.05, 3, 40)
    noise(ac, 0.05, 3500, 25)
  },
  hit: (ac) => {
    noise(ac, 0.2, 2200, 60)
    sweep(ac, 'square', 260, 110, 0.12, 90)
  },
  error: (ac) => osc(ac, 'sawtooth', 140, 0.12, 10, 80),
  // 高频脆响 + 低频下坠 + 随连击升调的提示音
  kill: (ac, { combo }) => {
    noise(ac, 0.3, 4000, 45)
    noise(ac, 0.28, 700, 180)
    sweep(ac, 'sine', 190, 42, 0.42, 200)
    osc(ac, 'triangle', scaleUp(523.25, combo), 0.1, 4, 130, 25)
  },
  kill_boss: (ac) => {
    noise(ac, 0.5, 5000, 120)
    noise(ac, 0.45, 500, 900)
    sweep(ac, 'sine', 160, 28, 0.55, 900)
    osc(ac, 'sine', 80, 0.25, 10, 300)
    osc(ac, 'sine', 160, 0.15, 5, 200)
  },
  combo5: (ac) => arpeggio(ac, [523, 659, 784], 70, 0.12),
  combo10: (ac) => arpeggio(ac, [659, 784, 988], 65, 0.15),
  combo20: (ac) => arpeggio(ac, [784, 988, 1175, 1568], 60, 0.18),
  center_hit: (ac) => {
    sweep(ac, 'sine', 90, 45, 0.3, 300)
    osc(ac, 'sine', 60, 0.2, 20, 250)
  },
  game_over: (ac) => arpeggio(ac, [440, 370, 330, 220], 150, 0.15),
  victory: (ac) => arpeggio(ac, [523, 659, 784, 1047, 1319], 120, 0.16),
  upgrade: (ac) => {
    sweep(ac, 'triangle', 400, 1200, 0.12, 150)
    osc(ac, 'triangle', 1200, 0.1, 10, 120, 160)
  },
  area_bomb: (ac) => {
    noise(ac, 0.4, 1200, 300)
    osc(ac, 'sine', 60, 0.3, 20, 400)
    osc(ac, 'sine', 120, 0.2, 10, 300)
  },
  shield_break: (ac) => {
    noise(ac, 0.3, 6500, 140)
    sweep(ac, 'triangle', 2400, 500, 0.16, 260)
    osc(ac, 'sine', 1568, 0.1, 3, 380, 40)
  },
  core_break: (ac) => {
    sweep(ac, 'sawtooth', 60, 480, 0.12, 260)
    noise(ac, 0.5, 900, 1200)
    sweep(ac, 'sine', 140, 24, 0.6, 1300, 250)
  },
  absorb: (ac) => osc(ac, 'sine', scaleUp(1046.5, Math.floor(Math.random() * PENTATONIC.length)), 0.045, 4, 90),
  firework: (ac) => {
    noise(ac, 0.12, 2600, 160)
    osc(ac, 'triangle', scaleUp(523.25, Math.floor(Math.random() * PENTATONIC.length * 2)), 0.07, 5, 260)
  },
  freeze: (ac) => {
    sweep(ac, 'triangle', 1400, 600, 0.1, 200)
    osc(ac, 'triangle', 800, 0.08, 5, 150, 100)
  },
}

export function playSound(event: SoundEvent, sc: SoundContext = { combo: 0, progress: 0 }): void {
  if (_muted) return
  try {
    SYNTHS[event]?.(ctx(), sc)
  } catch {
    // AudioContext may be unavailable in some environments
  }
}

/** 供配乐共用同一条输出链；静音或不支持时返回 null */
export function getAudioOutput(): { ac: AudioContext; out: AudioNode } | null {
  if (_muted) return null
  try {
    const ac = ctx()
    return { ac, out: output(ac) }
  } catch {
    // 与 playSound 一致：环境不支持 AudioContext 时静默降级
    return null
  }
}

export function setMuted(v: boolean): void {
  _muted = v
  if (_master) _master.gain.value = v ? 0 : MASTER_GAIN
  localStorage.setItem('typing-fun-muted', String(v))
}

export function isMuted(): boolean {
  return _muted
}
