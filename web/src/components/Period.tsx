// 期間選單：各頁共用（網址 ?period=，可分享）。先選單位（最近幾天、某年、某季、某月、自訂），再選哪一段
import { useMemo } from 'react'
import type { Daily } from '../data/types'
import { periodLabel, periodOptions, periodUnit, RECENT_CHOICES, SINCE } from '../data/period'
import { useQueryParam } from '../router'
import { Select } from './ui'

export function usePeriodParam(fallback: string): [string, (v: string) => void] {
  return useQueryParam('period', fallback)
}

export function PeriodPicker({ daily, value, onChange, allowAll = true, label = '期間' }: {
  daily: Daily; value: string; onChange: (v: string) => void; allowAll?: boolean; label?: string
}) {
  const opts = useMemo(() => periodOptions(daily), [daily])
  const unit = periodUnit(value)
  const first = daily.dates[0]
  const last = daily.dates[daily.dates.length - 1]
  const units = [
    ...(allowAll ? [{ value: 'all', label: '全部' }] : []),
    { value: SINCE, label: '2023 年起' },
    ...RECENT_CHOICES.map(n => ({ value: `last${n}`, label: `最近 ${n} 天` })),
    { value: 'year', label: '某一年' }, { value: 'quarter', label: '某一季' }, { value: 'month', label: '某個月' },
    { value: 'custom', label: '自訂日期' },
  ]
  const unitValue = unit === 'last' || unit === 'since' ? value : unit
  const pickUnit = (u: string) => {
    if (u === 'year' || u === 'quarter' || u === 'month') return onChange(opts[u][0])
    if (u === 'custom') {
      const a = new Date(Date.parse(`${last}T00:00:00Z`) - 29 * 86400000).toISOString().slice(0, 10)
      return onChange(`${a < first ? first : a}~${last}`)
    }
    onChange(u)
  }
  const [a, b] = unit === 'custom' ? value.split('~') : ['', '']
  return (
    <span className="period">
      <Select label={label} value={units.some(u => u.value === unitValue) ? unitValue : units[0].value} onChange={pickUnit} options={units} />
      {(unit === 'year' || unit === 'quarter' || unit === 'month') && (
        <Select label={unit === 'year' ? '年' : unit === 'quarter' ? '季' : '月'} value={value} onChange={onChange}
          options={opts[unit].map(v => ({ value: v, label: periodLabel(v) }))} />
      )}
      {unit === 'custom' && <>
        <label className="select"><span>從</span>
          <input type="date" value={a} min={first} max={last} onChange={e => e.target.value && onChange(`${e.target.value}~${b}`)} />
        </label>
        <label className="select"><span>到</span>
          <input type="date" value={b} min={first} max={last} onChange={e => e.target.value && onChange(`${a}~${e.target.value}`)} />
        </label>
      </>}
    </span>
  )
}
