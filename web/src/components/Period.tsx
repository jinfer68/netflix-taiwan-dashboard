// 期間選單：各頁共用（網址 ?period=，可分享）。像舊版那樣逐層點：先點年（或全部、最近幾天），再點季，再點月
import { useMemo, useState } from 'react'
import type { Daily } from '../data/types'
import { periodLabel, periodOptions, periodUnit, RECENT_CHOICES, SINCE } from '../data/period'
import { useQueryParam } from '../router'

export function usePeriodParam(fallback: string): [string, (v: string) => void] {
  return useQueryParam('period', fallback)
}

const RECENT_MONTHS = 4   // 近期選單列最近幾個月

/** 期間最後 30 天，當自訂日期的起始值 */
function last30Range(daily: Daily): string {
  const first = daily.dates[0], last = daily.dates[daily.dates.length - 1]
  const from = new Date(Date.parse(`${last}T00:00:00Z`) - 29 * 86400000).toISOString().slice(0, 10)
  return `${from < first ? first : from}~${last}`
}

function DateRange({ daily, value, onChange }: { daily: Daily; value: string; onChange: (v: string) => void }) {
  const first = daily.dates[0], last = daily.dates[daily.dates.length - 1]
  const [a, b] = value.split('~')
  return (
    <div className="chips"><span className="lab">日期</span>
      <input type="date" aria-label="開始日期" value={a} min={first} max={last} onChange={e => e.target.value && onChange(`${e.target.value}~${b}`)} />
      <span>～</span>
      <input type="date" aria-label="結束日期" value={b} min={first} max={last} onChange={e => e.target.value && onChange(`${a}~${e.target.value}`)} />
    </div>
  )
}

/** 近期查詢用的期間選單（2026-12-26）：最近幾天、最近幾個月、自訂日期；整年和更早的到「歷年排行」查 */
export function RecentPicker({ daily, value, onChange }: { daily: Daily; value: string; onChange: (v: string) => void }) {
  const months = useMemo(() => periodOptions(daily).month.slice(0, RECENT_MONTHS), [daily])
  const custom = periodUnit(value) === 'custom'
  const listed = custom || months.includes(value) || RECENT_CHOICES.some(n => value === `last${n}`)
  return (
    <div className="period-pick">
      <div className="chips"><span className="lab">期間</span>
        {RECENT_CHOICES.map(n => <button key={n} className={value === `last${n}` ? 'on' : ''} onClick={() => onChange(`last${n}`)}>最近 {n} 天</button>)}
        {months.map(m => <button key={m} className={value === m ? 'on' : ''} onClick={() => onChange(m)}>{m.slice(0, 4) === months[0].slice(0, 4) ? '' : `${m.slice(0, 4)} 年 `}{Number(m.slice(5))} 月</button>)}
        {!listed && <button className="on">{periodLabel(value)}</button>}   {/* 舊網址帶進來的整年、整季 */}
        <button className={custom ? 'on' : ''} onClick={() => !custom && onChange(last30Range(daily))}>自訂日期</button>
      </div>
      {custom && <DateRange daily={daily} value={value} onChange={onChange} />}
    </div>
  )
}

const qOf = (month: string) => Math.ceil(Number(month.slice(5, 7)) / 3)

export function PeriodPicker({ daily, value, onChange, allowAll = true, label = '期間' }: {
  daily: Daily; value: string; onChange: (v: string) => void; allowAll?: boolean; label?: string
}) {
  const [other, setOther] = useState(false)
  const opts = useMemo(() => periodOptions(daily), [daily])
  const unit = periodUnit(value)
  const year = unit === 'year' || unit === 'quarter' || unit === 'month' ? value.slice(0, 4) : ''
  const quarter = unit === 'quarter' ? value : unit === 'month' ? `${year}Q${qOf(value)}` : ''
  const quarters = year ? opts.quarter.filter(q => q.startsWith(year)).reverse() : []
  const months = quarter ? opts.month.filter(m => m.startsWith(year) && `${year}Q${qOf(m)}` === quarter).reverse() : []
  const special = unit === 'since' || unit === 'last' || unit === 'custom'   // 選了這些就保持展開
  const Chip = ({ on, v, children }: { on: boolean; v: string; children: string }) =>
    <button className={on ? 'on' : ''} onClick={() => onChange(v)}>{children}</button>
  return (
    <div className="period-pick">
      <div className="chips"><span className="lab">{label}</span>
        {allowAll && <Chip on={unit === 'all'} v="all">全部</Chip>}
        {opts.year.map(y => <Chip key={y} on={year === y} v={y}>{`${y} 年`}</Chip>)}
        <button className="link" onClick={() => setOther(!other)}>其他範圍 {other || special ? '▴' : '▾'}</button>
      </div>
      {(other || special) && (
        <div className="chips"><span className="lab">其他</span>
          <Chip on={unit === 'since'} v={SINCE}>2023 年起</Chip>
          {RECENT_CHOICES.map(n => <Chip key={n} on={value === `last${n}`} v={`last${n}`}>{`最近 ${n} 天`}</Chip>)}
          <button className={unit === 'custom' ? 'on' : ''} onClick={() => unit !== 'custom' && onChange(last30Range(daily))}>自訂日期</button>
        </div>
      )}
      {quarters.length > 0 && (
        <div className="chips"><span className="lab">{year} 年</span>
          <Chip on={unit === 'year'} v={year}>全年</Chip>
          {quarters.map(q => <Chip key={q} on={quarter === q} v={q}>{`第 ${q.slice(-1)} 季`}</Chip>)}
        </div>
      )}
      {months.length > 0 && (
        <div className="chips"><span className="lab">第 {quarter.slice(-1)} 季</span>
          <Chip on={unit === 'quarter'} v={quarter}>整季</Chip>
          {months.map(m => <Chip key={m} on={value === m} v={m}>{`${Number(m.slice(5))} 月`}</Chip>)}
        </div>
      )}
      {unit === 'custom' && <DateRange daily={daily} value={value} onChange={onChange} />}
    </div>
  )
}
