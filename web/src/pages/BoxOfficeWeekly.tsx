// 院線・產地與類型（2026-12-07；12-25 併入類型頁，類型的分頁籤在 BoxGenres.tsx；本週 Top 10 搬到 BoxWeek.tsx）：各國別票房占比走勢（2017 起，缺的週留白）、逐年數字、國片（每年前幾名、破億數）、爆款門檻（各產地每年第 1、第 10 名、破億片數）
// 資料：boxoffice_weekly.json（build_web_data.py 的 build_boxoffice，口徑見 scripts/boxoffice_data.py）
import type { ReactNode } from 'react'
import { useData } from '../data/load'
import type { BoxFilm, BoxPeriods } from '../data/types'
import { groupColor, groupLabel } from '../data/design'
import { Limit, PageHead, Select, Status, Tabs } from '../components/ui'
import { DownloadCsv, LineChart, linesToRows, pctFmt } from '../components/charts'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import { Genres } from './BoxGenres'
import { LowNote, lowCount } from '../components/LowWeeks'
import './box.css'

const md = (d: string) => d.slice(5).replace('-', '/')

/** 各國別占比；整段沒有資料（缺週）時為 null，圖上斷線留白 */
function shares(p: BoxPeriods, g: string): (number | null)[] {
  return p.keys.map((_, i) => (p.weeks[i] && p.total[i] ? p.by_group[g][i] / p.total[i] : null))
}

const label = (g: string) => (g === 'TW' ? '國片' : groupLabel(g, 'film'))

export default function BoxOfficeWeekly() {
  const { data, error } = useData('boxoffice_weekly')
  const [level, setLevel] = useQueryParam('level', 'year')
  const [bar, setBar] = useQueryParam('bar', 'n100m')
  const [by, setBy] = useQueryParam('by', 'genre')
  const sw = <Select label="分" value={by} onChange={setBy} options={[{ value: 'genre', label: '依類型' }, { value: 'origin', label: '依產地' }]} />
  if (!data) return <Status error={error} />
  const box = data.boxoffice_weekly
  const lv = level === 'month' ? box.month : box.year
  // 有缺週但不是整段都缺的期間：占比照算，但標 * 並列出缺幾週（整段缺的已留白）
  const incomplete = lv.keys.map((k, i) => ({ k, n: lv.missing[i], ok: lv.weeks[i] > 0 })).filter(p => p.n && p.ok)
  const xKeys = lv.keys.map((k, i) => (lv.missing[i] && lv.weeks[i] ? `${k}*` : k))
  const lines = box.groups.map(g => ({ key: g, label: label(g), color: groupColor(g), values: shares(lv, g) }))
  const top = Math.max(0.1, ...lines.flatMap(l => l.values.filter((x): x is number => x != null)))
  const yMax = Math.min(1, Math.ceil(top * 10) / 10)
  const partial = (i: number) => box.year.missing[i] > 0 || lowCount(box, box.year.keys[i]) > 0 || i === 0 || i === box.year.keys.length - 1
  const yearNote = (i: number) => {
    const n = lowCount(box, box.year.keys[i])
    return [i === 0 ? `${md(box.first_week)} 起` : '', i === box.year.keys.length - 1 ? `到 ${md(box.through.week_end)}` : '',
      i > 0 && box.year.missing[i] ? `缺 ${box.year.missing[i]} 週` : '', n ? `${n} 週偏低` : ''].filter(Boolean).join('、')
  }
  return (
    <>
      <PageHead title="產地與類型"
        note={<>哪國的片、哪種片在台灣賣得動。資料到 {box.through.week_end}。</>} />
      <Tabs tabs={[
        { key: 'share', label: '產地占比', content: <>
      <div className="chart-head">
        <h2>各國電影票房占比（{level === 'month' ? '每月' : '每年'}）</h2>
        <div className="controls">
          <Select label="單位" value={level} onChange={setLevel} options={[{ value: 'year', label: '年' }, { value: 'month', label: '月' }]} />
          <DownloadCsv name={`院線票房占比-${level === 'month' ? '每月' : '每年'}`} header={[level === 'month' ? '月份' : '年份', ...lines.map(l => l.label)]}
            rows={linesToRows(xKeys, lines)} />
        </div>
      </div>
      <LineChart label="各國電影票房占比" x={xKeys} min={0} max={yMax} ticks={[0, yMax / 2, yMax]} fmt={pctFmt} lines={lines}
        shade={lv.keys.map((_, i) => lv.missing[i] > 0 && lv.weeks[i] > 0)} shadeLabel="有缺週（占比只用有資料的週算）" height={220} />
      <p className="muted small">
        國別照全國票房網登記，國片＝中華民國；香港、澳門、中國大陸併為「華語」。整個{level === 'month' ? '月' : '年'}都沒有資料（疫情停映、公告缺檔）的地方留白，不補值。
        {incomplete.length > 0 && <>灰底、標 * 的{level === 'month' ? '月' : '年'}有缺週，占比只用有資料的週算：{incomplete.map(p => `${p.k}（缺 ${p.n} 週）`).join('、')}。</>}
        缺的週（週一日期）：{box.missing_weeks.join('、')}。
      </p>
      {level !== 'month' && <>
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
      <LowNote box={box} />
      </>}
        </> },
        { key: 'tw', label: '國片', content: <><TwFilms films={box.films} year={box.year} min={box.film_min} low={y => lowCount(box, y) > 0} /><LowNote box={box} /></> },
        { key: 'genre', label: '類型占比', content: <Genres box={box} part="share" /> },
        { key: 'compare', label: '類型比較', content: <Genres box={box} part="compare" /> },
        { key: 'hits', label: '破億片數', content: by === 'origin'
          ? <Bars films={box.films} groups={box.groups} metric={bar} setMetric={setBar} sw={sw} /> : <Genres box={box} part="hits" sw={sw} /> },
      ]} />
      <p className="source small">
        資料來源：{box.source}（{box.first_week} 起，資料到 {box.through.week_end}）。每週一補一週。類型來自 TMDB。
      </p>
    </>
  )
}

const relYears = (films: BoxFilm[]) => [...new Set(films.map(f => f.release.slice(0, 4)))].filter(y => y >= '2018').sort()

/** 國片：每年國片票房與占比、破億／破千萬片數、前 5 名（依上映年） */
function TwFilms({ films, year, min, low }: { films: BoxFilm[]; year: BoxPeriods; min: number; low: (y: string) => boolean }) {
  const tw = films.filter(f => f.group === 'TW')
  const years = relYears(films).reverse()
  return (
    <>
      <div className="scroll-x">
        <table className="box">
          <thead><tr><th>年份</th><th className="num">國片票房</th><th className="num">占全年</th><th className="num">破億</th><th className="num">破千萬</th><th>那年上映的國片前 5 名</th></tr></thead>
          <tbody>
            {years.map(y => {
              const i = year.keys.indexOf(y)
              const list = tw.filter(f => f.release.startsWith(y))
              return (
                <tr key={y}>
                  <td>{y}</td>
                  <td className="num">{i >= 0 ? money(year.by_group.TW[i]) : '—'}{low(y) && '＊'}</td>
                  <td className="num">{i >= 0 && year.total[i] ? `${(year.by_group.TW[i] / year.total[i] * 100).toFixed(1)}%${low(y) ? '＊' : ''}` : '—'}</td>
                  <td className="num">{list.filter(f => f.total >= 1e8).length} 部</td>
                  <td className="num">{list.length} 部</td>
                  <td className="name small">{list.slice(0, 5).map(f => `${f.name}（${money(f.total)}）`).join('、') || <span className="muted">沒有破千萬的國片</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small table-note">國片票房、占全年依「週」歸年（那年各週國片的週票房加總）；破億、破千萬與前 5 名依「上映年」算單片累計（含跨年的票房），兩種口徑不同。
        只列累計破 {money(min)} 的片；國片＝全國票房網登記國別為中華民國。最新一年還沒過完，片子也還在上映。</p>
    </>
  )
}

const BAR_METRICS: Record<string, string> = { n100m: '破億片數', top1: '第 1 名票房', top10: '第 10 名票房' }

/** 爆款門檻：各產地每年（依上映年）破億片數、第 1 名、第 10 名票房 */
function Bars({ films, groups, metric, setMetric, sw }: { films: BoxFilm[]; groups: string[]; metric: string; setMetric: (v: string) => void; sw: ReactNode }) {
  const m = metric in BAR_METRICS ? metric : 'n100m'
  const years = relYears(films)
  const cell = (g: string, y: string) => {
    const list = films.filter(f => f.group === g && f.release.startsWith(y))   // 已依總票房排序
    if (m === 'n100m') return { v: list.filter(f => f.total >= 1e8).length, text: `${list.filter(f => f.total >= 1e8).length}`, tip: list.filter(f => f.total >= 1e8).map(f => f.name).join('、') }
    const f = m === 'top1' ? list[0] : list[9]
    return { v: f?.total ?? 0, text: f ? money(f.total) : '—', tip: f ? f.name : '不到 10 部破千萬' }
  }
  const all = groups.flatMap(g => years.map(y => cell(g, y).v))
  const max = Math.max(1, ...all)
  const lead = years[years.length - 1]
  return (
    <>
      <div className="chart-head">
        <h2>各產地每年的{BAR_METRICS[m]}（依上映年）</h2>
        <div className="controls">
          {sw}
          <Select label="看" value={m} onChange={setMetric} options={Object.entries(BAR_METRICS).map(([value, label]) => ({ value, label }))} />
          <DownloadCsv name={`院線爆款門檻-${BAR_METRICS[m]}`} header={['產地', ...years]} rows={groups.map(g => [label(g), ...years.map(y => cell(g, y).v)])} />
        </div>
      </div>
      <div className="scroll-x">
        <table className="crosstab">
          <thead><tr><th>產地</th>{years.map(y => <th key={y}>{y}</th>)}</tr></thead>
          <tbody>
            {groups.map(g => (
              <tr key={g}>
                <td className="name"><span className="group-tag" style={{ background: groupColor(g) }}>{label(g)}</span></td>
                {years.map(y => {
                  const c = cell(g, y)
                  return <td key={y} title={c.tip} style={{ background: c.v ? `color-mix(in srgb, ${groupColor(g)} ${Math.round(6 + 50 * c.v / max)}%, transparent)` : undefined }}>{c.text}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small table-note">依上映年分組，算單片累計（含跨年票房）。第 10 名票房＝那個產地那年要擠進前 10 名需要的票房，看得出「中等成功」的門檻；
        只列累計破千萬的片，不到 10 部就是「—」。滑鼠移到格子上看片名。{lead} 年還沒過完，片子也還在上映。2020–2022 疫情年。</p>
      <h3>歷來最賣的片</h3>
      <Limit n={10} items={films}>{rows => (
        <ol className="compact cols-3">
          {rows.map(f => <li key={f.name + f.release}><a href={href('/boxoffice/film', { id: f.id })}>{f.name}</a> <span className="muted">{label(f.group)}・{f.release.slice(0, 4)}・{money(f.total)}</span></li>)}
        </ol>
      )}</Limit>
    </>
  )
}
