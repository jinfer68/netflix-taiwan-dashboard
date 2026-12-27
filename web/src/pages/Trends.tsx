// 產地與類型（2026-12-26 使用者：多餘的頁太多）：產地趨勢、類型分布（Genres.tsx）、台劇出海（Overseas.tsx）併成一頁的分頁籤，舊網址由 App.tsx 轉過來
// 這個檔是頁面本身，加上「走勢」（名額佔比折線＋數字表）與「季節」（1–12 月平均）：只算 2023 年起、可篩原創／獨家／上架方式，在瀏覽器從日榜重算
// 各年前 10 與歷年排行選年份是同一份，拿掉、改放連結
import { useMemo } from 'react'
import { useData } from '../data/load'
import { FILTER_NOTE, filterLabel, trendLevel } from '../data/filters'
import { useReleaseFilter } from '../components/ReleaseFilters'
import { TREND_DIMS } from '../data/types'
import type { TrendDim } from '../data/types'
import { originName, pct } from '../data/select'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { CatToggle, PageHead, Select, Status, Tabs, useCat } from '../components/ui'
import { DownloadCsv, LineChart, linesToRows, pctFmt } from '../components/charts'
import { seasonality, shareSeries } from '../data/calc'
import { href, useQueryParam } from '../router'
import { ShareBar } from '../components/ShareBar'
import { GenresPart } from './Genres'
import { OverseasPart } from './Overseas'

const DIM_LABEL: Record<TrendDim, string> = {
  group: '產地類型', origin: '產地', form: '形式', genres: '細類型', themes: '主題', original: '原創', age: '上架時距',
}
const MULTI: TrendDim[] = ['genres', 'themes']

export default function OriginsAndGenres() {
  return (
    <>
      <PageHead title="產地與類型" note="各產地、各類型這幾年占多少名額、撐得多久，以及台灣作品在國外的成績。">
        <CatToggle />
      </PageHead>
      <Tabs tabs={[
        { key: 'line', label: '名額走勢', content: <TrendPart part="line" /> },
        { key: 'season', label: '季節', content: <TrendPart part="season" /> },
        { key: 'genre', label: '類型×產地', content: <GenresPart part="genre" /> },
        { key: 'life', label: '類型生命曲線', content: <GenresPart part="life" /> },
        { key: 'overseas', label: '台劇出海', content: <OverseasPart /> },
      ]} />
    </>
  )
}

function TrendPart({ part }: { part: 'line' | 'season' }) {
  const [cat] = useCat()
  const [dim, setDim] = useQueryParam('dim', 'group')
  const [level, setLevel] = useQueryParam('level', 'year')
  const [topN, setTopN] = useQueryParam('top', '8')
  const [filter, filterControls] = useReleaseFilter(cat)
  const { data, error } = useData('daily', 'titles')
  const d = (TREND_DIMS as string[]).includes(dim) ? (dim as TrendDim) : 'group'
  const lvl = level === 'month' || level === 'quarter' ? level : 'year'
  const dims: TrendDim[] = d === 'group' ? ['group'] : ['group', d]
  const fkey = `${filter.orig}|${filter.excl}|${filter.rel}`
  const lv = useMemo(() => data && trendLevel(data.daily, data.titles, cat, lvl, dims, filter), [data, cat, lvl, d, fkey])  // eslint-disable-line react-hooks/exhaustive-deps
  const monthLv = useMemo(() => data && (lvl === 'month' ? lv : trendLevel(data.daily, data.titles, cat, 'month', dims, filter)), [data, cat, lvl, d, fkey, lv])  // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !lv || !monthLv) return <Status error={error} />
  const unitWord = lvl === 'month' ? '每月' : lvl === 'quarter' ? '每季' : '每年'
  const keyLabel = (k: string) => (lvl === 'quarter' ? `${k.slice(0, 4)} 第 ${k.slice(5)} 季` : lvl === 'year' ? `${k} 年` : k)
  // 去年同期在 keys 裡的位置：年往前 1 格；季、月找同季同月的前一年
  const prevYearIdx = (i: number) => {
    const k = lv.keys[i]
    return lv.keys.indexOf(lvl === 'year' ? String(Number(k) - 1) : `${Number(k.slice(0, 4)) - 1}${k.slice(4)}`)
  }
  const block = lv[cat]
  const values = Object.entries(block.dims[d])
    .map(([k, s]) => ({ k, s, total: s.slots.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, Number(topN) || 8)
    .sort((a, b) => (d === 'group' ? byGroupOrder(a.k, b.k) : 0))  // 產地類型照固定順序
  const label = (k: string) => (d === 'group' ? groupLabel(k, cat) : d === 'origin' ? originName(k) : k)
  const color = (k: string) => (d === 'group' ? groupColor(k) : undefined)
  const lines = values.map(v => ({ key: v.k, label: label(v.k), color: color(v.k), values: shareSeries(lv, cat, v.s) }))
  const top = Math.max(0.1, ...lines.flatMap(l => l.values.filter((x): x is number => x != null)))
  const yMax = Math.min(1, Math.ceil(top * 10) / 10)
  const yTicks = [0, yMax / 2, yMax]
  const months = Array.from({ length: 12 }, (_, i) => `${i + 1} 月`)
  const mBlock = monthLv[cat].dims[d]
  const seasonLines = values.filter(v => mBlock[v.k])
    .map(v => ({ key: v.k, label: label(v.k), color: color(v.k), values: seasonality(monthLv, cat, mBlock[v.k]) }))
  // 每張最多 8 條線，讓前 12／20 名完整顯示且不在同張圖重複用色。
  const lineGroups = Array.from({ length: Math.ceil(lines.length / 8) }, (_, i) => lines.slice(i * 8, (i + 1) * 8))
  const seasonGroups = Array.from({ length: Math.ceil(seasonLines.length / 8) }, (_, i) => seasonLines.slice(i * 8, (i + 1) * 8))
  const sTop = Math.max(0.1, ...seasonLines.flatMap(l => l.values.filter((x): x is number => x != null)))
  const sMax = Math.min(1, Math.ceil(sTop * 10) / 10)
  const last = lv.keys.length - 1
  const latest: Record<string, number> = {}
  Object.entries(block.dims.group).forEach(([g, sr]) => { if (sr.slots[last]) latest[g] = sr.slots[last] })
  const pl = prevYearIdx(last)
  const prevLatest: Record<string, number> | null = pl < 0 ? null : {}
  if (prevLatest) Object.entries(block.dims.group).forEach(([g, sr]) => { if (sr.slots[pl]) prevLatest[g] = sr.slots[pl] })
  const partial = lvl !== 'month' && lv.days[last] < (lvl === 'year' ? 360 : 89)
  return (
    <>
      <div className="controls filter-row">
        {filterControls}
        <Select label="面向" value={d} onChange={setDim} options={TREND_DIMS.map(x => ({ value: x, label: DIM_LABEL[x] }))} />
        {part === 'line' && <Select label="單位" value={level} onChange={setLevel} options={[{ value: 'year', label: '年' }, { value: 'quarter', label: '季' }, { value: 'month', label: '月' }]} />}
        <Select label="顯示" value={topN} onChange={setTopN} options={['5', '8', '12', '20'].map(n => ({ value: n, label: `前 ${n} 名` }))} />
      </div>
      {part === 'line' && <>
      <ShareBar title={`${keyLabel(lv.keys[last])}${partial ? '（到目前）' : ''}各產地類型占幾成名額（${block.slots[last]} 個名額）`}
        counts={latest} cat={cat} unit="個名額" prev={prevLatest} prevLabel={pl >= 0 ? `去年同期（${keyLabel(lv.keys[pl])}）` : ''} />
      <div className="chart-head">
        <h2>名額佔比（{unitWord}，前 {lines.length} 名）</h2>
        <DownloadCsv name={`趨勢-${cat}-${DIM_LABEL[d]}-${unitWord}`} header={[lvl === 'month' ? '月份' : lvl === 'quarter' ? '季' : '年份', ...lines.map(l => l.label)]}
          rows={linesToRows(lv.keys, lines)} />
      </div>
      {lineGroups.map((group, i) => <div key={group[0].key}>
        {lineGroups.length > 1 && <p className="muted small">第 {i + 1} 組（{group.map(l => l.label).join('、')}）</p>}
        <LineChart label={`${DIM_LABEL[d]}名額佔比，第 ${i + 1} 組`} x={lv.keys} min={0} max={yMax} ticks={yTicks} fmt={pctFmt} lines={group} />
      </div>)}
      <div className="scroll-x">
        <table className="trend">
          <thead>
            <tr><th>{DIM_LABEL[d]}</th>{pl >= 0 && <th>{lv.keys[last]} 比 {lv.keys[pl]}</th>}{lv.keys.map(k => <th key={k}>{k}</th>)}</tr>
          </thead>
          <tbody>
            {values.map(v => (
              <tr key={v.k}>
                <td className="name">{label(v.k)}</td>
                {pl >= 0 && (() => {
                  const sh = (j: number) => (block.slots[j] ? v.s.slots[j] / block.slots[j] : 0)
                  const dp = Math.round((sh(last) - sh(pl)) * 100)
                  return <td className={dp > 0 ? 'ratio-up' : dp < 0 ? 'ratio-down' : 'muted'}>{dp > 0 ? '+' : dp < 0 ? '−' : '±'}{Math.abs(dp)} 點</td>
                })()}
                {lv.keys.map((k, i) => {
                  const share = block.slots[i] ? v.s.slots[i] / block.slots[i] : 0
                  return (
                    <td key={k} title={`${v.s.titles[i]} 部作品・${v.s.score[i]} 分`}>
                      <span className="bar" style={{ width: `${Math.round(share * 100)}%` }} />
                      <span className="bar-label">{pct(v.s.slots[i], block.slots[i])}</span>
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr className="muted">
              <td>有資料天數</td>{pl >= 0 && <td />}{lv.days.map((n, i) => <td key={i}>{n}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="muted small table-note">名額佔比＝該類作品佔了多少日榜位置。{MULTI.includes(d) ? '一部作品可有多個類型或主題，佔比加總會超過 100%。' : ''}只算 2023 年起（之前日榜計算方式不同）。{filterLabel(filter) ? `只看${filterLabel(filter)}的作品。${FILTER_NOTE}` : ''}{partial ? `最新一期還沒結束，跟去年同期比的是去年整${lvl === 'year' ? '年' : '季'}，季節性強的組會有偏差；` : ''}{partial && <>要比同樣日子，看<a href={href('/titles', { type: cat, period: lv.keys[last], tab: 'share' })}>歷年排行的各產地占比</a>。</>}各{lvl === 'month' ? '月' : lvl === 'quarter' ? '季' : '年'}最紅的作品看<a href={href('/titles', { type: cat, period: lv.keys[last] })}>歷年排行</a>。</p>
      </>}
      {part === 'season' && <>
      <div className="chart-head">
        <h2>季節曲線（各年同月平均）</h2>
        <DownloadCsv name={`季節曲線-${cat}-${DIM_LABEL[d]}`} header={['月份', ...seasonLines.map(l => l.label)]} rows={linesToRows(months, seasonLines)} />
      </div>
      {seasonGroups.map((group, i) => <div key={group[0].key}>
        {seasonGroups.length > 1 && <p className="muted small">第 {i + 1} 組（{group.map(l => l.label).join('、')}）</p>}
        <LineChart label={`${DIM_LABEL[d]}的季節曲線，第 ${i + 1} 組`} x={months} min={0} max={sMax} ticks={[0, sMax / 2, sMax]} fmt={pctFmt} lines={group} />
      </div>)}
      <p className="muted small">每個月份取各年同月名額佔比的平均，缺資料的月份不算；看寒暑假、年底是否有固定變化。只算 2023 年起。{filterLabel(filter) ? `只看${filterLabel(filter)}的作品。${FILTER_NOTE}` : ''}</p>
      </>}
    </>
  )
}
