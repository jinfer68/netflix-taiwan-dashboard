// 任一週的院線排行：最近 12 週用 boxoffice_weekly.json 現成的 weeks；更早的週由 boxoffice_films.json 的逐週資料拼回同一個格式。
// 單片檔只收累計破百萬的片，拼不出來的名次留缺（呼叫端照名次 1–10 檢查），不補、不猜。
import type { BoxEntry, BoxFilms, BoxFilmWeek, BoxNew, BoxOffice, BoxWeek } from './types'

export const addWeeks = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 7 * 864e5).toISOString().slice(0, 10)
export const weekEnd = (ws: string) => new Date(Date.parse(`${ws}T00:00:00Z`) + 6 * 864e5).toISOString().slice(0, 10)

export function buildWeek(ws: string, box: BoxOffice, films: BoxFilms): BoxWeek | null {
  const s = box.series, i = s.week.indexOf(ws)
  if (i < 0) return null
  const at = (d: string) => { const k = s.week.indexOf(d); return k < 0 ? null : s.total[k] }
  const prev = addWeeks(ws, -1)
  const top: BoxEntry[] = [], news: BoxNew[] = []
  for (const [id, f] of Object.entries(films.films)) {
    let row: BoxFilmWeek | undefined, before: BoxFilmWeek | undefined
    for (const w of f.weeks) { if (w[0] === ws) row = w; else if (w[0] === prev) before = w }
    if (!row) continue
    const [, amount, tickets, theaters, week_no, cum_amount, rank, derived] = row
    const isNew = !before && week_no != null && week_no <= 2
    if (isNew) news.push({ id, name: f.name, country: f.country, group: f.group, release: f.release, amount, theaters, week_no })
    if (rank != null && rank <= 10) top.push({
      rank, id, name: f.name, country: f.country, group: f.group, release: f.release, amount, tickets, cum_amount, theaters, week_no,
      derived: !!derived, new: isNew, prev_amount: before?.[1] ?? null, prev_theaters: before?.[3] ?? null,
    })
  }
  return {
    week_start: ws, week_end: weekEnd(ws), total: s.total[i], tickets: 0, ticketed: 0, complete: true,
    prev_total: at(prev), ly_total: at(addWeeks(ws, -52)), films: s.films[i],
    new: news.sort((a, b) => b.amount - a.amount), top: top.sort((a, b) => a.rank - b.rank),
  }
}

/** 比上週的變化，跟「同樣上映第幾週」的片的中位數比；第 1、2 週、上週沒資料或太小、補回的上映當週、重映都不判 */
export const MARGIN = 0.15
export function versusTypical(e: BoxEntry, bench: BoxOffice['bench']) {
  if (e.rerun || !e.week_no || e.week_no < 3 || e.week_no > 52 || !e.prev_amount || e.prev_amount < bench.min_prev || e.derived) return null
  const med = bench.median[String(Math.min(e.week_no, bench.max_week))]
  if (med == null) return null
  const diff = e.amount / e.prev_amount - 1 - med
  return { med, tag: diff >= MARGIN ? 'good' : diff <= -MARGIN ? 'bad' : 'flat' } as const
}
