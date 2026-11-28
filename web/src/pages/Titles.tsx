// 作品資料庫：全部作品可篩選、排序、下載
import { useMemo } from 'react'
import { useData } from '../data/load'
import type { Title } from '../data/types'
import { originName, titleName } from '../data/select'
import { CatToggle, GroupTag, PageHead, Select, Status, TitleLink, useCat } from '../components/ui'
import { LengthBar } from '../components/ShareBar'
import { groupColor } from '../data/design'
import { useQueryParam } from '../router'

const PAGE = 50
const SORTS: Record<string, { label: string; key: (t: Title) => number | string }> = {
  score: { label: '累計積分', key: t => -t.stats.score },
  days: { label: '在榜天數', key: t => -t.stats.days },
  best: { label: '最佳名次', key: t => t.stats.best ?? 99 },
  first: { label: '首次上榜（新到舊）', key: t => -(Date.parse(t.first_seen ?? '1900-01-01')) },
  vote: { label: 'TMDB 評分', key: t => -((t.vote?.count ?? 0) >= 20 ? t.vote!.avg : 0) },
}

function toCsv(rows: Title[]): string {
  const head = ['id', 'type', 'zh', 'en', 'season', 'origin', 'form', 'genres', 'themes', 'original', 'first_seen',
    'score', 'days', 'best', 'weeks']
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [head.join(','), ...rows.map(t => [t.id, t.type, t.zh, t.en, t.season, t.origin, t.form.join('/'), t.genres.join('/'),
    t.themes.join('/'), t.original, t.first_seen, t.stats.score, t.stats.days, t.stats.best, t.stats.weeks].map(esc).join(','))].join('\n')
}

export default function Titles() {
  const [cat] = useCat()
  const [q, setQ] = useQueryParam('q', '')
  const [origin, setOrigin] = useQueryParam('origin', '')
  const [genre, setGenre] = useQueryParam('genre', '')
  const [theme, setTheme] = useQueryParam('theme', '')
  const [year, setYear] = useQueryParam('year', '')
  const [sort, setSort] = useQueryParam('sort', 'score')
  const [page, setPage] = useQueryParam('page', '1')
  const { data, error } = useData('titles', 'meta')
  const rows = useMemo(() => {
    if (!data) return []
    const needle = q.trim().toLowerCase()
    const s = SORTS[sort] ?? SORTS.score
    return data.titles
      .filter(t => t.type === cat
        && (!needle || [t.zh, t.en, ...t.aliases, ...(t.cast ?? [])].some(x => x?.toLowerCase().includes(needle)))
        && (!origin || t.origin === origin) && (!genre || t.genres.includes(genre)) && (!theme || t.themes.includes(theme))
        && (!year || (t.stats.first ?? t.first_seen ?? '').startsWith(year)))
      .sort((a, b) => { const x = s.key(a), y = s.key(b); return x < y ? -1 : x > y ? 1 : 0 })
  }, [data, cat, q, origin, genre, theme, year, sort])
  if (!data) return <Status error={error} />
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const p = Math.min(pages, Math.max(1, Number(page) || 1))     // 篩選後頁數變少時不會停在空白頁
  const shown = rows.slice((p - 1) * PAGE, p * PAGE)
  const maxDays = Math.max(1, ...shown.map(t => t.stats.days))     // 同一頁用同一把尺
  const years = [...new Set(data.titles.map(t => (t.stats.first ?? '').slice(0, 4)).filter(Boolean))].sort().reverse()
  const download = () => {
    const url = URL.createObjectURL(new Blob(['﻿' + toCsv(rows)], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `netflix-tw-${cat}.csv` }).click()
    URL.revokeObjectURL(url)
  }
  return (
    <>
      <PageHead title="作品資料庫" note={`${rows.length} 部（搜尋片名、英文名、別名、演員）`}>
        <CatToggle />
        <label className="select"><span>搜尋</span><input value={q} onChange={e => { setQ(e.target.value) }} placeholder="片名或演員" /></label>
        <Select label="產地" value={origin} onChange={setOrigin} options={[{ value: '', label: '全部' }, ...data.meta.vocab.origins.map(o => ({ value: o, label: originName(o) }))]} />
        <Select label="細類型" value={genre} onChange={setGenre} options={[{ value: '', label: '全部' }, ...data.meta.vocab.genres.map(g => ({ value: g, label: g }))]} />
        <Select label="主題" value={theme} onChange={setTheme} options={[{ value: '', label: '全部' }, ...data.meta.vocab.themes.flatMap(g => g.themes.map(t => ({ value: t, label: t })))]} />
        <Select label="首次上榜" value={year} onChange={setYear} options={[{ value: '', label: '全部' }, ...years.map(y => ({ value: y, label: y }))]} />
        <Select label="排序" value={sort} onChange={setSort} options={Object.entries(SORTS).map(([k, v]) => ({ value: k, label: v.label }))} />
        <button onClick={download}>下載 CSV</button>
      </PageHead>
      <div className="scroll-x">
        <table>
          <thead><tr><th>作品</th><th>產地</th><th>細類型</th><th>首次上榜</th><th>積分</th><th>在榜天數</th><th>最佳</th><th>週榜週數</th></tr></thead>
          <tbody>
            {shown.map(t => (
              <tr key={t.id}>
                <td className="name"><TitleLink id={t.id} name={titleName(t)} cat={cat} />{t.original ? <span className="tag">N</span> : null}</td>
                <td><GroupTag group={t.group} cat={cat} /> <span className="muted small">{t.group === t.origin ? '' : originName(t.origin)}</span></td>
                <td className="muted">{t.genres.join('、')}</td>
                <td>{t.stats.first ?? (t.first_seen ? t.first_seen : '只在週榜')}</td>
                <td>{t.stats.score}</td><td><LengthBar value={t.stats.days} max={maxDays} color={groupColor(t.group)} unit="天" /></td><td>{t.stats.best ?? '—'}</td><td>{t.stats.weeks ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button disabled={p <= 1} onClick={() => setPage(String(p - 1))}>上一頁</button>
        <span>{p} / {pages}</span>
        <button disabled={p >= pages} onClick={() => setPage(String(p + 1))}>下一頁</button>
      </div>
    </>
  )
}
