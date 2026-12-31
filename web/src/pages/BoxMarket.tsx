// 院線票房・市場大盤（2026-12-07）：市場在變大還是變小、是人變多還是票價變貴。
// 今年到上個月底 vs 去年同期 → 逐年（票房、人次、平均票價、國片占比、比前一年）→ 全年節奏、各月強弱（BoxSeason.tsx）
// 資料：boxoffice_weekly.json 的 year、month、series（週依週一的日期歸年、歸月）
import { useMemo } from 'react'
import { useData } from '../data/load'
import type { BoxPeriods } from '../data/types'
import { PageHead, Status, Tabs } from '../components/ui'
import { DownloadCsv } from '../components/charts'
import { AsTable, Columns, HBars, Readout, usePick, type Col } from '../components/viz'
import { href } from '../router'
import { useSeason } from './BoxSeason'
import { LowNote, lowCount } from '../components/LowWeeks'
import { fmtMoney as money } from '../data/select'
import './box.css'

const pctText = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r * 100).toFixed(1)}%`
const PANDEMIC = new Set(['2020', '2021', '2022'])   // 疫情期間（停映、限制座位），比較時加底色提醒

function sumMonths(m: BoxPeriods, year: string, upTo: number, f: 'total' | 'tickets' | 'ticketed') {
  return m.keys.reduce((a, k, i) => (k.slice(0, 4) === year && Number(k.slice(5)) <= upTo ? a + m[f][i] : a), 0)
}

interface Year { k: string; total: number; tickets: number; price: number | null; tw: number | null; complete: boolean; missing: number; low: number; yoy: number | null; tyoy: number | null }
type Ytd = Record<'upTo' | 'now' | 'before' | 'pre' | 'tNow' | 'tBefore' | 'tPre' | 'pNow' | 'pBefore' | 'pPre', number>

/** 今年到上個月底，跟去年、2019 同期並排：票房＝人次 × 票價，三組一起看才知道是人回來了還是票變貴 */
function Ytd({ y, year, star }: { y: Ytd; year: string; star: { now: boolean; before: boolean; pre: boolean } }) {
  const prev = String(Number(year) - 1)
  const set = (now: number, before: number, pre: number, fmt: (v: number) => string) => [
    { key: '2019', name: '2019', v: pre, text: `${fmt(pre)}${star.pre ? '＊' : ''}` },
    { key: prev, name: prev, v: before, text: `${fmt(before)}${star.before ? '＊' : ''}` },
    { key: year, name: year, v: now, text: `${fmt(now)}${star.now ? '＊' : ''}`, color: 'var(--accent)' },
  ]
  const price = { now: y.pNow / y.tNow, before: y.pBefore / y.tBefore, pre: y.pPre / y.tPre }
  const r = { total: y.now / y.pre, tickets: y.tNow / y.tPre, price: price.now / price.pre }
  const star2 = star.now || star.pre ? '＊' : ''
  return (
    <section className="ytd" aria-label={`${year} 年 1 到 ${y.upTo} 月`}>
      <p className="lead">{year} 年前 {y.upTo} 個月賣了 {money(y.now)}，是疫情前（2019 同期）的 {Math.round(r.total * 100)}%{star2}；
        進場人次{r.tickets < r.total ? '只有' : '是'} {Math.round(r.tickets * 100)}%{star2}，平均票價{r.price >= 1 ? '貴了' : '便宜'} {Math.round(Math.abs(r.price - 1) * 100)}%。</p>
      <div className="ytd-grid">
        <div><h3>票房　<span className="muted">比去年同期 {pctText(y.now / y.before - 1)}</span></h3><HBars label="票房" rows={set(y.now, y.before, y.pre, money)} /></div>
        <div><h3>進場人次　<span className="muted">比去年同期 {pctText(y.tNow / y.tBefore - 1)}</span></h3><HBars label="人次" rows={set(y.tNow, y.tBefore, y.tPre, money)} /></div>
        <div><h3>平均票價　<span className="muted">比去年同期 {pctText(price.now / price.before - 1)}</span></h3><HBars label="平均票價" rows={set(price.now, price.before, price.pre, v => `${Math.round(v)} 元`).map(b => ({ ...b, text: b.text.replace('＊', '') }))} /></div>
      </div>
    </section>
  )
}

/** 三張圖共用年份：點一年，三個數字一起讀 */
function YearPanels({ rows, last }: { rows: Year[]; last: string }) {
  const pick = usePick(last)
  const r = rows.find(x => x.k === pick.cur) ?? rows[rows.length - 1]
  const cols = (f: (x: Year) => number | null, text: (v: number) => string): Col[] => rows.map((x, i) => {
    const v = f(x)
    return { key: x.k, label: `${x.k}${i === 0 || i === rows.length - 1 ? '*' : ''}`, v, text: v == null ? undefined : text(v), faint: PANDEMIC.has(x.k) || i === 0 || i === rows.length - 1 }
  })
  const yi = (v: number) => (v / 1e8).toFixed(1)
  const wan = (v: number) => Math.round(v / 1e4).toLocaleString('zh-TW')
  return (
    <>
      <Readout><b>{r.k}{r.k === last ? '（到目前）' : r.k === rows[0].k ? '（10 月起）' : ''}</b>
        <span>票房 {money(r.total)}{r.low > 0 && '＊'}{r.yoy != null && `（比前一年 ${pctText(r.yoy)}）`}</span>
        <span>人次 {money(r.tickets)}{r.tyoy != null && `（${pctText(r.tyoy)}）`}</span>
        {r.price != null && <span>平均票價 {Math.round(r.price)} 元</span>}
        {PANDEMIC.has(r.k) && <span className="muted">疫情年{r.missing > 0 && `，缺 ${r.missing} 週`}</span>}
        {r.k >= '2018' && <a href={href('/boxoffice/market', { tab: 'weeks', years: r.k })}>看 {r.k} 每週走勢</a>}</Readout>
      <div className="panels">
        <div className="panel"><h3>票房（億）</h3><Columns label="每年票房" pick={pick} height={110} cols={cols(x => x.total, yi)} /></div>
        <div className="panel"><h3>人次（萬）</h3><Columns label="每年人次" pick={pick} height={76} cols={cols(x => x.tickets, wan)} /></div>
        <div className="panel"><h3>平均票價（元）</h3><Columns label="每年平均票價" pick={pick} height={60} cols={cols(x => x.price, v => String(Math.round(v))).map(c => ({ ...c, faint: false }))} /></div>
      </div>
    </>
  )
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
      pre: sumMonths(box.month, '2019', thruMonth, 'total'), tPre: sumMonths(box.month, '2019', thruMonth, 'tickets'), pPre: sumMonths(box.month, '2019', thruMonth, 'ticketed'),
    } : null
    return { box, rows, ytd, lastKey }
  }, [data])
  if (!data || !view) return <Status error={error} />
  const { box, rows, ytd, lastKey } = view
  const maxTotal = Math.max(...rows.map(r => r.total))
  return (
    <>
      <PageHead title="市場大盤" note={<>全國電影院票房。{box.first_week.slice(0, 4)} 年 10 月起，資料到 {box.through.week_end}。人次＝售出票數。</>} />

      {ytd && <Ytd y={ytd} year={lastKey} star={{ now: lowCount(box, lastKey, ytd.upTo) > 0, before: lowCount(box, String(Number(lastKey) - 1), ytd.upTo) > 0, pre: lowCount(box, '2019', ytd.upTo) > 0 }} />}

      <Tabs tabs={[
        { key: 'year', label: '逐年', content: <>
          <div className="chart-head">
            <h2>每年票房、人次與票價</h2>
            <DownloadCsv name="院線市場大盤-逐年" header={['年份', '票房', '人次', '平均票價', '國片占比', '缺週', '不完整（偏低）的週數']}
              rows={rows.map(r => [r.k, r.total, r.tickets, r.price && Math.round(r.price), r.tw && Number((r.tw * 100).toFixed(1)), r.missing, r.low])} />
          </div>
          <YearPanels rows={rows} last={lastKey} />
          <AsTable label="看逐年數字表"><div className="scroll-x">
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
          </div></AsTable>
          <p className="muted small table-note">「比前一年」只在兩年都完整時才算（頭尾兩年、缺週的年留「—」）。淺色柱＝不能直接比的年：疫情（2020–2022，停映與座位限制）、頭尾不滿一年。
            年票房＝各週週票房加總，略低於官方年度公告（累計含事後補報）。最近幾週的新片可能還沒有票數，人次會略低；票價只用有票數的片算。</p>
        </> },
        ...season,
      ]} />
      <LowNote box={box} />
      <p className="source small">資料來源：{box.source}。</p>
    </>
  )
}
