// 院線票房・長尾與跌幅（2026-12-07；12-08 改名，不叫「口碑」）：一部片是靠首週衝出來，還是慢慢賣。
// 長尾倍數＝累計 ÷ 最高週；隔週跌幅＝最高週的下一週比它掉多少（口徑見 build_web_data.py 的 legs）。
// 散布圖（x＝最高週、y＝倍數）→ 長尾最好／掉最快 → 各產地中位數
import { useMemo } from 'react'
import { useData } from '../data/load'
import type { BoxFilm } from '../data/types'
import { groupColor, groupLabel } from '../data/design'
import { Limit, PageHead, Select, Status, Tabs } from '../components/ui'
import { DownloadCsv, ScatterChart } from '../components/charts'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import './box.css'

const label = (g: string) => (g === 'TW' ? '國片' : groupLabel(g, 'film'))
const pctText = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(Math.round(r * 100))}%`
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null }
const RUNNING_DAYS = 70    // 上映不到 10 週的片還在賣，倍數會再長，不進排行與中位數
const Y_CAP = 10           // 倍數超過 10 的點畫在頂端

type Legs = BoxFilm & { peak: number; multiple: number }

export default function BoxLegs() {
  const { data, error } = useData('boxoffice_weekly')
  const [from, setFrom] = useQueryParam('from', '2023')
  const [group, setGroup] = useQueryParam('group', '')
  const [minRaw, setMin] = useQueryParam('min', '20000000')
  const view = useMemo(() => {
    if (!data) return null
    const box = data.boxoffice_weekly
    const cutoff = new Date(Date.parse(`${box.through.week_end}T00:00:00Z`) - RUNNING_DAYS * 86400000).toISOString().slice(0, 10)
    const min = Number(minRaw) || 0
    const pool = box.films.filter((f): f is Legs => f.peak != null && f.multiple != null && f.release >= from && f.peak >= min)
    const done = pool.filter(f => f.release <= cutoff)
    const shown = done.filter(f => !group || f.group === group)
    const groups = [...new Set(box.films.map(f => f.group))]
    const byGroup = box.groups.map(g => {
      const l = done.filter(f => f.group === g)
      return { g, n: l.length, mult: med(l.map(f => f.multiple)), next: med(l.flatMap(f => (f.next == null ? [] : [f.next]))) }
    }).filter(r => r.n > 0)
    return { box, cutoff, pool, done, shown, groups, byGroup, running: pool.filter(f => f.release > cutoff && (!group || f.group === group)) }
  }, [data, from, group, minRaw])
  if (!data || !view) return <Status error={error} />
  const { box, cutoff, shown, byGroup, running } = view
  const allMult = med(shown.map(f => f.multiple))
  const allNext = med(shown.flatMap(f => (f.next == null ? [] : [f.next])))
  const years = [...new Set(box.films.map(f => f.release.slice(0, 4)))].filter(y => y >= '2018').sort()
  const lg = Math.log10
  const xs = shown.map(f => lg(f.peak))
  const xMin = Math.floor((Math.min(7.3, ...xs)) * 2) / 2, xMax = Math.ceil((Math.max(8, ...xs)) * 2) / 2
  const xTicks = [1e7, 3e7, 1e8, 3e8].map(lg).filter(v => v >= xMin && v <= xMax)
  const yMax = Math.min(Y_CAP, Math.max(4, Math.ceil(Math.max(...shown.map(f => f.multiple), 0))))
  const yTicks = [1, 2, 3, 4, 6, 8, 10].filter(v => v <= yMax)
  const points = shown.map(f => ({ key: f.name + f.release, x: lg(f.peak), y: Math.min(yMax, f.multiple), color: groupColor(f.group),
    href: href('/boxoffice/film', { id: f.id }), label: `${f.name}（${f.release.slice(0, 4)}）最高週 ${money(f.peak)}、累計 ${money(f.total)}、${f.multiple.toFixed(1)} 倍` }))
  const long = [...shown].sort((a, b) => b.multiple - a.multiple)
  const fast = shown.filter(f => f.next != null).sort((a, b) => (a.next ?? 0) - (b.next ?? 0))
  const row = (f: Legs, i: number) => (
    <tr key={f.name + f.release}>
      <td>{i + 1}</td>
      <td className="name"><a href={href('/boxoffice/film', { id: f.id })}>{f.name}</a></td>
      <td><span className="group-tag" style={{ background: groupColor(f.group) }}>{label(f.group)}</span></td>
      <td>{f.release}</td>
      <td className="num">{money(f.peak)}</td>
      <td className="num">{f.next == null ? '—' : pctText(f.next)}</td>
      <td className="num">{money(f.total)}</td>
      <td className="num">{f.multiple.toFixed(1)} 倍</td>
    </tr>
  )
  const head = <thead><tr><th>#</th><th>片名</th><th>產地</th><th>上映</th><th className="num">最高週</th><th className="num">隔週</th><th className="num">累計</th><th className="num">長尾倍數</th></tr></thead>
  return (
    <>
      <PageHead title="長尾與跌幅" note="靠首週衝出來，還是賣得久？長尾倍數＝累計 ÷ 最高的那一週，倍數越大代表賣得越久。">
        <Select label="上映年" value={from} onChange={setFrom} options={years.map(y => ({ value: y, label: `${y} 年起` }))} />
        <Select label="產地" value={group} onChange={setGroup} options={[{ value: '', label: '全部' }, ...box.groups.map(g => ({ value: g, label: label(g) }))]} />
        <Select label="最高週至少" value={minRaw} onChange={setMin} options={[[1e7, '1000 萬'], [2e7, '2000 萬'], [5e7, '5000 萬'], [1e8, '1 億']].map(([v, l]) => ({ value: String(v), label: String(l) }))} />
      </PageHead>
      <div className="kpis">
        <div><span>長尾倍數中位數</span><b>{allMult == null ? '—' : `${allMult.toFixed(1)} 倍`}</b><small className="muted">累計通常是最高週的幾倍</small></div>
        <div><span>隔週跌幅中位數</span><b>{allNext == null ? '—' : pctText(allNext)}</b><small className="muted">最高週的下一週</small></div>
        <div><span>片數</span><b>{shown.length} 部</b><small className="muted">另有 {running.length} 部還在上映，不列入</small></div>
        {long[0] && <div><span>長尾最好</span><b className="kpi-name">{long[0].name}</b><small className="muted">{long[0].multiple.toFixed(1)} 倍</small></div>}
      </div>
      <Tabs tabs={[
        { key: 'map', label: '分布圖', content: <>
          <div className="chart-head">
            <h2>最高週 × 長尾倍數</h2>
            <DownloadCsv name={`院線長尾與跌幅-${from}起`} header={['片名', '產地', '上映', '最高週', '最高週那週', '隔週變化', '累計', '長尾倍數']}
              rows={shown.map(f => [f.name, label(f.group), f.release, f.peak, f.peak_week, f.next, f.total, f.multiple])} />
          </div>
          <ScatterChart points={points} xMin={xMin} xMax={xMax} yMin={1} yMax={yMax} xTicks={xTicks} yTicks={yTicks}
            xFmt={v => money(Math.round(10 ** v))} yFmt={v => `${v} 倍`} label="各片最高週與長尾倍數" xLabel="最高週票房（對數）" yLabel="長尾倍數" height={300} />
          <div className="legend">{box.groups.filter(g => shown.some(f => f.group === g)).map(g => <span key={g} className="key"><i style={{ background: groupColor(g), height: 8, width: 8, borderRadius: 4 }} />{label(g)}</span>)}</div>
          <p className="muted small">右上＝首週強又賣得久；左上＝小規模起步、慢慢長賣；右下＝首週衝高後很快掉。滑鼠移到點上看片名；倍數超過 {yMax} 的畫在頂端。</p>
        </> },
        { key: 'long', label: '長尾最好', content: (
          <Limit n={15} items={long}>{rows => <div className="scroll-x"><table className="box">{head}<tbody>{rows.map(row)}</tbody></table></div>}</Limit>
        ) },
        { key: 'fast', label: '掉最快', content: (
          <Limit n={15} items={fast}>{rows => <div className="scroll-x"><table className="box">{head}<tbody>{rows.map(row)}</tbody></table></div>}</Limit>
        ) },
        { key: 'group', label: '各產地', content: <>
          <div className="scroll-x">
            <table className="box">
              <thead><tr><th>產地</th><th className="num">片數</th><th className="num">長尾倍數中位數</th><th className="num">隔週跌幅中位數</th></tr></thead>
              <tbody>{byGroup.map(r => (
                <tr key={r.g}><td><span className="group-tag" style={{ background: groupColor(r.g) }}>{label(r.g)}</span></td>
                  <td className="num">{r.n} 部</td><td className="num">{r.mult == null ? '—' : `${r.mult.toFixed(1)} 倍`}</td>
                  <td className="num">{r.next == null ? '—' : pctText(r.next)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="muted small table-note">依上方的上映年與最高週門檻篩選（不受產地篩選影響）。</p>
        </> },
      ]} />
      <p className="muted small">
        最高週＝上映後第一個完整週起，票房最高的一週（不用上映第一週：上映當週常不滿 7 天，也有片先小規模上映再全面上映）。
        最高週前後碰到缺週、或官方週表明顯少列的片不算；{cutoff} 以後上映的片還在賣，倍數會再長，不列入。只含累計破千萬的片。
      </p>
      <p className="source small">資料來源：{box.source}。</p>
    </>
  )
}
