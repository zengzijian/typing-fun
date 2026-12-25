import { getSupabase } from './supabase'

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
  return pendingAuth
}

export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await getSupabase()
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}
