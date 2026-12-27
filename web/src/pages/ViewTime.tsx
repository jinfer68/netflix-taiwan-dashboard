// 「上架與續航」頁的兩個分頁籤（2026-12-26 由觀看時間份量頁〔2026-12-14〕併入）：官方排名是觀看次數（觀看時數 ÷ 已上架片長），會放大短作品、壓低長劇與播到後段的週播劇。
// 這裡把同一批作品換成觀看時數再比一次：各產地類型佔多少、開播後幾週次數和時數怎麼走。都是從日榜名次推算（strength.json）。
// 只算 2023 年起；比較用的作品只取片長查得到的（兩欄同一批，才是同一把尺），涵蓋率寫在頁面上。
import { useMemo } from 'react'
import { useData } from '../data/load'
import type { Cat, Strength, Title } from '../data/types'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { Limit, Select, Status, useCat } from '../components/ui'
import { DownloadCsv, LineChart } from '../components/charts'
import { LengthBar } from '../components/ShareBar'
import { useQueryParam } from '../router'
import { FILTER_NOTE, filterLabel, matchFilter, releaseKind } from '../data/filters'
import type { ReleaseFilter } from '../data/filters'
import { useReleaseFilter } from '../components/ReleaseFilters'
import { STRENGTH_NOTE } from '../data/strength'

const WEEKS = 8          // 開播後看幾週
const MIN_TITLES = 10    // 一條走勢線至少幾部作品

function shares(st: Strength, titles: Map<string, Title>, cat: Cat, year: string, f: ReleaseFilter) {
  const v = new Map<string, number>(), h = new Map<string, number>(), n = new Map<string, Set<string>>()
  let all = 0, known = 0
  for (const w of st.weeks) {
    if (year && !w.week.startsWith(year)) continue
    for (const [id, views, hours] of w[cat]) {
      const t = titles.get(id)
      if (!t || !matchFilter(t, f)) continue
      all += views
      if (hours == null) continue
      known += views
      const g = t.group ?? 'other'
      v.set(g, (v.get(g) ?? 0) + views)
      h.set(g, (h.get(g) ?? 0) + hours)
      ;(n.get(g) ?? n.set(g, new Set()).get(g)!).add(id)
    }
  }
  const tv = [...v.values()].reduce((a, b) => a + b, 0) || 1
  const th = [...h.values()].reduce((a, b) => a + b, 0) || 1
  const rows = [...v.keys()].map(g => ({ g, v: (v.get(g)! / tv) * 100, h: (h.get(g)! / th) * 100, n: n.get(g)!.size }))
    .sort((a, b) => b.h - a.h || byGroupOrder(a.g, b.g))
  return { rows, coverage: all ? (known / all) * 100 : 0 }
}

/** 新片從第一次出現的那週起算第 1–8 週，跟第 1 週比的倍數（中位數）；依上架方式分線 */
function trajectories(st: Strength, titles: Map<string, Title>, f: ReleaseFilter) {
  type Run = { v: number[]; h: (number | null)[]; start: number }
  const series = new Map<string, Run>()
  st.weeks.forEach((w, i) => {
    for (const [id, views, hours] of w.tv) {
      let s = series.get(id)
      if (!s) { s = { v: Array(WEEKS).fill(NaN), h: Array(WEEKS).fill(null), start: i }; series.set(id, s) }
      const k = i - s.start
      if (k < WEEKS) { s.v[k] = views; s.h[k] = hours }
    }
  })
  const by = new Map<string, { v: number[][]; h: number[][] }>()
  for (const [id, s] of series) {
    const t = titles.get(id)
    if (!t || !t.first_seen || t.first_seen < st.from || !matchFilter(t, f)) continue
    const kind = releaseKind(t)
    if (!['週播', '一次上完', '分批'].includes(kind) || !(s.v[0] > 0) || s.h[0] == null) continue
    const b = by.get(kind) ?? by.set(kind, { v: Array.from({ length: WEEKS }, () => []), h: Array.from({ length: WEEKS }, () => []) }).get(kind)!
    for (let k = 0; k < WEEKS; k++) {
      if (!(s.v[k] > 0)) break                       // 掉出日榜整週就停（不知道榜外多少）
      b.v[k].push(s.v[k] / s.v[0])
      const hk = s.h[k]
      if (hk != null) b.h[k].push(hk / s.h[0]!)
    }
  }
  const med = (xs: number[]) => { if (xs.length < MIN_TITLES) return null; const a = [...xs].sort((x, y) => x - y); return a[Math.floor(a.length / 2)] }
  return [...by.entries()].map(([kind, b]) => ({ kind, n: b.v[0].length, v: b.v.map(med), h: b.h.map(med) }))
    .filter(x => x.n >= MIN_TITLES).sort((a, b) => b.n - a.n)
}

export function ViewTimePart({ part }: { part: 'share' | 'run' }) {
  const [cat] = useCat()
  const [yearRaw, setYear] = useQueryParam('year', '')
  const year = /^\d{4}$/.test(yearRaw) ? yearRaw : ''   // 「哪類撐得久」的逐年比較（all）在這裡當成全部年份
  const [filter, filterControls] = useReleaseFilter(cat)
  const { data, error } = useData('strength', 'titles')
  const byId = useMemo(() => (data ? new Map(data.titles.map(t => [t.id, t])) : null), [data])
  const sh = useMemo(() => data && byId && shares(data.strength, byId, cat, year, filter), [data, byId, cat, year, filter.orig, filter.excl, filter.rel])
  const tr = useMemo(() => data && byId && cat === 'tv' ? trajectories(data.strength, byId, filter) : [], [data, byId, cat, filter.orig, filter.excl, filter.rel])
  if (!data || !sh) return <Status error={error} />
  const years = [...new Set(data.strength.weeks.map(w => w.week.slice(0, 4)))].sort().reverse()
  const label = (g: string) => groupLabel(g, cat)
  const maxShare = Math.max(1, ...sh.rows.flatMap(r => [r.v, r.h]))
  const scope = `${year ? `${year} 年` : `${data.strength.from.slice(0, 4)} 年起`}${filterLabel(filter) ? `・${filterLabel(filter)}` : ''}`
  const x = Array.from({ length: WEEKS }, (_, k) => `第 ${k + 1} 週`)
  const COLORS: Record<string, string> = { 週播: 'var(--accent)', 一次上完: 'var(--ink2)', 分批: 'var(--muted)' }
  const lines = tr.flatMap(t => [
    { key: `${t.kind}-h`, label: `${t.kind}・時數`, color: COLORS[t.kind], values: t.h },
    { key: `${t.kind}-v`, label: `${t.kind}・次數`, color: 'var(--rule-strong)', values: t.v },
  ])
  const top = Math.max(2, ...lines.flatMap(l => l.values.filter((v): v is number => v != null)))
  return (
    <>
      <div className="controls filter-row">
        {part === 'share' && <Select label="年份" value={year} onChange={setYear} options={[{ value: '', label: `${data.strength.from.slice(0, 4)} 年起` }, ...years.map(y => ({ value: y, label: y }))]} />}
        {filterControls}
      </div>
      <p className="muted small">{`官方排名比的是「看完幾次」，長劇要看完全部才算一次、週播劇播越多集分母越大。換成觀看時數，看觀眾的時間實際花在哪裡。${part === 'share' ? `${scope}。` : ''}`}</p>
      {part === 'share' && <>
          <div className="chart-head">
            <h2>各產地類型佔前十的比例：觀看次數 vs 觀看時數</h2>
            <DownloadCsv name={`觀看時間份量-${cat}-${year || 'all'}`} header={['產地類型', '觀看次數佔比%', '觀看時數佔比%', '作品數']}
              rows={sh.rows.map(r => [label(r.g), r.v.toFixed(1), r.h.toFixed(1), r.n])} />
          </div>
          <Limit n={10} items={sh.rows}>{rows => (
            <div className="scroll-x"><table>
              <thead><tr><th>產地類型</th><th>觀看次數佔比</th><th>觀看時數佔比</th><th>時數 ÷ 次數</th><th>作品數</th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.g}>
                    <td className="name">{label(r.g)}</td>
                    <td><LengthBar value={Number(r.v.toFixed(1))} max={maxShare} color="var(--rule-strong)" unit="%" /></td>
                    <td><LengthBar value={Number(r.h.toFixed(1))} max={maxShare} color={groupColor(r.g)} unit="%" /></td>
                    <td className={r.h >= r.v ? 'ratio-up' : 'ratio-down'}>×{(r.h / Math.max(r.v, 0.01)).toFixed(2)}</td>
                    <td className="muted">{r.n} 部</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}</Limit>
          <p className="muted small">只算片長查得到的作品（佔這段期間觀看次數的 {sh.coverage.toFixed(0)}%），兩欄是同一批作品。{cat === 'film' ? '電影片長固定，次數和時數的差別只來自片長長短。' : ''}{STRENGTH_NOTE}{FILTER_NOTE}</p>
      </>}
      {part === 'run' && (tr.length === 0 ? <p className="muted">這組篩選的新片不夠（每種上架方式至少 {MIN_TITLES} 部）。</p> : <>
          <div className="chart-head">
            <h2>新片開播後每週是第 1 週的幾倍（中位數）</h2>
            <DownloadCsv name="觀看時間份量-開播後走勢" header={['開播後', ...lines.map(l => l.label)]}
              rows={x.map((w, k) => [w, ...lines.map(l => (l.values[k] == null ? '' : l.values[k]!.toFixed(2)))])} />
          </div>
          <LineChart label="新片開播後每週觀看次數與時數的倍數" x={x} min={0} max={Math.ceil(top)} ticks={Array.from({ length: Math.ceil(top) + 1 }, (_, k) => k)}
            fmt={v => `×${v}`} lines={lines} height={200} />
          <p className="muted small">
            {tr.map(t => `${t.kind} ${t.n} 部`).join('、')}（{data.strength.from} 後第一次上榜的新片）。灰線是觀看次數、彩色線是觀看時數；
            週播劇每週多幾集，片長分母變大，所以次數往下、時數往上。整週掉出日榜就不再算（不知道榜外多少），後面幾週只剩撐得住的作品。
          </p>
        </>)}
    </>
  )
}
