// 院線票房・本週（2026-12-07）：給發行、戲院、片商看的週報。大盤四格數字（比上週、比去年同週、人次）→ Top 10（新片／重映標記、比上週、院數、院均、跌幅比一般）→ 新片
// 比上週上色（2026-12-08 使用者：不另開一欄、不叫口碑）：這部片這週比上週掉多少，跟「同樣上映第幾週」的片的中位數比（2026-12-08 使用者：不叫「口碑」，口碑只是原因之一，不精準）（基準 2023 年起，build_web_data.py 的 bench）
// 資料：boxoffice_weekly.json
import { useData } from '../data/load'
import type { BoxEntry, BoxOffice } from '../data/types'
import { groupColor } from '../data/design'
import { PageHead, Select, Status } from '../components/ui'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import './box.css'

const md = (d: string) => d.slice(5).replace('-', '/')
const pctText = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(Math.round(r * 100))}%`
const ratio = (a: number, b: number | null | undefined) => (b ? a / b - 1 : null)
const MARGIN = 0.15   // 比同週次中位數好或差 15 個百分點以上才標

/** 跌幅比一般：這週變化跟同週次中位數比；第 1、2 週（第 1 週常不滿 7 天）、上週沒資料、補回的上映當週、重映都不判 */
function wordOfMouth(e: BoxEntry, bench: BoxOffice['bench']) {
  if (e.rerun || !e.week_no || e.week_no < 3 || !e.prev_amount || e.prev_amount < bench.min_prev || e.derived) return null
  const med = bench.median[String(Math.min(e.week_no, bench.max_week))]
  if (med == null) return null
  const ch = e.amount / e.prev_amount - 1
  const diff = ch - med
  return { med, diff, tag: diff >= MARGIN ? 'good' : diff <= -MARGIN ? 'bad' : 'flat' } as const
}

function Delta({ r, label }: { r: number | null; label: string }) {
  if (r == null) return <span className="muted">{label}：缺</span>
  return <span className={r >= 0 ? 'up' : 'down'}>{label} {pctText(r)}</span>
}

export default function BoxWeek() {
  const { data, error } = useData('boxoffice_weekly')
  const [weekParam, setWeek] = useQueryParam('week', '')
  if (!data) return <Status error={error} />
  const box = data.boxoffice_weekly
  const week = box.weeks.find(w => w.week_start === weekParam) ?? box.weeks[0]
  const low = (ws: string) => ws in box.low_weeks
  const back = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 7 * 864e5).toISOString().slice(0, 10)
  const [lowNow, lowPrev, lowLy] = [0, 1, 52].map(n => low(back(week.week_start, n)))
  const latest = week === box.weeks[0]
  const top1 = week.top[0]
  const topShare = top1 ? top1.amount / week.total : 0
  return (
    <>
      <PageHead title={`院線本週 ${md(week.week_start)}–${md(week.week_end)}`}
        note={<>全國電影院一週（週一到週日）票房。{latest ? `最新一週，國家影視聽中心每週一公告上一週。` : ''}</>}>
        <Select label="週次" value={week.week_start} onChange={setWeek}
          options={box.weeks.map(w => ({ value: w.week_start, label: `${w.week_start} – ${md(w.week_end)}${low(w.week_start) ? '（不完整）' : ''}` }))} />
      </PageHead>

      <div className="kpis">
        <div><span>本週大盤</span><b>NT$ {money(week.total)}{lowNow && '＊'}</b>
          {week.complete ? <small><Delta r={ratio(week.total, week.prev_total)} label="比上週" /> <Delta r={ratio(week.total, week.ly_total)} label="比去年同週" /></small>
            : <small className="muted">當週新片還沒補齊，先不比漲跌</small>}</div>
        <div><span>觀影人次</span><b>{week.ticketed < week.total * 0.95 ? '缺' : money(week.tickets)}</b><small className="muted">{week.ticketed < week.total * 0.95
          ? '部分新片還沒有票數' : `平均票價 ${week.tickets ? Math.round(week.ticketed / week.tickets) : '—'} 元`}</small></div>
        <div><span>上映片數</span><b>{week.films} 部</b><small className="muted">新片 {week.new.length} 部</small></div>
        {top1 && <div><span>冠軍</span><b className="kpi-name">{top1.name}</b><small className="muted">拿走大盤 {Math.round(topShare * 100)}%</small></div>}
      </div>

      {(lowNow || lowPrev || lowLy) && <p className="small muted">＊ {[lowNow && `這週不完整：官方週表至少少列 ${money(box.low_weeks[week.week_start])}，大盤、名次與漲跌都偏低`,
        lowPrev && '上週不完整、數字偏低，「比上週」會偏高', lowLy && '去年同週不完整、數字偏低，「比去年同週」會偏高'].filter(Boolean).join('；')}。數字照官方，不補。</p>}

      <div className="scroll-x">
        <table className="box box-week">
          <thead>
            <tr><th>名次</th><th>片名</th><th>國別</th><th className="num">週票房</th><th className="num">比上週</th>
              <th className="num">院數</th><th className="num">院均</th><th className="num">累計</th><th className="num">第幾週</th></tr>
          </thead>
          <tbody>
            {week.top.map(e => {
              const ch = ratio(e.amount, e.prev_amount)
              const wom = wordOfMouth(e, box.bench)
              const dTh = e.theaters != null && e.prev_theaters != null ? e.theaters - e.prev_theaters : null
              return (
                <tr key={e.rank}>
                  <td>{e.rank}</td>
                  <td className="name">{e.id ? <a href={href('/boxoffice/film', { id: e.id })}>{e.name}</a> : e.name}
                    {e.new && <span className="flag flag-new">新上映</span>}{e.rerun && <span className="flag">重映</span>}</td>
                  <td><span className="group-tag" style={{ background: groupColor(e.group) }}>{e.country}</span></td>
                  <td className="num">{money(e.amount)}{e.derived && <sup>＊</sup>}</td>
                  <td className={`num ${ch == null ? 'muted' : wom ? `wom-${wom.tag}` : ''}`}
                    title={wom ? `同樣上映第 ${e.week_no} 週的片，一般比上週 ${pctText(wom.med)}` : undefined}>{ch == null ? '—' : pctText(ch)}</td>
                  <td className="num">{e.theaters ?? <span className="muted">缺</span>}
                    {dTh ? <small className="muted"> {dTh > 0 ? '+' : '−'}{Math.abs(dTh)}</small> : null}</td>
                  <td className="num">{e.theaters ? money(Math.round(e.amount / e.theaters)) : <span className="muted">缺</span>}</td>
                  <td className="num">{money(e.cum_amount)}</td>
                  <td className="num">{e.week_no ?? <span className="muted">缺</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small table-note">
        院均＝週票房 ÷ 上映院數。<span className="wom-good">比上週</span>、<span className="wom-bad">比上週</span>的顏色＝比同樣上映週數的片掉得慢、快（滑鼠移到數字上看一般掉多少，算法見<a href="#/about">關於資料</a>）。
        新上映＝本週第一次出現在週表；重映＝登記名寫明重映或修復版、同名片一年以上前上映過，或斷了 8 週以上又有票房。
        {week.top.some(e => e.derived) && '＊ 上映當週由下一週的官方累計相減補回，沒有院數。'}
      </p>

      <h2>新片</h2>
      {week.new.length === 0
        ? <p className="muted small">這週公告沒有新片。週間上映的片，上映當週常要等下一週公告才補得回來，所以最新一週的新片可能還沒出現。</p>
        : <p className="new-films">{week.new.map(n => (
            <span key={n.name + n.release}><span className="group-tag" style={{ background: groupColor(n.group) }}>{n.country}</span> {n.id ? <a href={href('/boxoffice/film', { id: n.id })}>{n.name}</a> : n.name}
              <span className="muted"> {md(n.release)} 上映・{money(n.amount)}{n.theaters ? `・${n.theaters} 院` : ''}</span></span>
          ))}</p>}

      <p className="source small">資料來源：{box.source}。週票房加總會略低於累計：累計含事後補報，週表不回補。</p>
    </>
  )
}
