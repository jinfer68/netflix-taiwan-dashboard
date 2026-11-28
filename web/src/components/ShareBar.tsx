// 產地占比條（數據條版面的共用元件，2026-11-28 使用者選定的視覺方向）：一條橫條分成各產地占幾席，順序照規格固定、不依數量重排
import type { Cat } from '../data/types'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import './sharebar.css'

export function ShareBar({ title, counts, cat, unit = '席' }: {
  title: string; counts: Record<string, number>; cat: Cat; unit?: string
}) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const groups = Object.keys(counts).filter(g => counts[g] > 0).sort(byGroupOrder)
  if (!total) return null
  const pct = (n: number) => Math.round((n / total) * 100)
  return (
    <div className="share">
      <h2>{title}</h2>
      <div className="share-bar" role="img" aria-label={groups.map(g => `${groupLabel(g, cat)} ${counts[g]} ${unit}`).join('、')}>
        {groups.map(g => (
          <span key={g} style={{ background: groupColor(g), width: `${(counts[g] / total) * 100}%` }}
            title={`${groupLabel(g, cat)} ${counts[g]} ${unit}（${pct(counts[g])}%）`}>
            {pct(counts[g]) >= 8 ? `${groupLabel(g, cat)} ${unit === '席' && total <= 10 ? counts[g] : `${pct(counts[g])}%`}` : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

/** 連續在榜天數、累計週數這類「長度」：一條產地色的短條加數字；max 由呼叫端給，同一頁用同一把尺 */
export function LengthBar({ value, max, color, unit }: { value: number; max: number; color: string; unit: string }) {
  return (
    <span className="length-bar">
      <i style={{ width: `${Math.max(4, (value / Math.max(1, max)) * 90)}px`, background: color }} />
      <b>{value} {unit}</b>
    </span>
  )
}
