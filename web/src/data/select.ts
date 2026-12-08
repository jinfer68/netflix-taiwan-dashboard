// 共用的小工具：片名、國名、海報網址、數字格式
import type { Cat, Change, Daily, Title, TitleBasic } from './types'
import { changeText } from './design'

export { CAT_LABEL } from './design'

const ORIGIN_ZH: Record<string, string> = {
  TW: '台灣', KR: '韓國', JP: '日本', CN: '中國', HK: '香港', US: '美國', GB: '英國', TH: '泰國',
  IN: '印度', ES: '西班牙', FR: '法國', DE: '德國', IT: '義大利', PL: '波蘭', MX: '墨西哥', CA: '加拿大',
  AU: '澳洲', ID: '印尼', PH: '菲律賓', MY: '馬來西亞', SG: '新加坡', VN: '越南', BR: '巴西', AR: '阿根廷',
  TR: '土耳其', DK: '丹麥', SE: '瑞典', NO: '挪威', BE: '比利時', NL: '荷蘭', ZA: '南非', NG: '尼日利亞',
  IE: '愛爾蘭', CZ: '捷克', CO: '哥倫比亞', CL: '智利', FI: '芬蘭', IS: '冰島', RU: '俄羅斯', NZ: '紐西蘭',
  LV: '拉脫維亞', PE: '秘魯', RO: '羅馬尼亞', RS: '塞爾維亞', UA: '烏克蘭',
  AT: '奧地利', CH: '瑞士', PT: '葡萄牙', GR: '希臘', HU: '匈牙利', EG: '埃及', SA: '沙烏地阿拉伯', AE: '阿拉伯聯合大公國',
  IL: '以色列', KE: '肯亞', CU: '古巴', VE: '委內瑞拉', UY: '烏拉圭', LT: '立陶宛', EE: '愛沙尼亞', BG: '保加利亞', HR: '克羅埃西亞',
}

export function originName(code: string | null | undefined): string {
  if (!code) return '未知'
  return ORIGIN_ZH[code] ?? code
}

export function titleName(t: Pick<Title, 'zh' | 'en'> | TitleBasic | undefined, fallback = '（未知作品）'): string {
  if (!t) return fallback
  return t.zh || t.en || fallback
}

export function posterUrl(path: string | null | undefined, width: 185 | 342 | 500 = 185): string | null {
  return path ? `https://image.tmdb.org/t/p/w${width}${path}` : null
}

export function changeLabel(c: Change): string {
  return changeText(c) || '—'
}

export function pct(part: number, whole: number, digits = 0): string {
  return whole ? `${((part / whole) * 100).toFixed(digits)}%` : '—'
}

export function fmtNum(n: number | null | undefined): string {
  return n == null ? '—' : n.toLocaleString('zh-TW')
}

/** 金額（新臺幣元）：1.23 億、456 萬、7,890 */
export function fmtMoney(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)} 億`
  if (n >= 1e4) return `${Math.round(n / 1e4).toLocaleString('zh-TW')} 萬`
  return n.toLocaleString('zh-TW')
}

/** 天數：未滿一年寫天數，一年以上加約幾年 */
export function fmtGap(days: number): string {
  return days >= 365 ? `${days.toLocaleString('zh-TW')} 天（約 ${(days / 365).toFixed(1)} 年）` : `${days} 天`
}

/** 某作品在日榜上的每日名次（缺資料日為 undefined，不在榜為 null） */
export function rankSeries(daily: Daily, cat: Cat, id: string): { date: string; rank: number | null | undefined }[] {
  return daily.dates.map((date, i) => {
    if (daily.status[i] === 'missing') return { date, rank: undefined }
    const day = daily[cat][i]
    const pos = day ? day.indexOf(id) : -1
    return { date, rank: pos >= 0 ? pos + 1 : null }
  })
}

/** 最近 n 個有資料的日子的索引 */
export function lastDays(daily: Daily, n: number): number[] {
  const out: number[] = []
  for (let i = daily.dates.length - 1; i >= 0 && out.length < n; i--) {
    if (daily.status[i] !== 'missing') out.unshift(i)
  }
  return out
}
