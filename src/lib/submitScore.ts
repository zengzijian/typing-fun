import { getSupabase } from './supabase'
import { ensureAnonymousAuth, getCurrentUserId } from './auth'
import type { TypingMode } from './typingWords'

const NICKNAME_KEY = 'typing-fun-nickname'
export const NICKNAME_MAX_LENGTH = 20

export interface ScoreInput {
  nickname: string
  wpm: number
  accuracy: number
  timeLimit: number
  mode: TypingMode
}

export function getStoredNickname(): string {
  return localStorage.getItem(NICKNAME_KEY) ?? ''
}

/** 写入一条成绩，返回当前用户 id；改过昵称时把旧成绩的昵称一起更新 */
export async function submitScore({ nickname, wpm, accuracy, timeLimit, mode }: ScoreInput): Promise<string> {
  await ensureAnonymousAuth()
  const userId = await getCurrentUserId()
  if (!userId) throw new Error('Not authenticated')

  const supabase = await getSupabase()
  const { error } = await supabase
    .from('typing_scores')
    .insert({ user_id: userId, nickname, wpm, accuracy, time_limit: timeLimit, mode })
  if (error) throw error

  const previous = getStoredNickname()
  if (previous && previous !== nickname) {
    const { error: renameError } = await supabase
      .from('typing_scores')
      .update({ nickname })
      .eq('user_id', userId)
      .neq('nickname', nickname)
    // 成绩已写入，改名失败不该让用户以为提交失败再交一次
    if (renameError) console.warn('Nickname sync failed', renameError)
  }

  localStorage.setItem(NICKNAME_KEY, nickname)
  return userId
}
