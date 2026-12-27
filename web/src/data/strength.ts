// 觀看強度（strength.json）的共用算法：作品頁、歷年排行、「上架與續航」頁都用
// 觀看次數指數＝日榜名次換成點數（官方週榜校正的曲線）× 星期權重；觀看時數指數＝次數 × 當週已上架片長。都是推算值。
import type { Cat, Strength } from './types'

export interface StrengthSum { views: number; hours: number | null }

/** 一部作品每週的指數（依週排序） */
export function titleWeeks(st: Strength, cat: Cat, id: string) {
  return st.weeks.flatMap(w => w[cat].filter(r => r[0] === id).map(r => ({ week: w.week, views: r[1], hours: r[2] })))
}

/** 期間內（週日落在 from～to）每部作品的合計；時數有一週查不到片長就是 null */
export function periodStrength(st: Strength, cat: Cat, from: string, to: string): Map<string, StrengthSum> {
  const out = new Map<string, StrengthSum>()
  for (const w of st.weeks) {
    if (w.week < from || w.week > to) continue
    for (const [id, v, h] of w[cat]) {
      const s = out.get(id) ?? { views: 0, hours: 0 }
      s.views += v
      s.hours = s.hours == null || h == null ? null : s.hours + h
      out.set(id, s)
    }
  }
  return out
}

export const fmtIdx = (n: number | null | undefined) => (n == null ? '—' : Math.round(n).toLocaleString('zh-TW'))

export const STRENGTH_NOTE = '觀看次數指數＝每天日榜名次換成點數（用官方週榜校正：週日的第 1 名＝100）再加總；' +
  '觀看時數指數＝觀看次數 × 當週已上架的總片長（小時）。兩者都是從名次推算，只能比大小，不是官方數字；2023 年起才算。'
