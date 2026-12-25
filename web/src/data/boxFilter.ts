// 院線「查電影」「比較片單」共用（2026-12-25 使用者：類型要能複選，才篩得到可對比的片單）
// 條件都在網址：g＝要有的類型、m=any＝符合任一個、x＝不要的類型、hero／series＝only｜no、group、from、to、min；
// genre、main 是「類型」頁連過來用的大類（動作冒險、科幻奇幻…），保留才對得上那頁的數字
import type { BoxIndex } from './types'
import { groupLabel } from './design'
import { fmtMoney as money } from './select'

export interface IndexFilm {
  id: string; name: string; alias: string[]; country: string; group: string; release: string; total: number
  genres: string[] | null; broad: string[]; series: string | null; hero: boolean
  multiple: number | null; peak: number | null; running: boolean; detail: boolean; split: number; netflix: [string, string] | null
  issuer: string | null     // 發行商簡稱（官方登記的發行公司）；null＝官方沒填
  ip: string[] | null       // 改編來源（小說、漫畫…）；[]＝沒有改編標記，null＝沒有資料可判斷
}
export interface Cond {
  g: string[]; any: boolean; x: string[]; hero: string; series: string; ip: string; issuer: string
  group: string; from: string; to: string; min: number; genre: string; main: string
}
export const NO_GENRE = '未分類'
export const boxLabel = (g: string) => (g === 'TW' ? '國片' : groupLabel(g, 'film'))

const decoded = new WeakMap<BoxIndex, IndexFilm[]>()
export function decode(ix: BoxIndex): IndexFilm[] {
  let out = decoded.get(ix)
  if (!out) {
    out = ix.films.map(r => {
      const o = Object.fromEntries(ix.cols.map((c, i) => [c, r[i]])) as Record<string, never>
      const names = (l: number[] | null, v: string[]) => (l ? l.map(i => v[i]) : null)
      return { ...(o as object), genres: names(o.genres, ix.genres), broad: names(o.broad, ix.broad) ?? [], hero: !!o.hero, running: !!o.running, detail: !!o.detail } as IndexFilm
    })
    decoded.set(ix, out)
  }
  return out
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])
export function readCond(q: URLSearchParams): Cond {
  const s = (k: string) => q.get(k) ?? ''
  return { g: list(q.get('g')), any: s('m') === 'any', x: list(q.get('x')), hero: s('hero'), series: s('series'), ip: s('ip'), issuer: s('issuer'),
    group: s('group'), from: s('from'), to: s('to'), min: Number(s('min')) || 0, genre: s('genre'), main: s('main') }
}

/** 有沒有用到「類型、系列、超級英雄」：這些只查過破百萬的片，沒查過的片不能算符合 */
export const needsTmdb = (c: Cond) => !!(c.g.length || c.x.length || c.hero || c.series || c.ip)

function basic(f: IndexFilm, c: Cond): boolean {
  const y = f.release.slice(0, 4)
  return (!c.issuer || f.issuer === c.issuer) && (!c.group || f.group === c.group) && (!c.from || y >= c.from) && (!c.to || y <= c.to) && (!c.min || f.total >= c.min)
    && (!c.genre || (c.genre === NO_GENRE ? !f.broad.length : c.main ? f.broad[0] === c.genre : f.broad.includes(c.genre)))
}
const tag = (want: string, has: boolean) => !want || (want === 'only') === has

export function matches(f: IndexFilm, c: Cond): boolean {
  if (!basic(f, c)) return false
  if (!needsTmdb(c)) return true
  const g = f.genres
  if (!g || (c.ip && !f.ip)) return false
  return (!c.g.length || (c.any ? c.g.some(k => g.includes(k)) : c.g.every(k => g.includes(k))))
    && !c.x.some(k => g.includes(k)) && tag(c.hero, f.hero) && tag(c.series, !!f.series) && tag(c.ip, !!f.ip?.length)
}
/** 其他條件都符合、只是沒查過類型所以沒列入的片數 */
export const unknownCount = (films: IndexFilm[], c: Cond) => (needsTmdb(c) ? films.filter(f => (!f.genres || (c.ip && !f.ip)) && basic(f, c) && (!f.genres || matches({ ...f, ip: [] }, { ...c, ip: '' }))).length : 0)

/** 條件寫成一句話：畫面、可引用的句子、下載檔共用 */
export function describe(c: Cond): string {
  const p: string[] = []
  if (c.from || c.to) p.push(c.from === c.to ? `${c.from} 年上映` : !c.to ? `${c.from} 年起上映` : !c.from ? `${c.to} 年以前上映` : `${c.from}–${c.to} 年上映`)
  if (c.group) p.push(boxLabel(c.group))
  if (c.issuer) p.push(`${c.issuer}發行`)
  if (c.genre) p.push(c.main ? `主類型是${c.genre}` : `${c.genre}（大類）`)
  if (c.g.length) p.push(c.g.join(c.any ? '或' : '＋'))
  if (c.x.length) p.push(`不含${c.x.join('、')}`)
  if (c.hero) p.push(c.hero === 'only' ? '超級英雄片' : '不含超級英雄片')
  if (c.series) p.push(c.series === 'only' ? '系列作' : '不含系列作')
  if (c.ip) p.push(c.ip === 'only' ? 'IP 作' : '不含 IP 作')
  if (c.min) p.push(`累計 ${money(c.min)}以上`)
  return p.join('、') || '不限條件'
}

/** 片名旁的標籤：系列作、IP 作（附改編來源） */
export const filmTags = (f: IndexFilm) => [f.series ? '系列作' : '', f.ip?.length ? `IP・${f.ip.join('、')}` : ''].filter(Boolean)

export function searchFilms(films: IndexFilm[], q: string): IndexFilm[] {
  const k = q.trim().toLowerCase()
  return k ? films.filter(f => [f.name, ...f.alias].some(n => n.toLowerCase().includes(k))) : films
}

/** 發行商選單：發行 3 部以上的，累計票房高的在前 */
export function issuerList(films: IndexFilm[]): string[] {
  const m = new Map<string, [number, number]>()
  films.forEach(f => { if (f.issuer) { const v = m.get(f.issuer) ?? [0, 0]; m.set(f.issuer, [v[0] + 1, v[1] + f.total]) } })
  return [...m].filter(([, v]) => v[0] >= 3).sort((a, b) => b[1][1] - a[1][1]).map(([k]) => k)
}

/** 選主角片後先給一組起始條件：前兩個類型都要有、近四年上映、票房門檻照主角片；太少部就只留第一個類型 */
export function suggest(f: IndexFilm, films: IndexFilm[]): Record<string, string> {
  const y = Number(f.release.slice(0, 4))
  const own = f.genres ?? []
  const animated = own.includes('動畫')
  const pick = (animated ? ['動畫', ...own.filter(g => g !== '動畫')] : own).slice(0, 2)
  const q = (g: string[]) => ({ id: f.id, g: g.join(','), x: own.length && !animated ? '動畫' : '', from: String(y - 3), to: String(y), min: String(f.total >= 1e7 ? 1e7 : 1e6) })
  const n = films.filter(x => matches(x, readCond(new URLSearchParams(q(pick))))).length
  return q(n < 8 ? pick.slice(0, 1) : pick)
}

/** 官網分兩筆登記、累計已相加的片要講清楚：單片頁與走勢只有主要那筆 */
export const splitNote = (films: IndexFilm[]) => {
  const v = films.filter(f => f.split)
  return v.length ? `${v.map(f => `《${f.name}》`).join('')}官網分兩筆登記，這裡的累計已相加；每週走勢只有主要那筆。` : ''
}

export const median = (v: number[]) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
