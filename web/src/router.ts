// 極簡路由：網址 # 之後是「路徑?查詢參數」，例如 #/titles?type=film&genre=懸疑
// 篩選條件都放在查詢參數裡，網址就是畫面狀態，可以直接分享。
import { useCallback, useEffect, useState } from 'react'

export interface Route {
  path: string
  query: URLSearchParams
}

function parse(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [path, qs = ''] = raw.split('?')
  return { path: path || '/', query: new URLSearchParams(qs) }
}

export function href(path: string, query?: Record<string, string | null | undefined>): string {
  const q = new URLSearchParams()
  Object.entries(query ?? {}).forEach(([k, v]) => { if (v) q.set(k, v) })
  const s = q.toString()
  return `#${path}${s ? `?${s}` : ''}`
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => setRoute(parse())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

/** 讀寫目前網址的一個查詢參數；預設值不寫進網址，保持網址乾淨 */
export function useQueryParam(key: string, fallback: string): [string, (v: string) => void] {
  const route = useRoute()
  const value = route.query.get(key) ?? fallback
  const set = useCallback((v: string) => {
    const cur = parse()
    if (v === fallback || v === '') cur.query.delete(key)
    else cur.query.set(key, v)
    const s = cur.query.toString()
    window.location.hash = `${cur.path}${s ? `?${s}` : ''}`
  }, [key, fallback])
  return [value, set]
}
