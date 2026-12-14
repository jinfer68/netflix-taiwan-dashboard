// 關於資料：來源、範圍、缺漏、積分規則
import { useData } from '../data/load'
import { CAT_LABEL } from '../data/select'
import { CATS } from '../data/types'
import { PageHead, Status, Tabs } from '../components/ui'

export default function About() {
  const { data, error } = useData('meta')
  if (!data) return <Status error={error} />
  const m = data.meta
  const byYear = new Map<string, number>()
  m.missing.forEach(d => byYear.set(d.slice(0, 4), (byYear.get(d.slice(0, 4)) ?? 0) + 1))
  return (
    <>
      <PageHead title="關於資料" note={`資料更新於 ${m.generated_at.replace('T', ' ')}`} />
      <Tabs tabs={[
        { key: 'scope', label: '範圍與缺資料', content: <>
      <h2>範圍</h2>
      <ul>
        <li>每日 Top 10：{m.first} 至 {m.through}</li>
        <li>官方週榜：至 {m.weekly_through}（每週二公布前一週）</li>
        {CATS.map(c => <li key={c}>{CAT_LABEL[c]} {m.counts[c]} 部，其中 {m.coverage[c]} 部有 TMDB 細類型</li>)}
      </ul>
      <h2>缺資料的日子</h2>
      <p>共 {m.missing.length} 天整天沒有資料、{m.partial.length} 天不完整。各年缺漏：{[...byYear.entries()].map(([y, n]) => `${y} 年 ${n} 天`).join('、')}。
        連續在榜天數在缺資料日中斷；跨年比較請看比例。</p>
        </> },
        { key: 'calc', label: '計算方式', content: <>
      <ul>
        <li>每天第 1 名 10 分、第 10 名 1 分（11 − 名次），累計即為積分。</li>
        <li>只有名次，沒有觀看數；全球觀看數只有官方全球週榜才有，台灣沒有。</li>
        <li>Netflix 原創：電影依台灣 Netflix 作品頁的 N 標記；節目依 TMDB 播出平台是否只有 Netflix。</li>
        <li>「台灣還能在哪看」是現在的上架狀況（JustWatch），不是上榜當時。</li>
      </ul>
        </> },
        { key: 'metrics', label: '指標怎麼算', content: <>
      <dl className="facts-grid">
        <div><dt>產地類型</dt><dd>節目先看實境、動畫，再看產地；電影只看產地（港澳併入華語）。顏色固定，篩選後不換色。</dd></div>
        <div><dt>連續在榜、霸榜</dt><dd>日曆上相鄰的日子都在榜才算連續；缺資料的日子會中斷連續，不當成在榜。</dd></div>
        <div><dt>檔期與回榜</dt><dd>相鄰兩次上榜相隔 30 天以上切成新的一段檔期；第二段以後算回榜。</dd></div>
        <div><dt>第幾天登頂</dt><dd>第一次上榜那天算第 1 天，到第一次拿第 1 名是第幾天。只比 2021-04-15 之後第一次上榜的作品。</dd></div>
        <div><dt>同類百分位</dt><dd>同為節目或電影、同產地類型、上過日榜的作品中，累計積分贏過幾 %；少於 5 部的組不算。</dd></div>
        <div><dt>成績接近</dt><dd>累計積分與在榜天數（取對數）距離最近、不同系列的 3 部作品。</dd></div>
        <div><dt>生命週期</dt><dd>同產地類型作品首次上榜後第 1–45 天的名次中位數與前後 25%；不在榜記為榜外，缺資料日不算，樣本少於 10 部不畫。</dd></div>
        <div><dt>哪類撐得久（名額效率）</dt><dd>（該組名額 ÷ 全部名額）÷（該組作品數 ÷ 全部作品數）；大於 1 代表平均每部撐得比較久。一年少於 5 部不算。</dd></div>
        <div><dt>台劇出海</dt><dd>台灣產地作品同一週進了幾國的 Netflix 週榜前十（含台灣）；只在台灣上榜的不算出海。各國資料從 2021 年 7 月開始。</dd></div>
        <div><dt>院線「比上週」的顏色</dt><dd>跟 2023 年起「同樣上映第幾週」的片比：這週比上週的變化，減掉那些片的中位數，好 15 個百分點以上標強調色（掉得慢）、差 15 個百分點以上標深色（掉得快）。第 3 週起才比（第 1 週多半不滿 7 天）；上週不到 100 萬、上週沒資料、補回的上映當週、重映都不比；第 8 週以後併成一組。掉得慢快不等於口碑，排片、連假、同檔期強片都有影響。</dd></div>
        <div><dt>觀看次數指數（推算）</dt><dd>官方週榜排的是觀看次數（觀看時數 ÷ 已上架的總片長）。日榜只有名次，所以把名次換成點數：週日的第 1 名＝100，往下依曲線遞減（節目第 2 名約 54、第 10 名約 8；電影第 2 名約 65、第 10 名約 12），平日點數打折（星期效應），一週加總。曲線用 2023-07 到 2025-06 的官方週榜校正，再用之後的週榜驗收：同一週任兩部作品誰排前面，猜對率節目約 90%、電影約 93%（舊的 10 到 1 分約 87%、88%）。只算 2023 年起（之前官方排的是時數）。</dd></div>
        <div><dt>觀看時數指數（推算）</dt><dd>觀看次數指數 × 當週已上架的總片長（小時，TMDB 每集播出日與片長）。週播劇每週多幾集，同樣的觀看時間換到的次數越來越少，時數比較看得出觀眾的時間花在哪。片長有一集查不到就標「片長缺」，不推估。這兩個指數都只能比大小，不是官方數字。</dd></div>
        <div><dt>院線票房</dt><dd>Netflix 電影依片名與上映日對到院線累計票房；同名多筆或對不準的經人工確認，查不到就不顯示，不推估。</dd></div>
      </dl>
      <p className="muted small">頁面只放數字，不代表因果；嚴謹的檢驗另外寫在深度分析。</p>
        </> },
        { key: 'source', label: '來源', content: <>
      <ul>
        <li>每日 Top 10：Netflix 台灣 App 截圖與自行整理</li>
        <li>週榜、全球與各國週榜：Netflix Top 10 官方資料（netflix.com/tudum/top10）</li>
        <li>院線票房：全國電影票房統計資訊網（國家影視聽中心累計票房開放資料、每週票房公告）</li>
        <li>作品資料：TMDB（The Movie Database）。This product uses the TMDB API but is not endorsed or certified by TMDB.</li>
      </ul>
        </> },
      ]} />
    </>
  )
}
