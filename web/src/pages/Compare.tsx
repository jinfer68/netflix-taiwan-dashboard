// 上榜曲線對照（2026-12-07 由「作品比較」改名）：2–4 部作品從各自首次上榜那天對齊，疊在一起比名次走勢（網址 #/titles?tab=curve&ids=t0477,t1575）
// 2026-12-27 併進歷年排行，是那頁的分頁籤；舊網址 #/compare 由 App.tsx 轉過去
// 找作品（2026-11-30 使用者：原本只能打字很難查）：用類別、產地類型、上榜期間、排序按鈕篩出候選清單，按「加入」就好
import { useMemo, useState } from 'react'
import { useData } from '../data/load'
import type { Cat, Title } from '../data/types'
import { CAT_LABEL, titleName } from '../data/select'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { periodStats, resolvePeriod } from '../data/period'
import { PeriodPicker, usePeriodParam } from '../components/Period'
import { alignedCurves } from '../data/calc'
import { DownloadCsv, LineChart, linesToRows } from '../components/charts'
import { GroupTag, Limit, Status, TitleLink } from '../components/ui'
import { LengthBar } from '../components/ShareBar'
import { useQueryParam } from '../router'

const MAX = 4
const DAYS = 60

export function ComparePart() {
  const [idsRaw, setIds] = useQueryParam('ids', '')
  const [q, setQ] = useState('')
  const [allChips, setAllChips] = useState(false)
  const [ctype, setCtype] = useQueryParam('ctype', '')
  const [cgroup, setCgroup] = useQueryParam('cgroup', '')
  const [csort, setCsort] = useQueryParam('csort', 'recent')   // 預設最近在榜：多數人想比的是正在追的作品（2026-12-07）
  const [periodRaw, setPeriod] = usePeriodParam('all')
  const { data, error } = useData('titles', 'daily')
  const ids = idsRaw.split(',').filter(x => /^t\d{4}$/.test(x)).slice(0, MAX)
  const byId = useMemo(() => new Map((data?.titles ?? []).map(t => [t.id, t])), [data])
  const picked = ids.map(i => byId.get(i)).filter((t): t is Title => !!t && t.stats.days > 0)
  const finder = useMemo(() => {
    if (!data) return null
    const period = resolvePeriod(data.daily, periodRaw)
    const inPeriod = period.unit !== 'all'
    const ps = inPeriod ? { tv: periodStats(data.daily, 'tv', period.idx), film: periodStats(data.daily, 'film', period.idx) } : null
    const stat = (t: Title) => (ps ? ps[t.type].get(t.id) : t.stats)
    const n = q.trim().toLowerCase()
    const base = data.titles.filter(t => t.stats.days > 0 && (!ctype || t.type === ctype) && (!ps || ps[t.type].has(t.id)))
    const groups = [...new Set(base.map(t => t.group ?? 'other'))].sort(byGroupOrder)
    const list = base.filter(t => (!cgroup || (t.group ?? 'other') === cgroup)
      && (!n || [t.zh, t.en, ...t.aliases, ...(t.cast ?? [])].some(x => x?.toLowerCase().includes(n))))
      .map(t => ({ t, s: stat(t)! }))
      .sort((a, b) => (csort === 'days' ? b.s.days - a.s.days : csort === 'best' ? (a.s.best ?? 99) - (b.s.best ?? 99) || b.s.score - a.s.score
        : csort === 'recent' ? (b.t.stats.last ?? '').localeCompare(a.t.stats.last ?? '') : b.s.score - a.s.score))
    return { period, inPeriod, groups, list }
  }, [data, periodRaw, q, ctype, cgroup, csort])
  if (!data || !finder) return <Status error={error} />
  const setList = (list: string[]) => setIds(list.join(','))
  const curves = alignedCurves(data.daily, picked, DAYS)
  const n = Math.max(0, ...curves.map(c => c.ranks.length))
  const x = Array.from({ length: n }, (_, k) => `第 ${k + 1} 天`)
  const lines = curves.map(c => ({ key: c.title.id, label: titleName(c.title), values: c.ranks }))
  const maxDays = Math.max(1, ...picked.map(t => t.stats.days))
  const finderEl = (
      <section className="finder">
      <h2>{ids.length >= MAX ? `已選滿 ${MAX} 部，先移除一部才能再加` : ids.length ? `再加一部（已選 ${ids.length}／${MAX} 部）` : '先挑要對照的作品'}</h2>
      {/* 搜尋框放第一個、放大（2026-12-07 使用者：現在有點難找片） */}
      <input className="finder-search" value={q} onChange={e => setQ(e.target.value)} autoFocus={ids.length === 0}
        placeholder="輸入片名、英文名或演員，例如：魷魚遊戲、孔劉" aria-label="搜尋作品" />
      <div className="controls">
        <div className="toggle" role="group" aria-label="類別">
          {([['', '全部'], ['tv', CAT_LABEL.tv], ['film', CAT_LABEL.film]] as const).map(([v, l]) => (
            <button key={v} className={ctype === v ? 'on' : ''} onClick={() => { setCtype(v); setCgroup('') }}>{l}</button>
          ))}
        </div>
        <PeriodPicker daily={data.daily} value={periodRaw} onChange={setPeriod} label="上榜期間" />
      </div>
      <div className="chips" role="group" aria-label="產地類型">
        <button className={!cgroup ? 'on' : ''} onClick={() => setCgroup('')}>全部產地</button>
        {(allChips ? finder.groups : finder.groups.slice(0, 9)).map(g => (   // 產地按鈕先列前 9 個，太多會把清單擠到下面
          <button key={g} className={cgroup === g ? 'on' : ''} onClick={() => setCgroup(cgroup === g ? '' : g)}>
            <i style={{ background: groupColor(g) }} />{groupLabel(g, (ctype || 'film') as Cat)}
          </button>
        ))}
        {finder.groups.length > 9 && <button onClick={() => setAllChips(!allChips)}>{allChips ? '收起' : `更多產地（${finder.groups.length - 9}）`}</button>}
      </div>
      <div className="chips" role="group" aria-label="排序">
        <span className="muted small">排序</span>
        {([['recent', '最近在榜'], ['score', '積分'], ['days', '在榜天數'], ['best', '最佳名次']] as const).map(([v, l]) => (
          <button key={v} className={csort === v ? 'on' : ''} onClick={() => setCsort(v)}>{l}</button>
        ))}
      </div>
      <p className="muted small">{finder.list.length} 部{finder.inPeriod ? `在${finder.period.label}（${finder.period.from} 至 ${finder.period.to}）上過日榜；積分與天數只算期間內` : '上過日榜'}</p>
      <Limit n={10} items={finder.list}>{rows => (
        <div className="scroll-x">
          <table className="finder-table">
            <thead><tr><th></th><th>作品</th><th>{finder.inPeriod ? '期間積分' : '累計積分'}</th><th>在榜天數</th><th>最佳</th><th>最近在榜</th></tr></thead>
            <tbody>
              {rows.map(({ t, s: st }) => {
                const on = ids.includes(t.id)
                return (
                  <tr key={t.id} className={on ? 'picked' : ''}>
                    <td>{on ? <button onClick={() => setList(ids.filter(i => i !== t.id))}>移除</button>
                      : <button disabled={ids.length >= MAX} onClick={() => { setList([...ids, t.id]); setQ('') }}>加入</button>}</td>
                    <td className="name"><TitleLink id={t.id} name={titleName(t)} cat={t.type} /> <GroupTag group={t.group} cat={t.type} />
                      {!ctype && <span className="muted small"> {CAT_LABEL[t.type]}</span>}</td>
                    <td>{st.score}</td><td>{st.days} 天</td><td>第 {st.best ?? '—'} 名</td><td className="muted">{t.stats.last ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}</Limit>
    </section>
  )
  return (
    <>
      <p className="muted">挑 2–{MAX} 部作品，把各自第一次上榜那天對齊成第 1 天，疊在一起看誰衝得高、撐得久。節目和電影可以混著比。</p>
      {picked.length === 0 && finderEl}
      {picked.length === 0 ? <p className="muted">還沒選作品。從上面的清單按「加入」，或在作品頁點「跟成績接近的作品對照上榜曲線」。</p> : (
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
      {picked.length > 0 && finderEl}
    </>
  )
}
