// 共用元件（陽春樣式；設計定案後只換 styles.css 與這裡的標記，資料邏輯不動）
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { alignNumbers } from './numAlign'
import { href, useQueryParam, useRoute } from '../router'
import type { Cat } from '../data/types'
import { CAT_LABEL } from '../data/select'
import { SITE_NAME, groupColor, groupLabel } from '../data/design'

// 導覽（2026-12-26 使用者決定）：分成「近期查詢」與「長期研究」兩大類，全部攤開。同日再把長期研究 8 頁併成 4 頁、12-27 併成 3 頁（使用者：多餘的頁太多），併掉的舊網址由 App.tsx 轉過去
export const NAV: { zone: string; ask: string; items: { path: string; label: string }[] }[] = [
  { zone: '近期查詢', ask: '今天、這週、最近幾個月', items: [
    { path: '/', label: '今日榜' }, { path: '/recent', label: '近期排行' }, { path: '/week', label: '官方週榜' }] },
  // 2026-12-07 使用者：「作品搜尋」其實是排行、不該叫搜尋；「作品比較」名字看不出功能 → 歷年排行、上榜曲線對照
  { zone: '長期研究', ask: '幾年累積的排行、比較與趨勢', items: [
    { path: '/titles', label: '歷年排行' }, { path: '/trends', label: '產地與類型' }, { path: '/supply', label: '上架與續航' }] },
]

// 院線票房（2026-12-07 使用者：院線不該是串流榜底下的小欄位，改成平行的大分頁；讀者偏發行、戲院、片商）
export const BOX_NAV: typeof NAV = [
  // 2026-12-25 使用者同意：9 頁併成 6 頁、依用途分三組；檔期併進市場大盤，類型併進產地與類型，長尾與跌幅移出選單（網址還在）
  { zone: '每週追蹤', ask: '', items: [{ path: '/boxoffice', label: '本週' }] },
  { zone: '做片單', ask: '', items: [{ path: '/boxoffice/film', label: '查電影' }, { path: '/boxoffice/compare', label: '比較片單' }] },
  { zone: '看市場', ask: '', items: [
    { path: '/boxoffice/market', label: '市場大盤' }, { path: '/boxoffice/origins', label: '產地與類型' }, { path: '/theatrical', label: '院線到串流' }] },
]

const SECTIONS = [
  { key: 'stream', label: 'Netflix 串流榜', home: '/', nav: NAV },
  { key: 'box', label: '台灣院線票房', home: '/boxoffice', nav: BOX_NAV },
] as const

function sectionOf(path: string) {
  return path.startsWith('/boxoffice') || path === '/theatrical' ? SECTIONS[1] : SECTIONS[0]
}

function zoneOf(path: string) {
  if (path.startsWith('/title/')) return NAV[1]
  if (path === '/boxoffice/legs') return BOX_NAV[2]
  return [...NAV, ...BOX_NAV].find(g => g.items.some(it => it.path === path))
}

/** 一類的子頁連結 */
function NavLinks({ items, path, link }: { items: { path: string; label: string }[]; path: string; link: (p: string) => string }) {
  return <>{items.map(it => <a key={it.path} href={link(it.path)} className={path === it.path ? 'active' : ''}>{it.label}</a>)}</>
}

export function Layout({ children }: { children: ReactNode }) {
  const { path, query } = useRoute()
  const type = query.get('type')
  const current = zoneOf(path)
  const section = sectionOf(path)
  const credit = section.key === 'box'
    ? '資料：全國電影票房統計資訊網（國家影視聽中心每週票房公告）；電影類型來自 TMDB。This product uses the TMDB API but is not endorsed or certified by TMDB.'
    : '資料：Netflix 台灣每日 Top 10、Netflix 官方週榜；作品資料來自 TMDB。This product uses the TMDB API but is not endorsed or certified by TMDB.'
  const link = (p: string) => href(p, { type })
  const mainRef = useRef<HTMLElement>(null)
  const subRef = useRef<HTMLElement>(null)
  useEffect(() => {   // 手機子頁列放不下時，捲到目前這頁，不然看不出自己在哪
    const row = subRef.current, on = row?.querySelector<HTMLElement>('a.active')
    if (row && on) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2
  }, [path])
  useEffect(() => {   // 表格內容會隨篩選、分頁籤改變，所以盯著 main 的變動重新判斷數字欄
    const el = mainRef.current
    if (!el) return
    let raf = 0
    const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => alignNumbers(el)) }
    run()
    const mo = new MutationObserver(run)
    mo.observe(el, { childList: true, subtree: true, characterData: true })
    return () => { mo.disconnect(); cancelAnimationFrame(raf) }
  }, [])
  return (
    <div className="app">
      <aside className="sidebar">
        <a className="brand" href={href('/')}>{SITE_NAME}</a>
        <nav className="sections" aria-label="資料">
          {SECTIONS.map(sc => (
            <a key={sc.key} href={href(sc.home)} className={sc === section ? 'on' : ''} aria-current={sc === section ? 'page' : undefined}>{sc.label}</a>
          ))}
        </nav>
        <nav className="zones" aria-label="大類">
          {section.nav.map(g => {
            const open = g === current
            return (
              <div className={`zone${open ? ' open' : ''}`} key={g.zone}>
                <a className="zone-link" href={link(g.items[0].path)} aria-current={open ? 'true' : undefined}>
                  {g.zone}{g.ask && <small>{g.ask}</small>}
                </a>
                <div className="subnav"><NavLinks items={g.items} path={path} link={link} /></div>
              </div>
            )
          })}
        </nav>
        <a className={`about-link${path === '/about' ? ' active' : ''}`} href={href('/about')}>關於資料</a>
        <p className="site-credit">   {/* 來源標示放側邊欄底部，內容區不多佔一行（每頁一眼看完） */}
          {credit}
        </p>
      </aside>
      {current && (   /* 手機：大類一排、子頁第二排 */
        <nav className="subnav-mobile" aria-label="子頁" ref={subRef}>
          <NavLinks items={current.items} path={path} link={link} />
        </nav>
      )}
      <main ref={mainRef}>{children}</main>
      <footer className="site-footer">   {/* 手機才顯示（桌機在側邊欄底部） */}
        {credit}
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
  if (!error) return <p className="status" role="status">載入中…</p>
  return <p className="status" role="alert">資料沒有載入成功，可能是網路斷了。<button onClick={() => window.location.reload()}>再試一次</button>　<span className="small">{error}</span></p>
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

/** 長清單先列前 n 筆，按鈕展開全部；給 step 就分段展開（上千筆一次畫完會卡）（每頁一眼看完；狀態放在元件裡，不受頁面提早 return 影響） */
export function Limit<T>({ n, items, step, children }: { n: number; items: T[]; step?: number; children: (shown: T[]) => ReactNode }) {
  const [all, setAll] = useState(false)
  const [more, setMore] = useState(1)
  return (
    <>
      {children(all ? items.slice(0, step ? step * more : undefined) : items.slice(0, n))}
      {all && step && items.length > step * more && <button className="more" onClick={() => setMore(more + 1)}>再看 {step} 筆</button>}
      {items.length > n && <button className="more" onClick={() => setAll(!all)}>{all ? '收起' : step && items.length > step ? `看更多（共 ${items.length.toLocaleString()} 筆）` : `看全部 ${items.length} 筆`}</button>}
    </>
  )
}
