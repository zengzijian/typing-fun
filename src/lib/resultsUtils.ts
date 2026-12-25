export type TypingEvent = {
  elapsed: number
  correct: boolean
  display: string
  target: string
  typed: string
}

export type KeyStats = Record<string, { presses: number; errors: number }>

export type SpeedPoint = { second: number; wpm: number }

export type CharDiff = { char: string; ok: boolean }

/** 起步几秒样本太少，算最快秒数和稳定度时跳过 */
const WARMUP_SECONDS = 4
const CURVE_WINDOW_SECONDS = 6

export function computeWpm(correctCount: number, elapsedSeconds: number): number {
  return elapsedSeconds > 0 ? Math.round((correctCount / elapsedSeconds) * 60) : 0
}

export function computeAccuracy(correctCount: number, totalCount: number): number {
  return totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0
}

export function computeChartData(events: TypingEvent[], timeLimit: number) {
  const bucketSize = 5
  const bucketCount = Math.ceil(timeLimit / bucketSize)
  const initial = [{ time: '0s', wpm: 0, errors: 0 }]
  return [
    ...initial,
    ...Array.from({ length: bucketCount }, (_, i) => {
      const start = i * bucketSize
      const end = Math.min((i + 1) * bucketSize, timeLimit)
      const bucket = events.filter((e) => e.elapsed >= start && e.elapsed < end)
      const correct = bucket.filter((e) => e.correct).length
      const errors = bucket.filter((e) => !e.correct).length
      return { time: `${end}s`, wpm: Math.round(correct * (60 / bucketSize)), errors }
    }),
  ]
}

/** 每秒一个点，按最近几秒打对的字母数折算成 WPM；按字母算能避免长短词让曲线来回跳 */
export function computeSpeedCurve(events: TypingEvent[], timeLimit: number): SpeedPoint[] {
  const correct = events.filter((e) => e.correct)
  const letters = correct.reduce((sum, e) => sum + e.target.length, 0)
  const averageLength = correct.length > 0 ? letters / correct.length : 1

  return Array.from({ length: timeLimit + 1 }, (_, second) => {
    const span = Math.min(CURVE_WINDOW_SECONDS, Math.max(second, 1))
    const recent = correct
      .filter((e) => e.elapsed > second - span && e.elapsed <= second)
      .reduce((sum, e) => sum + e.target.length, 0)
    return { second, wpm: Math.round((recent / averageLength / span) * 60) }
  })
}

export function findPeak(curve: SpeedPoint[]): SpeedPoint | null {
  const settled = curve.slice(WARMUP_SECONDS)
  const peak = settled.reduce<SpeedPoint | null>((best, p) => (!best || p.wpm > best.wpm ? p : best), null)
  return peak && peak.wpm > 0 ? peak : null
}

/** 100 表示全程匀速；速度起伏越大越低 */
export function computeConsistency(curve: SpeedPoint[]): number {
  const values = curve.slice(WARMUP_SECONDS).map((p) => p.wpm)
  const mean = values.reduce((a, b) => a + b, 0) / (values.length || 1)
  if (mean === 0) return 0
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length
  return Math.max(0, Math.round(100 - (Math.sqrt(variance) / mean) * 100))
}

export function computeMaxCombo(events: TypingEvent[]): number {
  return events.reduce(
    ({ current, max }, e) => {
      const next = e.correct ? current + 1 : 0
      return { current: next, max: Math.max(max, next) }
    },
    { current: 0, max: 0 }
  ).max
}

/** 打错过的词，按目标词去重；事后退格改对的也算 */
export function listWrongWords(events: TypingEvent[]): TypingEvent[] {
  const wrong = events.filter((e) => !e.correct)
  return wrong.filter((e, i) => wrong.findIndex((w) => w.target === e.target) === i)
}

export function listWeakKeys(stats: KeyStats): string[] {
  return Object.entries(stats)
    .filter(([, s]) => s.errors > 0)
    .sort(([, a], [, b]) => b.errors - a.errors || b.errors / b.presses - a.errors / a.presses)
    .map(([key]) => key)
}

export function diffWord(target: string, typed: string): CharDiff[] {
  return Array.from({ length: Math.max(target.length, typed.length) }, (_, i) => ({
    char: target[i] ?? typed[i],
    ok: target[i] === typed[i],
  }))
}
