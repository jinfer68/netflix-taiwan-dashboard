// 今日（首頁）：最新一天只讀 today.json 與 meta.json；選了其他日子（?date=）才載入日榜與作品資料，在瀏覽器算出同格式的榜
import { useMemo } from 'react'
import { useData } from '../data/load'
import { buildDay } from '../data/period'
import { useQueryParam } from '../router'
import { CATS } from '../data/types'
import type { Cat, Meta, Today as TodayData } from '../data/types'
import { CAT_LABEL, changeLabel, originName, posterUrl, titleName } from '../data/select'
import { GroupTag, PageHead, Status, Tabs, TitleLink } from '../components/ui'
import { changeText, groupColor } from '../data/design'
import { LengthBar, ShareBar } from '../components/ShareBar'
import { HomeSearch } from '../components/Search'
import './today.css'

/** 今日各產地占幾席 */
function ShareBarToday({ today, cat, word }: { today: TodayData; cat: Cat; word: string }) {
  const n: Record<string, number> = {}
  today[cat].top.forEach(r => { const g = today.titles[r.id]?.group ?? 'other'; n[g] = (n[g] ?? 0) + 1 })
  return <ShareBar title={`${CAT_LABEL[cat]}：${word}各產地占幾席（共 ${today[cat].top.length} 席）`} counts={n} cat={cat} />
}

function Board({ today, cat, maxStreak, part, word }: { today: TodayData; cat: Cat; maxStreak: number; part: 'top' | 'facts'; word: string }) {
  const block = today[cat]
  const name = (id: string | null) => titleName(id ? today.titles[id] : undefined)
  const h = block.highlights
  return (
    <section className="board today-board">
      <h2>{CAT_LABEL[cat]}{part === 'top' ? ' Top 10' : ''}</h2>
      {part === 'top' && <Headline today={today} cat={cat} />}
      {part === 'top' ? <div className="today-table-wrap">
        <table className="today-table">
          <thead><tr><th>名次</th><th colSpan={2}>作品</th><th>變化</th><th>連續在榜</th></tr></thead>
          <tbody>
            {block.top.map(r => {
              const t = today.titles[r.id]
              const poster = posterUrl(t?.poster, 185)
              const sub = [t && !(t.origin && t.group === t.origin) ? (t.origin ? originName(t.origin) : '產地未知') : '', t?.original ? 'Netflix 原創' : '',
                r.days > r.streak ? `累計 ${r.days} 天` : ''].filter(Boolean).join('・')
              return (
                <tr key={r.id}>
                  <td className="rank">{r.rank}</td>
                  <td className="thumb">{poster ? <img src={poster} alt="" loading="lazy" /> : <span />}</td>
                  <td className="title">
                    <TitleLink id={r.id} name={name(r.id)} cat={cat} />
                    <span className="meta"><GroupTag group={t?.group} cat={cat} />{sub && <span className="muted">{sub}</span>}</span>
                  </td>
                  <td className={`change ${r.change === 'new' || r.returning ? 'new' : typeof r.change === 'number' && r.change > 0 ? 'up' : ''}`}>
                    {r.returning ? changeText('return') : changeLabel(r.change)}
                  </td>
                  <td>
                    <LengthBar value={r.streak} max={maxStreak} color={groupColor(t?.group)} unit="天" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div> : <>
      <h3>{word}焦點</h3>
      <ul className="facts">
        {h.new_top3.length > 0 && <li>首次上榜就進前三：{h.new_top3.map(name).join('、')}</li>}
        {h.returning.length > 0 && <li>重回榜單：{h.returning.map(name).join('、')}</li>}
        {h.biggest_jump && <li>上升最多：{name(h.biggest_jump)}</li>}
        {h.longest_streak && <li>榜上最久：{name(h.longest_streak)}</li>}
      </ul>
      <h3>本週至{word === '今日' ? '今' : '當日'}積分（{today.week_start} 起）</h3>
      <ol className="compact">
        {block.week_to_date.map(w => <li key={w.id}><TitleLink id={w.id} name={name(w.id)} cat={cat} /> <span className="muted">{w.score} 分</span></li>)}
      </ol>
      </>}
    </section>
  )
}

/** 榜單上方一行：今天最值得注意的變化（原本收在「焦點」分頁籤，觀眾第一眼看不到；2026-12-07 設計檢視） */
function Headline({ today, cat }: { today: TodayData; cat: Cat }) {
  const h = today[cat].highlights
  const name = (id: string) => titleName(today.titles[id])
  const items = [
    h.new_top3.length > 0 && ['新上榜就進前三', h.new_top3.map(name).join('、')],
    h.returning.length > 0 && ['重回榜單', h.returning.map(name).join('、')],
    h.biggest_jump && ['上升最多', name(h.biggest_jump)],
  ].filter(Boolean) as [string, string][]
  if (!items.length) return null
  return (
    <p className="today-headline">
      {items.map(([k, v]) => <span key={k}><span className="muted">{k}</span> {v}</span>)}
    </p>
  )
}

const DAY = 86400000
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)

/** 日期選單＋前一天／後一天（跳過整天缺資料的日子） */
function DateNav({ meta, date, setDate }: { meta: Meta; date: string; setDate: (d: string) => void }) {
  const missing = useMemo(() => new Set(meta.missing), [meta])
  const step = (dir: 1 | -1) => {
    let d = shift(date, dir)
    while (missing.has(d) && d > meta.first && d < meta.through) d = shift(d, dir)
    return d >= meta.first && d <= meta.through && !missing.has(d) ? d : null
  }
  const prev = step(-1), next = step(1)
  const go = (d: string | null) => d && setDate(d === meta.through ? '' : d)
  return (
    <span className="date-nav">
      <button disabled={!prev} onClick={() => go(prev)} aria-label="前一天">‹ 前一天</button>
      <label className="select"><span>日期</span>
        <input type="date" value={date} min={meta.first} max={meta.through} onChange={e => e.target.value && go(e.target.value)} />
      </label>
      <button disabled={!next} onClick={() => go(next)} aria-label="後一天">後一天 ›</button>
      {date !== meta.through && <button onClick={() => setDate('')}>回到最新</button>}
    </span>
  )
}

function DayView({ today, meta, setDate }: { today: TodayData; meta: Meta; setDate: (d: string) => void }) {
  const latest = today.date === meta.through
  const word = latest ? '今日' : '當日'
  const maxStreak = Math.max(1, ...CATS.flatMap(c => today[c].top.map(r => r.streak)))   // 兩榜同一把尺，條長可互比
  return (
    <>
      <PageHead title={latest ? `今日 ${today.date}` : `${today.date} 的日榜`}
        note={<>每天第 1 名 10 分、第 10 名 1 分。資料至 {meta.through}{today.status === 'partial' ? `（${latest ? '當天' : '這天'}資料不完整）` : ''}。</>}>
        <DateNav meta={meta} date={today.date} setDate={setDate} />
      </PageHead>
      <HomeSearch />
      <div className="share-row">
        {CATS.map(c => <ShareBarToday key={c} today={today} cat={c} word={word} />)}
      </div>
      <Tabs tabs={[
        { key: 'top', label: `${word} Top 10`, content: <div className="two-col">{CATS.map(c => <Board key={c} today={today} cat={c} maxStreak={maxStreak} part="top" word={word} />)}</div> },
        { key: 'facts', label: '焦點與本週積分', content: <div className="two-col">{CATS.map(c => <Board key={c} today={today} cat={c} maxStreak={maxStreak} part="facts" word={word} />)}</div> },
      ]} />
    </>
  )
}

/** 過去某一天：載入日榜與作品資料，算出與 today.json 同格式的榜 */
function PastDay({ date, meta, setDate }: { date: string; meta: Meta; setDate: (d: string) => void }) {
  const { data, error } = useData('daily', 'titles')
  const day = useMemo(() => {
    if (!data) return null
    const i = data.daily.dates.indexOf(date)
    if (i < 0 || data.daily.status[i] === 'missing') return 'missing' as const
    return buildDay(data.daily, new Map(data.titles.map(t => [t.id, t])), i)
  }, [data, date])
  if (!day) return <Status error={error} />
  if (day === 'missing') return (
    <PageHead title={`${date} 的日榜`} note={date < meta.first || date > meta.through
      ? `資料範圍是 ${meta.first} 至 ${meta.through}。` : '這天整天缺資料（沒看到的資料不補、不推估）。'}>
      <DateNav meta={meta} date={date} setDate={setDate} />
    </PageHead>
  )
  return <DayView today={day} meta={meta} setDate={setDate} />
}

export default function Today() {
  const [raw, setDate] = useQueryParam('date', '')
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) ? raw : ''   // 格式不對就當成最新一天
  const { data, error } = useData('today', 'meta')
  if (!data) return <Status error={error} />
  const { today, meta } = data
  if (date && date !== today.date) return <PastDay date={date} meta={meta} setDate={setDate} />
  return <DayView today={today} meta={meta} setDate={setDate} />
}
