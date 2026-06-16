import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Supabase는 클라이언트 사이드에서만 호출 — SSG 프리렌더 비활성화
  output: 'standalone',
}

export default nextConfig
