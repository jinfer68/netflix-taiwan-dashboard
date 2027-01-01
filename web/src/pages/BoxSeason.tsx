// 院線票房・檔期（2026-12-07；12-25 併進市場大盤的兩個分頁籤）：全年節奏（逐週大盤，選年份疊線）、各月強弱（平常年平均）
// 資料：boxoffice_weekly.json 的 series（每個有資料的週）
import { Fragment, useMemo } from 'react'
import type { BoxOffice } from '../data/types'
import { DownloadCsv, LineChart, linesToRows } from '../components/charts'
import { AsTable, Columns, Readout, arrowNav, usePick } from '../components/viz'
import { href, useQueryParam } from '../router'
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

export function useSeason(box: BoxOffice | undefined) {
  const [yearsRaw, setYears] = useQueryParam('years', '')
  const view = useMemo(() => {
    if (!box) return null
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
    return { years, byYear, months, yearAvg }
  }, [box])
  if (!view) return []
  const { years, byYear, months, yearAvg } = view
  const last = years[years.length - 1]
  const chosen = (yearsRaw ? yearsRaw.split(',') : [last, String(Number(last) - 1), '2019']).filter(y => years.includes(y))
  const toggle = (y: string) => setYears((chosen.includes(y) ? chosen.filter(x => x !== y) : [...chosen, y]).sort().reverse().join(','))
  const lines = chosen.map(y => ({ key: y, label: y, values: byYear(y) }))
  const top = Math.max(0.5, ...lines.flatMap(l => l.values.filter((v): v is number => v != null)))
  const yMax = Math.ceil(top * 2) / 2
  const x = Array.from({ length: 52 }, (_, i) => slotLabel(i))
  // 選到的年份裡，哪幾個位置有不完整的週（官方少列）
  const low = new Set(Object.keys(box!.low_weeks).filter(w => chosen.includes(w.slice(0, 4))).map(slot))
  const maxM = Math.max(...months.map(r => r.total))
  const strongest = [...months].sort((a, b) => b.total - a.total)
  const busiest = [...months].sort((a, b) => b.news - a.news)[0]
  return [
        { key: 'weeks', label: '全年節奏', content: <>
          <div className="chart-head">
            <h2>每年的每一週賣多少</h2>
            <DownloadCsv name="院線檔期-逐週" header={['週（約略日期）', ...lines.map(l => l.label), '不完整（偏低）的年份']}
              rows={linesToRows(x, lines, 3).map((r, i) => [...r, Object.keys(box!.low_weeks).filter(w => chosen.includes(w.slice(0, 4)) && slot(w) === i).map(w => w.slice(0, 4)).join('、')])} />
          </div>
          <Heat box={box!} years={years} chosen={chosen} toggle={toggle} />
          {lines.length > 0 && <LineChart label="各年每週大盤" x={x} min={0} max={yMax} ticks={[0, yMax / 2, yMax]} fmt={v => `${v}`} lines={lines} height={150}
            shade={x.map((_, i) => low.has(i))} shadeLabel="有年份那週不完整、偏低（下方說明）" />}
          {lines.length === 0 && <p className="status">按左邊的年份，把那幾年的走勢疊在一起比。</p>}
          <p className="muted small">橫軸是一年中的第幾週，標的是約略日期；折線單位是億。缺的週（疫情停映、公告缺檔）畫斜線、折線斷開，不補值。</p>
        </> },
        { key: 'months', label: '各月強弱', content: <>
          <p className="lead">最強是 {strongest[0].m} 月、{strongest[1].m} 月（每週大盤比全年平均高 {pctText(strongest[0].total / yearAvg - 1)}、{pctText(strongest[1].total / yearAvg - 1)}），最淡是 {strongest[11].m} 月（{pctText(strongest[11].total / yearAvg - 1)}）；{busiest.m} 月新片最擠，平均每週 {busiest.news.toFixed(1)} 部。</p>
          <div className="chart-head">
            <h2>各月每週平均（平常年 {NORMAL.join('、')}）</h2>
            <DownloadCsv name="院線檔期-各月" header={['月份', '每週平均票房', '比全年平均', '每週新片數', '每週上映片數']}
              rows={months.map(r => [r.m, Math.round(r.total), Number((r.total / yearAvg - 1).toFixed(3)), Number(r.news.toFixed(1)), Number(r.films.toFixed(1))])} />
          </div>
          <MonthPanels months={months} yearAvg={yearAvg} />
          <AsTable label="看各月數字表"><div className="scroll-x">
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
          </div></AsTable>
          <p className="muted small table-note">週依週一的日期歸月。「每部上映片分到」是粗略的競爭指標：每週大盤 ÷ 上映片數，數字越小代表同期片越多、分到越少。
            疫情年（2020–2022）停映與座位限制，2017 只有 10 月起、今年還沒過完，都不算進平均。不完整的週仍照官方數字算進平均，所以有這些週的月份會偏低一些。</p>
        </> },
  ]
}

/** 熱度圖：一列一年、一格一週，顏色越深賣越多。點格子看那週，年份按鈕決定下方折線疊哪幾年 */
function Heat({ box, years, chosen, toggle }: { box: BoxOffice; years: string[]; chosen: string[]; toggle: (y: string) => void }) {
  const s = box.series
  const at = useMemo(() => new Map(s.week.map((w, i) => [`${w.slice(0, 4)}-${slot(w)}`, i])), [s])
  const max = Math.max(...s.total)
  const pick = usePick(`${s.week[s.week.length - 1].slice(0, 4)}-${slot(s.week[s.week.length - 1])}`)
  const i = at.get(pick.cur)
  const ws = i == null ? null : s.week[i]
  const tone = (v: number) => `color-mix(in srgb, var(--accent) ${Math.round(4 + 96 * (v / max) ** 0.85)}%, var(--paper))`
  const end = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 6 * DAY).toISOString().slice(5, 10).replace('-', '/')
  const [cy, cs] = pick.cur.split('-')
  return (
    <>
      <Readout>{ws && i != null ? <><b>{ws.slice(0, 4)}/{ws.slice(5).replace('-', '/')}–{end(ws)}　全部電影合計 {money(s.total[i])}{ws in box.low_weeks && '＊'}</b>
        <span>冠軍 {s.top1[i]}（{money(s.top1_amount[i])}）</span><span>上映 {s.films[i]} 部</span><a href={href('/boxoffice', { week: ws })}>看那週排行</a></>
        : <><b>{cy} 年 {slotLabel(Number(cs))} 那週</b><span>缺資料</span></>}</Readout>
      <div className="heat-scroll"><div className="heat" onKeyDown={e => arrowNav(e, 52)} onMouseLeave={() => pick.onHover(null)} onBlur={() => pick.onHover(null)}>
        {[...years].reverse().map(y => (
          <div className="heat-row" key={y} role="group" aria-label={`${y} 年每週`}>
            <button type="button" className={`year${chosen.includes(y) ? ' on' : ''}`} aria-pressed={chosen.includes(y)} aria-label={`折線圖${chosen.includes(y) ? '拿掉' : '加上'} ${y} 年`} onClick={() => toggle(y)}>{y}</button>
            {Array.from({ length: 52 }, (_, w) => {
              const k = `${y}-${w}`, n = at.get(k), d = n == null ? null : s.week[n]
              const future = n == null && `${y}-${slotLabel(w).replace('/', '-')}` > box.through.week_start
              if (future) return <span key={k} />
              const ny = LUNAR_NEW_YEAR[y] && slot(`${y}-${LUNAR_NEW_YEAR[y]}`) === w
              return <button key={k} type="button" data-k={k} tabIndex={k === pick.pin ? 0 : -1} aria-pressed={k === pick.pin}
                className={`heat-cell${n == null ? ' none' : ''}${d && d in box.low_weeks ? ' low' : ''}${ny ? ' ny' : ''}${k === pick.cur ? ' cur' : ''}`}
                aria-label={`${d ?? `${y} 年 ${slotLabel(w)}`} ${n == null ? '缺資料' : money(s.total[n])}`} style={n == null ? undefined : { background: tone(s.total[n]) }}
                onMouseEnter={() => pick.onHover(k)} onFocus={() => pick.onHover(k)} onClick={() => pick.onPick(k)} />
            })}
          </div>
        ))}
        <div className="heat-row heat-axis" aria-hidden><span />{Array.from({ length: 52 }, (_, w) => {
          const m = slotLabel(w).slice(0, 2)
          return <Fragment key={w}><span>{w === 0 || slotLabel(w - 1).slice(0, 2) !== m ? `${Number(m)}月` : ''}</span></Fragment>
        })}</div>
      </div></div>
      <p className="heat-key"><span>賣得少</span><span className="ramp" style={{ background: `linear-gradient(90deg, ${tone(0)}, ${tone(max / 2)}, ${tone(max)})` }} /><span>賣得多</span>
        <span>底線＝春節初一那週</span><span>黑點＝官方少列、偏低</span><span>斜線＝缺</span><span>按年份，下方折線就疊上那一年</span></p>
    </>
  )
}

interface Month { m: number; total: number; news: number; films: number }
function MonthPanels({ months, yearAvg }: { months: Month[]; yearAvg: number }) {
  const pick = usePick(String([...months].sort((a, b) => b.total - a.total)[0].m))
  const r = months.find(x => String(x.m) === pick.cur) ?? months[0]
  return (
    <>
      <Readout><b>{r.m} 月</b><span>每週平均 {money(Math.round(r.total))}（比全年平均 {pctText(r.total / yearAvg - 1)}）</span><span>每週新片 {r.news.toFixed(1)} 部</span>
        <span>同時上映 {Math.round(r.films)} 部，平均每部分到 {money(Math.round(r.total / r.films))}</span></Readout>
      <div className="panels">
        <div className="panel"><h3>每週平均票房（億）　虛線＝全年平均 {money(Math.round(yearAvg))}</h3><Columns label="各月每週平均票房" pick={pick} height={170} refLine={{ v: yearAvg }}
          cols={months.map(x => ({ key: String(x.m), label: `${x.m}月`, v: x.total, text: (x.total / 1e8).toFixed(2), color: x.total >= yearAvg ? 'var(--accent)' : 'var(--accent-soft)' }))} /></div>
        <div className="panel"><h3>每週新片（部）</h3><Columns label="各月每週新片數" pick={pick} height={80}
          cols={months.map(x => ({ key: String(x.m), label: `${x.m}月`, v: x.news, text: x.news.toFixed(1), color: 'var(--rule-strong)' }))} /></div>
      </div>
    </>
  )
}
