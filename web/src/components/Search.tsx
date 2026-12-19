// 搜尋框（2026-12-19 使用者：打中文注音會卡住、無法選字）
// 原因：輸入框的值綁在網址上，每打一個注音就改網址、重畫，把選字中的文字打斷。
// 做法：框內文字放在自己的 state；選字中（composition）不往外送，選字結束才送出。
import { useEffect, useMemo, useRef, useState } from 'react'
import type { InputHTMLAttributes } from 'react'
import { useData } from '../data/load'
import { CAT_LABEL, titleName } from '../data/select'
import { href } from '../router'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: string; onChange: (v: string) => void }

/** 中文輸入法安全的輸入框：選字中不觸發 onChange */
export function SearchInput({ value, onChange, ...rest }: Props) {
  const [text, setText] = useState(value)
  const composing = useRef(false)
  useEffect(() => { if (!composing.current) setText(value) }, [value])
  return (
    <input {...rest} value={text}
      onCompositionStart={() => { composing.current = true }}
      onCompositionEnd={e => { composing.current = false; onChange(e.currentTarget.value) }}
      onChange={e => { setText(e.target.value); if (!composing.current) onChange(e.target.value) }} />
  )
}

const LIMIT = 8

/** 首頁的單片查詢：打字就列出符合的作品，點了直接進單片頁 */
export function HomeSearch() {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(false)   // 點進框才載入作品資料，首頁維持輕量
  const { data } = useData<'titles'>(...(active ? ['titles' as const] : []))
  const titles = data?.titles
  const n = q.trim().toLowerCase()
  const hits = useMemo(() => {
    if (!titles || !n) return []
    return titles
      .filter(t => [t.zh, t.en, ...t.aliases, ...(t.cast ?? [])].some(x => x?.toLowerCase().includes(n)))
      .sort((a, b) => b.stats.score - a.stats.score)
  }, [titles, n])
  const go = (id: string) => { window.location.hash = href(`/title/${id}`).slice(1) }
  return (
    <section className="home-search">
      <SearchInput className="finder-search" value={q} onChange={setQ} onFocus={() => setActive(true)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && hits[0]) go(hits[0].id) }}
        placeholder="查單片：輸入片名、英文名或演員，例如：魷魚遊戲、孔劉" aria-label="查詢作品" />
      {n && (
        <ul className="home-search-list">
          {!titles && <li className="muted">載入中…</li>}
          {titles && !hits.length && <li className="muted">找不到符合「{q.trim()}」的作品</li>}
          {hits.slice(0, LIMIT).map(t => (
            <li key={t.id}><a href={href(`/title/${t.id}`)}>{titleName(t)}</a>
              <span className="muted small"> {CAT_LABEL[t.type]}{t.en ? `・${t.en}` : ''}・積分 {t.stats.score}</span></li>
          ))}
          {hits.length > LIMIT && <li><a href={href('/titles', { q: q.trim() })}>看全部 {hits.length} 部 →</a></li>}
        </ul>
      )}
    </section>
  )
}
