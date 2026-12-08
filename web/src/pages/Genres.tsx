// 類型：細類型 × 產地交叉表、類型生命曲線；可用期間、主題、形式、產地篩選（台劇＝產地台灣的預設篩選）
// 選了期間：只算那段期間上過日榜的作品，積分也只算期間內；預設 2023 年起、可篩原創／獨家／上架方式（2026-12-01 使用者）
import { useMemo } from 'react'
import { useData } from '../data/load'
import { originName, titleName } from '../data/select'
import { CatToggle, PageHead, Select, Status, Tabs, TitleLink, useCat, Limit } from '../components/ui'
import { DownloadCsv, LineChart, linesToRows, pctFmt } from '../components/charts'
import { survivalCurve } from '../data/calc'
import { href, useQueryParam } from '../router'
import { ShareBar } from '../components/ShareBar'
import { periodStats, resolvePeriod } from '../data/period'
import { PeriodPicker, usePeriodParam } from '../components/Period'
import { SINCE } from '../data/period'
import { COMPARE_FROM, FILTER_NOTE, filterLabel, matchFilter } from '../data/filters'
import { useReleaseFilter } from '../components/ReleaseFilters'

export default function Genres() {
  const [cat] = useCat()
  const [metric, setMetric] = useQueryParam('metric', 'score')
  const [theme, setTheme] = useQueryParam('theme', '')
  const [form, setForm] = useQueryParam('form', '')
  const [origin, setOrigin] = useQueryParam('origin', '')
  const [periodRaw, setPeriod] = usePeriodParam(SINCE)
  const [filter, filterControls] = useReleaseFilter(cat)
  const { data, error } = useData('titles', 'meta', 'daily')
  const view = useMemo(() => {
    if (!data) return null
    const period = resolvePeriod(data.daily, periodRaw)
    const ps = period.unit === 'all' ? null : periodStats(data.daily, cat, period.idx)
    const sc = (t: { id: string; stats: { score: number } }) => (ps ? ps.get(t.id)?.score ?? 0 : t.stats.score)
    const pool = data.titles.filter(t => t.type === cat && t.stats.days > 0 && (!ps || ps.has(t.id)) && t.genres.length
      && matchFilter(t, filter) && (!theme || t.themes.includes(theme)) && (!form || t.form.includes(form)) && (!origin || t.origin === origin))
    const origins = new Map<string, number>()
    pool.forEach(t => origins.set(t.origin ?? '未知', (origins.get(t.origin ?? '未知') ?? 0) + sc(t)))
    const cols = [...origins.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([o]) => o)
    const cell = new Map<string, number>()
    const val = (t: typeof pool[number]) => (metric === 'titles' ? 1 : sc(t))
    pool.forEach(t => t.genres.forEach(g => {
      const o = cols.includes(t.origin ?? '未知') ? (t.origin ?? '未知') : '其他'
      cell.set(`${g}|${o}`, (cell.get(`${g}|${o}`) ?? 0) + val(t))
      cell.set(`${g}|*`, (cell.get(`${g}|*`) ?? 0) + val(t))
    }))
    const rows = data.meta.vocab.genres.filter(g => cell.get(`${g}|*`))
      .sort((a, b) => (cell.get(`${b}|*`) ?? 0) - (cell.get(`${a}|*`) ?? 0))
    const top = [...pool].sort((a, b) => sc(b) - sc(a)).slice(0, 15)
    // 生命曲線只看資料開始後才首次上榜的作品，避免把開站前就在榜的作品算成「第 1 天」
    const debut = pool.filter(t => (t.stats.first ?? '') >= COMPARE_FROM)
    const survival = rows.slice(0, 6).map(g => {
      const group = debut.filter(t => t.genres.includes(g))
      return { key: g, label: `${g}（${group.length} 部）`, values: survivalCurve(data.daily, group, 30) }
    })
    const groups: Record<string, number> = {}
    pool.forEach(t => { const g = t.group ?? 'other'; groups[g] = (groups[g] ?? 0) + val(t) })
    return { period, sc, pool, groups, cols: [...cols, '其他'], cell, rows, top, survival }
  }, [data, cat, metric, theme, form, origin, periodRaw, filter.orig, filter.excl, filter.rel])
  if (!data || !view) return <Status error={error} />
  const max = Math.max(...view.rows.flatMap(g => view.cols.map(o => view.cell.get(`${g}|${o}`) ?? 0)), 1)
  return (
    <>
      <PageHead title="類型分布" note={`${view.pool.length} 部${filterLabel(filter) ? filterLabel(filter) + '的' : ''}有 TMDB 類型的作品（${view.period.unit === 'all' ? '全期累計' : `${view.period.label}上過日榜，${view.period.from} 至 ${view.period.to}，積分只算期間內`}）。一部作品可屬多個類型。${filterLabel(filter) ? FILTER_NOTE : ''}`}>
        <CatToggle />
        <PeriodPicker daily={data.daily} value={periodRaw} onChange={setPeriod} />
        {filterControls}
        <Select label="數值" value={metric} onChange={setMetric} options={[{ value: 'score', label: '積分' }, { value: 'titles', label: '作品數' }]} />
        <Select label="主題" value={theme} onChange={setTheme}
          options={[{ value: '', label: '全部' }, ...data.meta.vocab.themes.flatMap(g => g.themes.map(t => ({ value: t, label: `${g.group}：${t}` })))]} />
        <Select label="形式" value={form} onChange={setForm} options={[{ value: '', label: '全部' }, ...data.meta.vocab.form.map(f => ({ value: f, label: f }))]} />
        <Select label="產地" value={origin} onChange={setOrigin}
          options={[{ value: '', label: '全部' }, ...data.meta.vocab.origins.map(o => ({ value: o, label: originName(o) }))]} />
      </PageHead>
      <ShareBar title={`這 ${view.pool.length} 部作品的${metric === 'titles' ? '作品數' : '積分'}，各產地類型占幾成`} counts={view.groups} cat={cat}
        unit={metric === 'titles' ? '部' : '分'} />
      <p className="muted">快速篩選：<a href={href('/genres', { type: cat, origin: 'TW', period: periodRaw === SINCE ? null : periodRaw })}>台劇</a>・<a href={href('/genres', { type: cat, origin: 'KR', period: periodRaw === SINCE ? null : periodRaw })}>韓國</a>・<a href={href('/genres', { type: cat, origin: 'JP', form: '動畫', period: periodRaw === SINCE ? null : periodRaw })}>日本動畫</a></p>
      <Tabs tabs={[
        { key: 'table', label: '類型×產地', content: <>
      <p className="muted small table-note">格內數字＝{metric === 'titles' ? '作品數（部）' : '積分（每天第 1 名 10 分、第 10 名 1 分，加總）'}；顏色越深越多。一部作品屬多個類型時每個類型都算一次，所以合計大於總數。</p>
      <Limit n={12} items={view.rows}>{rows => (
      <div className="scroll-x">
        <table className="crosstab">
          <thead><tr><th>細類型</th>{view.cols.map(o => <th key={o}>{o === '其他' ? '其他' : originName(o)}</th>)}<th>合計</th></tr></thead>
          <tbody>
            {rows.map(g => (
              <tr key={g}>
                <td className="name">{g}</td>
                {view.cols.map(o => {
                  const v = view.cell.get(`${g}|${o}`) ?? 0
                  return <td key={o} style={{ background: v ? `color-mix(in srgb, var(--accent) ${Math.round(8 + 60 * v / max)}%, transparent)` : undefined }}>{v || ''}</td>
                })}
                <td><b>{view.cell.get(`${g}|*`)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}</Limit>
        </> },
        { key: 'life', label: '生命曲線', content: <>
      <div className="chart-head">
        <h2>類型生命曲線（前 6 個類型）</h2>
        <DownloadCsv name={`類型生命曲線-${cat}`} header={['首次上榜後', ...view.survival.map(l => l.label)]}
          rows={linesToRows(Array.from({ length: 30 }, (_, k) => `第 ${k + 1} 天`), view.survival)} />
      </div>
      <LineChart label="各類型首次上榜後仍在榜的比例" x={Array.from({ length: 30 }, (_, k) => `${k + 1}`)} min={0} max={1}
        ticks={[0, 0.25, 0.5, 0.75, 1]} fmt={pctFmt} lines={view.survival} />
      <p className="muted small">各類作品首次上榜後第幾天仍在 Top 10 的比例（缺資料日不算）；曲線越平緩代表越長青。只計 2023 年起首次上榜的作品，套用上方篩選。</p>
        </> },
        { key: 'top', label: '代表作', content: <>
      <h2>代表作（累計積分前 15）</h2>
      <ol className="compact cols-3">
        {view.top.map(t => <li key={t.id}><TitleLink id={t.id} name={titleName(t)} cat={cat} /> <span className="muted">{originName(t.origin)}・{t.genres.join('、')}・{view.sc(t)} 分</span></li>)}
      </ol>
        </> },
      ]} />
    </>
  )
}
