// 圖表元件（純 SVG、不用套件）：顏色與字型來自 config/design.json（data/design.ts 寫成 CSS 變數），資料由 data/calc.ts 算好傳進來
import { useEffect, useRef } from 'react'
import { toCsv } from '../data/calc'

export interface Line {
  key: string
  label: string
  values: (number | null | undefined)[]   // null 或 undefined 都斷線
  color?: string                          // 有指定就用（產地類型用 config/design.json 的固定色），否則依序用 series 色
}

const W = 760, PAD_L = 44, PAD_R = 12, PAD_T = 10, PAD_B = 26

export function LineChart({ x, lines, min, max, invert = false, ticks, fmt = String, height = 220, label, shade, shadeLabel }: {
  x: string[]; lines: Line[]; min: number; max: number; invert?: boolean; ticks: number[]
  fmt?: (v: number) => string; height?: number; label: string
  shade?: boolean[]; shadeLabel?: string   // 要標示的 x 位置（例：資料不完整的月份）畫淡底色，shadeLabel 是圖例文字
}) {
  const H = height
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {   // 手機要左右滑時，先停在最右邊（最新一期與線尾名稱）
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [x.length])
  // 線尾直接標名稱（2026-12-07 設計檢視：圖例在圖下方，8 條線要來回對色；改成線尾就寫是誰）
  const labelEnds = lines.length > 1 && lines.length <= 10
  const padR = labelEnds ? 92 : PAD_R
  const sx = (i: number) => PAD_L + (x.length > 1 ? (i / (x.length - 1)) * (W - PAD_L - padR) : (W - PAD_L - padR) / 2)
  const sy = (v: number) => {
    const t = (v - min) / (max - min || 1)
    return PAD_T + (invert ? t : 1 - t) * (H - PAD_T - PAD_B)
  }
  const step = Math.max(1, Math.ceil(x.length / 7))
  const half = x.length > 1 ? (W - PAD_L - padR) / (x.length - 1) / 2 : 8
  const ends = labelEnds ? endLabels(lines, sx, sy, PAD_T + 4, H - PAD_B) : []
  const shaded = shade?.some(Boolean) ?? false
  return (
    <figure className="chart">
      <div className="chart-scroll" ref={scroller}><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {shade?.map((on, i) => on && (
          <rect key={`sh${i}`} className="shade" x={Math.max(PAD_L, sx(i) - half)} y={PAD_T}
            width={Math.min(W - padR, sx(i) + half) - Math.max(PAD_L, sx(i) - half)} height={H - PAD_T - PAD_B}>
            <title>{x[i]}{shadeLabel ? `：${shadeLabel}` : ''}</title>
          </rect>
        ))}
        {ticks.map(v => (
          <g key={v}>
            <line x1={PAD_L} x2={W - padR} y1={sy(v)} y2={sy(v)} className="grid" />
            <text x={PAD_L - 6} y={sy(v) + 4} textAnchor="end" className="tick">{fmt(v)}</text>
          </g>
        ))}
        {x.map((d, i) => ((i % step === 0 && x.length - 1 - i >= step * 0.75) || i === x.length - 1) && (
          <text key={d + i} x={sx(i)} y={H - 8} textAnchor={i === x.length - 1 && x.length > 1 ? 'end' : i === 0 ? 'start' : 'middle'} className="tick">{d}</text>
        ))}
        {lines.map((ln, li) => {
          const segs: string[] = []
          const dots: [number, number][] = []
          let cur: string[] = []
          const flush = () => {
            if (cur.length > 1) segs.push(cur.join(''))
            else if (cur.length === 1) { const m = cur[0].match(/[ML]([\d.]+) ([\d.]+)/); if (m) dots.push([Number(m[1]), Number(m[2])]) }
            cur = []
          }
          ln.values.forEach((v, i) => {
            if (v == null) { flush(); return }
            cur.push(`${cur.length ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`)
          })
          flush()
          return (
            <g key={ln.key} className={`series s${li % 8}`}>
              {segs.map((d, k) => <path key={k} d={d} style={ln.color ? { stroke: ln.color } : undefined} />)}
              {dots.map(([cx, cy], k) => <circle key={k} cx={cx} cy={cy} r="2.5" style={ln.color ? { fill: ln.color } : undefined} />)}
            </g>
          )
        })}
        {ends.map(e => (
          <text key={e.key} x={e.x + 6} y={e.y + 4} className="end-label" style={{ fill: e.color }}>{e.text}</text>
        ))}
      </svg></div>
      {(lines.length > 1 || shaded) && (
        <figcaption className="legend">
          {lines.map((ln, li) => <span key={ln.key} className={`key s${li % 8}`}><i style={ln.color ? { background: ln.color } : undefined} />{ln.label}</span>)}
          {shaded && shadeLabel && <span className="key"><i className="shade-key" />{shadeLabel}</span>}
        </figcaption>
      )}
    </figure>
  )
}

/** 片名太長就截斷，估計寬度不超過 max px（中文 12px、英數 7px） */
function clip(label: string, max = 80): string {
  let w = 0, out = ''
  for (const ch of label) {
    w += /[\x00-\x7f]/.test(ch) ? 7 : 12
    if (w > max) return `${out.trimEnd()}…`
    out += ch
  }
  return out
}

/** 線尾標名稱：只標畫到最後一期的線（中途斷掉的線標在圖中會壓到別條，留給圖例）；太近的往上下推開，至少隔 13px */
function endLabels(lines: Line[], sx: (i: number) => number, sy: (v: number) => number, top: number, bottom: number) {
  const out = lines.flatMap((ln, li) => {
    const end = ln.values.length - 1
    let i = end
    while (end > 20 && i > end - 2 && ln.values[i] == null) i--   // 點很多的圖（一年 52 週）最後一兩期還沒到，照樣標，不然今年那條沒有名字
    const v = ln.values[i]
    if (v == null) return []
    return [{ key: ln.key, x: sx(end), y: sy(v), text: clip(ln.label), color: ln.color ?? `var(--s${li % 8})` }]
  }).sort((a, b) => a.y - b.y)
  const gap = 13
  out.forEach((e, k) => { e.y = Math.max(e.y, k ? out[k - 1].y + gap : top) })   // 由上往下推開
  for (let k = out.length - 1; k >= 0; k--) {                                       // 超出底部的再往上收
    const limit = k === out.length - 1 ? bottom : out[k + 1].y - gap
    if (out[k].y > limit) out[k].y = limit
  }
  return out
}

export interface Point { key: string; x: number; y: number; color: string; label: string; href?: string }

/** 散布圖：x、y 已換算好（例如 x 取對數）；點可帶連結 */
export function ScatterChart({ points, xMin, xMax, yMin, yMax, xTicks, yTicks, xFmt = String, yFmt = String, height = 300, label, xLabel, yLabel }: {
  points: Point[]; xMin: number; xMax: number; yMin: number; yMax: number; xTicks: number[]; yTicks: number[]
  xFmt?: (v: number) => string; yFmt?: (v: number) => string; height?: number; label: string; xLabel: string; yLabel: string
}) {
  const H = height
  const sx = (v: number) => PAD_L + ((v - xMin) / (xMax - xMin || 1)) * (W - PAD_L - PAD_R)
  const sy = (v: number) => PAD_T + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - PAD_T - PAD_B)
  return (
    <figure className="chart">
      <div className="chart-scroll"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {yTicks.map(v => (
          <g key={`y${v}`}>
            <line x1={PAD_L} x2={W - PAD_R} y1={sy(v)} y2={sy(v)} className="grid" />
            <text x={PAD_L - 6} y={sy(v) + 4} textAnchor="end" className="tick">{yFmt(v)}</text>
          </g>
        ))}
        {xTicks.map(v => (
          <g key={`x${v}`}>
            <line x1={sx(v)} x2={sx(v)} y1={PAD_T} y2={H - PAD_B} className="grid" />
            <text x={sx(v)} y={H - 8} textAnchor="middle" className="tick">{xFmt(v)}</text>
          </g>
        ))}
        <text x={W - PAD_R} y={PAD_T + 10} textAnchor="end" className="tick">{xLabel} →</text>
        <text x={PAD_L + 4} y={PAD_T + 10} className="tick">↑ {yLabel}</text>
        {points.map(p => {
          const dot = <circle cx={sx(p.x)} cy={sy(p.y)} r="4" className="dot" style={{ fill: p.color }}><title>{p.label}</title></circle>
          return p.href ? <a key={p.key} href={p.href}>{dot}</a> : <g key={p.key}>{dot}</g>
        })}
      </svg></div>
    </figure>
  )
}

export const pctFmt = (v: number) => `${Math.round(v * 100)}%`

/** 下載這張圖的數字（CSV） */
export function DownloadCsv({ name, header, rows }: { name: string; header: string[]; rows: (string | number | null | undefined)[][] }) {
  const save = () => {
    const url = URL.createObjectURL(new Blob([toCsv(header, rows)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${name}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }
  return <button className="download" onClick={save}>下載數字</button>
}

/** 把多條線轉成「x、各線」的表格列，給 DownloadCsv 用 */
export function linesToRows(x: string[], lines: Line[], digits = 4): (string | number | null)[][] {
  return x.map((d, i) => [d, ...lines.map(l => {
    const v = l.values[i]
    return v == null ? null : Number(v.toFixed(digits))
  })])
}
