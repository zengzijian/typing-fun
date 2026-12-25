import type { TypingMode } from './typingWords'

const STORAGE_KEY = 'typing-fun-best'

type BestMap = Record<string, number>

const bestKey = (timeLimit: number, mode: TypingMode) => `${mode}-${timeLimit}`

function readAll(): BestMap {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (typeof parsed !== 'object' || parsed === null) return {}
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, number] => Number.isFinite(entry[1]))
    )
  } catch (err) {
    console.warn('Personal best data is corrupted, starting over', err)
    return {}
  }
}

/** 没有记录时返回 null */
export function getPersonalBest(timeLimit: number, mode: TypingMode): number | null {
  return readAll()[bestKey(timeLimit, mode)] ?? null
}

/** 只有更快才会写入，重复调用无副作用 */
export function savePersonalBest(timeLimit: number, mode: TypingMode, wpm: number): void {
  const all = readAll()
  const key = bestKey(timeLimit, mode)
  if (wpm <= (all[key] ?? 0)) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...all, [key]: wpm }))
}
