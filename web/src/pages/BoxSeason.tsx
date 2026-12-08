// 院線票房・檔期（2026-12-07）：什麼時候上片最好。全年節奏（逐週大盤，選年份疊線）→ 各月強弱與競爭（平常年平均）→ 歷來最強的週
// 資料：boxoffice_weekly.json 的 series（每個有資料的週）
import { useMemo } from 'react'
import { useData } from '../data/load'
import { PageHead, Status, Tabs, Limit } from '../components/ui'
import { DownloadCsv, LineChart, linesToRows } from '../components/charts'
import { useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import './box.css'

// 「平常年」：資料完整、沒有疫情停映的年份；各月強弱用這幾年平均
const NORMAL = ['2018', '2019', '2023', '2024', '2025']
// 農曆春節（初一）：春節檔每年移動，圖上標出來對照
const LUNAR_NEW_YEAR: Record<string, string> = {
  '2018': '02-16', '2019': '02-05', '2020': '01-25', '2021': '02-12', '2022': '02-01',
  '2023': '01-22', '2024': '02-10', '2025': '01-29', '2026': '02-17',
}
const DAY = 86400000
const doy = (d: string) => Math.floor((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${d.slice(0, 4)}-01-01T00:00:00Z`)) / DAY)
const slot = (ws: string) => Math.min(51, Math.floor(doy(ws) / 7))   // 週一落在一年中的第幾個 7 天（0–51）
const slotLabel = (i: number) => new Date(Date.UTC(2025, 0, 1) + i * 7 * DAY).toISOString().slice(5, 10).replace('-', '/')
const pctText = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(Math.round(r * 100))}%`

export default function BoxSeason() {
  const { data, error } = useData('boxoffice_weekly')
  const [yearsRaw, setYears] = useQueryParam('years', '')
  const view = useMemo(() => {
    if (!data) return null
    const box = data.boxoffice_weekly
    const s = box.series
    const years = [...new Set(s.week.map(w => w.slice(0, 4)))].filter(y => y >= '2018')
    const byYear = (y: string) => {
      const v: (number | null)[] = Array(52).fill(null)
      s.week.forEach((w, i) => { if (w.slice(0, 4) === y) v[slot(w)] = s.total[i] / 1e8 })
      return v
    }
    // 各月：平常年的每週平均票房、每週平均新片數、上映片數
    const months = Array.from({ length: 12 }, (_, m) => {
      const idx = s.week.map((w, i) => [w, i] as const).filter(([w]) => NORMAL.includes(w.slice(0, 4)) && Number(w.slice(5, 7)) === m + 1).map(([, i]) => i)
      const avg = (f: number[]) => (idx.length ? idx.reduce((a, i) => a + f[i], 0) / idx.length : 0)
      return { m: m + 1, weeks: idx.length, total: avg(s.total), news: avg(s.new), films: avg(s.films) }
    })
    const yearAvg = months.reduce((a, r) => a + r.total * r.weeks, 0) / Math.max(1, months.reduce((a, r) => a + r.weeks, 0))
    const best = s.week.map((w, i) => ({ w, total: s.total[i], top1: s.top1[i], news: s.new[i] })).sort((a, b) => b.total - a.total)
    return { box, years, byYear, months, yearAvg, best }
  }, [data])
  if (!data || !view) return <Status error={error} />
  const { box, years, byYear, months, yearAvg, best } = view
  const last = years[years.length - 1]
  const chosen = (yearsRaw ? yearsRaw.split(',') : [last, String(Number(last) - 1), '2019']).filter(y => years.includes(y))
  const toggle = (y: string) => setYears((chosen.includes(y) ? chosen.filter(x => x !== y) : [...chosen, y]).sort().reverse().join(','))
  const lines = chosen.map(y => ({ key: y, label: y, values: byYear(y) }))
  const top = Math.max(0.5, ...lines.flatMap(l => l.values.filter((v): v is number => v != null)))
  const yMax = Math.ceil(top * 2) / 2
  const x = Array.from({ length: 52 }, (_, i) => slotLabel(i))
  const maxM = Math.max(...months.map(r => r.total))
  const strongest = [...months].sort((a, b) => b.total - a.total)
  const busiest = [...months].sort((a, b) => b.news - a.news)[0]
  return (
    <>
      <PageHead title="檔期" note={<>什麼時候上片最好、哪幾週競爭最激烈。資料到 {box.through.week_end}。</>} />
      <div className="kpis">
        <div><span>平常年最強的月</span><b>{strongest[0].m} 月、{strongest[1].m} 月</b><small className="muted">每週大盤比全年平均高 {pctText(strongest[0].total / yearAvg - 1)}、{pctText(strongest[1].total / yearAvg - 1)}</small></div>
        <div><span>最淡的月</span><b>{strongest[11].m} 月</b><small className="muted">比全年平均 {pctText(strongest[11].total / yearAvg - 1)}</small></div>
        <div><span>新片最擠的月</span><b>{busiest.m} 月</b><small className="muted">平均每週 {busiest.news.toFixed(1)} 部新片</small></div>
        <div><span>平常年每週大盤</span><b>NT$ {money(Math.round(yearAvg))}</b><small className="muted">{NORMAL.join('、')} 平均</small></div>
      </div>
      <Tabs tabs={[
        { key: 'year', label: '全年節奏', content: <>
          <div className="chart-head">
            <h2>每週大盤（億）</h2>
            <DownloadCsv name="院線檔期-逐週" header={['週（約略日期）', ...lines.map(l => l.label)]} rows={linesToRows(x, lines, 3)} />
          </div>
          <div className="chips" role="group" aria-label="年份">
            <span className="muted small">選年份疊在一起比</span>
            {years.map(y => <button key={y} className={chosen.includes(y) ? 'on' : ''} onClick={() => toggle(y)}>{y}</button>)}
          </div>
          {lines.length > 0 && <LineChart label="各年每週大盤" x={x} min={0} max={yMax} ticks={[0, yMax / 2, yMax]} fmt={v => `${v}`} lines={lines} height={240} />}
          <p className="muted small">
            橫軸是一年中的第幾週（標的是約略日期，各年週一的日期差幾天）。春節（初一）每年不同：{chosen.filter(y => LUNAR_NEW_YEAR[y]).map(y => `${y} 年 ${LUNAR_NEW_YEAR[y].replace('-', '/')}`).join('、')}。
            缺的週（疫情停映、公告缺檔）斷線。
          </p>
        </> },
        { key: 'month', label: '各月強弱', content: <>
          <div className="chart-head">
            <h2>各月每週平均（平常年 {NORMAL.join('、')}）</h2>
            <DownloadCsv name="院線檔期-各月" header={['月份', '每週平均票房', '比全年平均', '每週新片數', '每週上映片數']}
              rows={months.map(r => [r.m, Math.round(r.total), Number((r.total / yearAvg - 1).toFixed(3)), Number(r.news.toFixed(1)), Number(r.films.toFixed(1))])} />
          </div>
          <div className="scroll-x">
            <table className="box market-table">
              <thead><tr><th>月份</th><th>每週平均票房</th><th className="num">比全年平均</th><th className="num">每週新片</th><th className="num">每週上映片數</th><th className="num">每部上映片分到</th></tr></thead>
              <tbody>
                {months.map(r => (
                  <tr key={r.m}>
                    <td>{r.m} 月</td>
                    <td className="bar-cell"><i style={{ width: `${(r.total / maxM) * 100}%` }} /><span>{money(Math.round(r.total))}</span></td>
                    <td className={`num ${r.total >= yearAvg ? 'up' : ''}`}>{pctText(r.total / yearAvg - 1)}</td>
                    <td className="num">{r.news.toFixed(1)} 部</td>
                    <td className="num">{Math.round(r.films)} 部</td>
                    <td className="num">{r.films ? money(Math.round(r.total / r.films)) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small table-note">週依週一的日期歸月。「每部上映片分到」是粗略的競爭指標：每週大盤 ÷ 上映片數，數字越小代表同期片越多、分到越少。
            疫情年（2020–2022）停映與座位限制，2017 只有 10 月起、今年還沒過完，都不算進平均。</p>
        </> },
        { key: 'best', label: '最強的週', content: <>
          <h2>歷來大盤最高的週</h2>
          <Limit n={15} items={best}>{rows => (
            <div className="scroll-x">
              <table className="box">
                <thead><tr><th>名次</th><th>週</th><th className="num">大盤</th><th>當週冠軍</th><th className="num">新片</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.w}><td>{i + 1}</td><td>{r.w} 起</td><td className="num">{money(r.total)}</td><td className="name">{r.top1}</td><td className="num">{r.news} 部</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}</Limit>
        </> },
      ]} />
      <p className="source small">資料來源：{box.source}。</p>
    </>
  )
}
