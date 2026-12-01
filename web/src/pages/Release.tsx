// 上架與原創：哪個月份新作品最多、最容易突圍（上架時機與競爭強度），以及 Netflix 原創對授權作品的表現
// 只看 2023 年起第一次上榜的作品（2026-12-01 使用者：之前日榜計算方式不同）；可篩原創／獨家／上架方式；原創只算 Netflix 明文出資或掛名（titles.json 的 original）
import { useData } from '../data/load'
import type { Title } from '../data/types'
import { CatToggle, PageHead, Status, Tabs, useCat } from '../components/ui'
import { DownloadCsv } from '../components/charts'
import { LengthBar } from '../components/ShareBar'
import { COMPARE_FROM, FILTER_NOTE, filterLabel, matchFilter } from '../data/filters'
import { useReleaseFilter } from '../components/ReleaseFilters'

const DEBUT_FROM = COMPARE_FROM
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

const median = (xs: number[]) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const pctOf = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)

function summarize(ts: Title[]) {
  return {
    n: ts.length,
    top3: pctOf(ts.filter(t => (t.stats.best ?? 99) <= 3).length, ts.length),
    no1: pctOf(ts.filter(t => t.stats.best === 1).length, ts.length),
    days: median(ts.map(t => t.stats.days)),
  }
}

export default function Release() {
  const [cat] = useCat()
  const [filter, filterControls] = useReleaseFilter(cat)
  const { data, error } = useData('titles')
  if (!data) return <Status error={error} />
  const debuts = data.titles.filter(t => t.type === cat && t.stats.days > 0 && (t.stats.first ?? '') >= DEBUT_FROM && matchFilter(t, filter))
  const years = [...new Set(debuts.map(t => t.stats.first!.slice(0, 4)))].sort()
  // 完整年份才算月平均：今年還沒過完的月份不算進「每月平均新作品數」
  const lastDate = debuts.reduce((m, t) => (t.stats.first! > m ? t.stats.first! : m), '')
  const byMonth = MONTHS.map(m => {
    const ts = debuts.filter(t => Number(t.stats.first!.slice(5, 7)) === m)
    const yearsWithMonth = years.filter(y => `${y}-${String(m).padStart(2, '0')}` >= DEBUT_FROM.slice(0, 7) && `${y}-${String(m).padStart(2, '0')}` <= lastDate.slice(0, 7)).length
    return { m, perYear: yearsWithMonth ? ts.length / yearsWithMonth : 0, ...summarize(ts) }
  })
  const maxPer = Math.max(1, ...byMonth.map(x => x.perYear))
  const maxTop3 = Math.max(1, ...byMonth.map(x => x.top3))
  const all = summarize(debuts)
  const groups: [string, Title[]][] = [['Netflix 原創', debuts.filter(t => t.original === true)],
    ['授權（非原創）', debuts.filter(t => t.original === false)], ['不確定', debuts.filter(t => t.original == null)]]
  const orig = groups.map(([k, ts]) => ({ k, ...summarize(ts) })).filter(x => x.n > 0)
  const byYear = years.map(y => {
    const ts = debuts.filter(t => t.stats.first!.startsWith(y))
    const o = ts.filter(t => t.original === true).length
    return { y, n: ts.length, orig: pctOf(o, ts.filter(t => t.original != null).length) }
  })
  return (
    <>
      <PageHead title="上架時機與原創" note={`${debuts.length} 部 2023 年起第一次上榜的${filterLabel(filter) ? filterLabel(filter) : ''}${cat === 'tv' ? '節目' : '電影'}（第一次上榜的月份當作上架時機）。${filterLabel(filter) ? FILTER_NOTE : ''}`}>
        <CatToggle />
        {filterControls}
      </PageHead>
      <Tabs tabs={[
        { key: 'month', label: '上架月份', content: <>
      <div className="chart-head">
        <h2>各月份：新作品多不多、好不好突圍</h2>
        <DownloadCsv name={`上架時機-${cat}`} header={['月份', '每年平均新上榜作品', '作品數', '進前三的比例%', '拿第 1 的比例%', '在榜天數中位數']}
          rows={byMonth.map(x => [`${x.m} 月`, x.perYear.toFixed(1), x.n, x.top3, x.no1, x.days ?? ''])} />
      </div>
      <div className="scroll-x">
        <table>
          <thead><tr><th>月份</th><th>每年平均新上榜（競爭強度）</th><th>進前三的比例</th><th>拿第 1</th><th>在榜天數中位數</th></tr></thead>
          <tbody>
            {byMonth.map(x => (
              <tr key={x.m}>
                <td>{x.m} 月</td>
                <td><LengthBar value={Number(x.perYear.toFixed(1))} max={maxPer} color="var(--muted)" unit="部" /></td>
                <td><LengthBar value={x.top3} max={maxTop3} color="var(--accent)" unit="%" /></td>
                <td className="muted">{x.no1}%</td>
                <td className="muted">{x.days ?? '—'} 天</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">全部平均：進前三 {all.top3}%、拿第 1 {all.no1}%、在榜天數中位數 {all.days} 天。每年平均只算資料涵蓋到的月份；這裡只放數字，不代表因果。</p>
        </> },
        { key: 'orig', label: '原創 vs 授權', content: <>
      <h2>Netflix 原創 vs 授權作品</h2>
      <div className="scroll-x">
        <table>
          <thead><tr><th></th><th>作品數</th><th>進前三的比例</th><th>拿第 1</th><th>在榜天數中位數</th></tr></thead>
          <tbody>
            {orig.map(x => (
              <tr key={x.k}>
                <td className="name">{x.k}</td><td>{x.n} 部</td>
                <td><LengthBar value={x.top3} max={Math.max(1, ...orig.map(o => o.top3))} color={x.k.startsWith('Netflix') ? 'var(--accent)' : 'var(--muted)'} unit="%" /></td>
                <td className="muted">{x.no1}%</td><td className="muted">{x.days ?? '—'} 天</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>每年新上榜作品中原創占幾成</h2>
      <div className="scroll-x">
        <table>
          <thead><tr><th>年份</th><th>新上榜作品</th><th>原創占比</th></tr></thead>
          <tbody>
            {byYear.map(x => (
              <tr key={x.y}><td>{x.y}</td><td className="muted">{x.n} 部</td><td><LengthBar value={x.orig} max={100} color="var(--accent)" unit="%" /></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">原創只算 Netflix 明文出資或掛名的作品；查不到的列「不確定」，不算進原創占比。</p>
        </> },
      ]} />
    </>
  )
}
