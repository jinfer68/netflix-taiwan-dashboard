// 爆款紀錄：最長霸榜、最快登頂、最強回榜、最長連續在榜；可依首次上榜年份、產地類型篩選（口徑見 scripts/title_metrics.py）
import { useData } from '../data/load'
import type { RecordBoard } from '../data/types'
import { titleName } from '../data/select'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { CatToggle, GroupTag, Limit, PageHead, Select, Status, TitleLink, useCat } from '../components/ui'
import { LengthBar, ShareBar } from '../components/ShareBar'
import { useQueryParam } from '../router'

const BOARDS: Record<RecordBoard, { label: string; head: string; note: string; unit: string }> = {
  longest_no1: { label: '最長霸榜', head: '連續第 1 名', unit: '天', note: '連續幾天都是第 1 名；缺資料的日子會中斷連續。' },
  fastest_no1: { label: '最快登頂', head: '第幾天拿第 1', unit: '天', note: '第一次上榜那天算第 1 天。只比 2021-04-15 之後才第一次上榜的作品；只在回榜時拿第 1 的不算。' },
  comeback: { label: '最強回榜', head: '回榜最佳名次', unit: '', note: '離榜 30 天以上又回來的作品，回榜那段衝到第幾名；同名次比回榜天數。' },
  longest_streak: { label: '最長連續在榜', head: '連續在榜', unit: '天', note: '連續幾天都在 Top 10；缺資料的日子會中斷連續。' },
}
const SHOW = 20

export default function Records() {
  const [cat] = useCat()
  const [boardRaw, setBoard] = useQueryParam('board', 'longest_no1')
  const [year, setYear] = useQueryParam('year', '')
  const [group, setGroup] = useQueryParam('group', '')
  const { data, error } = useData('records', 'titles')
  if (!data) return <Status error={error} />
  const board = (boardRaw in BOARDS ? boardRaw : 'longest_no1') as RecordBoard
  const all = data.records[cat][board]
  const byId = new Map(data.titles.map(t => [t.id, t]))
  const items = all.filter(x => (!year || x.year === year) && (!group || x.group === group))
  const shown = items.slice(0, SHOW)
  const years = [...new Set(all.map(x => x.year).filter((y): y is string => !!y))].sort().reverse()
  const groups = [...new Set(all.map(x => x.group))].sort(byGroupOrder)
  const counts: Record<string, number> = {}
  shown.forEach(x => { counts[x.group] = (counts[x.group] ?? 0) + 1 })
  const max = Math.max(1, ...shown.map(x => x.value))
  const b = BOARDS[board]
  return (
    <>
      <PageHead title="爆款紀錄" note={b.note}>
        <CatToggle />
        <Select label="紀錄" value={board} onChange={setBoard} options={(Object.keys(BOARDS) as RecordBoard[]).map(k => ({ value: k, label: BOARDS[k].label }))} />
        <Select label="年份" value={year} onChange={setYear} options={[{ value: '', label: '全部' }, ...years.map(y => ({ value: y, label: y }))]} />
        <Select label="產地類型" value={group} onChange={setGroup} options={[{ value: '', label: '全部' }, ...groups.map(g => ({ value: g, label: groupLabel(g, cat) }))]} />
      </PageHead>
      {shown.length > 0 && <ShareBar title={`${b.label}前 ${shown.length} 名，各產地類型占幾席`} counts={counts} cat={cat} />}
      {shown.length === 0 ? <p className="muted">這個條件下沒有作品。</p> : (
        <Limit n={12} items={shown}>{rows => (
        <div className="scroll-x">
          <table>
            <thead><tr><th>名次</th><th>作品</th><th>{b.head}</th><th>{board === 'comeback' ? '回榜日' : board === 'longest_no1' ? '那段開始' : '首次上榜'}</th></tr></thead>
            <tbody>
              {rows.map((x, i) => (
                <tr key={x.id}>
                  <td>{i + 1}</td>
                  <td className="name"><TitleLink id={x.id} name={titleName(byId.get(x.id))} cat={cat} /> <GroupTag group={x.group} cat={cat} /></td>
                  <td>{board === 'comeback'
                    ? <>第 {x.value} 名 <span className="muted small">（回榜 {x.days} 天）</span></>
                    : board === 'fastest_no1'
                      ? (x.value === 1 ? '首日登頂' : `第 ${x.value} 天`)
                      : <LengthBar value={x.value} max={max} color={groupColor(x.group)} unit={b.unit} />}</td>
                  <td className="muted">{x.start ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}</Limit>
      )}
      <p className="muted small">共 {items.length} 部符合條件，顯示前 {shown.length} 名。日榜從 2021-04-05 開始，之前的紀錄不在這裡。</p>
    </>
  )
}
