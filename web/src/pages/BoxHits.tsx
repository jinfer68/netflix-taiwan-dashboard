// 產地與類型的兩張「一部片一個記號」的圖（2026-12-31）：破億片一格一部；各類型的票房分布一點一部
import { useState } from 'react'
import type { BoxFilm, BoxOffice } from '../data/types'
import { groupColor, groupLabel } from '../data/design'
import { Select } from '../components/ui'
import { KeyChips, Readout, arrowNav, usePick, useWidth } from '../components/viz'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import './box.css'

const HIT = 1e8
const label = (g: string) => (g === 'TW' ? '國片' : groupLabel(g, 'film'))
const FilmRead = ({ f }: { f: BoxFilm }) => <><b>{f.name}</b><span>累計 {money(f.total)}</span><span>{f.release.slice(0, 4)}・{label(f.group)}{f.genres.length > 0 && `・${f.genres.join('、')}`}</span><a href={href('/boxoffice/film', { id: f.id })}>看每週走勢</a></>

/** 每年破億的片：一格一部，同產地排在一起；選產地或類型時其他的變淡，看得出占多少 */
export function HitUnits({ box }: { box: BoxOffice }) {
  const [origin, setOrigin] = useQueryParam('only', '')
  const [genre, setGenre] = useState('')
  const hits = box.films.filter(f => f.release >= '2018' && f.total >= HIT)
  const years = [...new Set(hits.map(f => f.release.slice(0, 4)))].sort()
  const groups = box.groups.filter(g => hits.some(f => f.group === g))
  const on = (f: BoxFilm) => (!origin || f.group === origin) && (!genre || f.genres.includes(genre))
  const pick = usePick(hits[0]?.id ?? '')
  const cur = hits.find(f => f.id === pick.cur) ?? hits[0]
  const last = years[years.length - 1]
  const filtered = !!(origin || genre)
  return (
    <>
      <div className="chart-head"><h2>每年有幾部破億？一格就是一部片</h2>
        <Select label="類型" value={genre} onChange={setGenre} options={[{ value: '', label: '全部' }, ...box.genre_vocab.filter(g => hits.some(f => f.genres.includes(g))).map(g => ({ value: g, label: g }))]} /></div>
      <KeyChips label="只看一個產地" value={origin} onChange={setOrigin} items={groups.map(g => ({ key: g, label: label(g), color: groupColor(g) }))} />
      <Readout>{cur && <FilmRead f={cur} />}</Readout>
      <div className="units" role="group" aria-label="每年破億的片" style={{ gridTemplateColumns: `repeat(${years.length}, minmax(0, 1fr))` }}
        onKeyDown={arrowNav} onMouseLeave={() => pick.onHover(null)} onBlur={() => pick.onHover(null)}>
        {years.map(y => {
          const list = hits.filter(f => f.release.startsWith(y)).sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || b.total - a.total)
          const n = list.filter(on).length
          return (
            <div key={y}>
              <div className="unit-col">{list.map(f => (
                <button key={f.id} type="button" data-k={f.id} className={`unit${on(f) ? '' : ' off'}${f.id === cur?.id ? ' cur' : ''}`} style={{ background: groupColor(f.group) }}
                  aria-label={`${f.name} ${money(f.total)}`} aria-pressed={f.id === pick.pin} tabIndex={f.id === pick.pin ? 0 : -1}
                  onMouseEnter={() => pick.onHover(f.id)} onFocus={() => pick.onHover(f.id)} onClick={() => pick.onPick(f.id)} />
              ))}</div>
              <div className="unit-foot">{y}{y === last && '*'}<small>{filtered ? `${n}／${list.length}` : list.length} 部</small></div>
            </div>
          )
        })}
      </div>
      <p className="small muted">依上映年，算單片累計。* {last} 年還沒過完，片子也還在上映；2020–2022 是疫情年。</p>
    </>
  )
}

/** 各類型的票房分布：一點一部片、橫軸取對數；直線是中位數。只看中位數會忽略同一類型差很多 */
export function GenreDots({ rows }: { rows: { g: string; href: string; median: number | null; films: BoxFilm[] }[] }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const pick = usePick('')
  if (!rows.length) return <p className="muted">每個類型都不到 5 部，不畫分布。</p>
  const ROW = 27, L = 76, R = w < 560 ? 60 : 84, T = 20
  const films = rows.flatMap(r => r.films)
  const lo = Math.log10(1e7), hi = Math.log10(Math.max(2e8, ...films.map(f => f.total)))
  const sx = (v: number) => L + ((Math.log10(Math.max(1e7, v)) - lo) / (hi - lo)) * (w - L - R)
  const jit = (id: string) => ((parseInt(id.slice(0, 4), 16) || 0) % 13) - 6   // 上下錯開，重疊時看得出密度；同一部片位置固定
  const cur = films.find(f => f.id === pick.cur)
  const ticks = [1e7, 3e7, 1e8, 3e8, 1e9].filter(t => Math.log10(t) <= hi)
  const near = (r: (typeof rows)[number], x: number) => r.films.reduce((a, f) => (Math.abs(sx(f.total) - x) < Math.abs(sx(a.total) - x) ? f : a))
  return (
    <div ref={ref} className="dots">
      <Readout>{cur ? <FilmRead f={cur} /> : <span>一點是一部片，直線是那一類的中位數。滑過或點一點看是哪部。</span>}</Readout>
      <svg width={w} height={T + rows.length * ROW + 6} role="group" aria-label="各類型的票房分布" onMouseLeave={() => pick.onHover(null)}>
        {ticks.map(t => <g key={t}><line x1={sx(t)} x2={sx(t)} y1={T} y2={T + rows.length * ROW} className="grid" /><text x={sx(t)} y={12} textAnchor="middle" className="tick">{t >= 1e8 ? `${t / 1e8} 億` : `${t / 1e4} 萬`}</text></g>)}
        <text x={w} y={12} textAnchor="end" className="tick">中位數</text>
        {rows.map((r, i) => {
          const y = T + i * ROW + ROW / 2
          const sorted = [...r.films].sort((a, b) => a.total - b.total)
          const at = (e: { clientX: number; currentTarget: SVGElement }) => near(r, e.clientX - e.currentTarget.getBoundingClientRect().left + L)
          return (
            <g key={r.g} tabIndex={0} role="group" aria-label={`${r.g}：${r.films.length} 部，中位數 ${r.median == null ? '缺' : money(r.median)}。左右鍵逐部看`}
              onKeyDown={e => {
                const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
                if (!d) return
                e.preventDefault()
                const k = sorted.findIndex(f => f.id === pick.pin)
                pick.onPick(sorted[Math.max(0, Math.min(sorted.length - 1, k < 0 ? sorted.length >> 1 : k + d))].id)
              }}>
              <a href={r.href}><text x={0} y={y + 4}>{r.g}</text></a>
              {r.films.map(f => <circle key={f.id} cx={sx(f.total)} cy={y + jit(f.id)} r={f.id === cur?.id ? 6 : 3} style={{ fill: f.id === cur?.id ? 'var(--ink)' : 'var(--accent)' }} fillOpacity={f.id === cur?.id ? 1 : 0.32} />)}
              {r.median != null && <><line x1={sx(r.median)} x2={sx(r.median)} y1={y - 11} y2={y + 11} className="median" /><text x={w} y={y + 4} textAnchor="end">{money(r.median)}</text></>}
              <rect className="row-hit" x={L} y={y - ROW / 2} width={Math.max(0, w - L - R)} height={ROW} style={{ pointerEvents: 'all' }}
                onMouseMove={e => pick.onHover(at(e).id)} onClick={e => pick.onPick(at(e).id)} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
