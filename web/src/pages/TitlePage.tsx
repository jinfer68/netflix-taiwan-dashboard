// 作品頁：基本資料、院線成績（有對到票房的電影）、觀看強度、日榜生命曲線、各季對照、同類排名、週榜與全球表現
import { useData } from '../data/load'
import { CAT_LABEL, fmtGap, fmtMoney, originName, posterUrl, titleName } from '../data/select'
import { fmtViews, groupColor, groupLabel } from '../data/design'
import { alignedCurves, genrePeerRank, lifeCurve, lifeRanks } from '../data/calc'
import { href } from '../router'
import { STRENGTH_NOTE, fmtIdx, titleWeeks } from '../data/strength'
import { DownloadCsv, LineChart, linesToRows } from '../components/charts'
import { GroupTag, Limit, PageHead, Status, Tabs, TitleLink } from '../components/ui'
import '../components/sharebar.css'

export default function TitlePage({ id }: { id: string }) {
  const { data, error } = useData('titles', 'daily', 'weekly', 'lifecycle', 'strength')
  if (!data) return <Status error={error} />
  const t = data.titles.find(x => x.id === id)
  if (!t) return <p className="status">找不到作品 {id}。</p>
  const life = lifeCurve(data.daily, t.type, t.id)
  const siblings = t.series ? data.titles.filter(x => x.series === t.series && x.id !== t.id) : []
  const seasons = siblings.some(s => s.stats.days > 0)
    ? alignedCurves(data.daily, [t, ...siblings].filter(s => s.stats.days > 0).sort((a, b) => (a.season ?? 0) - (b.season ?? 0)), 45)
    : []
  const genrePeer = genrePeerRank(data.titles, t)
  const weeks = data.weekly.flatMap(w => w[t.type].filter(e => e.id === t.id).map(e => ({ week: w, e })))
  // 同類型排名：同形式、同產地的作品中，累計積分第幾
  const peers = data.titles.filter(x => x.type === t.type && x.origin === t.origin && x.stats.days > 0)
    .sort((a, b) => b.stats.score - a.stats.score)
  const peerRank = peers.findIndex(x => x.id === t.id) + 1
  const poster = posterUrl(t.poster, 342)
  const bo = t.boxoffice
  // 院線票房在所有對到票房的電影中第幾
  const boRank = bo ? data.titles.filter(x => x.boxoffice && x.boxoffice.amount > bo.amount).length + 1 : 0
  const boTotal = bo ? data.titles.filter(x => x.boxoffice).length : 0
  const facts: [string, string | undefined | null][] = [
    ['類別', `${CAT_LABEL[t.type]}${t.season ? `・第 ${t.season} 季` : ''}`],
    ['英文片名', t.en],
    ['產地類型', groupLabel(t.group, t.type)],
    ['產地', [t.origin, ...t.co_origins].filter(Boolean).map(originName).join('、')],
    ['形式／細類型', [...new Set([...t.form, ...t.genres])].join('、')],
    ['主題', t.themes.join('、')],
    ['Netflix 原創', t.original == null ? '未知' : t.original ? '是' : '否'],
    ['首播／首映', t.premiere],
    ['台灣院線上映', t.boxoffice ? null : t.tw_release],   // 有票房時改看「院線成績」的院線上映日
    [t.type === 'tv' ? '集數' : '片長', t.type === 'tv' ? (t.episodes ? `${t.episodes} 集` : null) : (t.runtime ? `${t.runtime} 分鐘` : null)],
    [t.type === 'tv' ? '主創' : '導演', (t.type === 'tv' ? t.creators : t.directors)?.join('、')],
    ['主要演員', t.cast?.join('、')],
    ['製作公司', t.companies?.join('、')],
    ['台灣還能在哪看', t.providers_tw?.join('、')],
    ['TMDB 評分', t.vote ? `${t.vote.avg.toFixed(1)}（${t.vote.count} 票）` : null],
  ]
  return (
    <>
      <PageHead title={titleName(t)} note={t.aliases.length ? `其他寫法：${t.aliases.join('、')}` : undefined} />
      <div className="title-top">
        {poster && <img className="poster-lg" src={poster} alt="" />}
        <div>
          <p><GroupTag group={t.group} cat={t.type} /></p>
          {/* 原本一長行用「・」串起來，數字埋在字裡；改成四格大數字，排名另起一行（2026-12-07 設計檢視） */}
          <div className="stat-tiles">
            <div><b>{t.stats.score}</b><span>累計積分</span></div>
            <div><b>{t.stats.days}</b><span>在榜天數</span></div>
            <div><b>{t.stats.best != null ? `第 ${t.stats.best} 名` : '—'}</b><span>最佳名次{t.stats.days_at_best > 1 ? `（${t.stats.days_at_best} 天）` : ''}</span></div>
            <div><b>{t.stats.streak} 天</b><span>最長連續在榜</span></div>
          </div>
          {(peerRank > 0 || (genrePeer && genrePeer.rank > 0)) && <p className="stats-rank">
            {[peerRank > 0 ? `${originName(t.origin)}${CAT_LABEL[t.type]}累計第 ${peerRank} 名` : '',
              genrePeer && genrePeer.rank > 0 ? `${genrePeer.genre}${CAT_LABEL[t.type]}第 ${genrePeer.rank} 名（共 ${genrePeer.total} 部）` : ''].filter(Boolean).join('・')}
          </p>}
          <dl className="facts-grid">
            {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </div>

      <Tabs tabs={[
        { key: 'score', label: '成績單', content: t.metrics && (() => {
        const m = t.metrics
        const byId = new Map(data.titles.map(x => [x.id, x]))
        const sims = m.similar.map(i => byId.get(i)).filter((x): x is NonNullable<typeof x> => !!x)
        return (
          <>
            {m.pct != null && (
              <div className="pct-bar" role="img" aria-label={`累計積分贏過 ${m.pct}% 的${groupLabel(t.group, t.type)}`}>
                <span className="pct-label">累計積分贏過 {m.pct}% 的{groupLabel(t.group, t.type)}</span>
                <span className="pct-track"><i style={{ width: `${m.pct}%`, background: groupColor(t.group) }} /></span>
              </div>
            )}
            <dl className="facts-grid">
              <div><dt>拿第 1 名</dt><dd>{m.no1_days ? `${m.no1_days} 天（最長連續 ${m.no1_streak} 天）` : '沒有'}</dd></div>
              <div><dt>登頂速度</dt><dd>{m.days_to_no1 == null ? '首段檔期沒拿過第 1' : m.days_to_no1 === 1 ? '上榜首日就第 1' : `上榜第 ${m.days_to_no1} 天拿第 1`}</dd></div>
              <div><dt>檔期</dt><dd>{m.runs} 段{m.comeback ? `；回榜最好第 ${m.comeback.best} 名（${m.comeback.start} 起 ${m.comeback.days} 天）` : ''}</dd></div>
            </dl>
            {sims.length > 0 && (
              <p><a href={href('/titles', { tab: 'curve', ids: [t.id, ...sims.map(x => x.id)].join(',') })}>跟成績接近的作品對照上榜曲線 →</a></p>
            )}
            {sims.length > 0 && (
              <p>成績接近：{sims.map((x, i) => <span key={x.id}>{i ? '、' : ''}<TitleLink id={x.id} name={titleName(x)} cat={x.type} /> <span className="muted small">{x.stats.score} 分・{x.stats.days} 天</span></span>)}</p>
            )}
            <p className="muted small">百分位只比同類別、同產地類型、上過日榜的作品（少於 5 部不算）；成績接近＝累計積分與在榜天數都最接近、不同系列的 3 部。</p>
          </>
        )
      })() },
        { key: 'bo', label: '院線成績', content: bo && (
        <>
          <dl className="facts-grid">
            <div><dt>院線上映</dt><dd>{bo.release}</dd></div>
            <div><dt>累計票房</dt><dd>NT$ {fmtMoney(bo.amount)}{bo.incomplete ? '（2016 年上半年登錄不完整，可能偏低）' : ''}</dd></div>
            <div><dt>觀影人次</dt><dd>{bo.tickets.toLocaleString('zh-TW')} 人次</dd></div>
            <div><dt>票房排名</dt><dd>上過 Netflix 台灣榜的院線片中第 {boRank} 名（共 {boTotal} 部）</dd></div>
            {bo.days_to_chart != null && (
              <div><dt>院線到 Netflix 台灣榜</dt><dd>{bo.days_to_chart < 0 ? `先上 Netflix，${-bo.days_to_chart} 天後才上院線` : fmtGap(bo.days_to_chart)}</dd></div>
            )}
          </dl>
          <p className="muted small">
            資料來源：全國電影票房統計資訊網（累計票房，資料到 {bo.through}）。院線到 Netflix 台灣榜＝院線上映日到第一次進 Netflix 台灣日榜前十，不是 Netflix 上架日。
          </p>
        </>
      ) },
        { key: 'strength', label: '觀看強度', content: t.stats.views != null && (() => {
        // 2026-12-14：官方排名用觀看次數（時數 ÷ 已上架片長），週播劇片長逐週變大，次數會被壓低；兩條線並排看
        const ws = titleWeeks(data.strength, t.type, t.id)
        const peak = ws.reduce((a, w) => (w.views > a.views ? w : a), ws[0])
        const maxV = Math.max(...ws.map(w => w.views))
        const maxH = Math.max(0, ...ws.map(w => w.hours ?? 0))
        const lines = [
          { key: 'views', label: '觀看次數', color: 'var(--ink2)', values: ws.map(w => (w.views / maxV) * 100) },
          ...(maxH > 0 ? [{ key: 'hours', label: '觀看時數', color: groupColor(t.group), values: ws.map(w => (w.hours == null ? null : (w.hours / maxH) * 100)) }] : []),
        ]
        const x = ws.map(w => w.week.slice(5))
        return (
          <>
            <div className="stat-tiles">
              <div><b>{fmtIdx(t.stats.views)}</b><span>觀看次數指數</span></div>
              <div><b>{t.stats.hours == null ? '片長缺' : fmtIdx(t.stats.hours)}</b><span>觀看時數指數</span></div>
              <div><b>{peak ? peak.week.slice(5) : '—'}</b><span>最強的一週（週日）</span></div>
              <div><b>{ws.length} 週</b><span>2023 年起有上日榜的週</span></div>
            </div>
            {ws.length > 1 && <>
              <div className="chart-head">
                <h2>每週觀看次數與觀看時數（各自最高那週＝100）</h2>
                <DownloadCsv name={`${t.id}-觀看強度`} header={['週（週日）', '觀看次數指數', '觀看時數指數']}
                  rows={ws.map(w => [w.week, w.views, w.hours])} />
              </div>
              <LineChart label={`${titleName(t)} 每週觀看次數與時數`} x={x} min={0} max={100} ticks={[0, 25, 50, 75, 100]}
                fmt={v => String(v)} lines={lines} height={180} />
            </>}
            <p className="muted small">{STRENGTH_NOTE} 兩條線分開走（時數往上、次數往下）通常是週播：已上架集數越多，同樣的觀看時間換到的次數越少。</p>
          </>
        )
      })() },
        { key: 'daily', label: '每日名次', content: life.dates.length > 0 && (
        <>
          <div className="chart-head">
            <h2>每日名次</h2>
            <DownloadCsv name={`${t.id}-每日名次`} header={['日期', '名次']}
              rows={life.dates.map((d, i) => [d, life.ranks[i] === undefined ? '缺資料' : life.ranks[i] ?? '不在榜'])} />
          </div>
          <LineChart label={`${titleName(t)} 每日名次`} x={life.dates.map(d => d.slice(5))} invert min={1} max={10}
            ticks={[1, 3, 5, 7, 10]} fmt={v => `第 ${v}`} lines={[{ key: t.id, label: titleName(t), values: life.ranks }]} height={180} />
          <p className="muted small">{life.dates[0]} 至 {life.dates[life.dates.length - 1]}；線斷開＝不在榜或缺資料日。</p>
        </>
      ) },
        { key: 'peer', label: '跟同類比', content: (() => {
        const band = data.lifecycle[t.type][t.group ?? 'other']
        if (!band || !t.stats.first || t.stats.first < '2021-04-15') return null
        const own = lifeRanks(data.daily, t, data.lifecycle.days)
        const x = Array.from({ length: data.lifecycle.days }, (_, k) => `第 ${k + 1} 天`)
        const gl = groupLabel(t.group, t.type)
        const lines = [
          { key: 'p25', label: `${gl}前 25%`, color: 'var(--rule-strong)', values: band.p25 },
          { key: 'median', label: `${gl}中位數`, color: 'var(--muted)', values: band.median },
          { key: 'p75', label: `${gl}後 25%`, color: 'var(--rule-strong)', values: band.p75 },
          { key: t.id, label: titleName(t), color: groupColor(t.group), values: own },
        ]
        return (
          <>
            <div className="chart-head">
              <h2>跟同類比：首次上榜後 {data.lifecycle.days} 天</h2>
              <DownloadCsv name={`${t.id}-生命週期`} header={['首次上榜後', ...lines.map(l => l.label)]} rows={linesToRows(x, lines, 1)} />
            </div>
            <LineChart label={`${titleName(t)} 與${gl}典型走勢`} x={x} invert min={1} max={11} ticks={[1, 3, 5, 7, 10, 11]}
              fmt={v => (v === 11 ? '榜外' : `第 ${v}`)} lines={lines} height={180} />
            <p className="muted small">灰線是 {band.n} 部{gl}（2021-04-15 之後第一次上榜）同一天的名次中位數，淺灰是前 25% 與後 25%；不在榜記為「榜外」，缺資料日不算。落在兩條淺灰線之間算正常。</p>
          </>
        )
      })() },
        { key: 'seasons', label: '各季對照', content: seasons.length > 1 && (() => {
        const n = Math.max(...seasons.map(c => c.ranks.length))
        const x = Array.from({ length: n }, (_, k) => `第 ${k + 1} 天`)
        const lines = seasons.map(c => ({ key: c.title.id, label: c.title.season ? `第 ${c.title.season} 季` : titleName(c.title), values: c.ranks }))
        return (
          <>
            <div className="chart-head">
              <h2>各季對照</h2>
              <DownloadCsv name={`${t.series}-各季對照`} header={['首次上榜後', ...lines.map(l => l.label)]} rows={linesToRows(x, lines, 0)} />
            </div>
            <LineChart label="各季首次上榜後的每日名次" x={x} invert min={1} max={10} ticks={[1, 3, 5, 7, 10]} fmt={v => `第 ${v}`} lines={lines} height={180} />
            <p className="muted small">各季從自己第一次上榜那天起算，看哪一季衝得高、撐得久。</p>
          </>
        )
      })() },
        { key: 'series', label: '同系列', content: siblings.length > 0 && (
        <>
          <ul className="compact">
            {siblings.sort((a, b) => (a.season ?? 0) - (b.season ?? 0)).map(s => (
              <li key={s.id}><TitleLink id={s.id} name={titleName(s)} cat={s.type} /> <span className="muted">{s.stats.score} 分・{s.stats.days} 天</span></li>
            ))}
          </ul>
        </>
      ) },
        { key: 'weekly', label: '官方週榜', content: weeks.length > 0 && (
        <>
          <Limit n={10} items={weeks}>{rows => (
          <div className="scroll-x"><table>
            <thead><tr><th>週次</th><th>台灣名次</th><th>全球榜</th><th>全球觀看數</th><th>進前十國家數</th><th>鄰國名次</th></tr></thead>
            <tbody>
              {rows.map(({ week, e }) => (
                <tr key={week.week}>
                  <td>{week.start} – {week.week}</td><td>{e.rank}</td>
                  <td>{e.global ? `${e.global.lang === 'en' ? '英語' : '非英語'}第 ${e.global.rank} 名` : '—'}</td>
                  <td>{fmtViews(e.global?.views)}</td><td>{e.countries ?? '—'}</td>
                  <td className="small">{Object.entries(e.ranks).sort((a, b) => a[1] - b[1]).map(([c, r]) => `${originName(c)} ${r}`).join('・') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
          )}</Limit>
        </>
      ) },
      ]} />
    </>
  )
}
