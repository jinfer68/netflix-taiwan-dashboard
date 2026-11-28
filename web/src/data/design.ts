// 設計規格：與粉絲專頁圖卡共用 config/design.json（Python 端是 scripts/design.py），兩邊的分組、顏色、寫法要一致
import design from '../../../config/design.json'
import type { Cat } from './types'

export const SITE_NAME = design.name
export const GROUP_ORDER: string[] = design.groups.order
export const CAT_LABEL: Record<Cat, string> = design.labels.cat

const GROUP_COLOR: Record<string, string> = design.groups.color
const GROUP_LABEL: Record<Cat, Record<string, string>> = design.groups.label

/** 產地類型的名稱（韓劇、美國…） */
export function groupLabel(key: string | null | undefined, cat: Cat): string {
  return GROUP_LABEL[cat][key ?? 'other'] ?? GROUP_LABEL[cat].other
}

export function groupColor(key: string | null | undefined): string {
  return GROUP_COLOR[key ?? 'other'] ?? GROUP_COLOR.other
}

/** 依固定順序排列產地類型（圖例、表格都照這個順序，不依數值重排） */
export function byGroupOrder(a: string, b: string): number {
  return GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b)
}

export function changeText(c: number | 'new' | 'return' | null): string {
  const ch = design.labels.change
  if (c === 'new' || c === 'return') return ch[c]
  if (c === null) return ''
  return (c > 0 ? ch.up : c < 0 ? ch.down : ch.same).replace('{n}', String(Math.abs(c)))
}

/** 觀看數：5.1 億、1640 萬、8,200（與圖卡同一套） */
export function fmtViews(n: number | null | undefined): string {
  if (!n) return '—'
  if (n >= 99_995_000) return `${(n / 1e8).toFixed(design.numbers.yi_digits)} 億`
  if (n >= 1e4) return `${Math.round(n / 1e4)} 萬`
  return Math.round(n).toLocaleString('zh-TW')
}

/** 把顏色寫成 CSS 變數、載入字體；main.tsx 在畫面出來前呼叫一次 */
export function applyDesign() {
  const root = document.documentElement.style
  Object.entries(design.colors).forEach(([k, v]) => root.setProperty(`--${k.replace(/_/g, '-')}`, v))
  design.series.forEach((v, i) => root.setProperty(`--s${i}`, v))
  root.setProperty('--font', `"${design.font.family}"`)
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = design.font.web_css
  document.head.appendChild(link)
  document.title = design.name
}
