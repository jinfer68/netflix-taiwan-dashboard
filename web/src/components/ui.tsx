// 共用元件（陽春樣式；設計定案後只換 styles.css 與這裡的標記，資料邏輯不動）
import type { ReactNode } from 'react'
import { href, useQueryParam, useRoute } from '../router'
import type { Cat } from '../data/types'
import { CAT_LABEL } from '../data/select'
import { SITE_NAME, groupColor, groupLabel } from '../data/design'

const NAV: { zone: string; items: { path: string; label: string }[] }[] = [
  { zone: '近期動態', items: [{ path: '/', label: '今日' }, { path: '/recent', label: '最近 30 天' }, { path: '/week', label: '上週對照' }] },
  { zone: '長期資料庫', items: [{ path: '/trends', label: '趨勢' }, { path: '/genres', label: '類型' }, { path: '/titles', label: '作品資料庫' }, { path: '/records', label: '爆款紀錄' }, { path: '/compare', label: '作品對照' }, { path: '/supply', label: '題材供需' }, { path: '/overseas', label: '台劇出海' }, { path: '/release', label: '上架與原創' }] },
  { zone: '院線票房', items: [{ path: '/boxoffice', label: '台灣院線週報' }, { path: '/theatrical', label: '院線到串流' }] },
]

export function Layout({ children }: { children: ReactNode }) {
  const { path, query } = useRoute()
  const type = query.get('type')
  return (
    <div className="app">
      <header className="site-header">
        <a className="brand" href={href('/')}>{SITE_NAME}</a>
        <nav>
          {NAV.map(g => (
            <div className="nav-zone" key={g.zone}>
              <span className="nav-zone-label">{g.zone}</span>
              {g.items.map(it => (
                <a key={it.path} href={href(it.path, { type })} className={path === it.path ? 'active' : ''}>{it.label}</a>
              ))}
            </div>
          ))}
          <a href={href('/about')} className={path === '/about' ? 'active' : ''}>關於資料</a>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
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
