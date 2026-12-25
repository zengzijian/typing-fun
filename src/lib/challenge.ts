import { TIME_OPTIONS, type TypingMode } from './typingWords'

export interface Rival {
  name: string
  wpm: number
}

/** 从排行榜带到打字页的挑战信息，走路由 state */
export interface Challenge {
  rival: Rival
  timeLimit: number
  mode: TypingMode
}

/** 路由 state 会随浏览器历史保留，可能是旧结构，读之前先校验 */
export function readChallenge(state: unknown): Challenge | null {
  const candidate = (state as { challenge?: Partial<Challenge> } | null)?.challenge
  if (!candidate?.rival) return null
  const { rival, timeLimit, mode } = candidate
  const isValid =
    typeof rival.name === 'string' &&
    Number.isFinite(rival.wpm) &&
    (TIME_OPTIONS as readonly number[]).includes(timeLimit as number) &&
    (mode === 'chinese' || mode === 'english')
  return isValid ? { rival, timeLimit: timeLimit as number, mode } : null
}
