// 院線票房・市場大盤（2026-12-07）：市場在變大還是變小、是人變多還是票價變貴。
// 今年到上個月底 vs 去年同期 → 逐年（票房、人次、平均票價、國片占比、比前一年）→ 全年節奏、各月強弱（BoxSeason.tsx）
// 資料：boxoffice_weekly.json 的 year、month、series（週依週一的日期歸年、歸月）
import { useMemo } from 'react'
import { useData } from '../data/load'
import type { BoxPeriods } from '../data/types'
import { PageHead, Status, Tabs } from '../components/ui'
import { DownloadCsv } from '../components/charts'
import { useSeason } from './BoxSeason'
import { LowNote, lowCount } from '../components/LowWeeks'
import { fmtMoney as money } from '../data/select'
import './box.css'

const pctText = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r * 100).toFixed(1)}%`
const PANDEMIC = new Set(['2020', '2021', '2022'])   // 疫情期間（停映、限制座位），比較時加底色提醒

function sumMonths(m: BoxPeriods, year: string, upTo: number, f: 'total' | 'tickets' | 'ticketed') {
  return m.keys.reduce((a, k, i) => (k.slice(0, 4) === year && Number(k.slice(5)) <= upTo ? a + m[f][i] : a), 0)
}

export default function BoxMarket() {
  const { data, error } = useData('boxoffice_weekly')
  const season = useSeason(data?.boxoffice_weekly)
  const view = useMemo(() => {
    if (!data) return null
    const box = data.boxoffice_weekly
    const y = box.year
    const lastKey = y.keys[y.keys.length - 1]
    const complete = (i: number) => i > 0 && i < y.keys.length - 1 && !y.missing[i]   // 頭尾兩年不滿、缺週的年不完整
    const rows = y.keys.map((k, i) => ({
      k, total: y.total[i], tickets: y.tickets[i], price: y.tickets[i] ? y.ticketed[i] / y.tickets[i] : null,
      tw: y.total[i] ? y.by_group.TW[i] / y.total[i] : null, complete: complete(i), missing: y.missing[i], low: lowCount(box, k),
      yoy: complete(i) && complete(i - 1) ? y.total[i] / y.total[i - 1] - 1 : null,
      tyoy: complete(i) && complete(i - 1) && y.tickets[i - 1] ? y.tickets[i] / y.tickets[i - 1] - 1 : null,
    }))
    // 今年到上個月底：最後一個月還沒結束，只比到前一個月
    const thruMonth = Number(box.through.week_end.slice(5, 7)) - 1
    const prevYear = String(Number(lastKey) - 1)
    const ytd = thruMonth >= 1 ? {
      upTo: thruMonth,
      now: sumMonths(box.month, lastKey, thruMonth, 'total'), before: sumMonths(box.month, prevYear, thruMonth, 'total'),
      tNow: sumMonths(box.month, lastKey, thruMonth, 'tickets'), tBefore: sumMonths(box.month, prevYear, thruMonth, 'tickets'),
      pNow: sumMonths(box.month, lastKey, thruMonth, 'ticketed'), pBefore: sumMonths(box.month, prevYear, thruMonth, 'ticketed'),
      pre: sumMonths(box.month, '2019', thruMonth, 'total'),
    } : null
    return { box, rows, ytd, lastKey }
  }, [data])
  if (!data || !view) return <Status error={error} />
  const { box, rows, ytd, lastKey } = view
  const maxTotal = Math.max(...rows.map(r => r.total))
  return (
    <>
      <PageHead title="市場大盤" note={<>全國電影院票房。{box.first_week.slice(0, 4)} 年 10 月起，資料到 {box.through.week_end}。人次＝售出票數。</>} />

      {ytd && (
        <div className="kpis">
          <div><span>{lastKey} 年 1–{ytd.upTo} 月票房</span><b>NT$ {money(ytd.now)}{lowCount(box, lastKey, ytd.upTo) > 0 && '＊'}</b>
            <small><span className={ytd.now >= ytd.before ? 'up' : 'down'}>比去年同期 {pctText(ytd.now / ytd.before - 1)}</span></small></div>
          <div><span>觀影人次</span><b>{money(ytd.tNow)}{lowCount(box, lastKey, ytd.upTo) > 0 && '＊'}</b>
            <small><span className={ytd.tNow >= ytd.tBefore ? 'up' : 'down'}>比去年同期 {pctText(ytd.tNow / ytd.tBefore - 1)}</span></small></div>
          <div><span>平均票價</span><b>{Math.round(ytd.pNow / ytd.tNow)} 元</b>
            <small className="muted">去年同期 {Math.round(ytd.pBefore / ytd.tBefore)} 元</small></div>
          {ytd.pre > 0 && <div><span>跟疫情前比</span><b>{Math.round(ytd.now / ytd.pre * 100)}%{lowCount(box, '2019', ytd.upTo) + lowCount(box, lastKey, ytd.upTo) > 0 && '＊'}</b><small className="muted">2019 年 1–{ytd.upTo} 月＝100%</small></div>}
        </div>
      )}

      <Tabs tabs={[
        { key: 'year', label: '逐年', content: <>
          <div className="chart-head">
            <h2>每年票房、人次與票價</h2>
            <DownloadCsv name="院線市場大盤-逐年" header={['年份', '票房', '人次', '平均票價', '國片占比', '缺週', '不完整（偏低）的週數']}
              rows={rows.map(r => [r.k, r.total, r.tickets, r.price && Math.round(r.price), r.tw && Number((r.tw * 100).toFixed(1)), r.missing, r.low])} />
          </div>
          <div className="scroll-x">
            <table className="box market-table">
              <thead><tr><th>年份</th><th>票房</th><th className="num">比前一年</th><th className="num">人次</th><th className="num">比前一年</th>
                <th className="num">平均票價</th><th className="num">國片占比</th><th>備註</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.k} className={PANDEMIC.has(r.k) ? 'pandemic' : ''}>
                    <td>{r.k}</td>
                    <td className="bar-cell"><i style={{ width: `${(r.total / maxTotal) * 100}%` }} /><span>{money(r.total)}{r.low > 0 && '＊'}</span></td>
                    <td className={`num ${r.yoy == null ? 'muted' : r.yoy >= 0 ? 'up' : ''}`}>{r.yoy == null ? '—' : pctText(r.yoy)}{r.yoy != null && (r.low > 0 || rows[i - 1].low > 0) && '＊'}</td>
                    <td className="num">{money(r.tickets)}</td>
                    <td className={`num ${r.tyoy == null ? 'muted' : r.tyoy >= 0 ? 'up' : ''}`}>{r.tyoy == null ? '—' : pctText(r.tyoy)}{r.tyoy != null && (r.low > 0 || rows[i - 1].low > 0) && '＊'}</td>
                    <td className="num">{r.price ? `${Math.round(r.price)} 元` : '—'}</td>
                    <td className="num">{r.tw == null ? '—' : `${(r.tw * 100).toFixed(1)}%`}</td>
                    <td className="muted small">{[i === 0 ? `${box.first_week.slice(5).replace('-', '/')} 起` : '',
                      i === rows.length - 1 ? `到 ${box.through.week_end.slice(5).replace('-', '/')}` : '',
                      r.missing ? `缺 ${r.missing} 週` : '', r.low ? `${r.low} 週偏低` : '', PANDEMIC.has(r.k) ? '疫情' : ''].filter(Boolean).join('・')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small table-note">「比前一年」只在兩年都完整時才算（頭尾兩年、缺週的年留「—」）。底色是疫情年（2020–2022，停映與座位限制）。
            年票房＝各週週票房加總，略低於官方年度公告（累計含事後補報）。最近幾週的新片可能還沒有票數，人次會略低；票價只用有票數的片算。</p>
        </> },
        ...season,
      ]} />
      <LowNote box={box} />
      <p className="source small">資料來源：{box.source}。</p>
    </>
  )
}
