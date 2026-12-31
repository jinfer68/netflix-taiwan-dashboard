// 院線到串流：院線票房高低 × Netflix 台灣榜表現；院線上映到第一次上榜隔多久（依產地、上映年）
// 彙總數字由 build_web_data.py 算在 theatrical.json；散布圖與名單從 titles.json 的 boxoffice 欄位取
import type { ReactNode } from 'react'
import { useData } from '../data/load'
import { fmtMoney, titleName } from '../data/select'
import { groupColor, groupLabel } from '../data/design'
import type { Theatrical, WindowStats } from '../data/types'
import { DownloadCsv } from '../components/charts'
import { AsTable, HBars } from '../components/viz'
import { PageHead, Status, Tabs, TitleLink } from '../components/ui'

/** 窗口級距的顏色：先上 Netflix 用第二系列色，其餘同一色由淺到深（越深＝隔越久）；深色格白字、淺色格黑字 */
function bucketStyle(i: number): React.CSSProperties {
  return i === 0 ? { background: 'var(--s1)', color: 'var(--white)' }
    : { background: `color-mix(in srgb, var(--s0) ${10 + 18 * i}%, var(--paper))`, color: i >= 4 ? 'var(--white)' : 'var(--ink)' }
}

/** 一列一組：各級距占幾成（格內是部數），右邊是中位數 */
function WindowBars({ rows, buckets }: { rows: [string, WindowStats][]; buckets: string[] }) {
  return <>{rows.map(([label, s]) => (
    <div className="win-row" key={label}><span>{label}</span>
      <div className="win-bar" role="img" aria-label={`${label}：${buckets.map((b, i) => `${b} ${s.counts[i]} 部`).join('、')}`}>
        {s.counts.map((c, i) => c > 0 && <i key={i} title={`${buckets[i]} ${c} 部`} style={{ ...bucketStyle(i), width: `${(c / s.n) * 100}%` }}>{c / s.n >= 0.07 ? c : ''}</i>)}</div>
      <span>{s.median == null ? '—' : `${Math.round(s.median)} 天`}</span></div>
  ))}</>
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

const pct = (v: number) => `${Math.round(v * 100)}%`

export default function TheatricalPage() {
  const { data, error } = useData('titles', 'theatrical')
  if (!data) return <Status error={error} />
  const th = data.theatrical
  const films = data.titles.filter(t => t.boxoffice && t.stats.days > 0)
  const buckets = th.window.buckets
  const timed = films.filter(t => t.boxoffice!.release >= th.chart_start && t.boxoffice!.days_to_chart != null)
  const fastest = [...timed].sort((a, b) => a.boxoffice!.days_to_chart! - b.boxoffice!.days_to_chart!).slice(0, 10)
  return (
    <>
      <PageHead title="院線到串流"
        note={`在台灣院線上映過、也進過 Netflix 台灣每日 Top 10 的電影，共 ${th.films} 部。票房：全國電影票房統計資訊網（累計，資料到 ${th.through}）。`} />
      <Tabs tabs={[
        { key: 'bands', label: '票房高低 × 上榜表現', content: <>
      <p className="lead">院線賣得好的片，上了 Netflix 台灣榜之後，在榜天數與名次的中位數{th.bands[0].median_days! > th.bands[th.bands.length - 1].median_days! ? '也比較好' : '不一定比較好'}：{th.bands[0].label}的片待 {th.bands[0].median_days} 天，{th.bands[th.bands.length - 1].label}的 {th.bands[th.bands.length - 1].median_days} 天。</p>
      <p className="muted small">樣本只有「上過榜的院線片」，沒上榜的不在裡面，所以比的是上榜之後的表現。</p>
      <div className="chart-head">
        <span />
        <DownloadCsv name="院線票房級距-Netflix台灣榜" header={['票房級距', '部數', '在榜天數中位數', '最佳名次中位數', '進過前三', '拿過第一', '院線到上榜中位數（天）']}
          rows={th.bands.map(b => [b.label, b.n, b.median_days, b.median_best, b.top3, b.no1, b.median_window])} />
      </div>
      <div className="quad">
        {([['在榜天數（中位數）', b => b.median_days, v => `${v} 天`], ['進過前三的比例', b => b.top3 / b.n, pct], ['拿過第一的比例', b => b.no1 / b.n, pct],
          ['院線上映到上榜（中位數）', b => b.median_window, v => `${Math.round(v)} 天`]] as [string, (b: Theatrical['bands'][number]) => number | null, (v: number) => string][]).map(([name, f, fmt]) => (
          <div key={name}><h3>{name}</h3><HBars label={name} max={fmt === pct ? 1 : undefined} rows={th.bands.map(b => { const v = f(b); return { key: b.label, name: <>{b.label} <small className="muted">{name.startsWith('院線') ? b.window_n : b.n} 部</small></>, v, text: v == null ? '缺' : fmt(v) } })} /></div>
        ))}
      </div>
      <AsTable><div className="scroll-x"><table className="box">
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
      </table></div></AsTable>
      <p className="muted small">「院線到上榜」只算 {th.chart_start} 以後院線上映的片（片數較少，寫在級距旁），原因見「多久上榜」。</p>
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
      <WindowBars rows={[['全部', th.window.all]]} buckets={buckets} />
      <div className="win-grid">
        <div><h3>依產地</h3><WindowBars buckets={buckets} rows={Object.entries(th.window.by_group).map(([g, s]) => [groupLabel(g, 'film'), s])} />
          <p className="muted small">少於 5 部的產地併入「其他」。</p></div>
        <div><h3>依院線上映年</h3><WindowBars buckets={buckets} rows={Object.entries(th.window.by_year).map(([y, s]) => [y, s])} /></div>
      </div>
      <p className="muted small">格內是部數，右邊是中位數天數。</p>
      <AsTable>
        <WindowTable head="全部" rows={[['全部', th.window.all]]} buckets={buckets} />
        <WindowTable head="產地類型" buckets={buckets} rows={Object.entries(th.window.by_group).map(([g, s]) => [groupLabel(g, 'film'), s])} />
        <WindowTable head="上映年" buckets={buckets} rows={Object.entries(th.window.by_year).map(([y, s]) => [y, s])} />
      </AsTable>
        </> },
        { key: 'fastest', label: '最快上榜 10 部', content: <>
      <div className="chart-head">
        <h2>院線上映後最快進榜的 10 部</h2>
        <DownloadCsv name="院線到上榜天數" header={['作品', '產地類型', '院線上映', '第一次上榜', '相隔天數', '院線累計票房']}
          rows={timed.map(t => [titleName(t), groupLabel(t.group, 'film'), t.boxoffice!.release, t.stats.first, t.boxoffice!.days_to_chart, t.boxoffice!.amount])} />
      </div>
      <HBars label="最快上榜的 10 部" rows={fastest.map(t => {
        const b = t.boxoffice!, d = b.days_to_chart!
        return { key: t.id, name: <TitleLink id={t.id} name={titleName(t)} cat="film" />, v: Math.max(0, d), text: d < 0 ? `早 ${-d} 天` : `${d} 天`, color: groupColor(t.group),
          note: `${groupLabel(t.group, 'film')}・院線 ${b.release}・NT$ ${fmtMoney(b.amount)}${d < 0 ? '・先上 Netflix 榜，再上院線' : ''}` }
      })} />
        </> },
      ]} />
    </>
  )
}
