// Supabase 클라이언트 및 Content 타입 정의
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type Content = {
  id: string
  company: string
  manager: string
  url: string
  published_at: string
  created_at: string
}

export type ContentInsert = Omit<Content, 'id' | 'created_at'>

let _client: SupabaseClient | null = null

// 실제 호출 시점에만 초기화 — 빌드 타임 URL 검증 우회
export function getSupabase(): SupabaseClient {
  if (!_client) {
    _client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
  }
  return _client
}
