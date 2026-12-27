// 官方週榜（2026-12-26 由「週榜對照」改名）：台灣官方週榜 × 全球週榜 × 亞洲鄰國
import { useData } from '../data/load'
import { originName, titleName } from '../data/select'
import { fmtViews, groupColor } from '../data/design'
import { LengthBar, ShareBar } from '../components/ShareBar'
import { CatToggle, GroupTag, PageHead, Select, Status, Tabs, TitleLink, useCat } from '../components/ui'
import { useQueryParam } from '../router'

export default function Week() {
  const [cat] = useCat()
  const { data, error } = useData('weekly', 'global', 'titles', 'meta')
  const [weekParam, setWeek] = useQueryParam('week', '')
  if (!data) return <Status error={error} />
  const { weekly, global, titles, meta } = data
  const byId = new Map(titles.map(t => [t.id, t]))
  const week = weekParam || weekly[weekly.length - 1].week
  const tw = weekly.find(w => w.week === week) ?? weekly[weekly.length - 1]
  const gw = global.find(w => w.week === tw.week)
  const notInTw = (gw?.[cat] ?? []).filter(g => g.tw_rank === null)
  const name = (id: string | null, en: string) => (id ? titleName(byId.get(id), en) : en)
  const groupOf = (id: string | null) => (id ? byId.get(id)?.group ?? 'other' : 'other')
  const counts: Record<string, number> = {}
  tw[cat].forEach(e => { counts[groupOf(e.id)] = (counts[groupOf(e.id)] ?? 0) + 1 })
  const maxWeeks = Math.max(1, ...tw[cat].map(e => e.weeks ?? 0))
  return (
    <>
      <PageHead title={`官方週榜 ${tw.start} – ${tw.week}`}
        note="Netflix 官方週榜每週二公布前一週（週一到週日）；全球與各國只有週榜。">
        <CatToggle />
        <Select label="週次" value={tw.week} onChange={setWeek}
          options={[...weekly].reverse().map(w => ({ value: w.week, label: `${w.start} – ${w.week}` }))} />
      </PageHead>
      <ShareBar title={`台灣週榜各產地占幾席（共 ${tw[cat].length} 席）`} counts={counts} cat={cat} />
      <Tabs tabs={[
        { key: 'tw', label: '台灣週榜', content: <div className="scroll-x">
        <table>
          <thead>
            <tr><th>名次</th><th>作品</th><th>累計週數</th><th>全球榜</th><th>進前十國家數</th>
              {meta.neighbors.map(n => <th key={n}>{originName(n)}</th>)}</tr>
          </thead>
          <tbody>
            {tw[cat].map(e => (
              <tr key={e.rank}>
                <td>{e.rank}</td>
                <td className="name"><TitleLink id={e.id} name={name(e.id, e.en)} cat={cat} /> {e.id && <GroupTag group={groupOf(e.id)} cat={cat} />}</td>
                <td>{e.weeks ? <LengthBar value={e.weeks} max={maxWeeks} color={groupColor(groupOf(e.id))} unit="週" /> : '—'}</td>
                <td>{e.global ? `${e.global.lang === 'en' ? '英語' : '非英語'}第 ${e.global.rank}` : '—'}</td>
                <td>{e.countries === 1 ? '只有台灣' : e.countries ?? '—'}</td>
                {meta.neighbors.map(n => <td key={n} className="muted">{e.ranks[n] ?? ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small table-note">累計週數＝上台灣週榜幾週；全球榜＝同週 Netflix 全球英語／非英語榜名次；進前十國家數＝全球有幾國週榜前十有它；{meta.neighbors.map(originName).join('、')}欄＝在該國週榜第幾名（空白＝沒上榜）。</p>
      </div> },
        { key: 'global', label: '全球熱門、台灣沒上榜', content: notInTw.length === 0 ? <p className="muted">這週全球榜上的作品台灣都有上榜。</p> : (
        <div className="scroll-x"><table>
          <thead><tr><th>全球榜</th><th>作品</th><th>觀看數</th><th>進前十國家數</th></tr></thead>
          <tbody>
            {notInTw.map(g => (
              <tr key={`${g.lang}${g.rank}`}>
                <td>{g.lang === 'en' ? '英語' : '非英語'}第 {g.rank} 名</td>
                <td><TitleLink id={g.id} name={name(g.id, g.en)} cat={cat} /></td>
                <td>{fmtViews(g.views)}</td>
                <td>{g.countries ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      ) },
      ]} />
    </>
  )
}
