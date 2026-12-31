// 可互動的圖（2026-12-31 院線票房改版）：用 HTML 排版，字不會跟著圖縮小，手機不必橫滑。
// 同一套操作：滑過或鍵盤移到＝先看、點一下＝選住，讀數寫在圖上方那一行（手機沒有滑鼠也看得到）；圖裡不直接換頁，換頁一律用讀數裡的連結。
// 方向鍵在同一張圖裡移動，Tab 直接跳到下一張。每張圖都要配 AsTable（看數字表）。
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import './viz.css'

export function useWidth<T extends Element>(init = 640) {
  const ref = useRef<T>(null)
  const [w, setW] = useState(init)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width) || init))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export function useNarrow(px = 860) {
  const q = `(max-width: ${px}px)`
  const [on, set] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q), f = () => set(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [q])
  return on
}

/** 滑過先看、點了選住；cur 是現在要讀的那一格 */
export function usePick(init: string) {
  const [pin, onPick] = useState(init)
  const [hov, onHover] = useState<string | null>(null)
  return { cur: hov ?? pin, pin, onPick, onHover }
}
export interface Pick { cur: string; pin: string; onPick: (k: string) => void; onHover: (k: string | null) => void }

/** 方向鍵在同一組 data-k 按鈕間移動；up 是上下鍵一次跳幾格（熱度圖跳一年） */
export function arrowNav(e: KeyboardEvent<HTMLElement>, up = 0) {
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -up, ArrowDown: up }[e.key]
  if (!d) return
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-k]')]
  const to = all[all.indexOf(document.activeElement as HTMLElement) + d]
  if (to) { e.preventDefault(); to.focus() }
}

export function Readout({ children }: { children: ReactNode }) {
  return <p className="readout" aria-live="polite">{children}</p>
}

/** 圖的數字版：收合起來，需要抄數字或用報讀軟體時打開 */
export function AsTable({ label = '看數字表', children }: { label?: string; children: ReactNode }) {
  return <details className="as-table"><summary>{label}</summary>{children}</details>
}

/** 一排切換鈕（少數幾個選項時比下拉選單少一步，也看得到有哪些） */
export function Seg({ label, value, options, onChange }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(o => <button key={o.value} aria-pressed={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  )
}

export interface Col {
  key: string; label: string; v: number | null   // null＝缺，畫斜線、不當成 0
  text?: string; aria?: string; color?: string
  faint?: boolean      // 不能直接比的期間（不滿一年、疫情）
  mark?: number | null // 對照刻度
}

export function Columns({ label, cols, height = 120, max, pick, refLine, min = 0, sparse = 1 }: {
  label: string; cols: Col[]; height?: number; max?: number; pick: Pick
  refLine?: { v: number }; min?: number; sparse?: number   // min：每欄最少幾 px，放不下就橫滑；sparse：每幾欄標一次橫軸
}) {
  const box = useRef<HTMLDivElement>(null)
  const top = max ?? Math.max(1e-9, ...cols.map(c => c.v ?? 0), ...cols.map(c => c.mark ?? 0), refLine?.v ?? 0)
  const h = (v: number) => `${Math.max(0, Math.min(1, v / top)) * 100}%`
  const has = cols.some(c => c.key === pick.pin)
  useEffect(() => {   // 放不下要橫滑時，讓選到的那欄留在畫面裡
    const el = box.current, on = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - el.clientWidth * 0.7
  }, [pick.pin, cols.length, cols[0]?.key])
  return (
    <div className="cols-scroll" ref={box}>
      <div className="cols" role="group" aria-label={label} onKeyDown={arrowNav} onMouseLeave={() => pick.onHover(null)} onBlur={() => pick.onHover(null)}
        style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(${min}px, 1fr))` }}>
        {refLine && <span className="ref-line" style={{ bottom: `calc(20px + ${(refLine.v / top) * height}px)` }} />}
        {cols.map((c, i) => (
          <button key={c.key} data-k={c.key} type="button" className={`col${c.key === pick.cur ? ' cur' : ''}${c.faint ? ' faint' : ''}`}
            aria-pressed={c.key === pick.pin} aria-label={c.aria ?? `${c.label} ${c.v == null ? '缺' : c.text ?? c.v}`}
            tabIndex={(has ? c.key === pick.pin : i === cols.length - 1) ? 0 : -1}
            onMouseEnter={() => pick.onHover(c.key)} onFocus={() => pick.onHover(c.key)} onClick={() => pick.onPick(c.key)}>
            <span className="col-plot" style={{ height }}>
              {c.v == null ? <i className="lack" /> : <i style={{ height: h(c.v), ...(c.color ? { background: c.color } : {}) }}>{c.text && <b>{c.text}</b>}</i>}
              {c.mark != null && <em style={{ bottom: h(c.mark) }} />}
            </span>
            <span className="col-x">{i % sparse === 0 || c.key === pick.cur ? c.label : ''}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export interface HBar { key: string; name: ReactNode; v: number | null; text: string; color?: string; note?: ReactNode }
/** 橫條：名稱、條、數字；同一組用同一把尺 */
export function HBars({ rows, max, label }: { rows: HBar[]; max?: number; label: string }) {
  const top = max ?? Math.max(1e-9, ...rows.map(r => r.v ?? 0))
  return (
    <ul className="vbars" aria-label={label}>
      {rows.map(r => (
        <li key={r.key}>
          <span className="vbar-name">{r.name}</span>
          <span className="vbar-track"><i style={{ width: `${(Math.max(0, r.v ?? 0) / top) * 100}%`, ...(r.color ? { background: r.color } : {}) }} /></span>
          <span className="vbar-text">{r.text}</span>
          {r.note && <span className="vbar-note muted">{r.note}</span>}
        </li>
      ))}
    </ul>
  )
}

export interface Part { key: string; label: string; v: number; color: string }
/** 一條分成幾份；字放得下才寫在色塊裡，其餘靠讀數與圖例 */
export function SplitBar({ parts, label, pick, text }: { parts: Part[]; label: string; pick: Pick; text: (p: Part, share: number) => string }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const sum = parts.reduce((a, p) => a + p.v, 0)
  const px = (s: string) => [...s].reduce((a, ch) => a + (/[\x00-\x7f]/.test(ch) ? 7.5 : 13), 14)
  return (
    <div className="split" ref={ref} role="group" aria-label={label} onKeyDown={arrowNav} onMouseLeave={() => pick.onHover(null)} onBlur={() => pick.onHover(null)}>
      {parts.map((p, i) => {
        const t = text(p, p.v / sum)
        return (
          <button key={p.key} data-k={p.key} type="button" aria-label={t} aria-pressed={p.key === pick.pin} className={p.key === pick.cur ? 'cur' : ''}
            tabIndex={(parts.some(x => x.key === pick.pin) ? p.key === pick.pin : i === 0) ? 0 : -1} style={{ flexGrow: p.v / sum, background: p.color }}
            onMouseEnter={() => pick.onHover(p.key)} onFocus={() => pick.onHover(p.key)} onClick={() => pick.onPick(p.key)}>
            {(p.v / sum) * w >= px(t) && <span>{t}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** 百分比堆疊直條：每欄加總 100%；only 有值時只畫那一組（從 0 起算，才比得出高低） */
export function StackCols({ label, xs, series, pick, only, height = 260, sparse = 1, faint }: {
  label: string; xs: { key: string; label: string }[]; series: { key: string; label: string; color: string; values: (number | null)[] }[]
  pick: Pick; only: string; height?: number; sparse?: number; faint?: boolean[]
}) {
  const shown = only ? series.filter(s => s.key === only) : series
  const top = only ? Math.max(0.05, ...shown.flatMap(s => s.values.map(v => v ?? 0))) : 1
  const dense = xs.length > 24
  return (
    <div className={`cols stackcols${dense ? ' dense' : ''}`} role="group" aria-label={label} onKeyDown={arrowNav} onMouseLeave={() => pick.onHover(null)} onBlur={() => pick.onHover(null)}
      style={{ gridTemplateColumns: `repeat(${xs.length}, minmax(0, 1fr))` }}>
      {xs.map((x, i) => {
        const lack = series.every(s => s.values[i] == null)
        return (
          <button key={x.key} data-k={x.key} type="button" className={`col${x.key === pick.cur ? ' cur' : ''}${faint?.[i] ? ' faint' : ''}`} aria-pressed={x.key === pick.pin}
            aria-label={`${x.label}：${lack ? '缺' : shown.map(s => `${s.label} ${Math.round((s.values[i] ?? 0) * 100)}%`).join('、')}`}
            tabIndex={(xs.some(k => k.key === pick.pin) ? x.key === pick.pin : i === xs.length - 1) ? 0 : -1}
            onMouseEnter={() => pick.onHover(x.key)} onFocus={() => pick.onHover(x.key)} onClick={() => pick.onPick(x.key)}>
            <span className="col-plot stack-plot" style={{ height }}>
              {lack ? <i className="lack" /> : shown.map(s => {
                const v = s.values[i] ?? 0
                return v > 0 && <i key={s.key} style={{ height: `${(v / top) * 100}%`, background: s.color }}>
                  {!dense && (v / top) * height >= 20 && <b>{Math.round(v * 100)}%</b>}</i>
              })}
            </span>
            <span className="col-x">{i % sparse === 0 || x.key === pick.cur ? x.label : ''}</span>
          </button>
        )
      })}
    </div>
  )
}

/** 色塊圖例＝篩選：點一個只看它，再點一次看全部 */
export function KeyChips({ label, items, value, onChange }: { label: string; items: { key: string; label: string; color: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="chips key-chips" role="group" aria-label={label}>
      {items.map(s => <button key={s.key} aria-pressed={value === s.key} className={value === s.key ? 'on' : ''} onClick={() => onChange(value === s.key ? '' : s.key)}><i style={{ background: s.color }} />{s.label}</button>)}
      {value && <button className="link" onClick={() => onChange('')}>看全部</button>}
    </div>
  )
}
