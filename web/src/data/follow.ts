// 追蹤的片：只存在這台裝置的瀏覽器（localStorage），不送到任何地方。存不進去（無痕、封鎖）時這次開著的期間仍有效。
import { useSyncExternalStore } from 'react'

const KEY = 'box.follow.v1'
const MAX = 20
const subs = new Set<() => void>()
function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, MAX) : []
  } catch { return [] }
}
let list = read()
const emit = () => subs.forEach(f => f())
window.addEventListener('storage', e => { if (e.key === KEY) { list = read(); emit() } })   // 別的分頁改了也跟著變

export function toggleFollow(id: string) {
  list = list.includes(id) ? list.filter(x => x !== id) : [...list, id].slice(-MAX)
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* 存不進去就只在這次有效 */ }
  emit()
}
export const useFollow = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => list)
