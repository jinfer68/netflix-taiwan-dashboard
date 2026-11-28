// 圖表用的計算：都是純函式，只讀資料檔，不碰畫面；設計定案後畫圖方式可換，這裡不動
import type { Cat, Daily, Series3, Title, TrendLevel } from './types'

/** 名次：數字＝在榜名次、null＝不在榜、undefined＝缺資料（畫線要斷開） */
export type Rank = number | null | undefined

function rankOn(daily: Daily, cat: Cat, i: number, id: string): Rank {
  if (daily.status[i] === 'missing') return undefined
  const day = daily[cat][i]
  if (!day) return undefined
  const pos = day.indexOf(id)
  return pos >= 0 ? pos + 1 : null
}

function dateIndex(daily: Daily): Map<string, number> {
  return new Map(daily.dates.map((d, i) => [d, i]))
}

/** 生命曲線：從首次上榜前 pad 天到最後一次上榜後 pad 天的每日名次 */
export function lifeCurve(daily: Daily, cat: Cat, id: string, pad = 3): { dates: string[]; ranks: Rank[] } {
  const ranks = daily.dates.map((_, i) => rankOn(daily, cat, i, id))
  const first = ranks.findIndex(r => typeof r === 'number')
  if (first < 0) return { dates: [], ranks: [] }
  let last = first
  ranks.forEach((r, i) => { if (typeof r === 'number') last = i })
  const a = Math.max(0, first - pad), b = Math.min(ranks.length, last + pad + 1)
  return { dates: daily.dates.slice(a, b), ranks: ranks.slice(a, b) }
}

/** 各季對照：每一季從自己首次上榜那天起算第 0、1、2…天的名次，對齊後比較 */
export function alignedCurves(daily: Daily, titles: Title[], days = 60): { title: Title; ranks: Rank[] }[] {
  const idx = dateIndex(daily)
  return titles.map(t => {
    const start = t.stats.first ? idx.get(t.stats.first) : undefined
    const ranks: Rank[] = []
    if (start !== undefined) {
      for (let k = 0; k < days && start + k < daily.dates.length; k++) ranks.push(rankOn(daily, t.type, start + k, t.id))
    }
    return { title: t, ranks }
  }).filter(c => c.ranks.length > 0)
}

/** 同類排名：同節目／電影、同主要細類型（genres 第一個）的作品中，累計積分第幾名 */
export function genrePeerRank(titles: Title[], t: Title): { genre: string; rank: number; total: number } | null {
  const genre = t.genres[0]
  if (!genre || !t.stats.days) return null
  const peers = titles.filter(x => x.type === t.type && x.genres[0] === genre && x.stats.days > 0)
    .sort((a, b) => b.stats.score - a.stats.score)
  return { genre, rank: peers.findIndex(x => x.id === t.id) + 1, total: peers.length }
}

/** 期間內積分前 n 名的每日名次（最近 30 天的走勢線用） */
export function topTrajectories(daily: Daily, cat: Cat, idx: number[], n: number): { id: string; score: number; ranks: Rank[] }[] {
  const score = new Map<string, number>()
  idx.forEach(i => (daily[cat][i] ?? []).forEach((id, pos) => { if (id) score.set(id, (score.get(id) ?? 0) + 10 - pos) }))
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([id, s]) => ({ id, score: s, ranks: idx.map(i => rankOn(daily, cat, i, id)) }))
}

export type ShareDim = 'group' | 'origin' | 'genre' | 'age' | 'original'
export const SHARE_DIM_LABEL: Record<ShareDim, string> = { group: '產地類型', origin: '產地', genre: '主要細類型', age: '新作／老作', original: '原創／授權' }

/** 一部作品在某一天屬於哪一組（新作＝首播或首映在一年內） */
function groupOf(t: Title | undefined, dim: ShareDim, date: string): string {
  if (!t) return '未知'
  if (dim === 'group') return t.group
  if (dim === 'origin') return t.origin ?? '未知'
  if (dim === 'genre') return t.genres[0] ?? '未知'
  if (dim === 'original') return t.original == null ? '未知' : t.original ? 'Netflix 原創' : '授權作品'
  if (!t.premiere) return '未知'
  const days = (Date.parse(date) - Date.parse(t.premiere)) / 864e5
  return days <= 365 ? '一年內新作' : '一年以上老作'
}

/** 每日名額佔比：每一天的 10 個名額中，各組佔幾成；回傳依期間總名額排序的前 n 組，其餘併成「其他」 */
export function dailyShares(daily: Daily, byId: Map<string, Title>, cat: Cat, idx: number[], dim: ShareDim, n = 6):
  { groups: string[]; shares: Record<string, (number | undefined)[]> } {
  const perDay = idx.map(i => {
    const day = daily[cat][i]
    if (!day) return undefined
    const m = new Map<string, number>()
    let slots = 0
    day.forEach(id => { if (!id) return; const g = groupOf(byId.get(id), dim, daily.dates[i]); m.set(g, (m.get(g) ?? 0) + 1); slots++ })
    return slots ? { m, slots } : undefined
  })
  const total = new Map<string, number>()
  perDay.forEach(d => d?.m.forEach((v, g) => total.set(g, (total.get(g) ?? 0) + v)))
  const ranked = [...total.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g)
  const groups = ranked.length > n ? [...ranked.slice(0, n - 1), '其他'] : ranked
  const keep = new Set(groups)
  const shares: Record<string, (number | undefined)[]> = {}
  groups.forEach(g => {
    shares[g] = perDay.map(d => {
      if (!d) return undefined
      const v = g === '其他' ? [...d.m.entries()].filter(([k]) => !keep.has(k)).reduce((a, [, x]) => a + x, 0) : d.m.get(g) ?? 0
      return v / d.slots
    })
  })
  return { groups, shares }
}

/** 名額佔比的時間序列（趨勢頁）：某一組在每個月或每年佔了多少日榜名額 */
export function shareSeries(level: TrendLevel, cat: Cat, s: Series3): (number | undefined)[] {
  const all = level[cat].slots
  return all.map((total, i) => (total ? s.slots[i] / total : undefined))
}

/** 季節曲線：同一組在 1–12 月的平均名額佔比（各年同月平均；缺資料的月份不算）。month 層級的 keys 是 YYYY-MM */
export function seasonality(month: TrendLevel, cat: Cat, s: Series3): (number | undefined)[] {
  const sums = Array(12).fill(0), counts = Array(12).fill(0)
  month.keys.forEach((k, i) => {
    const total = month[cat].slots[i]
    if (!total) return
    const m = Number(k.slice(5, 7)) - 1
    sums[m] += s.slots[i] / total
    counts[m] += 1
  })
  return sums.map((v, m) => (counts[m] ? v / counts[m] : undefined))
}

/** 類型生命曲線：某類作品首次上榜後第 k 天仍在榜的比例（k＝0…days-1；缺資料日不算進分母） */
export function survivalCurve(daily: Daily, titles: Title[], days = 30): (number | undefined)[] {
  const idx = dateIndex(daily)
  const on = Array(days).fill(0), seen = Array(days).fill(0)
  titles.forEach(t => {
    const start = t.stats.first ? idx.get(t.stats.first) : undefined
    if (start === undefined) return
    for (let k = 0; k < days && start + k < daily.dates.length; k++) {
      const r = rankOn(daily, t.type, start + k, t.id)
      if (r === undefined) continue
      seen[k] += 1
      if (r !== null) on[k] += 1
    }
  })
  return on.map((v, k) => (seen[k] ? v / seen[k] : undefined))
}

/** 下載用：把列轉成 CSV（Excel 開啟不亂碼：加 BOM） */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + [header, ...rows].map(r => r.map(cell).join(',')).join('\n') + '\n'
}

/** 生命週期用：首次上榜後第 1–days 天的名次，不在榜記 11（榜外），缺資料日 undefined（與 title_metrics.life_ranks 同口徑） */
export function lifeRanks(daily: Daily, t: Title, days = 45): Rank[] {
  const c = alignedCurves(daily, [t], days)[0]
  return c ? c.ranks.map(r => (r === null ? 11 : r)) : []
}
