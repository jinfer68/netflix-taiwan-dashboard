// 發行條件篩選（2026-12-01 使用者：長期比較從 2023 年起，且要能分原創／獨家／上架方式，否則會偏頗）
// 各比較頁共用：哪類撐得久、產地趨勢、類型分布、上架時機與原創
import type { Cat, Title } from './types'

export const COMPARE_FROM = '2023-01-01'   // 之前日榜計算方式不同，長期比較從這天起
export const NEW_DAYS = 90                 // 第一次上榜距首播（該季）或首映 90 天內＝新片

const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5

export const originalKind = (t: Title) => (t.original ? '原創' : t.original === false ? '授權' : '未知')

/** 獨家：TMDB 目前列的台灣串流平台只有 Netflix（不是上架當時） */
export const exclusiveKind = (t: Title): string =>
  t.providers_tw == null || t.providers_tw.length === 0 ? '未知' : t.providers_tw.every(p => p === 'Netflix') ? '獨家' : '非獨家'

/** 上架方式：影集新片分一次上完／分批／週播（release_way），首播後超過 90 天才上榜是舊片；
 *  電影台灣院線後 2 年內上榜＝先上院線，沒上院線、首映 90 天內上榜＝直上串流，其餘舊片 */
export const releaseKind = (t: Title): string => {
  if (!t.first_seen) return '未知'
  const fresh = t.premiere ? daysBetween(t.premiere, t.first_seen) <= NEW_DAYS : null
  if (t.type === 'film') {
    if (t.tw_release && daysBetween(t.tw_release, t.first_seen) >= 0 && daysBetween(t.tw_release, t.first_seen) <= 730) return '先上院線'
    return fresh == null ? '未知' : fresh ? '直上串流' : '舊片'
  }
  if (fresh == null) return '未知'
  return fresh ? (t.release_way ?? '未知') : '舊片'
}

export const RELEASE_OPTIONS: Record<Cat, { value: string; label: string }[]> = {
  tv: [
    { value: '週播', label: '新片：週播（含跟電視台播出）' },
    { value: '一次上完', label: '新片：一次上完' },
    { value: '分批', label: '新片：分 2–3 批上' },
    { value: '舊片', label: `舊片（首播後超過 ${NEW_DAYS} 天才上榜）` },
  ],
  film: [
    { value: '先上院線', label: '先上台灣院線' },
    { value: '直上串流', label: '直上串流（沒上院線的新片）' },
    { value: '舊片', label: `舊片（首映後超過 ${NEW_DAYS} 天、沒上院線）` },
  ],
}

export interface ReleaseFilter { orig: string; excl: string; rel: string }

export const matchFilter = (t: Title, f: ReleaseFilter) =>
  (!f.orig || originalKind(t) === f.orig) && (!f.excl || exclusiveKind(t) === f.excl) && (!f.rel || releaseKind(t) === f.rel)

export const filterLabel = (f: ReleaseFilter) =>
  [f.orig && (f.orig === '原創' ? 'Netflix 原創' : f.orig), f.excl && (f.excl === '獨家' ? '台灣獨家' : '非獨家'), f.rel].filter(Boolean).join('、')

export const FILTER_NOTE = '獨家看 TMDB 目前列的台灣串流平台（不是上架當時），沒有平台資料的不列入；上架方式：影集看 TMDB 每集播出日（台劇手填優先），電影看 TMDB 台灣院線上映日。'

// ── 趨勢頁用：從日榜在瀏覽器重算每年／季／月各面向的名額（套得上篩選；trends.json 是全部作品、2021 起的預先彙總）
import type { Daily, TrendCat, TrendDim, TrendLevel, Series3 } from './types'

const AGE = (day: string, premiere?: string | null) => {
  if (!premiere) return '未知'
  const gap = daysBetween(premiere, day)
  return gap <= 90 ? '90 天內' : gap <= 365 ? '1 年內' : gap <= 5 * 365 ? '1–5 年' : '5 年以上'
}
const DIM_OF: Record<TrendDim, (t: Title, day: string) => string[]> = {
  group: t => [t.group ?? 'other'],
  origin: t => [t.origin ?? '未知'],
  form: t => (t.form?.length ? t.form : ['未知']),
  genres: t => (t.genres?.length ? t.genres : ['未知']),
  themes: t => t.themes ?? [],
  original: t => [t.original ? '原創' : t.original === false ? '非原創' : '未知'],
  age: (t, day) => [AGE(day, t.premiere)],
}
export type TrendUnit = 'year' | 'quarter' | 'month'
const KEY: Record<TrendUnit, (d: string) => string> = {
  year: d => d.slice(0, 4),
  quarter: d => `${d.slice(0, 4)}Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`,
  month: d => d.slice(0, 7),
}

/** 與 build_web_data.build_trends 同口徑（積分＝11−名次），只算 COMPARE_FROM 起、符合篩選的作品；dims 只算要用的面向 */
export function trendLevel(daily: Daily, titles: Title[], cat: Cat, unit: TrendUnit, dims: TrendDim[], f: ReleaseFilter): TrendLevel {
  const byId = new Map(titles.map(t => [t.id, t]))
  const keys: string[] = [], days: number[] = []
  const tot = { slots: [] as number[], score: [] as number[], titles: [] as Set<string>[], top: [] as Map<string, number>[] }
  const per: Record<string, Map<string, { slots: number[]; score: number[]; titles: Set<string>[] }>> = {}
  dims.forEach(d => { per[d] = new Map() })
  daily.dates.forEach((day, i) => {
    if (daily.status[i] === 'missing' || day < COMPARE_FROM) return
    const k = KEY[unit](day)
    let j = keys.indexOf(k)
    if (j < 0) { keys.push(k); j = keys.length - 1; days[j] = 0; tot.slots[j] = 0; tot.score[j] = 0; tot.titles[j] = new Set(); tot.top[j] = new Map() }
    days[j] += 1
    ;(daily[cat][i] ?? []).forEach((id, pos) => {
      const t = id ? byId.get(id) : undefined
      if (!t || !matchFilter(t, f)) return
      const pts = 10 - pos
      tot.slots[j] += 1; tot.score[j] += pts; tot.titles[j].add(t.id); tot.top[j].set(t.id, (tot.top[j].get(t.id) ?? 0) + pts)
      for (const d of dims) for (const v of DIM_OF[d](t, day)) {
        let s = per[d].get(v)
        if (!s) { s = { slots: [], score: [], titles: [] }; per[d].set(v, s) }
        s.slots[j] = (s.slots[j] ?? 0) + 1; s.score[j] = (s.score[j] ?? 0) + pts; (s.titles[j] ??= new Set()).add(t.id)
      }
    })
  })
  const n = keys.length
  const pack = (s: { slots: number[]; score: number[]; titles: Set<string>[] }): Series3 => ({
    slots: Array.from({ length: n }, (_, j) => s.slots[j] ?? 0),
    score: Array.from({ length: n }, (_, j) => s.score[j] ?? 0),
    titles: Array.from({ length: n }, (_, j) => s.titles[j]?.size ?? 0),
  })
  const block: TrendCat = {
    ...pack(tot),
    top: tot.top.map(m => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => id)),
    dims: Object.fromEntries(dims.map(d => [d, Object.fromEntries([...per[d].entries()].map(([v, s]) => [v, pack(s)]))])) as TrendCat['dims'],
  }
  return { keys, days, tv: block, film: block }
}
