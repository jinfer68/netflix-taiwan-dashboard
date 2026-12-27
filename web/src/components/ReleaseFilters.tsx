// 原創／獨家／上架方式三個選單（網址 ?orig= ?excl= ?rel=），比較頁共用
import type { Cat } from '../data/types'
import { RELEASE_OPTIONS } from '../data/filters'
import type { ReleaseFilter } from '../data/filters'
import { useQueryParam } from '../router'
import { Select } from './ui'

/** 上架方式影集、電影選項不同；切換類別後不適用的值當成「全部」。wrap：換條件時要順便做的事（例如回到第 1 頁） */
export function useReleaseFilter(cat: Cat, wrap: (set: (v: string) => void) => (v: string) => void = f => f): [ReleaseFilter, JSX.Element] {
  const [orig, setOrig] = useQueryParam('orig', '')
  const [excl, setExcl] = useQueryParam('excl', '')
  const [relRaw, setRel] = useQueryParam('rel', '')
  const rel = RELEASE_OPTIONS[cat].some(o => o.value === relRaw) ? relRaw : ''
  const controls = (<>
    <Select label="原創" value={orig} onChange={wrap(setOrig)} options={[{ value: '', label: '全部' }, { value: '原創', label: 'Netflix 原創' }, { value: '授權', label: '授權' }]} />
    <Select label="獨家" value={excl} onChange={wrap(setExcl)} options={[{ value: '', label: '全部' }, { value: '獨家', label: '台灣只在 Netflix' }, { value: '非獨家', label: '其他平台也有' }]} />
    <Select label="上架方式" value={rel} onChange={wrap(setRel)} options={[{ value: '', label: '全部' }, ...RELEASE_OPTIONS[cat]]} />
  </>)
  return [{ orig, excl, rel }, controls]
}
