// 院線票房・比較片單（2026-12-25 使用者：要能證明一部片賣得好不好）。選主角片 → 給起始條件 → 複選類型、手動增刪 → 名次、倍數、走勢、可引用的句子、下載檔
// 名次一律跟片數、條件一起顯示：條件越細名次越好看，只寫名次會誤導
// 資料：boxoffice_index.json（累計、類型）；走勢分頁籤才載 boxoffice_films.json（逐週）
import { useEffect, useMemo, useState } from 'react'
import { useData } from '../data/load'
import { groupColor } from '../data/design'
import { Limit, PageHead, Status, Tabs } from '../components/ui'
import { DownloadCsv, LineChart, linesToRows, type Line } from '../components/charts'
import { BoxFilter, CondNote, useCond } from '../components/BoxFilter'
import { SearchInput } from '../components/Search'
import { boxLabel, decode, describe, filmTags, issuerList, matches, median, searchFilms, splitNote, suggest, unknownCount, type IndexFilm } from '../data/boxFilter'
import { href, useQueryParam } from '../router'
import { fmtMoney as money } from '../data/select'
import './box.css'

const times = (r: number) => (r >= 0.1 ? `${r.toFixed(1)} 倍` : `${r.toFixed(2)} 倍`)
const ipText = (f: IndexFilm) => (f.ip ? f.ip.join('/') || '無改編標記' : '缺')
const ids = (v: string) => v.split(',').filter(Boolean)
const go = (q: Record<string, string>) => { window.location.hash = href('/boxoffice/compare', q).slice(1) }

/** 打片名選一部 */
function Picker({ films, onPick, placeholder }: { films: IndexFilm[]; onPick: (f: IndexFilm) => void; placeholder: string }) {
  const [q, setQ] = useState('')
  const hits = useMemo(() => (q.trim() ? searchFilms(films, q).slice(0, 12) : []), [films, q])
  const pick = (f: IndexFilm) => { onPick(f); setQ('') }
  return (
    <div className="picker">
      <SearchInput className="finder-search" value={q} onChange={setQ} placeholder={placeholder} aria-label={placeholder}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && hits[0]) pick(hits[0]) }} />
      {q.trim() && <ul>
        {!hits.length && <li className="muted">找不到「{q.trim()}」</li>}
        {hits.map(f => <li key={f.id}><button onClick={() => pick(f)}>{f.name} <span className="muted small">{f.release.slice(0, 4)}・{boxLabel(f.group)}・{money(f.total)}</span></button></li>)}
      </ul>}
    </div>
  )
}

export default function BoxCompare() {
  const { data, error } = useData('boxoffice_index', 'boxoffice_weekly')
  const [id] = useQueryParam('id', '')
  const [from] = useQueryParam('pick', '')
  const films = data ? decode(data.boxoffice_index) : null
  const wanted = films && from ? films.find(f => f.id === from) : undefined
  useEffect(() => { if (wanted && films) window.location.replace(href('/boxoffice/compare', suggest(wanted, films))) }, [wanted, films])
  if (!data || !films || wanted) return <Status error={error} />
  const hero = films.find(f => f.id === id)
  if (!hero) return (
    <>
      <PageHead title="比較片單" note="選一部主角片，看它在同類片裡賣得算不算好。" />
      {(id || from) && <p className="muted">找不到這部片，請重新選。</p>}
      <Picker films={films} onPick={f => go(suggest(f, films))} placeholder="輸入主角片，例如：極限返航" />
      <p className="muted small">或從最近上映、票房較高的片開始：</p>
      <div className="chips">{films.filter(f => f.running && f.total >= 1e7 && Date.parse(data.boxoffice_index.through) - Date.parse(f.release) < 90 * 864e5).slice(0, 8).map(f => <button key={f.id} onClick={() => go(suggest(f, films))}>{f.name}</button>)}</div>
    </>
  )
  return <Compare key={hero.id} hero={hero} films={films} through={data.boxoffice_index.through} genres={data.boxoffice_index.genres} groups={data.boxoffice_weekly.groups} />
}

function Compare({ hero, films, through, genres, groups }: { hero: IndexFilm; films: IndexFilm[]; through: string; genres: string[]; groups: string[] }) {
  const c = useCond()
  const [addRaw, setAdd] = useQueryParam('add', '')
  const [dropRaw, setDrop] = useQueryParam('drop', '')
  const [copied, setCopied] = useState(false)
  const key = JSON.stringify(c)
  const years = useMemo(() => [...new Set(films.map(f => f.release.slice(0, 4)))].filter(y => y >= '2016').sort().reverse(), [films])
  const issuers = useMemo(() => issuerList(films), [films])
  const view = useMemo(() => {
    const add = new Set(ids(addRaw)), drop = new Set(ids(dropRaw))
    const list = films.filter(f => f.id === hero.id || add.has(f.id) || (matches(f, c) && !drop.has(f.id)))
    const others = list.filter(f => f.id !== hero.id)
    const mid = median(others.map(f => f.total))
    return { add, list, others, mid, ratio: mid ? hero.total / mid : null,
      rank: 1 + others.filter(f => f.total > hero.total).length,
      added: list.filter(f => add.has(f.id) && f.id !== hero.id), dropped: films.filter(f => drop.has(f.id) && matches(f, c)),
      outside: !matches(hero, c) }
  }, [films, hero, key, addRaw, dropRaw])
  const { add, list, others, mid, ratio, rank, added, dropped, outside } = view
  const shown = [...list].sort((a, b) => b.total - a.total)
  const max = Math.max(...list.map(f => f.total))
  const remove = (f: IndexFilm) => (add.has(f.id) && !matches(f, c) ? setAdd(ids(addRaw).filter(x => x !== f.id).join(','))
    : (setAdd(ids(addRaw).filter(x => x !== f.id).join(',')), setDrop([...new Set([...ids(dropRaw), f.id])].join(','))))
  const include = (f: IndexFilm) => {
    setDrop(ids(dropRaw).filter(x => x !== f.id).join(','))
    if (f.id !== hero.id && !matches(f, c)) setAdd([...new Set([...ids(addRaw), f.id])].join(','))
  }
  const hand = [added.length ? `手動加入 ${added.length} 部` : '', dropped.length ? `手動移除 ${dropped.length} 部` : ''].filter(Boolean).join('、')
  const quote = `《${hero.name}》全國累計票房 ${money(hero.total)}元，在 ${list.length} 部比較片中排第 ${rank}${ratio ? `，是其他片中位數的 ${times(ratio)}` : ''}。`
    + `（比較範圍：${describe(c)}${hand ? `，${hand}` : ''}；資料到 ${through}${hero.running ? '，仍在上映' : ''}；來源：全國電影票房統計資訊網，類型依 TMDB）`
  const copy = () => { navigator.clipboard.writeText(quote).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500) }) }
  const how = (f: IndexFilm) => (f.id === hero.id ? '主角片' : add.has(f.id) && !matches(f, c) ? '手動加入' : '符合條件')
  const condText = `${describe(c)}${added.length ? `；手動加入：${added.map(f => f.name).join('、')}` : ''}${dropped.length ? `；手動移除：${dropped.map(f => f.name).join('、')}` : ''}`
  const csv = shown.map(f => [f.name, f.release.slice(0, 4), Number(f.release.slice(5, 7)), f.release, f.total, 1 + list.filter(x => x.total > f.total).length,
    f.genres?.join('/'), boxLabel(f.group), f.country, f.series, ipText(f), f.issuer ?? '缺', f.hero ? '是' : '否', f.multiple, f.peak, f.running ? '是' : '否', how(f), condText, through])
  return (
    <>
      <PageHead title={`《${hero.name}》跟同類片比`} note={<>
        <span className="group-tag" style={{ background: groupColor(hero.group) }}>{boxLabel(hero.group)}</span> {hero.release} 上映{hero.genres && `・${hero.genres.join('、')}`}
        {hero.detail && <>　<a href={href('/boxoffice/film', { id: hero.id })}>看單片走勢</a></>}　<a href={href('/boxoffice/compare')}>換主角片</a></>} />
      <BoxFilter genres={genres} groups={groups} years={years} issuers={issuers} />
      <p className="small muted">比較範圍：<CondNote c={c} unknown={unknownCount(films, c)} />{outside && '。主角片本身不符合這組條件，仍放進來比'}</p>

      <div className="kpis">
        <div><span>累計票房</span><b>NT$ {money(hero.total)}</b><small className="muted">{hero.running ? '還在上映，數字會再長' : '已下檔'}</small></div>
        <div><span>票房名次</span><b>第 {rank} 名</b><small className="muted">共 {list.length} 部{list.length < 6 ? '，片數太少，參考就好' : ''}</small></div>
        <div><span>跟其他片的中位數比</span><b>{ratio ? times(ratio) : '—'}</b><small className="muted">{mid ? `中位數 ${money(mid)}` : '沒有其他片'}</small></div>
      </div>

      <Tabs tabs={[
        { key: 'rank', label: '排名', content: <>
          <div className="result-bar">
            <Picker films={films.filter(f => !list.includes(f))} onPick={include} placeholder="加一部片進來比，輸入片名" />
            <span className="controls">
              {others.length > 0 && <button onClick={copy}>{copied ? '已複製' : '複製結論文字'}</button>}
              <DownloadCsv name={`比較片單-${hero.name}`} header={['片名', '年份', '月份', '上映日', '票房成績', '票房名次', '類型', '產地', '國別', '系列', 'IP 來源', '發行商', '超級英雄', '長尾倍數', '最高週票房', '還在上映', '收錄方式', '比較範圍', '資料截止']} rows={csv} />
            </span>
          </div>
          {dropped.length > 0 && <div className="chips"><span className="muted small">已移除，點一下放回：</span>{dropped.map(f => <button key={f.id} onClick={() => include(f)}>{f.name} ↩</button>)}</div>}
          <Limit n={15} items={shown}>{rows => <div className="scroll-x"><table className="box market-table compare-table">
            <thead><tr><th>名次</th><th>片名</th><th>累計票房</th><th>標籤</th><th>發行商</th><th>上映</th><th>移除</th></tr></thead>
            <tbody>{rows.map(f => (
              <tr key={f.id} className={f.id === hero.id ? 'hero-row' : ''}>
                <td>{1 + list.filter(x => x.total > f.total).length}</td>
                <td className="name">{f.detail ? <a href={href('/boxoffice/film', { id: f.id })}>{f.name}</a> : f.name}
                  {how(f) === '手動加入' && <span className="flag">手動加入</span>}{f.running && <span className="flag">還在上映</span>}</td>
                <td className="bar-cell"><i style={{ width: `${(f.total / max) * 100}%` }} /><span>{money(f.total)}</span></td>
                <td>{filmTags(f).map(t => <span key={t} className="flag">{t}</span>)}</td>
                <td>{f.issuer ?? <span className="muted">缺</span>}</td>
                <td>{f.release}</td>
                <td>{f.id !== hero.id && <button className="drop" onClick={() => remove(f)} aria-label={`移除 ${f.name}`}>移除</button>}</td>
              </tr>))}</tbody>
          </table></div>}</Limit>
        </> },
        { key: 'issuer', label: '各發行商', content: <Issuers hero={hero} list={list} /> },
        { key: 'trend', label: '上映後走勢', content: <Trend hero={hero} list={list} /> },
      ]} />
      <details className="small muted"><summary>資料說明</summary><p>還在上映的片，票房會再變。「系列作」＝續集、前傳、衍生、重啟或共用宇宙，第一集不算；「IP 作」＝改編自小說、漫畫、遊戲等既有作品，真人真事不算；標籤是 TMDB 網友標記的，可能有漏，可以手動增刪。{splitNote(list)}</p></details>
      <p className="source small">資料來源：全國電影票房統計資訊網；類型、系列、關鍵字來自 TMDB。資料到 {through}。</p>
    </>
  )
}

/** 片單依發行商彙總 */
function Issuers({ hero, list }: { hero: IndexFilm; list: IndexFilm[] }) {
  const by = new Map<string, IndexFilm[]>()
  list.forEach(f => { const k = f.issuer ?? '缺'; by.set(k, [...(by.get(k) ?? []), f]) })
  const rows = [...by].map(([name, fs]) => ({ name, n: fs.length, sum: fs.reduce((a, f) => a + f.total, 0), top: fs.reduce((a, f) => (f.total > a.total ? f : a)) }))
    .sort((a, b) => b.sum - a.sum)
  const max = rows[0]?.sum || 1
  return (
    <>
      <div className="chart-head"><h2>這份片單裡，各發行商賣多少</h2><DownloadCsv name={`各發行商-${hero.name}`} header={['發行商', '片數', '票房合計', '平均每部', '最高的一部', '最高票房']}
        rows={rows.map(r => [r.name, r.n, r.sum, Math.round(r.sum / r.n), r.top.name, r.top.total])} /></div>
      <Limit n={15} items={rows}>{v => <div className="scroll-x"><table className="box market-table compare-table">
        <thead><tr><th>發行商</th><th>票房合計</th><th className="num">片數</th><th className="num">平均每部</th><th>最高的一部</th></tr></thead>
        <tbody>{v.map(r => <tr key={r.name} className={r.name === (hero.issuer ?? '缺') ? 'hero-row' : ''}>
          <td className="name">{r.name}</td><td className="bar-cell"><i style={{ width: `${(r.sum / max) * 100}%` }} /><span>{money(r.sum)}</span></td>
          <td className="num">{r.n}</td><td className="num">{money(r.sum / r.n)}</td><td>{r.top.name}</td></tr>)}</tbody>
      </table></div>}</Limit>
      <p className="muted small">發行商＝官方登記的發行公司，合併了同一家的不同寫法；迪士尼包含較早的「博偉」。只算這份片單，不是該公司的全部票房。剛上映的片要等官方下週更新才有發行商，先標「缺」。</p>
    </>
  )
}

/** 上映第 N 週的累計票房：主角片、其他片中位數，加上自選幾部 */
function Trend({ hero, list }: { hero: IndexFilm; list: IndexFilm[] }) {
  const { data, error } = useData('boxoffice_films')
  const others = list.filter(f => f.id !== hero.id).sort((a, b) => b.total - a.total)
  const [picked, setPicked] = useState<string[] | null>(null)
  const chosen = (picked ?? others.slice(0, 3).map(f => f.id)).filter(x => others.some(f => f.id === x))
  if (!data) return <Status error={error} />
  const { films, through, missing_weeks } = data.boxoffice_films
  const N = 12
  const curve = ({ id, release }: IndexFilm): (number | null)[] => {
    const f = films[id]
    if (!f || !f.full_run) return Array(N).fill(null)
    const by = new Map<number, number>()
    // 上映週從官網登記的上映日起算（特映的累計併進第 1 週）；還沒到的週不畫，下檔後累計不變
    const rel = Date.parse(`${release}T00:00:00Z`)
    const monday = rel - ((new Date(rel).getUTCDay() + 6) % 7) * 864e5
    const nth = (ws: string) => Math.round((Date.parse(`${ws}T00:00:00Z`) - monday) / (7 * 864e5)) + 1
    f.weeks.forEach(w => { const k = nth(w[0]); by.set(k, Math.max(by.get(k) ?? 0, w[5])) })
    const now = nth(through.week_start)
    const hole = new Set([...missing_weeks, ...f.gaps].map(nth))   // 官方缺週、漏列這部片的週：斷線，不沿用上週累計
    let cum: number | null = null
    return Array.from({ length: N }, (_, i) => { cum = by.get(i + 1) ?? cum; return i + 1 <= now && (by.has(i + 1) || !hole.has(i + 1)) ? cum : null })
  }
  const all = others.map(curve)
  const mid = Array.from({ length: N }, (_, i) => { const v = all.flatMap(r => (r[i] == null ? [] : [r[i]!])); return v.length >= 5 ? median(v)! / 1e8 : null })
  const yi = (r: (number | null)[]) => r.map(v => (v == null ? null : v / 1e8))
  const lines: Line[] = [
    { key: hero.id, label: hero.name, values: yi(curve(hero)), color: 'var(--accent)' },
    { key: 'mid', label: '其他片中位數', values: mid, color: 'var(--ink2)' },
    ...others.filter(f => chosen.includes(f.id)).map(f => ({ key: f.id, label: f.name, values: yi(curve(f)) })),
  ].filter(l => l.values.some(v => v != null))
  const top = Math.max(0.01, ...lines.flatMap(l => l.values.map(v => v ?? 0)))
  const unit = 10 ** Math.floor(Math.log10(top)) / 2
  const yMax = Math.ceil(top / unit) * unit
  const fmt = (v: number) => String(Number(v.toFixed(3)))
  const x = Array.from({ length: N }, (_, i) => `第 ${i + 1} 週`)
  const flip = (id: string) => setPicked(chosen.includes(id) ? chosen.filter(v => v !== id) : [...chosen, id].slice(-6))
  return (
    <>
      <div className="chart-head"><h2>上映第 N 週的累計票房（億）</h2><DownloadCsv name={`上映後走勢-${hero.name}`} header={['上映週', ...lines.map(l => l.label)]} rows={linesToRows(x, lines)} /></div>
      <LineChart label="上映第 N 週的累計票房" x={x} min={0} max={yMax} ticks={[0, yMax / 2, yMax]} fmt={fmt} lines={lines} height={280} />
      <div className="chips"><span className="muted small">選幾部疊上去（最多 6 部）</span>
        {others.filter(f => films[f.id]?.full_run).slice(0, 20).map(f => <button key={f.id} className={chosen.includes(f.id) ? 'on' : ''} aria-pressed={chosen.includes(f.id)} onClick={() => flip(f.id)}>{f.name}</button>)}</div>
      <p className="muted small">第 1 週＝上映日所在的那一週，常不滿 7 天，所以前兩週的高低受上映日是星期幾影響。中位數要至少 5 部片有資料才畫；還沒上映到那一週的片不算。官方缺週沿用前一週的累計。</p>
    </>
  )
}
