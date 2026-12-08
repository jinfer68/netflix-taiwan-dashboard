// 院線票房・單片頁（2026-12-08）：一部片每週怎麼賣。沒指定片時是找片頁。
// 走勢（週票房，對照「一般片」照同週次中位數跌）→ 院數與院均 → 逐週明細
// 資料：boxoffice_films.json（逐週）、boxoffice_weekly.json（口碑基準 bench）。週末票房不在週公告裡，不做（2026-12-08 使用者決定）
import { useMemo, useState } from 'react'
import { useData } from '../data/load'
import type { BoxFilmDetail, BoxOffice } from '../data/types'
import { groupColor, groupLabel } from '../data/design'
import { Limit, PageHead, Status, Tabs } from '../components/ui'
import { DownloadCsv, LineChart } from '../components/charts'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import './box.css'

const label = (g: string) => (g === 'TW' ? '國片' : groupLabel(g, 'film'))
const pctText = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(Math.round(r * 100))}%`
const md = (d: string) => d.slice(5).replace('-', '/')
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

export default function BoxFilmPage() {
  const [id] = useQueryParam('id', '')
  const { data, error } = useData('boxoffice_films', 'boxoffice_weekly')
  if (!data) return <Status error={error} />
  const film = id ? data.boxoffice_films.films[id] : undefined
  if (!film) return <Finder films={data.boxoffice_films.films} notFound={!!id} />
  return <Film f={film} bench={data.boxoffice_weekly.bench} missing={data.boxoffice_films.missing_weeks} through={data.boxoffice_films.through.week_start} source={data.boxoffice_weekly.source} />
}

function Finder({ films, notFound }: { films: Record<string, BoxFilmDetail>; notFound: boolean }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return Object.entries(films).filter(([, f]) => !k || [f.name, ...f.aliases].some(n => n.toLowerCase().includes(k)))
      .sort((a, b) => b[1].release.localeCompare(a[1].release) || b[1].total - a[1].total)
  }, [films, q])
  return (
    <>
      <PageHead title="單片走勢" note="找一部片，看它每週怎麼賣。收 2017 年 10 月起上映、累計破千萬的片，加上近幾週進前十的片。" />
      {notFound && <p className="muted">找不到這部片（可能是網址打錯，或資料更新後代號變了），請重新搜尋。</p>}
      <input className="finder-search" value={q} onChange={e => setQ(e.target.value)} autoFocus placeholder="輸入片名，例如：鬼滅之刃、陽光女子合唱團" aria-label="搜尋電影" />
      <Limit n={15} items={list}>{rows => (
        <div className="scroll-x"><table className="box">
          <thead><tr><th>片名</th><th>產地</th><th>上映</th><th className="num">累計</th></tr></thead>
          <tbody>{rows.map(([k, f]) => (
            <tr key={k}><td className="name"><a href={href('/boxoffice/film', { id: k })}>{f.name}</a></td>
              <td><span className="group-tag" style={{ background: groupColor(f.group) }}>{label(f.group)}</span></td>
              <td>{f.release}</td><td className="num">{money(f.total)}</td></tr>
          ))}</tbody>
        </table></div>
      )}</Limit>
      <p className="muted small">共 {list.length} 部，依上映日由新到舊。</p>
    </>
  )
}

function Film({ f, bench, missing, through, source }: { f: BoxFilmDetail; bench: BoxOffice['bench']; missing: string[]; through: string; source: string }) {
  const miss = new Set(missing)
  const byWeek = new Map(f.weeks.map(w => [w[0], w]))
  // 從第一筆到最後一筆連續排週；中間缺的週（公告缺檔、疫情停映）留空，沒放映的週記 0
  const span: string[] = []
  for (let d = f.weeks[0][0]; d <= f.weeks[f.weeks.length - 1][0]; d = addDays(d, 7)) span.push(d)
  const rows = span.map((ws, i) => {
    const w = byWeek.get(ws)
    const prev = i > 0 ? byWeek.get(span[i - 1]) : undefined
    const ch = w && prev && !miss.has(span[i - 1]) && prev[1] ? w[1] / prev[1] - 1 : null
    const no = w?.[4] ?? null
    const med = no != null && no >= 3 ? bench.median[String(Math.min(no, bench.max_week))] : undefined
    return { ws, w, missing: miss.has(ws), ch, med, no }
  })
  // 一般片走勢：從最高週起，照同週次的中位數跌幅往下推（只畫到片子最後一週）
  const pkI = f.peak_week ? span.indexOf(f.peak_week) : -1
  const typical = span.map(() => null as number | null)
  if (pkI >= 0 && f.peak) {
    let v = f.peak, no = rows[pkI].no ?? 2
    typical[pkI] = v / 1e4
    for (let i = pkI + 1; i < span.length; i++) {
      no += 1
      const m = bench.median[String(Math.min(Math.max(no, 3), bench.max_week))]
      if (m == null) break
      v *= 1 + m
      typical[i] = v / 1e4
    }
  }
  const x = span.map(md)
  const amt = rows.map(r => (r.missing ? null : (r.w?.[1] ?? 0) / 1e4))
  const top = Math.max(1, ...amt.filter((v): v is number => v != null), ...typical.filter((v): v is number => v != null))
  const step = top > 20000 ? 10000 : top > 5000 ? 2000 : top > 1000 ? 500 : top > 200 ? 100 : 50
  const yMax = Math.ceil(top / step) * step
  const th = rows.map(r => (r.missing ? null : r.w?.[3] ?? null))
  const thMax = Math.max(10, ...th.filter((v): v is number => v != null))
  const avg = rows.map(r => (r.w && r.w[3] ? r.w[1] / r.w[3] / 1e4 : null))
  const avgMax = Math.max(1, ...avg.filter((v): v is number => v != null))
  const bestRank = Math.min(...f.weeks.map(w => w[6] ?? 99))
  const top10 = f.weeks.filter(w => w[6] != null && w[6] <= 10).length
  const running = f.weeks[f.weeks.length - 1][0] >= addDays(through, -7)
  const color = groupColor(f.group)
  return (
    <>
      <PageHead title={f.name} note={<>
        <span className="group-tag" style={{ background: color }}>{label(f.group)}</span> {f.country}・{f.release} 上映
        {f.aliases.filter(a => a !== f.name).length > 0 && `・也登記為 ${f.aliases.filter(a => a !== f.name).join('、')}`}　<a href={href('/boxoffice/film')}>找別部片</a></>} />
      <div className="kpis">
        <div><span>累計票房</span><b>NT$ {money(f.total)}</b><small className="muted">{running ? '還在上映，數字會再長' : `上映 ${f.weeks.length} 週`}</small></div>
        <div><span>最高週</span><b>{f.peak ? `NT$ ${money(f.peak)}` : '—'}</b>
          <small className="muted">{f.peak_week ? `${md(f.peak_week)} 那週${f.next != null ? `，隔週 ${pctText(f.next)}` : ''}` : '最高週前後碰到缺週，不算'}</small></div>
        <div><span>長尾倍數</span><b>{f.multiple != null ? `${f.multiple.toFixed(1)} 倍` : '—'}</b>
          <small className="muted">{running ? '還在上映，倍數會再長' : '累計 ÷ 最高週；2023 年起中位數約 3.7 倍'}</small></div>
        <div><span>最佳名次</span><b>{bestRank < 99 ? `第 ${bestRank} 名` : '—'}</b><small className="muted">進前十 {top10} 週</small></div>
      </div>
      <Tabs tabs={[
        { key: 'trend', label: '每週票房', content: <>
          <div className="chart-head">
            <h2>每週票房（萬）</h2>
            <DownloadCsv name={`院線單片-${f.name}`} header={['週一', '週日', '上映第幾週', '當週名次', '週票房', '票數', '院數', '累計', '缺週']}
              rows={rows.map(r => [r.ws, addDays(r.ws, 6), r.no, r.w?.[6], r.missing ? null : r.w?.[1] ?? 0, r.w?.[2], r.w?.[3], r.w?.[5], r.missing ? '缺' : ''])} />
          </div>
          <LineChart label={`${f.name}每週票房`} x={x} min={0} max={yMax} ticks={[0, yMax / 2, yMax]} fmt={v => Math.round(v).toLocaleString()} height={260}
            shade={rows.map(r => r.missing)} shadeLabel="缺週"
            lines={[{ key: 'film', label: f.name, values: amt, color }, ...(pkI >= 0 ? [{ key: 'typ', label: '一般片', values: typical }] : [])]} />
          <p className="muted small">「一般片」＝從這部片的最高週起，每週照 {bench.from.slice(0, 4)} 年起同樣上映第幾週的片的中位數跌幅往下推；實線高過它代表比一般撐得久。
            第 1 週常不滿 7 天（週間上映）。缺週＝官方週公告缺檔或疫情停映，不補。</p>
        </> },
        { key: 'theaters', label: '院數與院均', content: <>
          <h2>上映院數</h2>
          <LineChart label="上映院數" x={x} min={0} max={Math.ceil(thMax / 10) * 10} ticks={[0, Math.ceil(thMax / 10) * 5, Math.ceil(thMax / 10) * 10]} height={150}
            shade={rows.map(r => r.missing)} shadeLabel="缺週" lines={[{ key: 'th', label: '院數', values: th, color }]} />
          <h2>院均（萬）</h2>
          <LineChart label="院均票房" x={x} min={0} max={Math.ceil(avgMax)} ticks={[0, Math.ceil(avgMax)]} fmt={v => `${v}`} height={150}
            shade={rows.map(r => r.missing)} shadeLabel="缺週" lines={[{ key: 'avg', label: '院均', values: avg, color }]} />
          <p className="muted small">院均＝週票房 ÷ 上映院數。院數減少但院均撐住，代表留下來的戲院還賣得動。補回的上映當週沒有院數。</p>
        </> },
        { key: 'table', label: '逐週明細', content: (
          <Limit n={15} items={rows}>{shown => <div className="scroll-x"><table className="box">
            <thead><tr><th>週</th><th className="num">第幾週</th><th className="num">名次</th><th className="num">週票房</th><th className="num">比上週</th>
              <th className="num">一般</th><th className="num">院數</th><th className="num">院均</th><th className="num">票數</th><th className="num">累計</th></tr></thead>
            <tbody>{shown.map(r => (
              <tr key={r.ws}>
                <td>{md(r.ws)}–{md(addDays(r.ws, 6))}</td>
                {r.missing ? <td colSpan={9} className="muted">缺（官方週公告沒有這週）</td>
                  : !r.w ? <td colSpan={9} className="muted">這週沒有票房</td>
                  : <>
                    <td className="num">{r.no ?? '—'}</td>
                    <td className="num">{r.w[6] ?? '—'}</td>
                    <td className="num">{money(r.w[1])}{r.w[7] ? <sup>＊</sup> : null}</td>
                    <td className={`num ${r.ch == null ? 'muted' : r.ch >= 0 ? 'up' : ''}`}>{r.ch == null ? '—' : pctText(r.ch)}</td>
                    <td className="num muted">{r.med == null ? '—' : pctText(r.med)}</td>
                    <td className="num">{r.w[3] ?? <span className="muted">缺</span>}</td>
                    <td className="num">{r.w[3] ? money(Math.round(r.w[1] / r.w[3])) : '—'}</td>
                    <td className="num">{r.w[2] ? money(r.w[2]) : '—'}</td>
                    <td className="num">{money(r.w[5])}</td>
                  </>}
              </tr>
            ))}</tbody>
          </table></div>}</Limit>
        ) },
      ]} />
      <p className="muted small">「一般」＝同樣上映第幾週的片一般比上週的變化（第 3 週起）。＊ 上映當週由下一週的官方累計相減補回，沒有票數與院數。
        累計含事後補報，會比各週加總略高。週末票房不在每週公告裡，這頁沒有。</p>
      <p className="source small">資料來源：{source}。</p>
    </>
  )
}
