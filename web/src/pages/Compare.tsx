// 作品對照：2–4 部作品從各自首次上榜那天對齊，疊在一起比名次走勢（網址 #/compare?ids=t0477,t1575）
import { useMemo, useState } from 'react'
import { useData } from '../data/load'
import type { Title } from '../data/types'
import { CAT_LABEL, titleName } from '../data/select'
import { groupColor } from '../data/design'
import { alignedCurves } from '../data/calc'
import { DownloadCsv, LineChart, linesToRows } from '../components/charts'
import { GroupTag, PageHead, Status, TitleLink } from '../components/ui'
import { LengthBar } from '../components/ShareBar'
import { useQueryParam } from '../router'

const MAX = 4
const DAYS = 60

export default function Compare() {
  const [idsRaw, setIds] = useQueryParam('ids', '')
  const [q, setQ] = useState('')
  const { data, error } = useData('titles', 'daily')
  const ids = idsRaw.split(',').filter(x => /^t\d{4}$/.test(x)).slice(0, MAX)
  const byId = useMemo(() => new Map((data?.titles ?? []).map(t => [t.id, t])), [data])
  const picked = ids.map(i => byId.get(i)).filter((t): t is Title => !!t && t.stats.days > 0)
  const matches = useMemo(() => {
    const n = q.trim().toLowerCase()
    if (!n || !data) return []
    return data.titles.filter(t => t.stats.days > 0 && !ids.includes(t.id)
      && [t.zh, t.en, ...t.aliases].some(x => x?.toLowerCase().includes(n)))
      .sort((a, b) => b.stats.score - a.stats.score).slice(0, 8)
  }, [q, data, ids])
  if (!data) return <Status error={error} />
  const setList = (list: string[]) => setIds(list.join(','))
  const curves = alignedCurves(data.daily, picked, DAYS)
  const n = Math.max(0, ...curves.map(c => c.ranks.length))
  const x = Array.from({ length: n }, (_, k) => `第 ${k + 1} 天`)
  const lines = curves.map(c => ({ key: c.title.id, label: titleName(c.title), values: c.ranks }))
  const maxDays = Math.max(1, ...picked.map(t => t.stats.days))
  return (
    <>
      <PageHead title="作品對照" note={`最多 ${MAX} 部，各自從第一次上榜那天算第 1 天，看誰衝得高、撐得久。節目和電影可以混著比。`} />
      <div className="controls">
        <label className="select"><span>加入作品</span>
          <input id="compare-search" value={q} onChange={e => setQ(e.target.value)} placeholder="輸入片名" disabled={ids.length >= MAX} />
        </label>
      </div>
      {matches.length > 0 && (
        <ul className="compact">
          {matches.map(t => (
            <li key={t.id}>
              <button onClick={() => { setList([...ids, t.id]); setQ('') }}>加入</button> {titleName(t)}{' '}
              <span className="muted small">{CAT_LABEL[t.type]}・{t.stats.score} 分・{t.stats.days} 天</span>
            </li>
          ))}
        </ul>
      )}
      {picked.length === 0 ? <p className="muted">還沒選作品。從上面搜尋加入，或在作品頁點「跟成績接近的作品對照」。</p> : (
        <>
          <div className="scroll-x">
            <table>
              <thead><tr><th>作品</th><th>累計積分</th><th>在榜天數</th><th>最佳名次</th><th>拿第 1</th><th></th></tr></thead>
              <tbody>
                {picked.map(t => (
                  <tr key={t.id}>
                    <td className="name"><TitleLink id={t.id} name={titleName(t)} cat={t.type} /> <GroupTag group={t.group} cat={t.type} /></td>
                    <td>{t.stats.score}</td>
                    <td><LengthBar value={t.stats.days} max={maxDays} color={groupColor(t.group)} unit="天" /></td>
                    <td>第 {t.stats.best ?? '—'} 名</td>
                    <td>{t.metrics?.no1_days ? `${t.metrics.no1_days} 天` : '—'}</td>
                    <td><button onClick={() => setList(ids.filter(i => i !== t.id))}>移除</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="chart-head">
            <h2>首次上榜後 {DAYS} 天的名次</h2>
            <DownloadCsv name={`作品對照-${ids.join('-')}`} header={['首次上榜後', ...lines.map(l => l.label)]} rows={linesToRows(x, lines, 0)} />
          </div>
          <LineChart label="各作品首次上榜後的每日名次" x={x} invert min={1} max={10} ticks={[1, 3, 5, 7, 10]} fmt={v => `第 ${v}`} lines={lines} />
          <p className="muted small">線斷開＝那天不在榜或缺資料。</p>
        </>
      )}
    </>
  )
}
