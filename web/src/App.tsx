import { useEffect } from 'react'
import { Layout } from './components/ui'
import { href, useRoute } from './router'
import Today from './pages/Today'
import Recent from './pages/Recent'
import Week from './pages/Week'
import Trends from './pages/Trends'
import Genres from './pages/Genres'
import Titles from './pages/Titles'
import TitlePage from './pages/TitlePage'
import About from './pages/About'
import BoxOfficeWeekly from './pages/BoxOfficeWeekly'
import Theatrical from './pages/Theatrical'
import BoxWeek from './pages/BoxWeek'
import BoxMarket from './pages/BoxMarket'
import BoxLegs from './pages/BoxLegs'
import BoxFilmPage from './pages/BoxFilmPage'
import BoxCompare from './pages/BoxCompare'
import Records from './pages/Records'
import Compare from './pages/Compare'
import Supply from './pages/Supply'
import OverseasPage from './pages/Overseas'
import Release from './pages/Release'
import ViewTime from './pages/ViewTime'

/** 併掉的頁：舊網址帶著原本的條件轉到新頁的分頁籤 */
function Moved({ to, tabs }: { to: string; tabs: Record<string, string> }) {
  const { query } = useRoute()
  useEffect(() => {
    const q = Object.fromEntries(query)
    window.location.replace(href(to, { ...q, tab: tabs[q.tab ?? ''] ?? tabs[''] }))
  }, [])
  return null
}

function Page({ path }: { path: string }) {
  const title = path.match(/^\/title\/(t\d{4})$/)
  if (title) return <TitlePage id={title[1]} />
  switch (path) {
    case '/': return <Today />
    case '/recent': return <Recent />
    case '/week': return <Week />
    case '/trends': return <Trends />
    case '/genres': return <Genres />
    case '/titles': return <Titles />
    case '/about': return <About />
    case '/boxoffice': return <BoxWeek />
    case '/boxoffice/market': return <BoxMarket />
    case '/boxoffice/season': return <Moved to="/boxoffice/market" tabs={{ '': 'weeks', month: 'months' }} />
    case '/boxoffice/legs': return <BoxLegs />
    case '/boxoffice/genres': return <Moved to="/boxoffice/origins" tabs={{ '': 'genre', compare: 'compare', hits: 'hits' }} />
    case '/boxoffice/film': return <BoxFilmPage />
    case '/boxoffice/compare': return <BoxCompare />
    case '/boxoffice/origins': return <BoxOfficeWeekly />
    case '/theatrical': return <Theatrical />
    case '/records': return <Records />
    case '/compare': return <Compare />
    case '/supply': return <Supply />
    case '/overseas': return <OverseasPage />
    case '/release': return <Release />
    case '/viewtime': return <ViewTime />
    default: return <p className="status">找不到這個頁面。</p>
  }
}

export default function App() {
  const { path } = useRoute()
  useEffect(() => { window.scrollTo(0, 0) }, [path])
  return <Layout><Page path={path} /></Layout>
}
