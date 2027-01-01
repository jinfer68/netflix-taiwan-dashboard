// 院線票房・本週（2026-12-07；12-31 改成可互動）：給發行、戲院、片商看的週報。
// 週柱（點一根換一週，2017-10 起都能看）→ 大盤與票房被誰拿走 → 我的追蹤 → 排行（換看法、換排序）／名次走勢／新片，右邊是選到的那部片。
// 比上週的判斷（2026-12-08 使用者：不另開一欄、不叫口碑）：跟「同樣上映第幾週」的片的中位數比，寫成「掉得較慢／較快」。原本只用紅黑色區分，紅色負數容易看成壞消息，手機也看不到滑鼠說明。
// 資料：boxoffice_weekly.json；更早的週、單片走勢、追蹤清單才載入 boxoffice_films.json
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useData } from '../data/load'
import type { BoxEntry, BoxFilms, BoxOffice, BoxWeek as Week } from '../data/types'
import { groupColor } from '../data/design'
import { PageHead, Select, Status, Tabs } from '../components/ui'
import { DownloadCsv } from '../components/charts'
import { Columns, Readout, Seg, SplitBar, useNarrow, usePick, useWidth, type Col } from '../components/viz'
import { FollowButton } from '../components/FollowButton'
import { useFollow } from '../data/follow'
import { addWeeks, buildWeek, versusTypical, weekEnd } from '../data/boxWeek'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import './box.css'

const md = (d: string) => d.slice(5).replace('-', '/')
const span = (ws: string) => `${md(ws)}–${md(weekEnd(ws))}`
const pctText = (r: number) => Math.round(r * 100) === 0 ? '0%' : `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(Math.round(r * 100))}%`
const ratio = (a: number, b: number | null | undefined) => (b ? a / b - 1 : null)
const nation = (c: string) => (c === '中華民國' ? '國片' : c)
const WIDE = 1000   // 比這窄就把單片卡片收進排行裡（box.css 同一個數字）
const TREND = 8   // 名次走勢往前看幾週
const keyOf = (e: { id?: string; name: string }) => e.id ?? e.name

export default function BoxWeek() {
  const { data, error } = useData('boxoffice_weekly')
  return data ? <Page box={data.boxoffice_weekly} /> : <Status error={error} />
}

function Page({ box }: { box: BoxOffice }) {
  const [asked, setWeek] = useQueryParam('week', '')
  const all = box.series.week
  const newest = all[all.length - 1]
  const ws = all.includes(asked) ? asked : newest
  const follow = useFollow()
  // 名次走勢往前 8 週、名次升降要上一週：只要有一週不在現成的 12 週裡，就用單片檔拼
  const inHand = (d: string) => box.weeks.some(w => w.week_start === d)
  const need = !inHand(ws) || follow.length > 0
  const films = useData(...(need ? ['boxoffice_films' as const] : []))
  const detail = need ? films.data?.boxoffice_films ?? null : null
  const get = (d: string) => box.weeks.find(w => w.week_start === d) ?? (detail && buildWeek(d, box, detail))
  const week = useMemo(() => get(ws), [ws, box, detail])
  const latest = ws === newest
  const step = (n: number) => { const to = all[all.indexOf(ws) + n]; if (to) setWeek(to === newest ? '' : to) }
  return (
    <>
      <PageHead title={`${latest ? '院線本週' : `${ws.slice(0, 4)} 年`} ${span(ws)}`} note="全國電影院週一到週日的票房，國家影視聽中心每週一公告上一週。點下面的柱子可以換週。">
        <button className="step" onClick={() => step(-1)} disabled={ws === all[0]}>← 前一週</button>
        <button className="step" onClick={() => step(1)} disabled={latest}>後一週 →</button>
        {!latest && <button className="step" onClick={() => setWeek('')}>回到最新</button>}
      </PageHead>
      {asked && asked !== ws && <p className="small muted" role="status">沒有 {asked} 那週的資料，先顯示最新一週。</p>}
      <WeekRail box={box} ws={ws} onPick={w => setWeek(w === newest ? '' : w)} />
      {week ? <Body box={box} week={week} get={get} detail={detail} follow={follow} /> : <Status error={films.error} />}
      <p className="source small">資料來源：{box.source}。週票房加總會略低於累計：累計含事後補報，週表不回補。</p>
    </>
  )
}

/** 一根柱子一週，點了換週；預設看近一年，也可以翻到任何一年 */
function WeekRail({ box, ws, onPick }: { box: BoxOffice; ws: string; onPick: (w: string) => void }) {
  const s = box.series
  const newest = s.week[s.week.length - 1], from = addWeeks(newest, -51)
  const home = ws >= from ? '' : ws.slice(0, 4)
  const [range, setRange] = useState(home)
  useEffect(() => { if (range ? !ws.startsWith(range) : ws < from) setRange(home) }, [ws])
  const [hov, onHover] = useState<string | null>(null)
  useEffect(() => onHover(null), [ws])   // 換週後讀數一定回到現在這週
  const years = [...new Set(s.week.map(w => w.slice(0, 4)))].reverse()
  const cols = useMemo<Col[]>(() => {
    const at = new Map(s.week.map((w, i) => [w, i]))
    const first = range ? s.week.find(w => w.startsWith(range))! : from
    const last = range ? [...s.week].reverse().find(w => w.startsWith(range))! : newest
    const out: Col[] = []
    for (let d = first; d <= last; d = addWeeks(d, 1)) {
      const i = at.get(d)
      out.push({ key: d, v: i == null ? null : s.total[i], faint: d in box.low_weeks, label: !out.length || d.slice(5, 7) !== addWeeks(d, -1).slice(5, 7) ? `${Number(d.slice(5, 7))}月` : '',
        aria: `${d} 那週，${i == null ? '缺資料' : `全部電影合計 ${money(s.total[i])}，冠軍 ${s.top1[i]} ${money(s.top1_amount[i])}`}` })
    }
    out.forEach((c, i) => { if (c.label && out.slice(i + 1, i + 3).some(n => n.label)) c.label = '' })   // 開頭那個月只剩一兩週時不標，免得兩個月份疊在一起
    return out
  }, [box, range])
  const cur = hov ?? ws, i = s.week.indexOf(cur)
  return (
    <section className="rail" aria-label="選一週">
      <div className="rail-head">
        <Readout><b>{cur.slice(0, 4)}/{span(cur)}</b><b>{i < 0 ? '缺資料' : `全部電影合計 ${money(s.total[i])}`}{cur in box.low_weeks && '＊'}</b>{i >= 0 && <span>冠軍 {s.top1[i]}（{money(s.top1_amount[i])}）</span>}</Readout>
        <Select label="柱子範圍" value={range} onChange={v => { setRange(v); if (v ? !ws.startsWith(v) : ws < from) onPick(v ? [...s.week].reverse().find(w => w.startsWith(v))! : newest) }}
          options={[{ value: '', label: '近一年' }, ...years.map(y => ({ value: y, label: `${y} 年` }))]} />
      </div>
      <Columns label="每週大盤，選一週" cols={cols} height={56} min={13} pick={{ cur, pin: ws, onHover, onPick: k => { if (s.week.includes(k)) onPick(k) } }} />
    </section>
  )
}

function Body({ box, week, get, detail, follow }: { box: BoxOffice; week: Week; get: (d: string) => Week | null; detail: BoxFilms | null; follow: string[] }) {
  const narrow = useNarrow(WIDE)
  const [chosen, setChosen] = useState('')
  const people = [...week.top, ...week.new.filter(n => !week.top.some(t => keyOf(t) === keyOf(n)))]
  const has = people.some(p => keyOf(p) === chosen)
  const sel = has ? chosen : narrow ? '' : week.top[0] ? keyOf(week.top[0]) : ''   // 手機一開始不展開，先看完整排行
  const toggle = (k: string) => setChosen(k === sel && narrow ? '' : k)
  const entry = week.top.find(t => keyOf(t) === sel)
  const fresh = week.new.find(t => keyOf(t) === sel)
  const panel = sel && (entry || fresh) ? <FilmPanel key={sel} box={box} week={week} id={entry?.id ?? fresh?.id} name={(entry ?? fresh)!.name} country={(entry ?? fresh)!.country} group={(entry ?? fresh)!.group} entry={entry} /> : null
  const low = (n: number) => addWeeks(week.week_start, n) in box.low_weeks
  const [lowNow, lowPrev, lowLy] = [low(0), low(-1), low(-52)]
  const change = (now: number, was: number | null, label: string) => { const r = ratio(now, was); return <span className={r == null ? 'muted' : ''}>{label} {r == null ? '缺' : pctText(r)}</span> }
  const rest = week.total - week.top.reduce((a, e) => a + e.amount, 0)
  const parts = [...week.top.map(e => ({ key: keyOf(e), label: e.name, v: e.amount, color: groupColor(e.group) })),
    ...(rest > 0 ? [{ key: '其他', label: `其他 ${Math.max(0, week.films - week.top.length)} 部`, v: rest, color: 'var(--muted)' }] : [])]
  const [hov, onHover] = useState<string | null>(null)
  const seen = parts.find(p => p.key === (hov ?? sel))
  const split = (
    <section className="who" aria-label="票房被誰拿走">
      <h3>這週的票房被誰拿走　<span className="muted">{seen ? `${seen.label} ${money(seen.v)}，占 ${(seen.v / week.total * 100).toFixed(1)}%` : '顏色＝產地，點色塊看那部片'}</span></h3>
      <SplitBar label="各片占大盤" parts={parts} text={(p, r) => `${p.label} ${Math.round(r * 100)}%`} pick={{ cur: hov ?? sel, pin: sel, onHover, onPick: k => { if (k !== '其他') setChosen(k) } }} />
    </section>
  )
  return (
    <>
      <div className="week-sum">
        <div className="week-total"><span>大盤（全部電影合計）</span><b>NT$ {money(week.total)}{lowNow && '＊'}</b>
          <small>{week.complete ? <>{change(week.total, week.prev_total, '比上週')}　{change(week.total, week.ly_total, '比去年同週')}</> : <span className="muted">當週新片還沒補齊，先不比漲跌</span>}</small>
          <small className="muted">上映 {week.films} 部{week.tickets > 0 && (week.ticketed < week.total * 0.95 ? '・部分新片還沒有票數' : `・${money(week.tickets)}人次・平均 ${Math.round(week.ticketed / week.tickets)} 元`)}</small></div>
        {split}
      </div>
      {(lowNow || lowPrev || lowLy) && <p className="small muted">＊ {[lowNow && `這週不完整：官方週表至少少列 ${money(box.low_weeks[week.week_start])}，大盤、名次與漲跌都偏低`,
        lowPrev && '上週不完整、數字偏低，「比上週」會偏高', lowLy && '去年同週不完整、數字偏低，「比去年同週」會偏高'].filter(Boolean).join('；')}。數字照官方，不補。</p>}
      {follow.length > 0 && <Following ids={follow} detail={detail} week={week} pickable={k => people.some(p => keyOf(p) === k)} onPick={setChosen} />}
      <div className={`week-main${panel && !narrow ? ' with-panel' : ''}`}>
        <Tabs tabs={[
          { key: 'rank', label: '排行', content: <Ranking box={box} week={week} prev={get(addWeeks(week.week_start, -1))} sel={sel} toggle={toggle} inline={narrow ? panel : null} /> },
          { key: 'trend', label: `近 ${TREND} 週名次`, content: <><RankTrend box={box} week={week} get={get} loaded={!!detail} sel={sel} onPick={setChosen} />{narrow && panel}</> },
          { key: 'new', label: `新片 ${week.new.length}`, content: <><NewFilms week={week} recent={box.weeks.includes(week)} sel={sel} toggle={toggle} />{narrow && panel}</> },
        ]} />
        {!narrow && panel}
      </div>
      <ShareWeek week={week} low={lowNow} />
    </>
  )
}

const METRICS = [{ value: '', label: '週票房' }, { value: 'change', label: '比上週' }, { value: 'avg', label: '院均' }, { value: 'theaters', label: '院數' }, { value: 'cum', label: '累計' }]

/** 排行：切換看法時條長與排序一起換；週票房多畫一條「上週」刻度，比上週多畫「一般會掉到哪」 */
function Ranking({ box, week, prev, sel, toggle, inline }: { box: BoxOffice; week: Week; prev: Week | null; sel: string; toggle: (k: string) => void; inline: ReactNode }) {
  const [metric, setMetric] = useQueryParam('by', '')
  const m = METRICS.some(x => x.value === metric) ? metric : ''
  const val = (e: BoxEntry): number | null => m === 'change' ? ratio(e.amount, e.prev_amount) : m === 'avg' ? (e.theaters ? e.amount / e.theaters : null) : m === 'theaters' ? e.theaters : m === 'cum' ? e.cum_amount : e.amount
  const text = (e: BoxEntry) => { const v = val(e); return v == null ? (m === 'change' ? '—' : '缺') : m === 'change' ? pctText(v) : m === 'theaters' ? `${v} 院` : money(Math.round(v)) }
  const rows = [...week.top].sort((a, b) => (m ? (val(b) ?? -Infinity) - (val(a) ?? -Infinity) : 0) || a.rank - b.rank)
  const top = Math.max(1, ...rows.map(e => Math.max(val(e) ?? 0, m === '' ? e.prev_amount ?? 0 : 0)))
  const lack = Array.from({ length: 10 }, (_, i) => i + 1).filter(r => !week.top.some(e => e.rank === r))
  const hint = { '': '黑色刻度＝這部片上週賣多少。', change: '從中線往左是掉、往右是漲；黑色刻度＝同樣上映第幾週的片一般會掉到哪裡。', avg: '院均＝週票房 ÷ 上映院數，同樣一間戲院誰賣得比較好。', theaters: '黑色刻度＝上週的院數。', cum: '上映到這週為止的累計票房。' }[m]
  return (
    <>
      <div className="rank-tools"><Seg label="排行看什麼" value={m} options={METRICS} onChange={setMetric} /><span className="small muted">{hint}</span></div>
      <ol className="rank-list">
        {rows.map(e => {
          const k = keyOf(e), v = val(e), ch = ratio(e.amount, e.prev_amount), vs = versusTypical(e, box.bench)
          const was = prev?.top.find(p => keyOf(p) === k)?.rank
          const color = groupColor(e.group)
          const mark = m === '' ? e.prev_amount : m === 'theaters' ? e.prev_theaters : null
          const pos = (r: number) => 50 + Math.max(-1, Math.min(1, r)) * 50
          return (
            <li key={k} className={k === sel ? 'sel' : ''}>
              <button type="button" className="rank-row" aria-expanded={k === sel} onClick={() => toggle(k)}>
                <span className="rk">{e.rank}{prev && !e.new && <small className="muted">{was == null ? '' : was > e.rank ? `▲${was - e.rank}` : was < e.rank ? `▼${e.rank - was}` : ''}</small>}</span>
                <span className="nm">{e.name}{e.new && <span className="flag flag-new">新上映</span>}{e.rerun && <span className="flag">重映</span>}
                  <small className="muted"><i style={{ background: color }} />{nation(e.country)}{e.week_no != null && !e.rerun && e.week_no <= 52 ? `・第 ${e.week_no} 週` : ''}{e.theaters != null ? `・${e.theaters} 院` : ''}</small></span>
                <span className={`tr${m === 'change' ? ' mid' : ''}`}>
                  {v != null && (m === 'change'
                    ? <><i style={{ background: color, left: `${Math.min(50, pos(v))}%`, width: `${Math.abs(pos(v) - 50)}%` }} />{vs && <em style={{ left: `${pos(vs.med)}%` }} />}</>
                    : <><i style={{ background: color, width: `${(v / top) * 100}%` }} />{mark != null && <em style={{ left: `${Math.min(100, (mark / top) * 100)}%` }} />}</>)}
                </span>
                <span className="vl">{text(e)}{m === '' && e.derived && '＊'}
                  <small className={vs && vs.tag !== 'flat' ? `vs-${vs.tag}` : 'muted'}>{m !== 'change' && (ch == null ? '' : `${pctText(ch)} `)}{vs?.tag === 'good' ? (ch != null && ch >= 0 ? '沒有掉' : '掉得較慢') : vs?.tag === 'bad' ? '掉得較快' : ''}</small></span>
              </button>
              {e.id ? <FollowButton id={e.id} name={e.name} small /> : <span />}
              {k === sel && inline}
            </li>
          )
        })}
      </ol>
      {lack.length > 0 && <p className="small muted">第 {lack.join('、')} 名缺：那部片累計不到百萬，或官方週表沒有當週金額。</p>}
      <details className="small muted"><summary>這些數字怎麼看</summary><p>
        「掉得較慢／較快」＝這週比上週的變化，跟同樣上映第幾週的片的中位數差 15 個百分點以上（第 3 週起才比，算法見<a href="#/about">關於資料</a>）。
        新上映＝第一次出現在週表；重映＝登記名寫明重映或修復版、同名片一年以上前上映過，或斷了 8 週以上又有票房{!box.weeks.includes(week) && '（更早的週沒有標重映）'}。
        {week.top.some(e => e.derived) && '＊ 上映當週由下一週的官方累計相減補回，沒有院數。'}</p></details>
    </>
  )
}

/** 近 8 週前十名的名次：一條線一部片，點線或片名看那部片 */
function RankTrend({ box, week, get, loaded, sel, onPick }: { box: BoxOffice; week: Week; get: (d: string) => Week | null; loaded: boolean; sel: string; onPick: (k: string) => void }) {
  const ks = Array.from({ length: TREND }, (_, i) => addWeeks(week.week_start, i - TREND + 1))
  const weeks = useMemo(() => ks.map(get), [week, loaded])
  const lackData = !loaded && ks.some(k => box.series.week.includes(k) && !box.weeks.some(w => w.week_start === k))
  const extra = useData(...(lackData ? ['boxoffice_films' as const] : []))
  const full = weeks.map((w, i) => w ?? (extra.data?.boxoffice_films ? buildWeek(ks[i], box, extra.data.boxoffice_films) : null))
  const [ref, w] = useWidth<HTMLDivElement>()
  const pick = usePick('')
  if (lackData && !extra.data) return <Status error={extra.error} />
  const names = w < 560 ? 104 : 190, ROW = 34, X0 = 14, X1 = w - names - 14
  const sx = (i: number) => X0 + ((X1 - X0) * i) / (TREND - 1), sy = (r: number) => 34 + (r - 1) * ROW
  const lines = new Map<string, { k: string; name: string; group: string; at: (number | null)[] }>()
  full.forEach((wk, i) => wk?.top.forEach(e => {
    const k = keyOf(e)
    if (!lines.has(k)) lines.set(k, { k, name: e.name, group: e.group, at: Array(TREND).fill(null) })
    lines.get(k)!.at[i] = e.rank
  }))
  const cur = pick.cur || sel
  const list = [...lines.values()].sort((a, b) => Number(a.k === cur) - Number(b.k === cur))   // 選到的畫在最上層
  const on = lines.get(cur)
  const now = (l: { at: (number | null)[] }) => l.at[TREND - 1] != null
  const clip = (s: string) => { const max = names < 150 ? 7 : 13; return s.length > max ? `${s.slice(0, max)}…` : s }
  return (
    <div ref={ref}>
      <Readout>{on ? <><b>{on.name}</b><span>{on.at.map((r, i) => (r == null ? null : `${md(ks[i])} 第 ${r}`)).filter(Boolean).join(' → ')}</span></> : <span>滑過或點一條線，看那部片這幾週的名次。</span>}</Readout>
      <svg className="bump" width={w} height={34 + 10 * ROW} role="group" aria-label={`近 ${TREND} 週前十名名次`} onMouseLeave={() => pick.onHover(null)}>
        {ks.map((k, i) => <text key={k} x={sx(i)} y={12} textAnchor="middle" className="tick">{md(k)}</text>)}
        {full.map((wk, i) => !wk && <text key={i} x={sx(i)} y={sy(5)} textAnchor="middle" className="tick">缺</text>)}
        {list.map(l => {
          const hot = l.k === cur, color = hot ? groupColor(l.group) : 'var(--rule-strong)'
          const go = now(l) ? () => onPick(l.k) : () => pick.onPick(l.k)
          return (
            <g key={l.k} role="button" tabIndex={0} aria-label={`${l.name}：${l.at.map((r, i) => (r == null ? '' : `${md(ks[i])} 第 ${r} 名`)).filter(Boolean).join('、')}`}
              onMouseEnter={() => pick.onHover(l.k)} onFocus={() => pick.onHover(l.k)} onBlur={() => pick.onHover(null)} onClick={go}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } }}>
              {l.at.map((r, i) => r != null && i > 0 && l.at[i - 1] != null && <g key={i}>
                <line x1={sx(i - 1)} y1={sy(l.at[i - 1]!)} x2={sx(i)} y2={sy(r)} stroke="transparent" strokeWidth={14} />
                <line x1={sx(i - 1)} y1={sy(l.at[i - 1]!)} x2={sx(i)} y2={sy(r)} style={{ stroke: color }} strokeWidth={hot ? 3 : 2} /></g>)}
              {l.at.map((r, i) => r != null && <g key={`d${i}`}><circle cx={sx(i)} cy={sy(r)} r={11} style={{ fill: hot ? color : 'var(--paper)', stroke: color }} strokeWidth={1.5} />
                <text x={sx(i)} y={sy(r) + 4} textAnchor="middle" className={hot ? 'dot-on' : 'dot-n'}>{r}</text></g>)}
              {now(l) && <text x={X1 + 20} y={sy(l.at[TREND - 1]!) + 5} className={`bump-name${hot ? ' hot' : ''}`}>{clip(l.name)}</text>}
            </g>
          )
        })}
      </svg>
      <p className="small muted">每欄是一週（標週一日期），數字是名次；中間斷掉代表那週不在前十名。</p>
    </div>
  )
}

function NewFilms({ week, recent, sel, toggle }: { week: Week; recent: boolean; sel: string; toggle: (k: string) => void }) {
  if (!week.new.length) return <p className="muted">這週公告沒有新片。週間上映的片，上映當週常要等下一週公告才補得回來。</p>
  const top = Math.max(...week.new.map(n => n.amount))
  return (
    <>
      <ol className="rank-list new-list">
        {week.new.map(n => { const k = keyOf(n); return (
          <li key={k} className={k === sel ? 'sel' : ''}>
            <button type="button" className="rank-row" aria-expanded={k === sel} onClick={() => toggle(k)}>
              <span className="nm">{n.name}<small className="muted"><i style={{ background: groupColor(n.group) }} />{nation(n.country)}・{md(n.release)} 上映{n.theaters ? `・${n.theaters} 院` : ''}</small></span>
              <span className="tr"><i style={{ background: groupColor(n.group), width: `${(n.amount / top) * 100}%` }} /></span>
              <span className="vl">{money(n.amount)}<small className="muted">{n.theaters ? `院均 ${money(Math.round(n.amount / n.theaters))}` : ''}</small></span>
            </button>
            {n.id ? <FollowButton id={n.id} name={n.name} small /> : <span />}
          </li>) })}
      </ol>
      <p className="small muted">上映日不同，第一週的天數也不同，數字不能直接當成開片強弱。{!recent && '更早的週只列後來累計破百萬的新片。'}</p>
    </>
  )
}

/** 追蹤的片這週怎麼樣：掉出前十也看得到 */
function Following({ ids, detail, week, pickable, onPick }: { ids: string[]; detail: BoxFilms | null; week: Week; pickable: (k: string) => boolean; onPick: (k: string) => void }) {
  if (!detail) return <section className="following"><h3>我的追蹤</h3><p className="small muted">載入中…</p></section>
  const prev = addWeeks(week.week_start, -1)
  return (
    <section className="following" aria-label="我的追蹤">
      <h3>我的追蹤　<span className="muted">名單只存在這台裝置的瀏覽器{ids.length >= 20 && '；已滿 20 部，再加會換掉最早的'}</span></h3>
      <ul>{ids.map(raw => {
        const id = detail.moved[raw] ?? raw, f = detail.films[id]
        if (!f) return <li key={raw}><span className="muted">這部片的資料已更新，找不到了</span><FollowButton id={raw} name="這部片" small /></li>
        const now = f.weeks.find(w => w[0] === week.week_start), was = f.weeks.find(w => w[0] === prev)
        const r = now && was ? ratio(now[1], was[1]) : null
        const body = <><b>{f.name}</b><span>{now ? <>{now[6] != null && `第 ${now[6]} 名・`}{money(now[1])}{r != null && `・${pctText(r)}`}</>
          : f.gaps.includes(week.week_start) ? '這週缺資料' : week.week_start < f.weeks[0][0] ? '這週還沒上映' : `這週沒有票房・累計 ${money(f.total)}`}</span></>
        return <li key={raw} style={{ borderLeftColor: groupColor(f.group) }}>{pickable(id) ? <button type="button" className="f-body" onClick={() => onPick(id)}>{body}</button> : <a className="f-body" href={href('/boxoffice/film', { id })}>{body}</a>}
          <FollowButton id={raw} name={f.name} small /></li>
      })}</ul>
    </section>
  )
}

/** 選到的那部片：這幾週怎麼賣、這週比一般好還是差、下一步 */
function FilmPanel({ box, week, id, name, country, group, entry }: { box: BoxOffice; week: Week; id?: string; name: string; country: string; group: string; entry?: BoxEntry }) {
  const { data, error } = useData(...(id ? ['boxoffice_films' as const] : []))
  const f = id ? data?.boxoffice_films?.films[id] : undefined
  const pick = usePick(week.week_start)
  useEffect(() => pick.onPick(week.week_start), [week.week_start])
  const cols = useMemo(() => {
    if (!f) return []
    const by = new Map(f.weeks.map(w => [w[0], w]))
    const last = f.weeks[f.weeks.length - 1][0]
    const end = [addWeeks(week.week_start, 3), last].sort()[0], begin = [addWeeks(end, -9), f.weeks[0][0]].sort()[1]
    const out: (Col & { row?: (typeof f.weeks)[number] })[] = []
    for (let d = begin; d <= end; d = addWeeks(d, 1)) {
      const row = by.get(d), was = by.get(addWeeks(d, -1)), gap = f.gaps.includes(d) || box.missing_weeks.includes(d)
      const no = row?.[4] ?? null
      const med = no != null && no >= 3 && no <= 52 ? box.bench.median[String(Math.min(no, box.bench.max_week))] : undefined
      out.push({ key: d, label: md(d), v: gap ? null : row?.[1] ?? 0, row, aria: `${md(d)} 那週 ${gap ? '缺' : money(row?.[1] ?? 0)}`,
        mark: row && was && med != null && was[1] >= box.bench.min_prev ? was[1] * (1 + med) : null })
    }
    return out
  }, [f, week.week_start])
  const c = cols.find(x => x.key === pick.cur) ?? cols.find(x => x.key === week.week_start)
  const vs = entry && versusTypical(entry, box.bench), ch = entry && ratio(entry.amount, entry.prev_amount)
  return (
    <aside className="film-panel" aria-label={`${name}的走勢`}>
      <div className="film-head"><h2>{name}</h2>{id && <FollowButton id={id} name={name} />}</div>
      <p className="small muted"><i className="dot" style={{ background: groupColor(group) }} />{nation(country)}{f && `・${f.release} 起有票房`}{f && f.genres.length > 0 && `・${f.genres.join('、')}`}</p>
      {entry && vs && ch != null && <p className="film-say">這週比上週 {pctText(ch)}。同樣上映第 {entry.week_no} 週的片一般是 {pctText(vs.med)}，{vs.tag === 'good' ? '它掉得比較慢' : vs.tag === 'bad' ? '它掉得比較快' : '差不多'}。</p>}
      {entry && <dl className="film-facts">
        <div><dt>占大盤</dt><dd>{(entry.amount / week.total * 100).toFixed(1)}%</dd></div>
        <div><dt>院數</dt><dd>{entry.theaters ?? '缺'}{entry.theaters != null && entry.prev_theaters != null && entry.theaters !== entry.prev_theaters && <small> {entry.theaters > entry.prev_theaters ? '+' : '−'}{Math.abs(entry.theaters - entry.prev_theaters)}</small>}</dd></div>
        <div><dt>院均</dt><dd>{entry.theaters ? money(Math.round(entry.amount / entry.theaters)) : '缺'}</dd></div>
        <div><dt>累計</dt><dd>{money(entry.cum_amount)}</dd></div>
      </dl>}
      {!id ? <p className="small muted">累計還不到百萬，沒有逐週走勢。</p> : !f ? <Status error={error} /> : <>
        <Readout><b>{c ? `${md(c.key)} 那週 ${c.v == null ? '缺' : money(c.v)}` : ''}</b>{c?.row && <span>{c.row[6] != null && `第 ${c.row[6]} 名`}{c.row[3] != null && `・${c.row[3]} 院`}</span>}</Readout>
        <Columns label={`${name}每週票房`} cols={cols} height={110} pick={pick} sparse={cols.length > 6 ? 2 : 1} />
        {cols.some(x => x.mark != null) && <p className="small muted">黑色刻度＝照一般片的跌幅，那週會剩多少。柱子高過刻度就是撐得比一般久。</p>}
        <p className="film-links"><a href={href('/boxoffice/film', { id })}>看完整走勢</a><a href={href('/boxoffice/compare', { pick: id })}>跟別部片比較</a></p>
      </>}
    </aside>
  )
}

/** 分享前先看到會貼出去的字 */
function ShareWeek({ week, low }: { week: Week; low: boolean }) {
  const [done, setDone] = useState<'' | 'ok' | 'fail'>('')
  const url = `${window.location.origin}${window.location.pathname}${href('/boxoffice', { week: week.week_start })}`
  const r = week.complete ? ratio(week.total, week.prev_total) : null
  const text = [`台灣院線票房 ${week.week_start.slice(0, 4)}/${span(week.week_start)}`, `大盤 ${money(week.total)}${r == null ? '' : `（比上週 ${pctText(r)}）`}${low ? '，官方少列、數字偏低' : ''}`,
    ...week.top.slice(0, 5).map(e => `${e.rank}. ${e.name} ${money(e.amount)}`), '資料：全國電影票房統計資訊網', url].join('\n')
  useEffect(() => setDone(''), [text])
  const copy = () => { (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => setDone('ok'), () => setDone('fail')) }
  return (
    <div className="week-share">
      <details><summary>分享這週</summary>
        <pre>{text}</pre>
        <button type="button" onClick={copy}>複製文字和連結</button> <span role="status" className="small">{done === 'ok' ? '已複製' : done === 'fail' ? '瀏覽器不讓複製，請直接選取上面的文字' : ''}</span>
      </details>
      <DownloadCsv name={`院線週票房-${week.week_start}`} header={['週一', '名次', '片名', '國別', '週票房', '上週票房', '院數', '累計', '上映第幾週']}
        rows={week.top.map(e => [week.week_start, e.rank, e.name, e.country, e.amount, e.prev_amount, e.theaters, e.cum_amount, e.week_no])} />
    </div>
  )
}
