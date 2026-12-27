// 上架與續航（2026-12-26 使用者：多餘的頁太多）：哪類撐得久、上架時機與原創（Release.tsx）、觀看時間份量（ViewTime.tsx）併成一頁的分頁籤，舊網址由 App.tsx 轉過來
// 這個檔是頁面本身，加上「哪類撐得久」；逐年表收進年份選單的「逐年比較」（?year=all，舊的 ?tab=trend 也會打開它）
// 哪類撐得久：每部作品當年平均在榜幾天（2026-12-01 角色測試後改白話：原本只給「名額占比 ÷ 作品數占比」的供需比，讀者看不懂）
// 平均天數＝該組當年的名額數（一部作品在榜一天算一天）÷ 當年上過榜的作品數；跨年的作品在兩年各算一次。
// 只算 2023 年起（2026-12-01 使用者決定：之前日榜計算方式不同，混在一起會偏）。
// 可篩原創／授權、獨家、上架方式（影集：週播／一次上完／分批／舊片；電影：先上院線／直上串流／舊片），避免不同發行條件的作品混在一起比（同日使用者要求）。
// 在瀏覽器從日榜＋作品資料算（篩選要能任意組合，trends.json 的單一面向彙總做不到）。
import { useMemo } from 'react'
import { useData } from '../data/load'
import type { Cat, Daily, Title } from '../data/types'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { CatToggle, PageHead, Select, Status, Tabs, useCat, Limit } from '../components/ui'
import { DownloadCsv } from '../components/charts'
import { LengthBar } from '../components/ShareBar'
import { useQueryParam } from '../router'
import { COMPARE_FROM, FILTER_NOTE, filterLabel, matchFilter } from '../data/filters'
import type { ReleaseFilter } from '../data/filters'
import { useReleaseFilter } from '../components/ReleaseFilters'
import { ReleasePart } from './Release'
import { ViewTimePart } from './ViewTime'

type Dim = 'group' | 'genres' | 'themes' | 'form'
const DIMS: Record<Dim, string> = { group: '產地類型', genres: '細類型', themes: '主題', form: '形式' }
const MIN_TITLES = 5
const FROM_YEAR = COMPARE_FROM.slice(0, 4)

interface Agg { slots: number[]; titles: Set<string>[] }

function compute(daily: Daily, titles: Title[], cat: Cat, dim: Dim, f: ReleaseFilter) {
  const byId = new Map(titles.map(t => [t.id, t]))
  const years: string[] = []
  const all: Agg = { slots: [], titles: [] }
  const per = new Map<string, Agg>()
  const days: number[] = []
  daily.dates.forEach((d, i) => {
    if (daily.status[i] === 'missing' || d.slice(0, 4) < FROM_YEAR) return
    const y = d.slice(0, 4)
    let yi = years.indexOf(y)
    if (yi < 0) { years.push(y); yi = years.length - 1; all.slots[yi] = 0; all.titles[yi] = new Set(); days[yi] = 0 }
    days[yi] += 1
    for (const id of daily[cat][i] ?? []) {
      const t = id ? byId.get(id) : undefined
      if (!t) continue
      if (!matchFilter(t, f)) continue
      all.slots[yi] += 1; all.titles[yi].add(t.id)
      const ks = dim === 'group' ? [t.group ?? 'other'] : ((t[dim] as string[] | null | undefined) ?? [])
      for (const k of ks) {
        let a = per.get(k)
        if (!a) { a = { slots: [], titles: [] }; per.set(k, a) }
        a.slots[yi] = (a.slots[yi] ?? 0) + 1
        ;(a.titles[yi] ??= new Set()).add(t.id)
      }
    }
  })
  return { years, all, per, days }
}

export default function ReleaseAndRun() {
  const [cat] = useCat()
  return (
    <>
      <PageHead title="上架與續航" note={`什麼時候上架容易突圍、哪類作品撐得久、觀眾的時間花在哪裡。只算 ${FROM_YEAR} 年起（之前日榜計算方式不同），不代表因果。`}>
        <CatToggle />
      </PageHead>
      <Tabs tabs={[
        { key: 'year', label: '哪類撐得久', content: <SupplyPart /> },
        { key: 'month', label: '上架月份', content: <ReleasePart part="month" /> },
        { key: 'orig', label: '原創與授權', content: <ReleasePart part="orig" /> },
        { key: 'share', label: '觀看次數與時數', content: <ViewTimePart part="share" /> },
        { key: 'run', label: '開播後走勢', content: cat === 'tv' && <ViewTimePart part="run" /> },
      ]} />
    </>
  )
}

function SupplyPart() {
  const [cat] = useCat()
  const [dimRaw, setDim] = useQueryParam('dim', 'group')
  const [yearRaw, setYear] = useQueryParam('year', '')
  const [tab] = useQueryParam('tab', '')
  const byYear = yearRaw === 'all' || (tab === 'trend' && !yearRaw)
  const [filter, filterControls] = useReleaseFilter(cat)
  const { data, error } = useData('daily', 'titles')
  const dim = (dimRaw in DIMS ? dimRaw : 'group') as Dim
  const r = useMemo(() => data && compute(data.daily, data.titles, cat, dim, filter), [data, cat, dim, filter.orig, filter.excl, filter.rel])
  if (!data || !r) return <Status error={error} />
  const years = r.years
  const yi = years.includes(yearRaw) ? years.indexOf(yearRaw) : years.length - 1
  const partial = r.days[yi] < 360
  const label = (k: string) => (dim === 'group' ? groupLabel(k, cat) : k)
  const avgAll = (i: number) => (r.all.titles[i]?.size ? r.all.slots[i] / r.all.titles[i].size : 0)
  const nTitles = (k: string, i: number) => r.per.get(k)?.titles[i]?.size ?? 0
  const avg = (k: string, i: number): number | null => {
    const n = nTitles(k, i)
    if (n < MIN_TITLES) return null
    return (r.per.get(k)!.slots[i] ?? 0) / n
  }
  const filterNote = filterLabel(filter)
  const keys = [...r.per.keys()].filter(k => k !== '未知').sort(dim === 'group' ? byGroupOrder : undefined)
  const now = keys.map(k => ({ k, a: avg(k, yi), prev: yi > 0 ? avg(k, yi - 1) : null, titles: nTitles(k, yi) }))
    .filter((x): x is { k: string; a: number; prev: number | null; titles: number } => x.a !== null).sort((a, b) => b.a - a.a)
  const max = Math.max(1, ...now.map(x => x.a))
  const base = avgAll(yi)
  const d1 = (n: number) => n.toFixed(1)
  const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${d1(Math.abs(n))} 天`
  return (
    <>
      <div className="controls filter-row">
        <Select label="面向" value={dim} onChange={setDim} options={Object.entries(DIMS).map(([v, l]) => ({ value: v, label: l! }))} />
        <Select label="年份" value={byYear ? 'all' : years[yi]} onChange={setYear} options={[...[...years].reverse().map(y => ({ value: y, label: y })), { value: 'all', label: '逐年比較' }]} />
        {filterControls}
      </div>
      <p className="muted small">一部作品在榜一天算一天，看每組作品當年平均在榜幾天。{byYear ? `一年少於 ${MIN_TITLES} 部的組不算。` : `${years[yi]} 年${filterNote ? filterNote + '的' : '全部'}${cat === 'tv' ? '節目' : '電影'}平均 ${d1(base)} 天${partial ? '（今年還沒過完，天數會再增加）' : ''}。一年少於 ${MIN_TITLES} 部的組不算。`}</p>
      {!byYear && <>
      <div className="chart-head">
        <h2>{years[yi]} 年各{DIMS[dim]}每部平均在榜幾天</h2>
        <DownloadCsv name={`哪類撐得久-${cat}-${DIMS[dim]}-${years[yi]}`} header={[DIMS[dim]!, '每部平均在榜天數', '比全部平均', '作品數', '供需比']}
          rows={now.map(x => [label(x.k), d1(x.a), d1(x.a - base), x.titles, (x.a / base).toFixed(2)])} />
      </div>
      <Limit n={12} items={now}>{rows => (
      <div className="scroll-x">
        <table>
          <thead><tr><th>{DIMS[dim]}</th><th>每部平均在榜</th><th>比全部平均（{d1(base)} 天）</th>{yi > 0 && <th>比 {years[yi - 1]} 年</th>}<th>作品數</th></tr></thead>
          <tbody>
            {rows.map(x => (
              <tr key={x.k}>
                <td className="name">{label(x.k)}</td>
                <td><LengthBar value={Number(d1(x.a))} max={max} color={dim === 'group' ? groupColor(x.k) : x.a >= base ? 'var(--accent)' : 'var(--muted)'} unit="天" /></td>
                <td className={x.a >= base ? 'ratio-up' : 'ratio-down'}>{signed(x.a - base)}</td>
                {yi > 0 && <td className="muted">{x.prev == null ? '—' : signed(x.a - x.prev)}</td>}
                <td className="muted">{x.titles} 部</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}</Limit>
      <p className="muted small">{FILTER_NOTE}跨年在榜的作品，兩年各算一次。「比前一年」{partial ? '今年還沒過完，天數偏少，' : ''}看方向就好。</p>
      </>}
      {byYear && <>
      <div className="chart-head">
        <h2>逐年每部平均在榜天數</h2>
        <DownloadCsv name={`哪類撐得久-${cat}-${DIMS[dim]}-逐年`} header={[DIMS[dim]!, ...years]} rows={keys.map(k => [label(k), ...years.map((_, i) => { const a = avg(k, i); return a == null ? '' : d1(a) })])} />
      </div>
      <Limit n={12} items={keys.filter(k => years.some((_, i) => avg(k, i) !== null))}>{rows => (
      <div className="scroll-x">
        <table>
          <thead><tr><th>{DIMS[dim]}</th>{years.map(y => <th key={y}>{y}</th>)}</tr></thead>
          <tbody>
            {rows.map(k => (
              <tr key={k}>
                <td className="name">{label(k)}</td>
                {years.map((y, i) => { const a = avg(k, i); return <td key={y} className={a == null ? '' : a >= avgAll(i) ? 'ratio-up' : 'muted'}>{a == null ? '' : `${d1(a)} 天`}</td> })}
              </tr>
            ))}
            <tr className="muted"><td>全部平均</td>{years.map((y, i) => <td key={y}>{d1(avgAll(i))} 天</td>)}</tr>
          </tbody>
        </table>
      </div>
      )}</Limit>
      <p className="muted small">紅字＝比當年全部平均久。一部作品可以有多個細類型或主題，所以同一部會算進好幾組。</p>
      </>}
    </>
  )
}
