// 院線到串流：院線票房高低 × Netflix 台灣榜表現；院線上映到第一次上榜隔多久（依產地、上映年）
// 彙總數字由 build_web_data.py 算在 theatrical.json；散布圖與名單從 titles.json 的 boxoffice 欄位取
import type { ReactNode } from 'react'
import { useData } from '../data/load'
import { fmtMoney, titleName } from '../data/select'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import type { WindowStats } from '../data/types'
import { DownloadCsv, ScatterChart } from '../components/charts'
import { PageHead, Status, Tabs, TitleLink } from '../components/ui'
import { href } from '../router'

/** 窗口級距的顏色：先上 Netflix 用第二系列色，其餘同一色由淺到深（越深＝隔越久） */
function bucketStyle(i: number): React.CSSProperties {
  return i === 0 ? { background: 'var(--s1)' } : { background: 'var(--s0)', opacity: 0.2 + 0.16 * i }
}

function Stack({ s }: { s: WindowStats }) {
  return (
    <div className="stack" aria-hidden>
      {s.counts.map((c, i) => c > 0 && <span key={i} style={{ ...bucketStyle(i), width: `${(c / s.n) * 100}%` }} />)}
    </div>
  )
}

function WindowTable({ head, rows, buckets }: { head: string; rows: [ReactNode, WindowStats][]; buckets: string[] }) {
  return (
    <div className="scroll-x"><table className="box">
      <thead><tr><th>{head}</th><th className="num">部數</th><th className="num">中位數</th><th>分布</th>
        {buckets.map(b => <th key={b} className="num small">{b}</th>)}</tr></thead>
      <tbody>
        {rows.map(([label, s], k) => (
          <tr key={k}>
            <td>{label}</td><td className="num">{s.n}</td>
            <td className="num">{s.median == null ? '—' : `${Math.round(s.median)} 天`}</td>
            <td><Stack s={s} /></td>
            {s.counts.map((c, i) => <td key={i} className="num small">{c || ''}</td>)}
          </tr>
        ))}
      </tbody>
    </table></div>
  )
}

export default function Theatrical() {
  const { data, error } = useData('titles', 'theatrical')
  if (!data) return <Status error={error} />
  const th = data.theatrical
  const films = data.titles.filter(t => t.boxoffice && t.stats.days > 0)
  const buckets = th.window.buckets
  const maxDays = Math.max(...films.map(t => t.stats.days))
  const yMax = Math.ceil(maxDays / 20) * 20
  const groups = [...new Set(films.map(t => t.group ?? 'other'))].sort(byGroupOrder)
  const timed = films.filter(t => t.boxoffice!.release >= th.chart_start && t.boxoffice!.days_to_chart != null)
  const fastest = [...timed].sort((a, b) => a.boxoffice!.days_to_chart! - b.boxoffice!.days_to_chart!).slice(0, 10)
  return (
    <>
      <PageHead title="院線到串流"
        note={`在台灣院線上映過、也進過 Netflix 台灣每日 Top 10 的電影，共 ${th.films} 部。票房：全國電影票房統計資訊網（累計，資料到 ${th.through}）。`} />
      <Tabs tabs={[
        { key: 'bands', label: '票房高低 × 上榜表現', content: <>
      <p className="muted small">院線賣得好的片，上了 Netflix 也比較能撐嗎？樣本只有「上過榜的院線片」，沒上榜的不在裡面，所以比的是上榜之後的表現。</p>
      <div className="chart-head">
        <span />
        <DownloadCsv name="院線票房級距-Netflix台灣榜" header={['票房級距', '部數', '在榜天數中位數', '最佳名次中位數', '進過前三', '拿過第一', '院線到上榜中位數（天）']}
          rows={th.bands.map(b => [b.label, b.n, b.median_days, b.median_best, b.top3, b.no1, b.median_window])} />
      </div>
      <div className="scroll-x"><table className="box">
        <thead><tr><th>院線累計票房</th><th className="num">部數</th><th className="num">在榜天數<br />中位數</th><th className="num">最佳名次<br />中位數</th>
          <th className="num">進過前三</th><th className="num">拿過第一</th><th className="num">院線到上榜<br />中位數</th></tr></thead>
        <tbody>
          {th.bands.map(b => (
            <tr key={b.label}>
              <td>{b.label}</td><td className="num">{b.n}</td>
              <td className="num">{b.median_days ?? '—'} 天</td><td className="num">第 {b.median_best ?? '—'} 名</td>
              <td className="num">{b.n ? `${Math.round((b.top3 / b.n) * 100)}%` : '—'}</td>
              <td className="num">{b.n ? `${Math.round((b.no1 / b.n) * 100)}%` : '—'}</td>
              <td className="num">{b.median_window == null ? '—' : `${Math.round(b.median_window)} 天`}<sup>{b.window_n}</sup></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="muted small">「院線到上榜」只算 {th.chart_start} 以後院線上映的片（右上小字是部數），原因見「多久上榜」。</p>
        </> },
        { key: 'scatter', label: '散布圖', content: <>
      <ScatterChart label="院線票房與 Netflix 台灣榜在榜天數" xLabel="院線累計票房（對數刻度）" yLabel="在榜天數"
        points={films.map(t => ({
          key: t.id, x: Math.log10(Math.max(t.boxoffice!.amount, 1e5)), y: t.stats.days, color: groupColor(t.group),
          label: `${titleName(t)}：NT$ ${fmtMoney(t.boxoffice!.amount)}、在榜 ${t.stats.days} 天、最佳第 ${t.stats.best} 名`,
          href: href(`/title/${t.id}`),
        }))}
        xMin={5} xMax={9.2} xTicks={[5, 6, 7, 8, 9]} xFmt={v => fmtMoney(10 ** v)}
        yMin={0} yMax={yMax} yTicks={Array.from({ length: yMax / 20 + 1 }, (_, i) => i * 20)} yFmt={v => `${v} 天`} />
      <p className="legend">
        {groups.map(g => <span key={g} className="key"><i style={{ background: groupColor(g), height: 8, width: 8, borderRadius: 4 }} />{groupLabel(g, 'film')}</span>)}
      </p>
      <p className="muted small">每個點是一部電影，滑過看片名、點進作品頁。</p>
        </> },
        { key: 'window', label: '多久上榜', content: <>
      <h2>院線上映後多久上 Netflix 台灣榜</h2>
      <p className="muted small">
        從院線上映日數到第一次進 Netflix 台灣日榜前十，不是 Netflix 上架日（上架後沒進榜就看不到）。只算 {th.chart_start}（日榜資料第一天）以後院線上映的 {th.timed} 部：
        更早上映的片可能在那之前就上過榜，看到的「第一次」不準。最近一兩年上映的片還有不少沒上榜，中位數會偏短。
      </p>
      <p className="legend">
        {buckets.map((b, i) => <span key={b} className="key"><i style={{ ...bucketStyle(i), height: 10 }} />{b}</span>)}
      </p>
      <WindowTable head="全部" rows={[['全部', th.window.all]]} buckets={buckets} />
      <h3>依產地</h3>
      <WindowTable head="產地類型" buckets={buckets}
        rows={Object.entries(th.window.by_group).map(([g, s]) => [groupLabel(g, 'film'), s])} />
      <p className="muted small">少於 5 部的產地併入「其他」。</p>
        </> },
        { key: 'year', label: '依上映年', content: <>
      <h3>依院線上映年</h3>
      <WindowTable head="上映年" buckets={buckets} rows={Object.entries(th.window.by_year).map(([y, s]) => [y, s])} />
        </> },
        { key: 'fastest', label: '最快上榜 10 部', content: <>
      <div className="chart-head">
        <span />
        <DownloadCsv name="院線到上榜天數" header={['作品', '產地類型', '院線上映', '第一次上榜', '相隔天數', '院線累計票房']}
          rows={timed.map(t => [titleName(t), groupLabel(t.group, 'film'), t.boxoffice!.release, t.stats.first, t.boxoffice!.days_to_chart, t.boxoffice!.amount])} />
      </div>
      <ul className="compact">
        {fastest.map(t => (
          <li key={t.id}>
            <TitleLink id={t.id} name={titleName(t)} cat="film" />{' '}
            <span className="muted">{groupLabel(t.group, 'film')}・院線 {t.boxoffice!.release}・
              {t.boxoffice!.days_to_chart! < 0 ? `先上 Netflix ${-t.boxoffice!.days_to_chart!} 天` : `${t.boxoffice!.days_to_chart} 天後上榜`}・NT$ {fmtMoney(t.boxoffice!.amount)}</span>
          </li>
        ))}
      </ul>
        </> },
      ]} />
    </>
  )
}
