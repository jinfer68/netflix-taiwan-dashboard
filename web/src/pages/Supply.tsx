// 題材供需：某類作品「占了多少名額」÷「占了多少作品數」。大於 1＝每部作品平均撐得比別人久（觀眾需求高於供給），小於 1＝作品多但留不住
// 資料：trends.json 每年各面向的名額（slots）與作品數（titles）；一年少於 5 部的組不算
import { useData } from '../data/load'
import type { TrendDim } from '../data/types'
import { originName } from '../data/select'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { CatToggle, PageHead, Select, Status, Tabs, useCat, Limit } from '../components/ui'
import { DownloadCsv } from '../components/charts'
import { LengthBar } from '../components/ShareBar'
import { useQueryParam } from '../router'

const DIMS: Partial<Record<TrendDim, string>> = { genres: '細類型', themes: '主題', group: '產地類型', form: '形式', original: '原創' }
const MIN_TITLES = 5

export default function Supply() {
  const [cat] = useCat()
  const [dimRaw, setDim] = useQueryParam('dim', 'genres')
  const { data, error } = useData('trends')
  const [yearRaw, setYear] = useQueryParam('year', '')
  if (!data) return <Status error={error} />
  const dim = (dimRaw in DIMS ? dimRaw : 'genres') as TrendDim
  const lv = data.trends.year
  const block = lv[cat]
  const years = lv.keys
  const yi = years.includes(yearRaw) ? years.indexOf(yearRaw) : years.length - 1
  const label = (k: string) => (dim === 'group' ? groupLabel(k, cat) : dim === 'origin' ? originName(k) : k)
  const ratio = (k: string, i: number): number | null => {
    const s = block.dims[dim][k]
    if (!s || s.titles[i] < MIN_TITLES || !block.slots[i] || !block.titles[i]) return null
    return (s.slots[i] / block.slots[i]) / (s.titles[i] / block.titles[i])
  }
  const keys = Object.keys(block.dims[dim]).filter(k => k !== '未知').sort(dim === 'group' ? byGroupOrder : undefined)   // 沒有 TMDB 類型的作品不比
  const now = keys.map(k => ({ k, r: ratio(k, yi), titles: block.dims[dim][k].titles[yi] }))
    .filter((x): x is { k: string; r: number; titles: number } => x.r !== null).sort((a, b) => b.r - a.r)
  const max = Math.max(1, ...now.map(x => x.r))
  const fmt = (r: number | null) => (r == null ? '' : r.toFixed(2))
  return (
    <>
      <PageHead title="哪類撐得久" note={`名額占比 ÷ 作品數占比。大於 1：這類作品平均每部撐得比較久；小於 1：作品多、但留在榜上的時間短。一年少於 ${MIN_TITLES} 部的組不算。`}>
        <CatToggle />
        <Select label="面向" value={dim} onChange={setDim} options={Object.entries(DIMS).map(([v, l]) => ({ value: v, label: l! }))} />
        <Select label="年份" value={years[yi]} onChange={setYear} options={[...years].reverse().map(y => ({ value: y, label: y }))} />
      </PageHead>
      <Tabs tabs={[
        { key: 'year', label: `${years[yi]} 年`, content: <>
      <h2>{years[yi]} 年{DIMS[dim]}的供需比</h2>
      <Limit n={12} items={now}>{rows => (
      <div className="scroll-x">
        <table>
          <thead><tr><th>{DIMS[dim]}</th><th>供需比（1.00＝平均）</th><th>作品數</th></tr></thead>
          <tbody>
            {rows.map(x => (
              <tr key={x.k}>
                <td className="name">{label(x.k)}</td>
                <td><span className={x.r >= 1 ? 'ratio-up' : 'ratio-down'}>
                  <LengthBar value={Number(x.r.toFixed(2))} max={max} color={dim === 'group' ? groupColor(x.k) : x.r >= 1 ? 'var(--accent)' : 'var(--muted)'} unit="" />
                </span></td>
                <td className="muted">{x.titles} 部</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}</Limit>
        </> },
        { key: 'trend', label: '逐年', content: <>
      <div className="chart-head">
        <h2>逐年供需比</h2>
        <DownloadCsv name={`題材供需-${cat}-${DIMS[dim]}`} header={[DIMS[dim]!, ...years]} rows={keys.map(k => [label(k), ...years.map((_, i) => fmt(ratio(k, i)))])} />
      </div>
      <Limit n={12} items={keys.filter(k => years.some((_, i) => ratio(k, i) !== null))}>{rows => (
      <div className="scroll-x">
        <table>
          <thead><tr><th>{DIMS[dim]}</th>{years.map(y => <th key={y}>{y}</th>)}</tr></thead>
          <tbody>
            {rows.map(k => (
              <tr key={k}>
                <td className="name">{label(k)}</td>
                {years.map((y, i) => { const r = ratio(k, i); return <td key={y} className={r == null ? '' : r >= 1 ? 'ratio-up' : 'muted'}>{fmt(r)}</td> })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}</Limit>
      <p className="muted small">一部作品可以有多個細類型或主題，所以同一部會算進好幾組。缺資料多的年份（2021、2023）作品數偏少，看比例就好。這頁只放數字，不代表因果。</p>
        </> },
      ]} />
    </>
  )
}
