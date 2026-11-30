// 台灣院線週報：最新一週 Top 10（可切換近幾週）、各國別票房占比走勢（2017 起，缺的週留白）
// 資料：boxoffice_weekly.json（build_web_data.py 的 build_boxoffice，口徑見 scripts/boxoffice_data.py）
import { useData } from '../data/load'
import type { BoxPeriods } from '../data/types'
import { groupColor, groupLabel } from '../data/design'
import { PageHead, Select, Status, Tabs } from '../components/ui'
import { DownloadCsv, LineChart, linesToRows, pctFmt } from '../components/charts'
import { useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'

const md = (d: string) => d.slice(5).replace('-', '/')

/** 各國別占比；整段沒有資料（缺週）時為 null，圖上斷線留白 */
function shares(p: BoxPeriods, g: string): (number | null)[] {
  return p.keys.map((_, i) => (p.weeks[i] && p.total[i] ? p.by_group[g][i] / p.total[i] : null))
}

const label = (g: string) => (g === 'TW' ? '國片' : groupLabel(g, 'film'))

export default function BoxOfficeWeekly() {
  const { data, error } = useData('boxoffice_weekly')
  const [weekParam, setWeek] = useQueryParam('week', '')
  const [level, setLevel] = useQueryParam('level', 'year')
  if (!data) return <Status error={error} />
  const box = data.boxoffice_weekly
  const week = box.weeks.find(w => w.week_start === weekParam) ?? box.weeks[0]
  const lv = level === 'month' ? box.month : box.year
  // 有缺週但不是整段都缺的期間：占比照算，但標 * 並列出缺幾週（整段缺的已留白）
  const incomplete = lv.keys.map((k, i) => ({ k, n: lv.missing[i], ok: lv.weeks[i] > 0 })).filter(p => p.n && p.ok)
  const xKeys = lv.keys.map((k, i) => (lv.missing[i] && lv.weeks[i] ? `${k}*` : k))
  const lines = box.groups.map(g => ({ key: g, label: label(g), color: groupColor(g), values: shares(lv, g) }))
  const top = Math.max(0.1, ...lines.flatMap(l => l.values.filter((x): x is number => x != null)))
  const yMax = Math.min(1, Math.ceil(top * 10) / 10)
  const partial = (i: number) => box.year.missing[i] > 0 || i === 0 || i === box.year.keys.length - 1
  const yearNote = (i: number) => {
    if (i === 0) return `${md(box.first_week)} 起`
    if (i === box.year.keys.length - 1) return `到 ${md(box.through.week_end)}`
    return box.year.missing[i] ? `缺 ${box.year.missing[i]} 週` : ''
  }
  return (
    <>
      <PageHead title="台灣院線週報"
        note={<>全國電影院每週（週一到週日）票房。資料到 {box.through.week_end}（{box.through.week_start} – {box.through.week_end} 那週）。</>}>
        <Select label="週次" value={week.week_start} onChange={setWeek}
          options={box.weeks.map(w => ({ value: w.week_start, label: `${w.week_start} – ${md(w.week_end)}` }))} />
      </PageHead>
      <Tabs tabs={[
        { key: 'week', label: '本週 Top 10', content: <>
      <h2>{week.week_start} – {md(week.week_end)} 票房 Top 10</h2>
      <p className="muted small">這週全國 {week.films} 部片上映，合計 NT$ {money(week.total)}。</p>
      <div className="scroll-x">
        <table className="box">
          <thead>
            <tr><th>名次</th><th>片名</th><th>國別</th><th className="num">當週金額</th><th className="num">累計</th>
              <th className="num">上映院數</th><th className="num">上映第幾週</th></tr>
          </thead>
          <tbody>
            {week.top.map(e => (
              <tr key={e.rank}>
                <td>{e.rank}</td>
                <td className="name">{e.name}</td>
                <td><span className="group-tag" style={{ background: groupColor(e.group) }}>{e.country}</span></td>
                <td className="num">{money(e.amount)}{e.derived && <sup>＊</sup>}</td>
                <td className="num">{money(e.cum_amount)}</td>
                <td className="num">{e.theaters ?? <span className="muted">缺</span>}</td>
                <td className="num">{e.week_no ?? <span className="muted">缺</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {week.top.some(e => e.derived) && (
        <p className="muted small">＊ 上映當週：週表漏登週間上映的片，這週金額由下一週的官方累計減去當週金額補回，沒有上映院數。</p>
      )}
        </> },
        { key: 'share', label: '各國占比走勢', content: <>
      <div className="chart-head">
        <h2>各國電影票房占比（{level === 'month' ? '每月' : '每年'}）</h2>
        <div className="controls">
          <Select label="單位" value={level} onChange={setLevel} options={[{ value: 'year', label: '年' }, { value: 'month', label: '月' }]} />
          <DownloadCsv name={`院線票房占比-${level === 'month' ? '每月' : '每年'}`} header={[level === 'month' ? '月份' : '年份', ...lines.map(l => l.label)]}
            rows={linesToRows(xKeys, lines)} />
        </div>
      </div>
      <LineChart label="各國電影票房占比" x={xKeys} min={0} max={yMax} ticks={[0, yMax / 2, yMax]} fmt={pctFmt} lines={lines}
        shade={lv.keys.map((_, i) => lv.missing[i] > 0 && lv.weeks[i] > 0)} shadeLabel="有缺週（占比只用有資料的週算）" />
      <p className="muted small">
        國別照全國票房網登記，國片＝中華民國；香港、澳門、中國大陸併為「華語」。整個{level === 'month' ? '月' : '年'}都沒有資料（疫情停映、公告缺檔）的地方留白，不補值。
        {incomplete.length > 0 && <>灰底、標 * 的{level === 'month' ? '月' : '年'}有缺週，占比只用有資料的週算：{incomplete.map(p => `${p.k}（缺 ${p.n} 週）`).join('、')}。</>}
        缺的週（週一日期）：{box.missing_weeks.join('、')}。
      </p>
        </> },
        { key: 'years', label: '逐年數字', content: <>
      <div className="scroll-x">
        <table className="trend">
          <thead>
            <tr><th>國別</th>{box.year.keys.map((k, i) => <th key={k}>{k}{partial(i) ? '*' : ''}</th>)}</tr>
          </thead>
          <tbody>
            {box.groups.map(g => (
              <tr key={g}>
                <td className="name">{label(g)}</td>
                {shares(box.year, g).map((s, i) => (
                  <td key={i} title={`NT$ ${money(box.year.by_group[g][i])}`}>
                    <span className="bar" style={{ width: `${Math.round((s ?? 0) * 100)}%` }} />
                    <span className="bar-label">{s == null ? '缺' : `${(s * 100).toFixed(1)}%`}</span>
                  </td>
                ))}
              </tr>
            ))}
            <tr><td className="name">全年票房</td>{box.year.total.map((t, i) => <td key={i}>{money(t)}</td>)}</tr>
            <tr className="muted"><td>* 不完整</td>{box.year.keys.map((_, i) => <td key={i}>{yearNote(i)}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <p className="muted small">
        「某年票房」＝那年各週的週票房加總（週依週一的日期歸年、歸月），會略低於官方年度公告：累計含事後補報，週表不回補。
      </p>
        </> },
      ]} />
      <p className="source small">
        資料來源：{box.source}（{box.first_week} 起，資料到 {box.through.week_end}）。每週一補一週。
      </p>
    </>
  )
}
