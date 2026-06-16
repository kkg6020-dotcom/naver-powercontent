'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, useCallback } from 'react'
import { getSupabase, type Content, type ContentInsert } from '@/lib/supabase'
import { addMonths, differenceInDays, format, parseISO } from 'date-fns'

const EXPIRE_MONTHS = 6

function calcExpire(publishedAt: string): Date {
  return addMonths(parseISO(publishedAt), EXPIRE_MONTHS)
}
function calcDday(expireDate: Date): number {
  return differenceInDays(expireDate, new Date())
}
type Status = 'expired' | 'd30' | 'd90' | 'ok'
function getStatus(dday: number): Status {
  if (dday < 0)   return 'expired'
  if (dday <= 30) return 'd30'
  if (dday <= 90) return 'd90'
  return 'ok'
}
const STATUS_LABEL: Record<Status, string> = { expired:'만료됨', d30:'D-30 이내', d90:'D-90 이내', ok:'정상' }

const BADGE_STYLE: Record<Status, React.CSSProperties> = {
  expired: { background:'#fff1f0', color:'#ff4d4f', border:'1px solid #ffccc7' },
  d30:     { background:'#fff7e6', color:'#fa8c16', border:'1px solid #ffd591' },
  d90:     { background:'#e6f7ff', color:'#1890ff', border:'1px solid #91d5ff' },
  ok:      { background:'#f6ffed', color:'#52c41a', border:'1px solid #b7eb8f' },
}
const DDAY_COLOR: Record<Status, string> = { expired:'#ff4d4f', d30:'#fa8c16', d90:'#1890ff', ok:'#52c41a' }

const SUMMARY_CARDS = [
  { key:'expired', label:'만료됨',    bg:'#fff1f0', border:'#ffccc7', activeBorder:'#ff4d4f', num:'#ff4d4f' },
  { key:'d30',     label:'D-30 이내', bg:'#fff7e6', border:'#ffd591', activeBorder:'#fa8c16', num:'#fa8c16' },
  { key:'d90',     label:'D-90 이내', bg:'#e6f7ff', border:'#91d5ff', activeBorder:'#1890ff', num:'#1890ff' },
  { key:'ok',      label:'정상',      bg:'#f6ffed', border:'#b7eb8f', activeBorder:'#52c41a', num:'#52c41a' },
  { key:'all',     label:'전체',      bg:'#f0f2f7', border:'#c4c8d8', activeBorder:'#2d3561', num:'#2d3561' },
] as const

type FilterKey = Status | 'all'
const EMPTY_FORM: ContentInsert = { company:'', manager:'', url:'', published_at:'' }

export default function Page() {
  const [contents, setContents]           = useState<Content[]>([])
  const [loading, setLoading]             = useState(true)
  const [filter, setFilter]               = useState<FilterKey>('all')
  const [search, setSearch]               = useState('')
  const [managerFilter, setManagerFilter] = useState('all')
  const [modalOpen, setModalOpen]         = useState(false)
  const [editTarget, setEditTarget]       = useState<Content | null>(null)
  const [form, setForm]                   = useState<ContentInsert>(EMPTY_FORM)
  const [saving, setSaving]               = useState(false)
  const [deleteId, setDeleteId]           = useState<string | null>(null)

  const loadContents = useCallback(async () => {
    setLoading(true)
    const { data, error } = await getSupabase().from('contents').select('*').order('published_at', { ascending: true })
    if (!error && data) setContents(data as Content[])
    setLoading(false)
  }, [])

  useEffect(() => { loadContents() }, [loadContents])

  const enriched = contents.map(c => {
    const expireDate = calcExpire(c.published_at)
    const dday       = calcDday(expireDate)
    const status     = getStatus(dday)
    return { ...c, expireDate, dday, status }
  })

  const managers = Array.from(new Set(contents.map(c => c.manager).filter(Boolean))).sort()

  const counts = {
    expired: enriched.filter(c => c.status === 'expired').length,
    d30:     enriched.filter(c => c.status === 'd30').length,
    d90:     enriched.filter(c => c.status === 'd90').length,
    ok:      enriched.filter(c => c.status === 'ok').length,
    all:     enriched.length,
  }

  const filtered = enriched.filter(c => {
    if (filter !== 'all' && c.status !== filter) return false
    if (managerFilter !== 'all' && c.manager !== managerFilter) return false
    if (search) {
      const q = search.toLowerCase()
      if (!c.company.toLowerCase().includes(q) && !c.url.toLowerCase().includes(q)) return false
    }
    return true
  })

  function openAdd() { setEditTarget(null); setForm(EMPTY_FORM); setModalOpen(true) }
  function openEdit(c: Content) {
    setEditTarget(c)
    setForm({ company:c.company, manager:c.manager, url:c.url, published_at:c.published_at })
    setModalOpen(true)
  }
  function closeModal() { setModalOpen(false); setEditTarget(null) }

  async function handleSave() {
    if (!form.company || !form.published_at) return
    setSaving(true)
    if (editTarget) { await getSupabase().from('contents').update(form).eq('id', editTarget.id) }
    else            { await getSupabase().from('contents').insert(form) }
    setSaving(false); closeModal(); loadContents()
  }

  async function handleDelete(id: string) {
    await getSupabase().from('contents').delete().eq('id', id)
    setDeleteId(null); loadContents()
  }

  const previewExpire = form.published_at ? calcExpire(form.published_at) : null
  const previewDday   = previewExpire ? calcDday(previewExpire) : null

  const INPUT_STYLE: React.CSSProperties = {
    width:'100%', padding:'10px 14px', borderRadius:10,
    border:'1.5px solid #e0e3ed', fontSize:13, color:'#1a1d2e',
    outline:'none', fontFamily:'inherit', boxSizing:'border-box',
  }
  const BTN_CANCEL: React.CSSProperties = {
    padding:'10px 20px', borderRadius:10, border:'1.5px solid #e0e3ed',
    background:'#fff', fontSize:13, fontWeight:700, color:'#4a5568',
    cursor:'pointer', fontFamily:'inherit',
  }

  return (
    <div style={{ minHeight:'100vh', background:'#f0f2f7' }}>

      {/* 헤더 */}
      <header style={{ background:'linear-gradient(135deg,#03c75a 0%,#00a8cc 100%)', padding:'28px 32px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <div>
          <h1 style={{ fontSize:20, fontWeight:800, color:'#fff' }}>📝 네이버 파워컨텐츠 관리</h1>
          <p style={{ fontSize:12, color:'rgba(255,255,255,0.75)', marginTop:3 }}>소재 발행일 기준 6개월 만료를 추적해요.</p>
        </div>
        <button onClick={openAdd} style={{ background:'#fff', color:'#03c75a', fontSize:13, fontWeight:800, padding:'10px 18px', borderRadius:10, border:'none', cursor:'pointer' }}>
          ＋ 소재 추가
        </button>
      </header>

      <div style={{ maxWidth:1100, margin:'0 auto', padding:'0 24px' }}>

        {/* 요약 카드 */}
        <div style={{ display:'flex', gap:12, padding:'20px 0 0' }}>
          {SUMMARY_CARDS.map(card => {
            const isActive = filter === card.key
            return (
              <div key={card.key} onClick={() => setFilter(card.key as FilterKey)} style={{
                flex:1, borderRadius:14, padding:'16px 20px', cursor:'pointer',
                background: card.bg,
                border: `2px solid ${isActive ? card.activeBorder : card.border}`,
                boxShadow: isActive ? `0 0 0 3px ${card.activeBorder}33` : '0 1px 4px rgba(0,0,0,0.06)',
                transition:'all 0.15s',
              }}>
                <div style={{ fontSize:26, fontWeight:800, color:card.num }}>
                  {counts[card.key as keyof typeof counts]}
                </div>
                <div style={{ fontSize:11, color:'#8a91a8', marginTop:4, fontWeight:600 }}>{card.label}</div>
              </div>
            )
          })}
        </div>

        {/* 검색/필터 */}
        <div style={{ display:'flex', gap:10, padding:'16px 0' }}>
          <div style={{ flex:1, position:'relative' }}>
            <span style={{ position:'absolute', left:11, top:'50%', transform:'translateY(-50%)', color:'#aab0c4' }}>🔍</span>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="업체명, URL 검색..."
              style={{ ...INPUT_STYLE, paddingLeft:36 }} />
          </div>
          <select value={managerFilter} onChange={e => setManagerFilter(e.target.value)} style={{ padding:'9px 14px', borderRadius:10, border:'1.5px solid #e0e3ed', fontSize:13, background:'#fff', color:'#1a1d2e', cursor:'pointer', fontFamily:'inherit' }}>
            <option value="all">담당자 전체</option>
            {managers.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        {/* 테이블 */}
        <div style={{ overflowX:'auto', marginBottom:40 }}>
          <table style={{ width:'100%', borderCollapse:'collapse', background:'#fff', borderRadius:14, border:'1.5px solid #e8eaf0', fontSize:13, overflow:'hidden' }}>
            <thead>
              <tr style={{ background:'linear-gradient(90deg,#f7f8fc,#f0f2f7)' }}>
                {['업체명','담당자','발행일','만료일','D-day','상태','소재 URL',''].map(h => (
                  <th key={h} style={{ padding:'13px 16px', textAlign:'left', fontSize:11, fontWeight:700, letterSpacing:'0.5px', color:'#6b7280', whiteSpace:'nowrap', borderBottom:'1.5px solid #e8eaf0' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ padding:40, textAlign:'center', color:'#9aa0b8' }}>불러오는 중...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} style={{ padding:40, textAlign:'center', color:'#9aa0b8' }}>소재가 없어요.</td></tr>
              ) : filtered.map(c => (
                <tr key={c.id} style={{ borderBottom:'1px solid #f0f2f7' }}>
                  <td style={{ padding:'14px 16px', fontWeight:700 }}>{c.company}</td>
                  <td style={{ padding:'14px 16px', color:'#7a8099', fontSize:12 }}>{c.manager || '—'}</td>
                  <td style={{ padding:'14px 16px', color:'#4a5568' }}>{format(parseISO(c.published_at),'yyyy. MM. dd')}</td>
                  <td style={{ padding:'14px 16px', fontWeight:600 }}>{format(c.expireDate,'yyyy. MM. dd')}</td>
                  <td style={{ padding:'14px 16px' }}>
                    <span style={{ fontWeight:800, color:DDAY_COLOR[c.status] }}>
                      {c.dday < 0 ? '만료됨' : c.dday === 0 ? 'D-Day' : `D-${c.dday}`}
                    </span>
                  </td>
                  <td style={{ padding:'14px 16px' }}>
                    <span style={{ ...BADGE_STYLE[c.status], display:'inline-flex', alignItems:'center', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:20, whiteSpace:'nowrap' }}>
                      {STATUS_LABEL[c.status]}
                    </span>
                  </td>
                  <td style={{ padding:'14px 16px' }}>
                    {c.url
                      ? <a href={c.url} target="_blank" rel="noopener noreferrer" style={{ color:'#03c75a', fontSize:12, textDecoration:'none', display:'flex', alignItems:'center', gap:4, maxWidth:200, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>🔗 {c.url.replace(/^https?:\/\//,'')}</a>
                      : <span style={{ color:'#ccc' }}>—</span>}
                  </td>
                  <td style={{ padding:'14px 16px', whiteSpace:'nowrap' }}>
                    <button onClick={() => openEdit(c)} style={{ fontSize:11, fontWeight:600, padding:'5px 10px', borderRadius:7, border:'1.5px solid #e0e3ed', background:'#fff', color:'#4a5568', cursor:'pointer' }}>수정</button>
                    <button onClick={() => setDeleteId(c.id)} style={{ fontSize:11, fontWeight:600, padding:'5px 10px', borderRadius:7, border:'1.5px solid #ffccc7', background:'#fff1f0', color:'#ff4d4f', cursor:'pointer', marginLeft:6 }}>삭제</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 추가/수정 모달 */}
      {modalOpen && (
        <div onClick={e => { if (e.target === e.currentTarget) closeModal() }} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.45)', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(4px)', zIndex:100 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:32, width:480, maxWidth:'95vw', boxShadow:'0 24px 64px rgba(0,0,0,0.18)' }}>
            <h2 style={{ fontSize:18, fontWeight:800, marginBottom:24 }}>{editTarget ? '✏️ 소재 수정' : '＋ 소재 추가'}</h2>
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              <div style={{ display:'flex', gap:12 }}>
                {[{label:'업체명 *',key:'company',placeholder:'예) 강남뷰티클리닉'},{label:'담당자',key:'manager',placeholder:'예) 김민지'}].map(f => (
                  <div key={f.key} style={{ flex:1 }}>
                    <label style={{ fontSize:12, fontWeight:700, color:'#6b7280', marginBottom:6, display:'block' }}>{f.label}</label>
                    <input value={form[f.key as keyof ContentInsert]} onChange={e => setForm(p => ({...p,[f.key]:e.target.value}))} placeholder={f.placeholder} style={INPUT_STYLE} />
                  </div>
                ))}
              </div>
              <div>
                <label style={{ fontSize:12, fontWeight:700, color:'#6b7280', marginBottom:6, display:'block' }}>소재 URL</label>
                <input value={form.url} onChange={e => setForm(p => ({...p,url:e.target.value}))} placeholder="https://blog.naver.com/..." type="url" style={INPUT_STYLE} />
              </div>
              <div>
                <label style={{ fontSize:12, fontWeight:700, color:'#6b7280', marginBottom:6, display:'block' }}>발행일 *</label>
                <input value={form.published_at} onChange={e => setForm(p => ({...p,published_at:e.target.value}))} type="date" style={INPUT_STYLE} />
                {previewExpire && previewDday !== null && (
                  <div style={{
                    marginTop:8, padding:'10px 14px', borderRadius:10, fontSize:13, fontWeight:700,
                    ...(previewDday < 0 ? {background:'#fff1f0',border:'1.5px solid #ffccc7',color:'#ff4d4f'}
                      : previewDday <= 30 ? {background:'#fff7e6',border:'1.5px solid #ffd591',color:'#fa8c16'}
                      : {background:'#f6ffed',border:'1.5px solid #b7eb8f',color:'#389e0d'}),
                  }}>
                    만료일 {format(previewExpire,'yyyy년 M월 d일')} ({previewDday < 0 ? '이미 만료됨' : previewDday === 0 ? '오늘 만료' : `D-${previewDday}`})
                  </div>
                )}
              </div>
            </div>
            <div style={{ display:'flex', gap:10, justifyContent:'flex-end', marginTop:28 }}>
              <button onClick={closeModal} style={BTN_CANCEL}>취소</button>
              <button onClick={handleSave} disabled={saving||!form.company||!form.published_at} style={{ padding:'10px 24px', borderRadius:10, border:'none', background:saving||!form.company||!form.published_at?'#a0e8c0':'#03c75a', color:'#fff', fontSize:13, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>
                {saving ? '저장 중...' : '저장'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 삭제 확인 모달 */}
      {deleteId && (
        <div onClick={e => { if (e.target === e.currentTarget) setDeleteId(null) }} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.45)', display:'flex', alignItems:'center', justifyContent:'center', backdropFilter:'blur(4px)', zIndex:100 }}>
          <div style={{ background:'#fff', borderRadius:20, padding:32, width:360, textAlign:'center', boxShadow:'0 24px 64px rgba(0,0,0,0.18)' }}>
            <div style={{ fontSize:36, marginBottom:12 }}>🗑️</div>
            <h2 style={{ fontSize:16, fontWeight:800, marginBottom:8 }}>소재를 삭제할까요?</h2>
            <p style={{ fontSize:13, color:'#7a8099', marginBottom:24 }}>삭제 후에는 복구할 수 없어요.</p>
            <div style={{ display:'flex', gap:10, justifyContent:'center' }}>
              <button onClick={() => setDeleteId(null)} style={BTN_CANCEL}>취소</button>
              <button onClick={() => handleDelete(deleteId)} style={{ padding:'10px 20px', borderRadius:10, border:'none', background:'#ff4d4f', color:'#fff', fontSize:13, fontWeight:800, cursor:'pointer', fontFamily:'inherit' }}>삭제</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
