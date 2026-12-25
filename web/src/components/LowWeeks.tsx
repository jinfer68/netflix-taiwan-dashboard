// 不完整的週（2026-12-25 使用者決定）：官方週表少列，數字照官方、標明偏低、不補。各院線頁共用
import type { BoxOffice } from '../data/types'
import { fmtMoney as money } from '../data/select'

/** 某年（或某月）有幾週不完整；upTo 給 1–12 只算到那個月 */
export const lowCount = (box: BoxOffice, period: string, upTo = 12) =>
  Object.keys(box.low_weeks).filter(w => w.startsWith(period) && Number(w.slice(5, 7)) <= upTo).length

export function LowNote({ box }: { box: BoxOffice }) {
  const l = Object.entries(box.low_weeks)
  if (!l.length) return null
  const years = [...new Set(l.map(([w]) => w.slice(0, 4)))]
  return (
    <details className="small muted low-note">
      <summary>＊ 不完整：{years.map(y => `${y} 年 ${lowCount(box, y)} 週`).join('、')}官方少列，數字偏低</summary>
      <p>這幾週有些片的累計增加很多，週表卻沒列或只列一小部分。數字照官方週表，不補；括號是至少少列的金額：
        {l.map(([w, x]) => `${w} 那週（${money(x)}）`).join('、')}。</p>
    </details>
  )
}
