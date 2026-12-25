import type { SupabaseClient } from '@supabase/supabase-js'

let clientPromise: Promise<SupabaseClient> | null = null

async function createSupabase(): Promise<SupabaseClient> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables')
  }

  const { createClient } = await import('@supabase/supabase-js')
  return createClient(supabaseUrl, supabaseKey)
}

/** 首次用到排行榜时才加载 SDK；失败会清掉缓存，下次调用可重试 */
export function getSupabase(): Promise<SupabaseClient> {
  clientPromise ??= createSupabase().catch((err) => {
    clientPromise = null
    throw err
  })
  return clientPromise
}
