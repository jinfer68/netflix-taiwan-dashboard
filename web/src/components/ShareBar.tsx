// 產地占比條（數據條版面的共用元件，2026-11-28 使用者選定的視覺方向）：一條橫條分成各產地占幾席，順序照規格固定、不依數量重排
import { useEffect, useRef, useState } from 'react'
import type { Cat } from '../data/types'
import { byGroupOrder, groupColor, groupLabel } from '../data/design'
import './sharebar.css'

export function ShareBar({ title, counts, cat, unit = '席', prev, prevLabel = '去年同期' }: {
  title: string; counts: Record<string, number>; cat: Cat; unit?: string
  prev?: Record<string, number> | null; prevLabel?: string   // 有給就在條下列出各組比 prev 多或少幾個百分點
}) {
  const bar = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  useEffect(() => {
    const el = bar.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width || 340))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const groups = Object.keys(counts).filter(g => counts[g] > 0).sort(byGroupOrder)
  if (!total) return null
  const pct = (n: number) => Math.round((n / total) * 100)
  const share = (n: number) => (unit === '席' && total <= 10 ? String(n) : pct(n) < 1 ? '不到 1%' : `${pct(n)}%`)
  const text = (g: string) => `${groupLabel(g, cat)} ${share(counts[g])}`
  // 字放得進色塊才寫在條上（量實際條寬）；放不下的列在條下方，細色塊也認得出是哪一組（2026-12-07 設計檢視）
  const fits = (g: string) => (counts[g] / total) * width >= [...text(g)].reduce((w, ch) => w + (/[\x00-\x7f]/.test(ch) ? 7 : 12), 12)
  const rest = groups.filter(g => !fits(g) && pct(counts[g]) >= 1)
  const tiny = groups.filter(g => !fits(g) && pct(counts[g]) < 1)   // 不到 1% 的併成一項，不逐一列
  return (
    <div className="share">
      <h2>{title}</h2>
      <div className="share-bar" ref={bar} role="img" aria-label={groups.map(g => `${groupLabel(g, cat)} ${counts[g]} ${unit}`).join('、')}>
        {groups.map(g => (
          <span key={g} style={{ background: groupColor(g), width: `${(counts[g] / total) * 100}%` }}
            title={`${groupLabel(g, cat)} ${counts[g]} ${unit}（${pct(counts[g])}%）`}>
            {fits(g) ? text(g) : ''}
          </span>
        ))}
      </div>
      {rest.length + tiny.length > 0 && (
        <p className="share-rest">
          {rest.map(g => <span key={g}><i style={{ background: groupColor(g) }} />{text(g)}</span>)}
          {tiny.length > 0 && <span className="muted">各不到 1%：{tiny.map(g => groupLabel(g, cat)).join('、')}</span>}
        </p>
      )}
      {prev && <ShareDelta counts={counts} prev={prev} cat={cat} label={prevLabel} />}
    </div>
  )
}

/** 各組占比比較期多或少幾個百分點；變動 ≥ 1 點的依變動大小排在前面，最多列 6 組 */
export function ShareDelta({ counts, prev, cat, label }: {
  counts: Record<string, number>; prev: Record<string, number>; cat: Cat; label: string
}) {
  const sum = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0)
  const t1 = sum(counts), t0 = sum(prev)
  if (!t1 || !t0) return null
  const rows = [...new Set([...Object.keys(counts), ...Object.keys(prev)])]
    .map(g => ({ g, now: (counts[g] ?? 0) / t1 * 100, d: ((counts[g] ?? 0) / t1 - (prev[g] ?? 0) / t0) * 100 }))
    .filter(r => Math.abs(r.d) >= 1)
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
    .slice(0, 6)
  return (
    <p className="share-delta">
      <span className="muted">比{label}：</span>
      {rows.length === 0 ? <span className="muted">各組變動都不到 1 個百分點</span> : rows.map(r => (
        <span key={r.g} className={r.d > 0 ? 'ratio-up' : 'ratio-down'}>
          {groupLabel(r.g, cat)} {r.d > 0 ? '+' : '−'}{Math.abs(Math.round(r.d))} 點
        </span>
      ))}
    </p>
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
