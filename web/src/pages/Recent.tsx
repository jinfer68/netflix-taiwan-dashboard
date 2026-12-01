// 近期走勢（預設最近 30 天，可改任意期間 ?period=）：期間排行（預設分頁，?g= 篩產地類型）、前 8 名走勢、每日名額佔比（產地類型／產地／細類型／新作老作／原創）、名次矩陣
import { useMemo } from 'react'
import { useData } from '../data/load'
import { originName, pct, titleName } from '../data/select'
import { lastYearPeriod, resolvePeriod } from '../data/period'
import { PeriodPicker, usePeriodParam } from '../components/Period'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { dailyShares, SHARE_DIM_LABEL, topTrajectories } from '../data/calc'
import type { ShareDim } from '../data/calc'
import { CatToggle, GroupTag, Limit, PageHead, Select, Status, Tabs, TitleLink, useCat } from '../components/ui'
import { DownloadCsv, LineChart, linesToRows, pctFmt } from '../components/charts'
import { useQueryParam } from '../router'
import { LengthBar, ShareBar } from '../components/ShareBar'

const MATRIX_DAYS = 62   // 名次矩陣最多列幾天（期間更長時只列最後這幾天）

export default function Recent() {
  const [cat] = useCat()
  const [dimRaw, setDim] = useQueryParam('share', 'group')
  const dim: ShareDim = dimRaw in SHARE_DIM_LABEL ? (dimRaw as ShareDim) : 'group'
  const [periodRaw, setPeriod] = usePeriodParam('last30')
  const [gFilter, setGFilter] = useQueryParam('g', '')
  const { data, error } = useData('daily', 'titles')
  const view = useMemo(() => {
    if (!data) return null
    const { daily, titles } = data
    const byId = new Map(titles.map(t => [t.id, t]))
    const period = resolvePeriod(daily, periodRaw)
    const idx = period.idx
    const agg = new Map<string, { score: number; days: number; best: number }>()
    const origin = new Map<string, number>()
    const group: Record<string, number> = {}
    let slots = 0
    idx.forEach(i => (daily[cat][i] ?? []).forEach((id, pos) => {
      if (!id) return
      const a = agg.get(id) ?? { score: 0, days: 0, best: 99 }
      a.score += 10 - pos
      a.days += 1
      a.best = Math.min(a.best, pos + 1)
      agg.set(id, a)
      const o = byId.get(id)?.origin ?? '未知'
      origin.set(o, (origin.get(o) ?? 0) + 1)
      const g = byId.get(id)?.group ?? 'other'
      group[g] = (group[g] ?? 0) + 1
      slots += 1
    }))
    const prevP = lastYearPeriod(daily, period)
    const prevGroup: Record<string, number> = {}
    prevP?.idx.forEach(i => (daily[cat][i] ?? []).forEach(id => {
      if (!id) return
      const g = byId.get(id)?.group ?? 'other'
      prevGroup[g] = (prevGroup[g] ?? 0) + 1
    }))
    const rows = [...agg.entries()].sort((a, b) => b[1].score - a[1].score)
    const top = topTrajectories(daily, cat, idx, 8)
    const shares = dailyShares(daily, byId, cat, idx, dim, dim === 'group' ? 9 : 6)
    return { period, prevP, prevGroup, idx, rows, byId, group, origin: [...origin.entries()].sort((a, b) => b[1] - a[1]), slots, top, shares }
  }, [data, cat, dim, periodRaw])
  if (!data || !view) return <Status error={error} />
  const { daily } = data
  return (
    <>
      <PageHead title={view.period.label} note={view.idx.length ? `${view.period.from} 至 ${view.period.to}，共 ${view.idx.length} 個有資料的日子` : '這段期間沒有資料'}>
        <CatToggle />
        <PeriodPicker daily={daily} value={periodRaw} onChange={setPeriod} allowAll={false} />
      </PageHead>
      <ShareBar title={`這 ${view.idx.length} 天 ${view.slots} 個名額，各產地占幾成`} counts={view.group} cat={cat} unit="個名額"
        prev={view.prevP ? view.prevGroup : null} prevLabel={view.prevP ? `去年同期（${view.prevP.from} 至 ${view.prevP.to}）` : ''} />
      {(() => {
        const x = view.idx.map(i => daily.dates[i].slice(5))
        const topLines = view.top.map(r => ({ key: r.id, label: titleName(view.byId.get(r.id)), values: r.ranks }))
        const shareLabel = (g: string) => (dim === 'group' ? groupLabel(g, cat) : dim === 'origin' ? originName(g) : g)
        const groups = dim === 'group' ? [...view.shares.groups].sort(byGroupOrder) : view.shares.groups
        const shareLines = groups.map(g => ({ key: g, label: shareLabel(g), color: dim === 'group' ? groupColor(g) : undefined, values: view.shares.shares[g] }))
        const mIdx = view.idx.slice(-MATRIX_DAYS)
        // 期間排行（2026-12-01 角色測試：粉絲問「這個月最紅的韓劇」要能一眼看到）：預設分頁，可篩產地類型
        const rankGroups = Object.keys(view.group).sort(byGroupOrder)
        const g = rankGroups.includes(gFilter) ? gFilter : ''
        const ranked = view.rows.filter(([id]) => !g || (view.byId.get(id)?.group ?? 'other') === g)
        const maxScore = ranked[0]?.[1].score ?? 1
        const ranking = (<>
          <div className="chart-head">
            <h2>{view.period.label}{g ? groupLabel(g, cat) : ''}積分排行（{ranked.length} 部）</h2>
            <div className="controls">
              <Select label="產地類型" value={g} onChange={setGFilter}
                options={[{ value: '', label: '全部' }, ...rankGroups.map(g => ({ value: g, label: groupLabel(g, cat) }))]} />
              <DownloadCsv name={`${view.period.label}-${cat}-排行${g ? '-' + groupLabel(g, cat) : ''}`} header={['名次', '作品', '產地類型', '積分', '在榜天數', '最佳名次']}
                rows={ranked.map(([id, a], i) => [i + 1, titleName(view.byId.get(id)), groupLabel(view.byId.get(id)?.group ?? 'other', cat), a.score, a.days, a.best])} />
            </div>
          </div>
          {ranked.length === 0 ? <p className="muted">這段期間沒有這類作品上榜。</p> : (
          <Limit n={12} items={ranked}>{rows => (
            <table>
              <thead><tr><th>#</th><th>作品</th><th>產地類型</th><th>積分</th><th>在榜天數</th><th>最佳名次</th></tr></thead>
              <tbody>
                {rows.map(([id, a], i) => {
                  const t = view.byId.get(id)
                  return (
                    <tr key={id}>
                      <td>{i + 1}</td>
                      <td className="name"><TitleLink id={id} name={titleName(t)} cat={cat} /></td>
                      <td><GroupTag group={t?.group} cat={cat} /></td>
                      <td><LengthBar value={a.score} max={maxScore} color={groupColor(t?.group ?? 'other')} unit="分" /></td>
                      <td>{a.days} 天</td>
                      <td>第 {a.best} 名</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}</Limit>)}
          <p className="muted small">積分：第 1 名 10 分、第 10 名 1 分，只算期間內每天的名次加總。</p>
        </>)
        const matrix = (<>
          {mIdx.length < view.idx.length && <p className="muted small">期間超過 {MATRIX_DAYS} 天，矩陣只列最後 {MATRIX_DAYS} 天（{daily.dates[mIdx[0]]} 起）；積分、天數、最佳名次仍算整段期間。</p>}
          <Limit n={15} items={view.rows}>{rows => (
      <div className="scroll-x">
        <table className="matrix">
          <thead>
            <tr>
              <th>作品</th><th>積分</th><th>天數</th><th>最佳</th>
              {mIdx.map(i => <th key={i} className="day">{daily.dates[i].slice(5)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, a]) => (
              <tr key={id}>
                <td className="name"><TitleLink id={id} name={titleName(view.byId.get(id))} cat={cat} /></td>
                <td>{a.score}</td><td>{a.days}</td><td>{a.best}</td>
                {mIdx.map(i => {
                  const pos = (daily[cat][i] ?? []).indexOf(id)
                  return <td key={i} className={pos >= 0 ? `cell r${pos + 1}` : 'cell'}>{pos >= 0 ? pos + 1 : ''}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
          )}</Limit>
        </>)
        return (
          <Tabs tabs={[
            { key: 'rank', label: '期間排行', content: ranking },
            { key: 'top', label: '前 8 名走勢', content: <>
            <div className="chart-head">
              <h2>積分前 8 名的名次走勢</h2>
              <DownloadCsv name={`${view.period.label}-${cat}-前8名走勢`} header={['日期', ...topLines.map(l => l.label)]}
                rows={linesToRows(view.idx.map(i => daily.dates[i]), topLines, 0)} />
            </div>
            <LineChart label={`${view.period.label}積分前 8 名的每日名次`} x={x} invert min={1} max={10} ticks={[1, 3, 5, 7, 10]}
              fmt={v => `第 ${v}`} lines={topLines} height={260} />
            </> },
            { key: 'share', label: '名額佔比', content: <>
            <div className="chart-head">
              <h2>每日名額佔比：{SHARE_DIM_LABEL[dim]}</h2>
              <div className="controls">
                <Select label="分組" value={dim} onChange={setDim}
                  options={(Object.keys(SHARE_DIM_LABEL) as ShareDim[]).map(k => ({ value: k, label: SHARE_DIM_LABEL[k] }))} />
                <DownloadCsv name={`${view.period.label}-${cat}-${SHARE_DIM_LABEL[dim]}佔比`} header={['日期', ...shareLines.map(l => l.label)]}
                  rows={linesToRows(view.idx.map(i => daily.dates[i]), shareLines)} />
              </div>
            </div>
            <LineChart label={`每日名額佔比（${SHARE_DIM_LABEL[dim]}）`} x={x} min={0} max={1} ticks={[0, 0.25, 0.5, 0.75, 1]}
              fmt={pctFmt} lines={shareLines} />
            <p className="muted small">每天 10 個名額中各組佔幾成。{dim === 'age' ? '新作＝首播或首映在一年內；沒有首播日的作品算「未知」。' : ''}{dim === 'genre' ? '以 TMDB 細類型的第一個為主要類型。' : ''}
              產地佔名額：{view.origin.map(([o, n]) => `${originName(o)} ${pct(n, view.slots)}`).join('・')}</p>
            </> },
            { key: 'matrix', label: '名次矩陣', content: matrix },
          ]} />
        )
      })()}
    </>
  )
}
