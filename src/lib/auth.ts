import { withDeadline } from './deadline'
import { getSupabase } from './supabase'

/** 登录态过期又连不上后端时，SDK 会自己重试约 25 秒才返回，不能让页面陪着等 */
const AUTH_DEADLINE_MS = 6000

let pendingAuth: Promise<void> | null = null

async function signInIfNeeded(): Promise<void> {
  const supabase = await getSupabase()
  const { data: { session } } = await supabase.auth.getSession()
  if (session) return
  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw error
}

/** 并发调用共用同一次登录，避免重复创建匿名用户 */
export function ensureAnonymousAuth(): Promise<void> {
  pendingAuth ??= signInIfNeeded().finally(() => {
    pendingAuth = null
  })
  return withDeadline(pendingAuth, AUTH_DEADLINE_MS)
}

export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await getSupabase()
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}
