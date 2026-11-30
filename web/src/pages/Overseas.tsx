// 台劇出海：台灣產地作品進了幾國的 Netflix 週榜前十、在各鄰國最好第幾名、全球非英語榜最好第幾名
// 資料：overseas.json（build_web_data.build_overseas，來源 data/weekly/reach.json、global.json）
import { useData } from '../data/load'
import { originName, titleName } from '../data/select'
import { groupColor } from '../data/design'
import { CatToggle, Limit, PageHead, Status, Tabs, TitleLink, useCat } from '../components/ui'
import { DownloadCsv } from '../components/charts'
import { LengthBar } from '../components/ShareBar'

export default function OverseasPage() {
  const [cat] = useCat()
  const { data, error } = useData('overseas', 'titles')
  if (!data) return <Status error={error} />
  const { overseas } = data
  const byId = new Map(data.titles.map(t => [t.id, t]))
  const items = overseas.titles.filter(x => x.type === cat)
  const max = Math.max(1, ...items.map(x => x.max_countries))
  const name = (x: typeof items[number]) => (x.id ? titleName(byId.get(x.id), x.en) : x.en)
  const nb = overseas.neighbors
  const years = Object.entries(overseas.by_year)
  const maxY = Math.max(1, ...years.map(([, v]) => v.titles))
  return (
    <>
      <PageHead title="台劇出海" note={`台灣產地的${cat === 'tv' ? '節目' : '電影'}在台灣以外的國家也進了 Netflix 週榜前十。資料 ${overseas.first_week} 至 ${overseas.through}，Netflix 官方各國週榜。`}>
        <CatToggle />
      </PageHead>
      <Tabs tabs={[
        { key: 'titles', label: '出海作品', content: <>
      <div className="chart-head">
        <h2>出海作品（依最多同時進幾國排序）</h2>
        <DownloadCsv name={`台劇出海-${cat}`} header={['作品', '最多同時進幾國', '國外上榜週數', '台灣週榜最佳', '全球非英語榜最佳', ...nb.map(originName)]}
          rows={items.map(x => [name(x), x.max_countries, x.weeks, x.tw_best ?? '', x.global ? x.global.rank : '', ...nb.map(c => x.best[c] ?? '')])} />
      </div>
      {items.length === 0 ? <p className="muted">沒有出海的作品。</p> : (
        <Limit n={12} items={items}>{rows => (
        <div className="scroll-x">
          <table>
            <thead><tr><th>作品</th><th>最多同時進幾國前十</th><th>國外週數</th><th>台灣最佳</th><th>全球非英語榜</th>{nb.map(c => <th key={c}>{originName(c)}</th>)}</tr></thead>
            <tbody>
              {rows.map(x => (
                <tr key={x.en}>
                  <td className="name">{x.id ? <TitleLink id={x.id} name={name(x)} cat={x.type} /> : name(x)}</td>
                  <td><LengthBar value={x.max_countries} max={max} color={groupColor('TW')} unit="國" /></td>
                  <td>{x.weeks}</td>
                  <td>{x.tw_best ? `第 ${x.tw_best} 名` : '—'}</td>
                  <td>{x.global ? `第 ${x.global.rank} 名` : '—'}</td>
                  {nb.map(c => <td key={c} className={x.best[c] === 1 ? 'ratio-up' : 'muted'}>{x.best[c] ?? ''}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}</Limit>
      )}
      <p className="muted small">「同時進幾國」含台灣；只在台灣上榜的不算出海。鄰國欄是那個國家週榜的最好名次，空白＝沒進前十。沒有作品編號的片（只出現在國外榜、台灣沒上榜）以英文片名顯示。</p>
        </> },
        { key: 'years', label: '每年幾部', content: <>
      <h2>每年有幾部台灣作品出海（節目＋電影）</h2>
      <div className="scroll-x">
        <table>
          <thead><tr><th>年份</th><th>出海作品</th><th>在國外榜上的作品週數</th></tr></thead>
          <tbody>
            {years.map(([y, v]) => (
              <tr key={y}><td>{y}</td><td><LengthBar value={v.titles} max={maxY} color={groupColor('TW')} unit="部" /></td><td className="muted">{v.title_weeks} 週</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">年份＝第一次在國外上榜的那週。2021 年從 7 月才有各國資料。</p>
        </> },
      ]} />
    </>
  )
}
