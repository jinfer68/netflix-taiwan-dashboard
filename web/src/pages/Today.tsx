// 今日（首頁）：只讀 today.json 與 meta.json，不載入整份作品資料
import { useData } from '../data/load'
import { CATS } from '../data/types'
import type { Cat, Today as TodayData } from '../data/types'
import { CAT_LABEL, changeLabel, originName, titleName } from '../data/select'
import { GroupTag, PageHead, Status, TitleLink } from '../components/ui'
import { changeText, groupColor } from '../data/design'
import { LengthBar, ShareBar } from '../components/ShareBar'
import './today.css'

/** 今日各產地占幾席 */
function ShareBarToday({ today, cat }: { today: TodayData; cat: Cat }) {
  const n: Record<string, number> = {}
  today[cat].top.forEach(r => { const g = today.titles[r.id]?.group ?? 'other'; n[g] = (n[g] ?? 0) + 1 })
  return <ShareBar title={`${CAT_LABEL[cat]}：今日各產地占幾席（共 ${today[cat].top.length} 席）`} counts={n} cat={cat} />
}

function Board({ today, cat, maxStreak }: { today: TodayData; cat: Cat; maxStreak: number }) {
  const block = today[cat]
  const name = (id: string | null) => titleName(id ? today.titles[id] : undefined)
  const h = block.highlights
  return (
    <section className="board today-board">
      <h2>{CAT_LABEL[cat]} Top 10</h2>
      <div className="today-table-wrap">
        <table className="today-table">
          <thead><tr><th>名次</th><th>作品</th><th>變化</th><th>連續在榜</th></tr></thead>
          <tbody>
            {block.top.map(r => {
              const t = today.titles[r.id]
              const sub = [t && !(t.origin && t.group === t.origin) ? originName(t.origin) : '', t?.original ? 'Netflix 原創' : '',
                r.days > r.streak ? `累計 ${r.days} 天` : ''].filter(Boolean).join('・')
              return (
                <tr key={r.id}>
                  <td className="rank">{r.rank}</td>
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
      </div>
      <h3>今日焦點</h3>
      <ul className="facts">
        {h.new_top3.length > 0 && <li>首次上榜就進前三：{h.new_top3.map(name).join('、')}</li>}
        {h.returning.length > 0 && <li>重回榜單：{h.returning.map(name).join('、')}</li>}
        {h.biggest_jump && <li>上升最多：{name(h.biggest_jump)}</li>}
        {h.longest_streak && <li>榜上最久：{name(h.longest_streak)}</li>}
      </ul>
      <h3>本週至今積分（{today.week_start} 起）</h3>
      <ol className="compact">
        {block.week_to_date.map(w => <li key={w.id}><TitleLink id={w.id} name={name(w.id)} cat={cat} /> <span className="muted">{w.score} 分</span></li>)}
      </ol>
    </section>
  )
}

export default function Today() {
  const { data, error } = useData('today', 'meta')
  if (!data) return <Status error={error} />
  const { today, meta } = data
  const maxStreak = Math.max(1, ...CATS.flatMap(c => today[c].top.map(r => r.streak)))   // 兩榜同一把尺，條長可互比
  return (
    <>
      <PageHead title={`今日 ${today.date}`}
        note={<>每天第 1 名 10 分、第 10 名 1 分。資料至 {meta.through}{today.status === 'partial' ? '（當天資料不完整）' : ''}。</>} />
      <div className="share-row">
        {CATS.map(c => <ShareBarToday key={c} today={today} cat={c} />)}
      </div>
      <div className="two-col">
        {CATS.map(c => <Board key={c} today={today} cat={c} maxStreak={maxStreak} />)}
      </div>
    </>
  )
}
