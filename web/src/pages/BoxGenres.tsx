// 院線票房・類型（2026-12-24；12-25 併進「產地與類型」的分頁籤）：各類型每年的票房占比、破億片數，以及各類型的中位數成績。
// 資料：boxoffice_weekly.json 的 films（2017-10-02 以後上映、累計破千萬）；類型與重複登記由 scripts/boxoffice_genres.py 處理。
// 主類型＝一部片只算一次（占比加總 100%）；所有類型＝每個類型都算（加總會超過 100%）
import { useMemo, type ReactNode } from 'react'
import type { BoxFilm, BoxOffice } from '../data/types'
import { groupLabel } from '../data/design'
import { Select } from '../components/ui'
import { DownloadCsv, linesToRows, pctFmt } from '../components/charts'
import { AsTable, Columns, Readout, usePick } from '../components/viz'
import { GenreDots } from './BoxHits'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import { NO_GENRE } from '../data/boxFilter'
import './box.css'

const HIT = 1e8
const MINIS = 12           // 小圖畫總票房最高的幾類，其餘看表
const RUNNING_DAYS = 70    // 上映不到 10 週還在賣，不進中位數（與「長尾與跌幅」頁相同）
const MIN_N = 5            // 少於 5 部不算中位數
const label = (g: string) => (g === 'TW' ? '國片' : groupLabel(g, 'film'))
const total = (f: BoxFilm) => f.total
const sum = (l: BoxFilm[]) => l.reduce((s, f) => s + total(f), 0)
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

/** part：share＝票房占比、compare＝類型比較、hits＝破億片數；sw 是放在篩選列最前面的切換 */
export function Genres({ box, part, sw }: { box: BoxOffice; part: 'share' | 'compare' | 'hits'; sw?: ReactNode }) {
  const [mode, setMode] = useQueryParam('mode', 'all')
  const [group, setGroup] = useQueryParam('group', '')
  const all = mode !== 'main'
  const view = useMemo(() => {
    const pool = box.films.filter(f => f.release >= '2018' && (!group || f.group === group))
    const years = [...new Set(box.films.map(f => f.release.slice(0, 4)))].filter(y => y >= '2018').sort()
    const of = (f: BoxFilm) => (!f.genres.length ? [NO_GENRE] : all ? f.genres : [f.genres[0]])
    const cutoff = new Date(Date.parse(`${box.through.week_end}T00:00:00Z`) - RUNNING_DAYS * 86400000).toISOString().slice(0, 10)
    const yearAll = years.map(y => pool.filter(f => f.release.startsWith(y)))
    const rows = [...box.genre_vocab, NO_GENRE].map(g => {
      const films = pool.filter(f => of(f).includes(g))
      const done = films.filter(f => f.release <= cutoff)
      const mult = done.flatMap(f => (f.multiple == null ? [] : [f.multiple]))
      return {
        g, films, sum: sum(films), byYear: years.map(y => films.filter(f => f.release.startsWith(y))),
        done: done.length, hits: done.filter(f => total(f) >= HIT).length,
        median: done.length >= MIN_N ? med(done.map(total)) : null, mult: mult.length >= MIN_N ? med(mult) : null,
      }
    }).filter(r => r.films.length).sort((a, b) => b.sum - a.sum)
    return { pool, years, yearAll, rows, cutoff }
  }, [box, group, all])
  const { pool, years, yearAll, rows, cutoff } = view
  const share = (l: BoxFilm[], i: number) => (yearAll[i].length ? sum(l) / sum(yearAll[i]) : null)
  const last = years[years.length - 1]
  const xKeys = years.map(y => (y === last ? `${y}*` : y))
  const find = (g: string, y?: string, min?: number) => href('/boxoffice/film', { genre: g, main: all || g === NO_GENRE ? '' : '1', group, from: y ?? '2018', to: y, min: String(min ?? box.film_min), sort: 'total' })
  const names = (l: BoxFilm[]) => l.slice(0, 8).map(f => `${f.name} ${money(total(f))}`).join('、') + (l.length > 8 ? `…共 ${l.length} 部` : '')
  const maxHits = Math.max(1, ...rows.flatMap(r => r.byYear.map(l => l.filter(f => total(f) >= HIT).length)))
  const where = group ? `${label(group)}・` : ''
  const head = <thead><tr><th>類型</th>{xKeys.map(y => <th key={y}>{y}</th>)}</tr></thead>
  return (
    <>
      <div className="controls filter-row">
        {sw}
        <Select label="產地" value={group} onChange={setGroup} options={[{ value: '', label: '全部' }, ...box.groups.map(g => ({ value: g, label: label(g) }))]} />
        <Select label="算法" value={mode} onChange={setMode} options={[{ value: 'all', label: '所有類型（一部可算好幾類）' }, { value: 'main', label: '只算主類型（一部算一次）' }]} />
      </div>
      {pool.length === 0 && <p className="status">沒有符合的片。</p>}
      {pool.length > 0 && part === 'share' && <>
          <div className="chart-head">
            <h2>{where}各類型票房占比（每年）</h2>
            <DownloadCsv name={`院線類型票房占比${group ? `-${label(group)}` : ''}`} header={['上映年', ...rows.map(r => r.g)]} rows={linesToRows(xKeys, rows.map(r => ({ key: r.g, label: r.g, values: r.byYear.map(share) })))} />
          </div>
          <GenreMinis rows={rows.filter(r => r.g !== NO_GENRE).slice(0, MINIS).map(r => ({ g: r.g, href: find(r.g), values: r.byYear.map(share) }))} years={years} find={find} />
          <AsTable label="看全部類型的數字表"><div className="scroll-x"><table className="trend genre-table">{head}
            <tbody>
              {rows.map(r => <tr key={r.g}><td className="name"><a href={find(r.g)}>{r.g}</a></td>
                {r.byYear.map((l, i) => { const s = share(l, i); return (
                  <td key={i} title={l.length ? `NT$ ${money(sum(l))}：${names(l)}` : undefined}>
                    <span className="bar" style={{ width: `${Math.round((s ?? 0) * 100)}%` }} />
                    <span className="bar-label">{l.length && s != null ? <a href={find(r.g, years[i])}>{(s * 100).toFixed(1)}%</a> : '—'}</span></td>) })}</tr>)}
              <tr><td className="name">合計票房</td>{yearAll.map((l, i) => <td key={i}>{l.length ? money(sum(l)) : '—'}</td>)}</tr>
              <tr className="muted"><td>片數</td>{yearAll.map((l, i) => <td key={i}>{l.length}</td>)}</tr>
            </tbody></table></div></AsTable>
          <p className="muted small table-note">占比＝該類型的累計票房 ÷ 同年上映、破千萬的片合計。圖只畫總票房最高的 {Math.min(MINIS, rows.length)} 類，每張同一把尺。{all && '一部片有幾個類型就算幾次，直欄加總會超過 100%。'}點類型名稱或表裡的數字看是哪些片。</p>
      </>}
      {pool.length > 0 && part === 'hits' && <>
          <div className="chart-head">
            <h2>{where}各類型每年的破億片數</h2>
            <DownloadCsv name={`院線類型破億片數${group ? `-${label(group)}` : ''}`} header={['類型', ...xKeys]} rows={rows.map(r => [r.g, ...r.byYear.map(l => l.filter(f => total(f) >= HIT).length)])} />
          </div>
          <div className="scroll-x"><table className="crosstab genre-table">
            <thead><tr><th>類型</th>{xKeys.map(y => <th key={y}>{y}</th>)}<th>合計</th></tr></thead>
            <tbody>
              {rows.map(r => <tr key={r.g}><td className="name">{r.g}</td>
                {r.byYear.map((l, i) => { const h = l.filter(f => total(f) >= HIT); return (
                  <td key={i} title={names(h) || undefined} style={{ background: h.length ? `color-mix(in srgb, var(--accent) ${Math.round(6 + 44 * h.length / maxHits)}%, transparent)` : undefined }}>
                    {h.length ? <a href={find(r.g, years[i], HIT)}>{h.length}</a> : <span className="muted">0</span>}</td>) })}
                <td>{r.films.filter(f => total(f) >= HIT).length}</td></tr>)}
              <tr><td className="name">全部</td>{yearAll.map((l, i) => <td key={i}>{l.filter(f => total(f) >= HIT).length}</td>)}<td>{pool.filter(f => total(f) >= HIT).length}</td></tr>
            </tbody></table></div>
          <p className="muted small table-note">{all ? '一部片有幾個類型就算幾次，所以「全部」會比各類型相加少。' : '一部片只算在主類型。'}點數字看是哪些片。</p>
      </>}
      {pool.length > 0 && part === 'compare' && <>
          <div className="chart-head"><h2>{where}各類型的片通常賣多少（2018 年起上映）</h2></div>
          <GenreDots rows={rows.filter(r => r.done >= MIN_N).map(r => ({ g: r.g, href: find(r.g), median: r.median, films: r.films.filter(f => f.release <= cutoff) }))} />
          <AsTable label="看數字表（破億比例、長尾倍數、最賣的 3 部）"><div className="scroll-x"><table className="box genre-table">
            <thead><tr><th>類型</th><th className="num">片數</th><th className="num">累計中位數</th><th className="num">破億比例</th><th className="num">長尾倍數中位數</th><th>最賣的 3 部</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r.g}>
              <td className="name"><a href={find(r.g)}>{r.g}</a></td><td className="num">{r.done}</td>
              <td className="num">{r.median == null ? '—' : money(r.median)}</td>
              <td className="num">{r.done >= MIN_N ? pctFmt(r.hits / r.done) : '—'}</td>
              <td className="num">{r.mult == null ? '—' : `${r.mult.toFixed(1)} 倍`}</td>
              <td className="name small">{[...r.films].sort((a, b) => total(b) - total(a)).slice(0, 3).map(f => `${f.name}（${money(total(f))}）`).join('、')}</td></tr>)}</tbody>
          </table></div></AsTable>
          <p className="muted small table-note">片數、中位數、比例不含上映不到 10 週的片；不到 {MIN_N} 部不算。長尾倍數＝累計 ÷ 最高週，越高代表賣得越久。
            只收破千萬的片，所以這是「已經賣到千萬的片」之間的比較，不能當成某類型的成功率。想看單片撐多久：<a href={href('/boxoffice/legs')}>長尾與跌幅</a>。</p>
      </>}
      <p className="muted small">只算累計破 {money(box.film_min)} 的片，共 {pool.length} 部，依上映年。{!all && '主類型把多數科幻片算進「動作冒險」，看科幻請改選「所有類型」。'}* {last} 年還沒過完，片子也還在上映。2020–2022 疫情年。類型來自 TMDB：有動畫、紀錄就歸那一類，其餘主要看 TMDB 列的順序；演唱會電影多半歸在紀錄或音樂。
        同一部片重複登記只算一次；隔很久的重映另算一部。</p>
    </>
  )
}

/** 每個類型一張小圖、同一把尺：4 條以上的線會糾在一起，分開看才讀得出哪類在長大 */
function GenreMinis({ rows, years, find }: { rows: { g: string; href: string; values: (number | null)[] }[]; years: string[]; find: (g: string, y?: string) => string }) {
  const last = years[years.length - 1]
  const pick = usePick(last)
  const i = Math.max(0, years.indexOf(pick.cur))
  const max = Math.max(0.05, ...rows.flatMap(r => r.values.map(v => v ?? 0)))
  const best = [...rows].sort((a, b) => (b.values[i] ?? 0) - (a.values[i] ?? 0)).slice(0, 4)
  return (
    <>
      <Readout><b>{years[i]} 年{years[i] === last && '（到目前）'}</b>{best.map(r => <span key={r.g}><a href={find(r.g, years[i])}>{r.g}</a> {pctFmt(r.values[i] ?? 0)}</span>)}</Readout>
      <div className="minis">{rows.map(r => (
        <div key={r.g}><div className="mini-title"><a href={r.href}>{r.g}</a><span>{r.values[i] == null ? '—' : pctFmt(r.values[i]!)}</span></div>
          <Columns label={`${r.g}每年票房占比`} pick={pick} height={62} max={max} sparse={years.length - 1} cols={years.map((y, k) => ({ key: y, label: y, v: r.values[k] ?? 0, aria: `${y} 年 ${pctFmt(r.values[k] ?? 0)}` }))} /></div>
      ))}</div>
    </>
  )
}
