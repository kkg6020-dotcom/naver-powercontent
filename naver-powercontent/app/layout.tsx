import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '네이버 파워컨텐츠 관리',
  description: '소재 발행일 기준 6개월 만료 추적',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
