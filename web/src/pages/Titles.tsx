// 作品資料庫：全部作品可篩選、排序、下載；選了期間（?period=）就變成那段期間的排行（積分、天數、最佳名次都只算期間內）
// 2026-12-26：爆款紀錄頁併進來，「最長霸榜」是排序之一（#/titles?sort=no1；只列拿過第 1 名的作品），「最長連續在榜」用原有排序；舊網址 #/records 由 App.tsx 轉過來
// 同日加形式、原創、獨家、上架方式篩選：接住併掉的「類型代表作」「各年前 10」
// 2026-12-27：上榜曲線對照併進來，是分頁籤 ?tab=curve（內容在 Compare.tsx）；它有自己的找片清單，所以那個分頁籤不顯示排行的篩選列
// 2026-12-14：排序可選觀看次數／觀看時數指數（2023 年起、推算值；預設仍是積分，跟過去貼文一致）
import { useMemo, useState } from 'react'
import { useData } from '../data/load'
import type { Stats, Title } from '../data/types'
import { groupSlots, lastYearPeriod, periodStats, resolvePeriod } from '../data/period'
import { PeriodPicker, usePeriodParam } from '../components/Period'
import { originName, titleName } from '../data/select'
import { CatToggle, GroupTag, PageHead, Select, Status, Tabs, TitleLink, useCat } from '../components/ui'
import { LengthBar, ShareBar } from '../components/ShareBar'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import { href, useQueryParam } from '../router'
import { SearchInput } from '../components/Search'
import { filterLabel, FILTER_NOTE, matchFilter } from '../data/filters'
import { useReleaseFilter } from '../components/ReleaseFilters'
import { ComparePart } from './Compare'
import { fmtIdx, periodStrength, STRENGTH_NOTE } from '../data/strength'

const PAGE = 15   // 一頁一眼看完（2026-11-30）
const BARS = 20   // 橫條圖一頁 20 名，可往後翻（2026-12-15 使用者要求）
const NO1_NOTE = '連續幾天都是第 1 名，只列拿過第 1 名的作品；缺資料的日子會中斷連續。日榜從 2021-04-05 開始。'
type Row = { t: Title; s: Pick<Stats, 'score' | 'days' | 'best' | 'streak'>; v: number | null; h: number | null; no1: number; no1Start: string | null }   // no1＝最長連續第 1 名幾天
const SORTS: Record<string, { label: string; key: (r: Row) => number | string }> = {
  score: { label: '積分', key: r => -r.s.score },
  days: { label: '在榜天數', key: r => -r.s.days },
  best: { label: '最佳名次', key: r => r.s.best ?? 99 },
  streak: { label: '最長連續在榜', key: r => -r.s.streak },
  no1: { label: '最長霸榜（連續第 1 名）', key: r => -r.no1 },
  views: { label: '觀看次數指數', key: r => -(r.v ?? -1) },
  hours: { label: '觀看時數指數', key: r => -(r.h ?? -1) },
  first: { label: '首次上榜（新到舊）', key: r => -(Date.parse(r.t.first_seen ?? '1900-01-01')) },
  vote: { label: 'TMDB 評分', key: r => -((r.t.vote?.count ?? 0) >= 20 ? r.t.vote!.avg : 0) },
}

function toCsv(rows: Row[], from: string, to: string): string {
  const head = ['rank', 'id', 'type', 'zh', 'en', 'season', 'origin', 'form', 'genres', 'themes', 'original', 'first_seen',
    'score', 'days', 'best', 'longest_streak', 'longest_no1', 'longest_no1_start', 'weeks', 'views_index', 'hours_index', 'period_from', 'period_to']
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [head.join(','), ...rows.map(({ t, s, v, h, no1, no1Start }, k) => [k + 1, t.id, t.type, t.zh, t.en, t.season, t.origin, t.form.join('/'), t.genres.join('/'),
    t.themes.join('/'), t.original, t.first_seen, s.score, s.days, s.best, s.streak, no1, no1Start, t.stats.weeks, v, h, from, to].map(esc).join(','))].join('\n')
}

/** 上一頁／下一頁，中間的選單可直接跳到某段名次 */
function Pager({ page, size, total, onChange }: { page: number; size: number; total: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size))
  return (
    <div className="pager">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>上一頁</button>
      <Select label="名次" value={String(page)} onChange={v => onChange(Number(v))}
        options={Array.from({ length: pages }, (_, i) => ({ value: String(i + 1), label: `第 ${i * size + 1}–${Math.min(total, (i + 1) * size)} 名` }))} />
      <button disabled={page >= pages} onClick={() => onChange(page + 1)}>下一頁</button>
    </div>
  )
}

/** 年份篩選看哪一天：一般是首次上榜；排「最長霸榜」時看那段霸榜從哪年開始（跨年的片才會歸到真正霸榜那年） */
const yearOf = (r: Row, sort: string) => (sort === 'no1' ? r.no1Start : r.t.stats.first ?? r.t.first_seen) ?? ''

export default function Titles() {
  const [cat] = useCat()
  const [q, setQ] = useQueryParam('q', '')
  const [origin, setOrigin] = useQueryParam('origin', '')
  const [genre, setGenre] = useQueryParam('genre', '')
  const [theme, setTheme] = useQueryParam('theme', '')
  const [year, setYear] = useQueryParam('year', '')
  const [group, setGroup] = useQueryParam('group', '')
  const [form, setForm] = useQueryParam('form', '')
  const [sort, setSort] = useQueryParam('sort', 'score')
  const [page, setPage] = useQueryParam('page', '1')
  const [barPage, setBarPage] = useQueryParam('bars', '1')     // 橫條圖一頁筆數和表格不同，頁碼分開記
  const [periodRaw, setPeriod] = usePeriodParam('all')
  const [tab] = useQueryParam('tab', '')
  const [more, setMore] = useState(false)
  // 換條件就回到第 1 頁
  const reset = (set: (v: string) => void) => (v: string) => { set(v); setPage('1'); setBarPage('1') }
  const [filter, filterControls] = useReleaseFilter(cat, reset)
  const { data, error } = useData('titles', 'meta', 'daily', 'strength')
  const period = useMemo(() => (data ? resolvePeriod(data.daily, periodRaw) : null), [data, periodRaw])
  const rows = useMemo(() => {
    if (!data || !period) return []
    const needle = q.trim().toLowerCase()
    const s = SORTS[sort] ?? SORTS.score
    const ps = period.unit === 'all' ? null : periodStats(data.daily, cat, period.idx)
    const pv = period.unit === 'all' ? null : periodStrength(data.strength, cat, period.from, period.to)
    return data.titles
      .filter(t => t.type === cat && (!ps || ps.has(t.id))
        && (!needle || [t.zh, t.en, ...t.aliases, ...(t.cast ?? [])].some(x => x?.toLowerCase().includes(needle)))
        && (!origin || t.origin === origin) && (!genre || t.genres.includes(genre)) && (!theme || t.themes.includes(theme))
        && (!group || (t.group ?? 'other') === group) && (!form || t.form.includes(form)) && matchFilter(t, filter))
      .map((t): Row => {
        const sv = pv ? pv.get(t.id) : { views: t.stats.views ?? null, hours: t.stats.hours ?? null }
        const p = ps?.get(t.id)
        return { t, s: p ?? t.stats, v: sv?.views ?? null, h: sv?.hours ?? null,
          no1: p ? p.no1 : t.metrics?.no1_streak ?? 0, no1Start: p ? p.no1Start : t.metrics?.no1_streak_start ?? null }
      })
      .filter(r => (sort !== 'no1' || r.no1 > 0) && (!year || yearOf(r, sort).startsWith(year)))
      .sort((a, b) => { const x = s.key(a), y = s.key(b); if (x !== y) return x < y ? -1 : 1
        return (sort === 'no1' ? (a.no1Start ?? '').localeCompare(b.no1Start ?? '') : 0) || b.s.score - a.s.score })   // 霸榜同天數時先發生的在前
  }, [data, period, cat, q, origin, genre, theme, year, group, form, filter.orig, filter.excl, filter.rel, sort])
  // 各產地占比與去年同期（2026-12-26 從近期頁補過來：整年、整季的比較屬於長期研究）；算整段期間，不受下方篩選影響
  const share = useMemo(() => {
    if (!data || !period || period.unit === 'all') return null
    const byId = new Map(data.titles.map(t => [t.id, t]))
    const prev = lastYearPeriod(data.daily, period)
    return { now: groupSlots(data.daily, byId, cat, period.idx), prev, prevCounts: prev && groupSlots(data.daily, byId, cat, prev.idx) }
  }, [data, period, cat])
  if (!data || !period) return <Status error={error} />
  const inPeriod = period.unit !== 'all'
  const pickPeriod = reset(setPeriod)
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const p = Math.min(pages, Math.max(1, Number(page) || 1))     // 篩選後頁數變少時不會停在空白頁
  const shown = rows.slice((p - 1) * PAGE, p * PAGE)
  const maxDays = Math.max(1, ...shown.map(r => r.s.days))     // 同一頁用同一把尺
  const byNo1 = sort === 'no1'
  const maxNo1 = Math.max(1, ...rows.map(r => r.no1))
  const groups = [...new Set(data.titles.filter(t => t.type === cat && t.stats.days > 0).map(t => t.group ?? 'other'))].sort(byGroupOrder)
  const years = [...new Set(data.titles.map(t => (t.stats.first ?? '').slice(0, 4)).filter(Boolean))].sort().reverse()
  const moreCount = [genre, theme, year, group, form, filter.orig, filter.excl, filter.rel].filter(Boolean).length
  const moreOn = moreCount > 0     // 有套用就保持展開，避免看不見的條件
  const download = () => {
    const url = URL.createObjectURL(new Blob(['﻿' + toCsv(rows, period.from, period.to)], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `netflix-tw-${cat}${inPeriod ? `-${period.from}_${period.to}` : ''}.csv` }).click()
    URL.revokeObjectURL(url)
  }
  const bp = Math.min(Math.max(1, Math.ceil(rows.length / BARS)), Math.max(1, Number(barPage) || 1))
  const top = rows.slice((bp - 1) * BARS, bp * BARS)
  const metric = (r: Row) => (byNo1 ? r.no1 : sort === 'views' ? r.v ?? 0 : sort === 'hours' ? r.h ?? 0 : r.s.score)
  const unit = sort === 'views' || sort === 'hours' ? '' : ' 分'
  const topMax = Math.max(1, ...rows.map(metric))     // 每一頁都跟全部的最大值比，翻頁後條長仍可對照
  const barText = (r: Row) => (byNo1 ? `${r.no1} 天` : unit ? `${r.s.score}${unit}` : sort === 'hours' && r.v != null && r.h == null ? '片長缺' : fmtIdx(sort === 'hours' ? r.h : r.v))
  const bars = (
    <>
    <div className="hbars">
      {top.map((r, k) => { const { t, s } = r; return (
        <div className="hbar" key={t.id}>
          <span className="muted n">{(bp - 1) * BARS + k + 1}</span>
          <span className="name"><TitleLink id={t.id} name={titleName(t)} cat={cat} />{t.original ? <span className="tag">N</span> : null}</span>
          <span className="track"><i style={{ width: `${(metric(r) / topMax) * 100}%`, background: groupColor(t.group) }} /></span>
          <b>{barText(r)}</b>
          <span className="muted small">{byNo1 ? `${r.no1Start} 起` : `${s.days} 天・最佳第 ${s.best ?? '—'}`}</span>
        </div>
      ) })}
      {top.length === 0 && <p className="muted">這段期間沒有符合的作品</p>}
    </div>
    {byNo1 && <p className="muted small">{NO1_NOTE}{inPeriod ? '這裡只算期間內的天數。' : ''}</p>}
    {rows.length > BARS && <Pager page={bp} size={BARS} total={rows.length} onChange={n => setBarPage(String(n))} />}
    </>
  )
  const tableView = (
    <>
      <div className="scroll-x">
        <table>
          <thead><tr><th>#</th><th>作品</th>{byNo1 && <><th>連續第 1 名</th><th>那段開始</th></>}<th>產地</th><th>細類型</th><th>首次上榜</th><th>{inPeriod ? '期間積分' : '積分'}</th><th>{inPeriod ? '期間在榜' : '在榜天數'}</th><th>最佳</th><th>最長連續</th>{!inPeriod && <th>週榜週數</th>}<th>觀看次數</th><th>觀看時數</th></tr></thead>
          <tbody>
            {shown.map(({ t, s, v, h, no1, no1Start }, k) => (
              <tr key={t.id}>
                <td className="muted">{(p - 1) * PAGE + k + 1}</td>
                <td className="name"><TitleLink id={t.id} name={titleName(t)} cat={cat} />{t.original ? <span className="tag">N</span> : null}</td>
                {byNo1 && <><td><LengthBar value={no1} max={maxNo1} color={groupColor(t.group)} unit="天" /></td><td className="muted">{no1Start}</td></>}
                <td><GroupTag group={t.group} cat={cat} /> <span className="muted small">{t.group === t.origin ? '' : originName(t.origin)}</span></td>
                <td className="muted">{t.genres.join('、')}</td>
                <td>{t.stats.first ?? (t.first_seen ? t.first_seen : '只在週榜')}</td>
                <td>{s.score}</td><td><LengthBar value={s.days} max={maxDays} color={groupColor(t.group)} unit="天" /></td><td>{s.best ?? '—'}</td><td>{s.streak ? `${s.streak} 天` : '—'}</td>{!inPeriod && <td>{t.stats.weeks ?? '—'}</td>}<td>{fmtIdx(v)}</td><td>{v != null && h == null ? '片長缺' : fmtIdx(h)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {byNo1 && <p className="muted small">{NO1_NOTE}</p>}
      {(sort === 'views' || sort === 'hours') && <p className="muted small">{STRENGTH_NOTE}</p>}
      {rows.length > PAGE && <Pager page={p} size={PAGE} total={rows.length} onChange={n => setPage(String(n))} />}
    </>
  )
  const curve = tab === 'curve'
  const curveTab = { key: 'curve', label: '上榜曲線對照', content: <ComparePart /> }
  return (
    <>
      {curve ? <PageHead title="歷年排行" /> : <PageHead title={inPeriod ? `${period.label}排行` : '歷年排行'}
        note={inPeriod ? `${period.from} 至 ${period.to}（${period.idx.length} 個有資料的日子）上過日榜的 ${rows.length} 部；積分、天數、最佳名次、最長連續都只算這段期間`
          : byNo1 ? `${rows.length} 部拿過第 1 名的作品，依最長連續幾天第 1 名排`
          : <>{rows.length} 部（搜尋片名、英文名、別名、演員）。看紀錄：<a href={href('/titles', { type: cat, sort: 'no1' })}>最長霸榜</a>、<a href={href('/titles', { type: cat, sort: 'streak' })}>最長連續在榜</a></>}>
        <CatToggle />
        <PeriodPicker daily={data.daily} value={periodRaw} onChange={pickPeriod} label="上榜期間" />
        <label className="select"><span>搜尋</span><SearchInput value={q} onChange={reset(setQ)} placeholder="片名或演員" /></label>
        <Select label="產地" value={origin} onChange={reset(setOrigin)} options={[{ value: '', label: '全部' }, ...data.meta.vocab.origins.map(o => ({ value: o, label: originName(o) }))]} />
        <button className={moreOn ? 'on' : ''} aria-expanded={more || moreOn} onClick={() => setMore(!(more || moreOn))}>
          更多篩選{moreCount ? `（${moreCount}）` : ''} {more || moreOn ? '▴' : '▾'}
        </button>
        {(more || moreOn) && <>
          <Select label="細類型" value={genre} onChange={reset(setGenre)} options={[{ value: '', label: '全部' }, ...data.meta.vocab.genres.map(g => ({ value: g, label: g }))]} />
          <Select label="主題" value={theme} onChange={reset(setTheme)} options={[{ value: '', label: '全部' }, ...data.meta.vocab.themes.flatMap(g => g.themes.map(t => ({ value: t, label: t })))]} />
          <Select label="形式" value={form} onChange={reset(setForm)} options={[{ value: '', label: '全部' }, ...data.meta.vocab.form.map(f => ({ value: f, label: f }))]} />
          <Select label="產地類型" value={group} onChange={reset(setGroup)} options={[{ value: '', label: '全部' }, ...groups.map(g => ({ value: g, label: groupLabel(g, cat) }))]} />
          <Select label={byNo1 ? '霸榜開始' : '首次上榜'} value={year} onChange={reset(setYear)} options={[{ value: '', label: '全部' }, ...years.map(y => ({ value: y, label: y }))]} />
          {filterControls}
        </>}
        <Select label="排序" value={sort} onChange={reset(setSort)} options={Object.entries(SORTS).map(([k, v]) => ({ value: k, label: v.label }))} />
        <button onClick={download}>下載 CSV</button>
      </PageHead>}
      {!curve && filterLabel(filter) && <p className="muted small">{FILTER_NOTE}</p>}
      <Tabs tabs={inPeriod ? [
        { key: 'top', label: '橫條圖', content: bars },
        { key: 'table', label: '完整表格', content: tableView },
        { key: 'share', label: '各產地占比', content: share && period.idx.length > 0 && <>
          <ShareBar title={`${period.label} ${period.idx.length} 天的名額，各產地占幾成`} counts={share.now} cat={cat} unit="個名額"
            prev={share.prevCounts} prevLabel={share.prev ? `去年同期（${share.prev.from} 至 ${share.prev.to}）` : ''} />
          <p className="muted small">一部作品在榜一天算一個名額。這裡算整段期間的全部作品，不受搜尋、產地、類型篩選影響。</p>
        </> },
        curveTab,
      ] : [{ key: 'table', label: '排行', content: tableView }, curveTab]} />
    </>
  )
}
