// 期間篩選（2026-11-30 使用者要求：任意期間排行，時間篩選套用到各頁）與「任一天的日榜」
// 網址參數 ?period=：all、last7／last30／last90（最近幾個有資料的日子）、2025、2025Q3、2025-07、2025-07-01~2025-09-10
// 口徑與 build_web_data.py 一致：第 1 名 10 分、第 10 名 1 分；缺資料日不補、不算。
import type { Cat, Change, Daily, Title, TitleBasic, Today, TodayRow } from './types'

export type PeriodUnit = 'all' | 'since' | 'last' | 'year' | 'quarter' | 'month' | 'custom'

/** 2023 年起（?period=since2023）：長期比較的預設（之前日榜計算方式不同，見 data/filters.ts） */
export const SINCE = 'since2023'

export interface Period {
  raw: string
  unit: PeriodUnit
  label: string
  idx: number[]          // 期間內有資料（status 不是 missing）的日子在 daily.dates 的索引
  from: string
  to: string
}

export const RECENT_CHOICES = [7, 30, 90]

export function periodUnit(raw: string): PeriodUnit {
  if (raw === SINCE) return 'since'
  if (/^last\d+$/.test(raw)) return 'last'
  if (/^\d{4}$/.test(raw)) return 'year'
  if (/^\d{4}Q[1-4]$/.test(raw)) return 'quarter'
  if (/^\d{4}-\d{2}$/.test(raw)) return 'month'
  if (/^\d{4}-\d{2}-\d{2}~\d{4}-\d{2}-\d{2}$/.test(raw)) return 'custom'
  return 'all'
}

function range(raw: string, unit: PeriodUnit): [string, string] {
  if (unit === 'since') return ['2023-01-01', '9999-12-31']
  if (unit === 'year') return [`${raw}-01-01`, `${raw}-12-31`]
  if (unit === 'quarter') {
    const q = Number(raw.slice(5))
    const m1 = String(q * 3 - 2).padStart(2, '0'), m3 = String(q * 3).padStart(2, '0')
    return [`${raw.slice(0, 4)}-${m1}-01`, `${raw.slice(0, 4)}-${m3}-31`]
  }
  if (unit === 'month') return [`${raw}-01`, `${raw}-31`]
  if (unit === 'custom') {
    const [a, b] = raw.split('~')
    return a <= b ? [a, b] : [b, a]
  }
  return ['0000-00-00', '9999-99-99']
}

export function periodLabel(raw: string): string {
  const unit = periodUnit(raw)
  if (unit === 'since') return '2023 年起'
  if (unit === 'last') return `最近 ${raw.slice(4)} 天`
  if (unit === 'year') return `${raw} 年`
  if (unit === 'quarter') return `${raw.slice(0, 4)} 年第 ${raw.slice(5)} 季`
  if (unit === 'month') return `${raw.slice(0, 4)} 年 ${Number(raw.slice(5))} 月`
  if (unit === 'custom') { const [a, b] = range(raw, unit); return `${a} 至 ${b}` }
  return '全部期間'
}

export function resolvePeriod(daily: Daily, raw: string): Period {
  const unit = periodUnit(raw)
  let idx: number[]
  if (unit === 'last') {
    const n = Math.max(1, Number(raw.slice(4)))
    idx = []
    for (let i = daily.dates.length - 1; i >= 0 && idx.length < n; i--) if (daily.status[i] !== 'missing') idx.unshift(i)
  } else {
    const [a, b] = range(raw, unit)
    idx = daily.dates.flatMap((d, i) => (d >= a && d <= b && daily.status[i] !== 'missing' ? [i] : []))
  }
  const from = idx.length ? daily.dates[idx[0]] : ''
  const to = idx.length ? daily.dates[idx[idx.length - 1]] : ''
  return { raw, unit, label: periodLabel(unit === 'all' ? 'all' : raw), idx, from, to }
}

/** 去年同期（2026-12-01 使用者要求：數字都附跟去年同期比）：取期間實際有資料的第一天到最後一天，各往前推一年。
 *  今年只到 11/29，就比去年 1/1–11/29，兩邊天數口徑一樣。全部期間沒有去年同期，回傳 null。 */
export function lastYearPeriod(daily: Daily, p: Period): Period | null {
  if (p.unit === 'all' || p.unit === 'since' || !p.idx.length) return null
  const back = (d: string) => `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`
  const [a, b] = p.unit === 'last' || p.unit === 'custom' ? [p.from, p.to] : range(p.raw, p.unit)
  const prev = resolvePeriod(daily, `${back(a)}~${back(p.unit === 'last' || p.unit === 'custom' ? b : p.to)}`)
  return prev.idx.length ? prev : null
}

/** 期間選單的選項：有資料的年、季、月（新到舊） */
export function periodOptions(daily: Daily): { year: string[]; quarter: string[]; month: string[] } {
  const ok = daily.dates.filter((_, i) => daily.status[i] !== 'missing')
  const uniq = (xs: string[]) => [...new Set(xs)].reverse()
  return {
    year: uniq(ok.map(d => d.slice(0, 4))),
    quarter: uniq(ok.map(d => `${d.slice(0, 4)}Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`)),
    month: uniq(ok.map(d => d.slice(0, 7))),
  }
}

/** 期間內各產地類型占了幾個名額（一部作品在榜一天算一個） */
export function groupSlots(daily: Daily, byId: Map<string, Title>, cat: Cat, idx: number[]): Record<string, number> {
  const out: Record<string, number> = {}
  idx.forEach(i => (daily[cat][i] ?? []).forEach(id => {
    if (!id) return
    const g = byId.get(id)?.group ?? 'other'
    out[g] = (out[g] ?? 0) + 1
  }))
  return out
}

export interface PeriodStat {
  score: number
  days: number
  best: number
  first: string
  last: string
  streak: number     // 期間內最長連續在榜（相鄰的有資料日子；與今日頁的連續天數同一口徑）
  no1: number        // 期間內最長連續第 1 名（日曆上相鄰才算連續，與 title_metrics.longest_streak_at 同一口徑）
  no1Start: string | null
}

/** 期間內每部作品的積分、天數、最佳名次 */
export function periodStats(daily: Daily, cat: Cat, idx: number[]): Map<string, PeriodStat> {
  const out = new Map<string, PeriodStat>()
  const lastSeen = new Map<string, number>()   // 作品上一次在榜是 idx 的第幾個
  const run = new Map<string, number>()
  let reign = { id: '', i: -2, n: 0, start: '' }   // 目前這段霸榜（每天只有一部第 1 名）
  idx.forEach((i, k) => (daily[cat][i] ?? []).forEach((id, pos) => {
    if (!id) return
    const d = daily.dates[i]
    const s = out.get(id) ?? { score: 0, days: 0, best: 99, first: d, last: d, streak: 0, no1: 0, no1Start: null }
    s.score += 10 - pos
    s.days += 1
    s.best = Math.min(s.best, pos + 1)
    s.last = d
    const r = lastSeen.get(id) === k - 1 ? (run.get(id) ?? 0) + 1 : 1
    run.set(id, r)
    lastSeen.set(id, k)
    s.streak = Math.max(s.streak, r)
    if (pos === 0) {
      reign = reign.id === id && reign.i === i - 1 ? { ...reign, i, n: reign.n + 1 } : { id, i, n: 1, start: d }
      if (reign.n > s.no1) { s.no1 = reign.n; s.no1Start = reign.start }
    }
    out.set(id, s)
  }))
  return out
}

/** 任一天的日榜，算成與 today.json 相同的格式（演算法照 build_web_data.build_today） */
export function buildDay(daily: Daily, byId: Map<string, Title>, i: number): Today {
  const D = daily.dates[i]
  const dt = new Date(`${D}T00:00:00Z`)
  const monday = new Date(dt.getTime() - ((dt.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10)
  const okIdx = daily.dates.flatMap((_, k) => (k <= i && daily.status[k] !== 'missing' ? [k] : []))
  const titles: Record<string, TitleBasic> = {}
  const out = { date: D, status: daily.status[i], week_start: monday, titles } as Today
  // 變化只跟日曆上的前一天比；前一天缺資料就不比（change 為 null）
  const yesterday = new Date(dt.getTime() - 86400000).toISOString().slice(0, 10)
  const prevDay = i > 0 && daily.dates[i - 1] === yesterday && daily.status[i - 1] !== 'missing' ? i - 1 : -1
  for (const cat of ['tv', 'film'] as Cat[]) {
    const day = daily[cat][i] ?? []
    const prev = prevDay >= 0 ? (daily[cat][prevDay] ?? []) : null
    const seenBefore = new Set<string>()
    okIdx.slice(0, -1).forEach(k => (daily[cat][k] ?? []).forEach(id => { if (id) seenBefore.add(id) }))
    const rows: TodayRow[] = []
    day.forEach((id, pos) => {
      if (!id) return
      const rank = pos + 1
      let streak = 0
      for (let k = okIdx.length - 1; k >= 0; k--) {
        if ((daily[cat][okIdx[k]] ?? []).includes(id)) streak += 1
        else break
      }
      const daysOn = okIdx.filter(k => (daily[cat][k] ?? []).includes(id)).length
      let change: Change = null, p: number | null = null
      if (prev) {
        const pp = prev.indexOf(id)
        p = pp >= 0 ? pp + 1 : null
        change = p !== null ? p - rank : 'new'
      }
      rows.push({ rank, id, change, prev: p, streak, days: daysOn, returning: change === 'new' && seenBefore.has(id) })
      const t = byId.get(id)
      if (t) titles[id] = t
    })
    const week = new Map<string, number>()
    okIdx.filter(k => daily.dates[k] >= monday).forEach(k => (daily[cat][k] ?? []).forEach((id, pos) => {
      if (id) week.set(id, (week.get(id) ?? 0) + 10 - pos)
    }))
    const wtd = [...week.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
    wtd.forEach(([id]) => { const t = byId.get(id); if (t) titles[id] = t })
    const jumps = rows.filter(r => typeof r.change === 'number' && r.change > 0)
    out[cat] = {
      top: rows,
      highlights: {
        new_top3: rows.filter(r => r.change === 'new' && !r.returning && r.rank <= 3).map(r => r.id),
        returning: rows.filter(r => r.returning).map(r => r.id),
        biggest_jump: jumps.length ? jumps.reduce((a, b) => ((b.change as number) > (a.change as number) ? b : a)).id : null,
        longest_streak: rows.length ? rows.reduce((a, b) => (b.streak > a.streak ? b : a)).id : null,
      },
      week_to_date: wtd.map(([id, score]) => ({ id, score })),
    }
  }
  return out
}
