import { ensureAnonymousAuth, getCurrentUserId } from './auth'
import { getSupabase } from './supabase'

export interface Score {
  id: string
  user_id: string
  nickname: string
  wpm: number
  accuracy: number
  created_at: string
}

const TOP_LIMIT = 10

/** 读榜前先尝试匿名登录；登录失败不拦截读取，能否读到由后端权限决定 */
export async function prepareLeaderboardUser(): Promise<string | null> {
  try {
    await ensureAnonymousAuth()
  } catch (err) {
    console.warn('Anonymous sign-in failed', err)
  }
  return getCurrentUserId()
}

/** 查询失败会抛错，调用方必须和「暂无成绩」区分展示 */
export async function fetchTopScores(timeLimit: number, mode: 'chinese' | 'english'): Promise<Score[]> {
  const supabase = await getSupabase()
  const { data, error } = await supabase
    .from('typing_scores')
    .select('id, user_id, nickname, wpm, accuracy, created_at')
    .eq('time_limit', timeLimit)
    .eq('mode', mode)
    .order('wpm', { ascending: false })
    .limit(TOP_LIMIT)
  if (error) throw error
  return data ?? []
}
