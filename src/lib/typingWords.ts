import { wordList } from '@/data/words'
import { englishWordList } from '@/data/englishWords'

export type TypingMode = 'chinese' | 'english'

export type GameWord = { display: string; target: string }

export const TIME_OPTIONS = [15, 30, 60, 90] as const

function shuffleArray<T>(array: T[]): T[] {
  const newArray = [...array]
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[newArray[i], newArray[j]] = [newArray[j], newArray[i]]
  }
  return newArray
}

// Ensure no two consecutive single-character display words.
// Picks N unique random insertion slots among the (multis.length + 1) gaps of
// the multi-char sequence, then places singles there. Because each slot is
// unique and separated by at least one multi, consecutive singles are
// mathematically impossible as long as multis.length + 1 >= singles.length.
function spreadSingleCharWords(words: GameWord[]): GameWord[] {
  const singles = words.filter((w) => w.display.length === 1)
  const multis = words.filter((w) => w.display.length > 1)

  if (singles.length === 0) return words

  const slots = shuffleArray(Array.from({ length: multis.length + 1 }, (_, i) => i))
    .slice(0, singles.length)
    .sort((a, b) => a - b)

  const result: GameWord[] = []
  let si = 0

  for (let mi = 0; mi <= multis.length; mi++) {
    while (si < slots.length && slots[si] === mi) {
      result.push(singles[si++])
    }
    if (mi < multis.length) result.push(multis[mi])
  }

  return result
}

const SINGLE_CHAR_RATIO = 0.1

function samplePool<T>(pool: T[], n: number): T[] {
  const result: T[] = []
  while (result.length < n) {
    result.push(...shuffleArray(pool).slice(0, n - result.length))
  }
  return result
}

function sampleChineseWords(total: number): GameWord[] {
  const allSingles = wordList.filter((e) => e.chinese.length === 1)
  const allDoubles = wordList.filter((e) => e.chinese.length === 2)
  const allTriples = wordList.filter((e) => e.chinese.length === 3)

  const nSingles = Math.floor(total * SINGLE_CHAR_RATIO)
  const nMulti = total - nSingles
  // 2-char : 3-char = 7 : 3
  const nDoubles = Math.round(nMulti * 7 / 10)
  const nTriples = nMulti - nDoubles

  const singles = samplePool(allSingles, nSingles).map((e) => ({ display: e.chinese, target: e.pinyin }))
  const doubles = samplePool(allDoubles, nDoubles).map((e) => ({ display: e.chinese, target: e.pinyin }))
  const triples = samplePool(allTriples, nTriples).map((e) => ({ display: e.chinese, target: e.pinyin }))

  return spreadSingleCharWords([...singles, ...shuffleArray([...doubles, ...triples])])
}

export const INITIAL_WORD_COUNT = 200
export const APPEND_WORD_COUNT = 50

export function toGameWords(mode: TypingMode): GameWord[] {
  if (mode === 'english') {
    return shuffleArray(englishWordList).slice(0, INITIAL_WORD_COUNT).map((e) => ({
      display: e.word,
      target: e.word,
    }))
  }
  return sampleChineseWords(INITIAL_WORD_COUNT)
}

export function appendGameWords(mode: TypingMode): GameWord[] {
  if (mode === 'english') {
    return shuffleArray(englishWordList).slice(0, APPEND_WORD_COUNT).map((e) => ({
      display: e.word,
      target: e.word,
    }))
  }
  return sampleChineseWords(APPEND_WORD_COUNT)
}

/** 错词练习：把给定的词按顺序循环排满 */
export function repeatWords(words: GameWord[], count: number): GameWord[] {
  return Array.from({ length: count }, (_, i) => words[i % words.length])
}
