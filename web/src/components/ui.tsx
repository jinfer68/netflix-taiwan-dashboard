// 共用元件（陽春樣式；設計定案後只換 styles.css 與這裡的標記，資料邏輯不動）
import { useState, type ReactNode } from 'react'
import { href, useQueryParam, useRoute } from '../router'
import type { Cat } from '../data/types'
import { CAT_LABEL } from '../data/select'
import { SITE_NAME, groupColor, groupLabel } from '../data/design'

// 導覽：4 大類，各自展開子頁（2026-11-30 使用者決定：放側邊、依讀者想問的問題分組、可改名）
export const NAV: { zone: string; ask: string; items: { path: string; label: string }[] }[] = [
  { zone: '現在在看什麼', ask: '這幾天大家在 Netflix 看什麼', items: [
    { path: '/', label: '今日' }, { path: '/recent', label: '近期走勢' }, { path: '/week', label: '週榜對照' }] },
  { zone: '找作品', ask: '某部作品的成績、跟誰比', items: [
    { path: '/titles', label: '作品搜尋' }, { path: '/compare', label: '作品比較' }, { path: '/records', label: '爆款紀錄' }] },
  { zone: '看趨勢', ask: '幾年下來什麼變了', items: [
    { path: '/trends', label: '產地趨勢' }, { path: '/genres', label: '類型分布' }, { path: '/supply', label: '哪類撐得久' },
    { path: '/overseas', label: '台劇出海' }, { path: '/release', label: '上架時機與原創' }] },
  { zone: '院線票房', ask: '電影院賣得怎樣、多久上串流', items: [
    { path: '/boxoffice', label: '台灣院線週報' }, { path: '/theatrical', label: '院線到串流' }] },
]

function zoneOf(path: string) {
  if (path.startsWith('/title/')) return NAV[1]
  return NAV.find(g => g.items.some(it => it.path === path))
}

export function Layout({ children }: { children: ReactNode }) {
  const { path, query } = useRoute()
  const type = query.get('type')
  const current = zoneOf(path)
  const link = (p: string) => href(p, { type })
  return (
    <div className="app">
      <aside className="sidebar">
        <a className="brand" href={href('/')}>{SITE_NAME}</a>
        <nav className="zones" aria-label="大類">
          {NAV.map(g => {
            const open = g === current
            return (
              <div className={`zone${open ? ' open' : ''}`} key={g.zone}>
                <a className="zone-link" href={link(g.items[0].path)} aria-current={open ? 'true' : undefined}>
                  {g.zone}<small>{g.ask}</small>
                </a>
                {open && (
                  <div className="subnav">
                    {g.items.map(it => (
                      <a key={it.path} href={link(it.path)} className={path === it.path ? 'active' : ''}>{it.label}</a>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
        <a className={`about-link${path === '/about' ? ' active' : ''}`} href={href('/about')}>關於資料</a>
        <p className="site-credit">   {/* 來源標示放側邊欄底部，內容區不多佔一行（每頁一眼看完） */}
          資料：Netflix 台灣每日 Top 10、Netflix 官方週榜；作品資料來自 TMDB。
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </aside>
      {current && (   /* 手機：大類一排、子頁第二排 */
        <nav className="subnav-mobile" aria-label="子頁">
          {current.items.map(it => (
            <a key={it.path} href={link(it.path)} className={path === it.path ? 'active' : ''}>{it.label}</a>
          ))}
        </nav>
      )}
      <main>{children}</main>
      <footer className="site-footer">   {/* 手機才顯示（桌機在側邊欄底部） */}
        資料：Netflix 台灣每日 Top 10、Netflix 官方週榜；作品資料來自 TMDB。
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </footer>
    </div>
  )
}

/** 節目／電影切換，狀態存在網址 ?type= */
export function useCat(): [Cat, (c: Cat) => void] {
  const [v, set] = useQueryParam('type', 'tv')
  return [(v === 'film' ? 'film' : 'tv'), set as (c: Cat) => void]
}

export function CatToggle() {
  const [cat, setCat] = useCat()
  return (
    <div className="toggle" role="group" aria-label="節目或電影">
      {(['tv', 'film'] as Cat[]).map(c => (
        <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{CAT_LABEL[c]}</button>
      ))}
    </div>
  )
}

export function Status({ error }: { error: string | null }) {
  return <p className="status">{error ? `資料載入失敗：${error}` : '載入中…'}</p>
}

export function TitleLink({ id, name, cat }: { id: string | null; name: string; cat?: Cat }) {
  if (!id) return <span className="muted">{name}</span>
  return <a href={href(`/title/${id}`, { type: cat })}>{name}</a>
}

export function Select({ label, value, options, onChange }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void
}) {
  return (
    <label className="select">
      <span>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {note && <p className="muted">{note}</p>}
      </div>
      <div className="controls">{children}</div>
    </div>
  )
}

/** 產地類型標籤：實心色塊、白字，與圖卡的類別標籤同一套 */
export function GroupTag({ group, cat }: { group: string | null | undefined; cat: Cat }) {
  return <span className="group-tag" style={{ background: groupColor(group) }}>{groupLabel(group, cat)}</span>
}

/** 頁內分頁籤（2026-11-30 使用者決定：每頁一眼看完，主圖以外的段落收進分頁籤）。狀態存在網址 ?tab=，可分享 */
export function Tabs({ tabs }: { tabs: { key: string; label: string; content: ReactNode }[] }) {
  const shown = tabs.filter(t => t.content != null && t.content !== false && t.content !== '' && t.content !== 0)
  const [k, setK] = useQueryParam('tab', shown[0]?.key ?? '')
  const cur = shown.find(t => t.key === k) ?? shown[0]
  if (!cur) return null
  return (
    <section className="tabs">
      {shown.length > 1 && (
        <div className="tablist" role="tablist">
          {shown.map(t => (
            <button key={t.key} role="tab" aria-selected={t === cur} className={t === cur ? 'on' : ''}
              onClick={() => setK(t === shown[0] ? '' : t.key)}>{t.label}</button>
          ))}
        </div>
      )}
      <div role="tabpanel">{cur.content}</div>
    </section>
  )
}

/** 長清單先列前 n 筆，按鈕展開全部（每頁一眼看完；狀態放在元件裡，不受頁面提早 return 影響） */
export function Limit<T>({ n, items, children }: { n: number; items: T[]; children: (shown: T[]) => ReactNode }) {
  const [all, setAll] = useState(false)
  return (
    <>
      {children(all ? items : items.slice(0, n))}
      {items.length > n && <button className="more" onClick={() => setAll(!all)}>{all ? '收起' : `看全部 ${items.length} 筆`}</button>}
    </>
  )
}
