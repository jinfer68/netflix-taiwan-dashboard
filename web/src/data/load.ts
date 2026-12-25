// 資料載入：每個檔案只抓一次並快取；頁面用 useData('titles') 之類的 hook 取得
import { useEffect, useState } from 'react'
import type { BoxFilms, BoxIndex, BoxOffice, Daily, GlobalWeek, Lifecycle, Meta, Overseas, Records, Strength, Theatrical, Title, Today, Trends, WeeklyWeek } from './types'

interface Files {
  today: Today
  meta: Meta
  titles: Title[]
  daily: Daily
  weekly: WeeklyWeek[]
  global: GlobalWeek[]
  trends: Trends
  boxoffice_weekly: BoxOffice
  boxoffice_films: BoxFilms
  boxoffice_index: BoxIndex
  theatrical: Theatrical
  records: Records
  lifecycle: Lifecycle
  overseas: Overseas
  strength: Strength
}
export type FileName = keyof Files

const cache = new Map<FileName, Promise<unknown>>()

export function load<K extends FileName>(name: K): Promise<Files[K]> {
  if (!cache.has(name)) {
    const p = fetch(`./data/${name}.json`).then(r => {
      if (!r.ok) throw new Error(`${name}.json 載入失敗（${r.status}）`)
      return r.json()
    })
    p.catch(() => cache.delete(name))           // 失敗時下次重試
    cache.set(name, p)
  }
  return cache.get(name) as Promise<Files[K]>
}

export type Loaded<T> = { data: T; error: null } | { data: null; error: string | null }

/** 同時載入多個檔案；全部到齊才回傳 data */
export function useData<K extends FileName>(...names: K[]): Loaded<{ [P in K]: Files[P] }> {
  const key = names.join(',')
  const [state, setState] = useState<Loaded<{ [P in K]: Files[P] }>>({ data: null, error: null })
  useEffect(() => {
    let alive = true
    setState({ data: null, error: null })
    Promise.all(names.map(n => load(n)))
      .then(values => {
        if (!alive) return
        const data = Object.fromEntries(names.map((n, i) => [n, values[i]])) as unknown as { [P in K]: Files[P] }
        setState({ data, error: null })
      })
      .catch((e: Error) => alive && setState({ data: null, error: e.message }))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}
