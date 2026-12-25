// 院線片篩選列：類型可複選（要有／不要）、超級英雄、系列作、產地、上映年、累計票房。條件都寫在網址
import { useState } from 'react'
import { boxLabel, describe, needsTmdb, readCond, type Cond } from '../data/boxFilter'
import { useQueryParam, useRoute } from '../router'
import { Select } from './ui'

const MINS = [['', '不限'], ['1000000', '100 萬以上'], ['5000000', '500 萬以上'], ['10000000', '1,000 萬以上'], ['30000000', '3,000 萬以上'], ['100000000', '1 億以上'], ['300000000', '3 億以上']]
const TAG = [{ value: '', label: '不限' }, { value: 'only', label: '只看這種' }, { value: 'no', label: '不要' }]

export function useCond(): Cond { return readCond(useRoute().query) }

export function BoxFilter({ genres, groups, years, issuers }: { genres: string[]; groups: string[]; years: string[]; issuers: string[] }) {
  const c = useCond()
  const [open, setOpen] = useState(false)      // 預設只露出類型，其他條件收起來（2026-12-25 使用者：好複雜）
  const [, setG] = useQueryParam('g', '')
  const [, setX] = useQueryParam('x', '')
  const [, setM] = useQueryParam('m', '')
  const [hero, setHero] = useQueryParam('hero', '')
  const [series, setSeries] = useQueryParam('series', '')
  const [issuer, setIssuer] = useQueryParam('issuer', '')
  const [ip, setIp] = useQueryParam('ip', '')
  const [group, setGroup] = useQueryParam('group', '')
  const [from, setFrom] = useQueryParam('from', '')
  const [to, setTo] = useQueryParam('to', '')
  const [min, setMin] = useQueryParam('min', '')
  const [, setGenre] = useQueryParam('genre', '')
  const [, setMain] = useQueryParam('main', '')
  // 同一個類型不會同時「要」又「不要」：選了一邊就從另一邊拿掉
  const flip = (k: string, on: string[], set: (v: string) => void, other: string[], setOther: (v: string) => void) => {
    set((on.includes(k) ? on.filter(v => v !== k) : [...on, k]).join(','))
    if (other.includes(k)) setOther(other.filter(v => v !== k).join(','))
  }
  const yearOpts = [{ value: '', label: '不限' }, ...years.map(y => ({ value: y, label: y }))]
  return (
    <section className="box-filter" aria-label="篩選條件">
      {c.genre && <div className="chips"><span className="lab">大類</span>
        <button className="on" onClick={() => { setGenre(''); setMain('') }}>{c.main ? '主類型：' : ''}{c.genre} ✕</button></div>}
      <div className="chips" role="group" aria-label="要有的類型">
        <span className="lab">類型（可複選）</span>
        {genres.map(k => <button key={k} className={c.g.includes(k) ? 'on' : ''} aria-pressed={c.g.includes(k)} onClick={() => flip(k, c.g, setG, c.x, setX)}>{k}</button>)}
        {c.g.length > 1 && <span className="mode" role="group" aria-label="符合方式">
          <button className={c.any ? '' : 'picked'} aria-pressed={!c.any} onClick={() => setM('')}>全部符合</button>
          <button className={c.any ? 'picked' : ''} aria-pressed={c.any} onClick={() => setM('any')}>符合任一個</button></span>}
      </div>
      <div className="chips" role="group" aria-label="系列作與 IP 作">
        <span className="lab">作品標籤</span>
        {([['系列作', 'only', series, setSeries], ['非系列', 'no', series, setSeries], ['IP 作', 'only', ip, setIp], ['非 IP', 'no', ip, setIp]] as const).map(([l, v, now, set]) =>
          <button key={l} className={now === v ? 'on' : ''} aria-pressed={now === v} onClick={() => set(now === v ? '' : v)}>{l}</button>)}
        <select className="issuer" aria-label="發行商" value={issuer} onChange={e => setIssuer(e.target.value)}>
          <option value="">發行商：全部</option>{(issuer && !issuers.includes(issuer) ? [issuer, ...issuers] : issuers).map(i => <option key={i}>{i}</option>)}
        </select>
      </div>
      <button className="fold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '收起' : '更多條件（年份、票房、不要的類型…）'}</button>
      {open && <>
      <div className="chips" role="group" aria-label="不要的類型">
        <span className="lab">不要的類型</span>
        {genres.map(k => <button key={k} className={c.x.includes(k) ? 'off' : ''} aria-pressed={c.x.includes(k)} onClick={() => flip(k, c.x, setX, c.g, setG)}>{k}</button>)}
      </div>
      <div className="controls">
        <Select label="超級英雄片" value={hero} onChange={setHero} options={TAG} />
        <Select label="產地" value={group} onChange={setGroup} options={[{ value: '', label: '全部' }, ...groups.map(g => ({ value: g, label: boxLabel(g) }))]} />
        <Select label="上映年 從" value={from} onChange={setFrom} options={yearOpts} />
        <Select label="到" value={to} onChange={setTo} options={yearOpts} />
        <Select label="累計票房" value={min} onChange={setMin} options={MINS.map(([value, label]) => ({ value, label }))} />
      </div>
      </>}
    </section>
  )
}

export function CondNote({ c, unknown }: { c: Cond; unknown: number }) {
  return <>{describe(c)}{needsTmdb(c) && unknown > 0 && <span className="muted">（另有 {unknown.toLocaleString()} 部沒有類型資料，沒列入）</span>}</>
}
