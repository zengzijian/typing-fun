import { ensureAnonymousAuth, getCurrentUserId } from './auth'
import { DeadlineError, withDeadline } from './deadline'
import { getSupabase } from './supabase'
import type { TypingMode } from './typingWords'

export interface Score {
  id: string
  user_id: string
  nickname: string
  wpm: number
  accuracy: number
  created_at: string
}

export type RankedScore = Score & { rank: number }

const TOP_LIMIT = 10
/** Supabase 单次查询默认最多返回 1000 行；超过后低分段会被截掉，届时要改成数据库端去重 */
const SCAN_LIMIT = 1000
const QUERY_DEADLINE_MS = 6000
const RETRY_DELAY_MS = 1000

interface QueryResult<T> {
  data: T | null
  error: unknown
  /** 请求没送达时为 0 */
  status: number
}

/** 只重试一次。SDK 自带的重试要 7 秒才报错，所以每条查询都关掉它（.retry(false)），改走这里 */
async function runQuery<T>(query: () => PromiseLike<QueryResult<T>>): Promise<T | null> {
  const attempt = async () => {
    const first = await query()
    if (first.status !== 0 && first.status < 500) return first
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
    return query()
  }
  const { data, error } = await withDeadline(attempt(), QUERY_DEADLINE_MS)
  if (error) throw error
  return data
}

/** 读榜前先尝试匿名登录；登录失败不拦截读取，能否读到由后端权限决定。登录超时说明后端连不上，直接抛错 */
export async function prepareLeaderboardUser(): Promise<string | null> {
  try {
    await ensureAnonymousAuth()
  } catch (err) {
    if (err instanceof DeadlineError) throw err
    console.warn('Anonymous sign-in failed', err)
  }
  return getCurrentUserId()
}

/** 入参须已按成绩从高到低排好；同一个人只留第一条，也就是最好的一条 */
export function rankBestPerUser(scores: Score[]): RankedScore[] {
  const seen = new Set<string>()
  return scores
    .filter((s) => !seen.has(s.user_id) && seen.add(s.user_id))
    .map((s, i) => ({ ...s, rank: i + 1 }))
}

/** 每人一条最好成绩，从高到低。查询失败会抛错，调用方必须和「暂无成绩」区分展示 */
export async function fetchBestScores(timeLimit: number, mode: TypingMode, since?: Date): Promise<RankedScore[]> {
  const supabase = await getSupabase()
  const data = await runQuery<Score[]>(() => {
    const base = supabase
      .from('typing_scores')
      .select('id, user_id, nickname, wpm, accuracy, created_at')
      .eq('time_limit', timeLimit)
      .eq('mode', mode)
    return (since ? base.gte('created_at', since.toISOString()) : base)
      .order('wpm', { ascending: false })
      .order('accuracy', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(SCAN_LIMIT)
      .retry(false)
  })
  return rankBestPerUser(data ?? [])
}

export async function fetchTopScores(timeLimit: number, mode: TypingMode): Promise<RankedScore[]> {
  return (await fetchBestScores(timeLimit, mode)).slice(0, TOP_LIMIT)
}

/** 最近一条成绩所在的榜单，用来避免默认打开一个空榜；一条成绩都没有时返回 null */
export async function fetchLatestBoard(): Promise<{ timeLimit: number; mode: TypingMode } | null> {
  const supabase = await getSupabase()
  const data = await runQuery<{ time_limit: number; mode: string }[]>(() =>
    supabase
      .from('typing_scores')
      .select('time_limit, mode')
      .order('created_at', { ascending: false })
      .limit(1)
      .retry(false),
  )
  const latest = data?.[0]
  if (!latest) return null
  return { timeLimit: latest.time_limit, mode: latest.mode === 'english' ? 'english' : 'chinese' }
}

export interface Placement {
  rank: number
  /** 紧挨着的前一名和后一名，不含本人 */
  ahead: RankedScore | null
  behind: RankedScore | null
  /** 本人已在榜上的最好成绩 */
  mine: RankedScore | null
}

/** 这个成绩放进榜单会排第几；同分排在已有成绩之后 */
export function placeScore(board: RankedScore[], wpm: number, userId: string | null): Placement {
  const others = board.filter((s) => s.user_id !== userId)
  const aheadCount = others.filter((s) => s.wpm >= wpm).length
  return {
    rank: aheadCount + 1,
    ahead: others[aheadCount - 1] ?? null,
    behind: others[aheadCount] ?? null,
    mine: board.find((s) => s.user_id === userId) ?? null,
  }
}
