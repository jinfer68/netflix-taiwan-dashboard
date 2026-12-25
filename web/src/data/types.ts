// 資料格式與 web/README.md 一致；改欄位時兩邊一起改（產生端是 scripts/build_web_data.py）

export type Cat = 'tv' | 'film'
export const CATS: Cat[] = ['tv', 'film']

export interface Stats {
  score: number
  days: number
  best: number | null
  days_at_best: number
  streak: number
  first: string | null
  last: string | null
  weeks: number | null
  views?: number | null       // 觀看次數指數合計（2023 年起，strength.json）
  hours?: number | null       // 觀看時數指數合計；片長查不到為 null
}

export interface Title {
  id: string
  type: Cat
  zh: string
  en: string | null
  aliases: string[]
  season: number | null
  series: string | null
  form: string[]
  genres: string[]
  themes: string[]
  origin: string | null
  group: string               // 產地類型（config/design.json）
  co_origins: string[]
  original: boolean | null
  tmdb_id: number | null
  first_seen: string | null
  premiere?: string | null
  episodes?: number | null
  runtime?: number | null
  tw_release?: string | null
  release_way?: '一次上完' | '分批' | '週播' | null   // 影集該季上架方式：手填 release_type 優先，否則 tmdb_enrich.py 依每集播出日算
  rating_tw?: string | null
  cast?: string[]
  directors?: string[]
  creators?: string[]
  companies?: string[]
  providers_tw?: string[]
  collection?: { id: number; name: string } | null
  vote?: { avg: number; count: number } | null
  poster?: string | null
  release?: { type: string; weeks: number | null; episodes: number | null }
  boxoffice?: TitleBoxOffice
  metrics?: TitleMetrics
  stats: Stats
}

/** 台灣院線累計票房（只有對上的電影才有；格式見 web/README.md） */
export interface TitleBoxOffice {
  amount: number
  tickets: number
  release: string
  names: string[]
  match: 'auto' | 'manual'
  days_to_chart: number | null
  through: string
  incomplete: boolean
}

export interface Daily {
  dates: string[]
  status: ('ok' | 'partial' | 'missing')[]
  tv: ((string | null)[] | null)[]
  film: ((string | null)[] | null)[]
}

export interface GlobalRef {
  lang: 'en' | 'non_en'
  rank: number
  views: number | null
}

export interface WeeklyItem {
  rank: number
  id: string | null
  en: string
  season: number | null
  weeks: number | null
  global: GlobalRef | null
  countries: number | null
  ranks: Record<string, number>
}

export interface WeeklyWeek {
  week: string
  start: string
  tv: WeeklyItem[]
  film: WeeklyItem[]
}

export interface GlobalItem {
  lang: 'en' | 'non_en'
  rank: number
  id: string | null
  en: string
  season: number | null
  views: number | null
  hours: number | null
  runtime: number | null
  weeks: number | null
  tw_rank: number | null
  countries: number | null
  ranks: Record<string, number>
}

export interface GlobalWeek {
  week: string
  start: string
  tv: GlobalItem[]
  film: GlobalItem[]
}

export type Change = number | 'new' | null

export interface TodayRow {
  rank: number
  id: string
  change: Change
  prev: number | null
  streak: number
  days: number
  returning: boolean
}

export interface TodayCat {
  top: TodayRow[]
  highlights: { new_top3: string[]; returning: string[]; biggest_jump: string | null; longest_streak: string | null }
  week_to_date: { id: string; score: number }[]
}

export type TitleBasic = Pick<Title, 'zh' | 'en' | 'type' | 'season' | 'origin' | 'group' | 'form' | 'genres' | 'original' | 'poster' | 'first_seen'>

export interface Today {
  date: string
  status: string
  week_start: string
  tv: TodayCat
  film: TodayCat
  titles: Record<string, TitleBasic>
}

export interface Series3 {
  slots: number[]
  score: number[]
  titles: number[]
}

export type TrendDim = 'group' | 'origin' | 'form' | 'genres' | 'themes' | 'original' | 'age'
export const TREND_DIMS: TrendDim[] = ['group', 'origin', 'form', 'genres', 'themes', 'original', 'age']

export interface TrendCat extends Series3 {
  top: string[][]
  dims: Record<TrendDim, Record<string, Series3>>
}

export interface TrendLevel {
  keys: string[]
  days: number[]
  tv: TrendCat
  film: TrendCat
}

export interface Trends {
  month: TrendLevel
  quarter: TrendLevel
  year: TrendLevel
  age_buckets: string[]
}

export interface Meta {
  generated_at: string
  first: string
  through: string
  weekly_through: string
  neighbors: string[]
  counts: Record<Cat, number>
  missing: string[]
  partial: string[]
  coverage: Record<Cat, number>
  boxoffice?: { source: string; through: string; matched: number }
  vocab: {
    form: string[]
    genres: string[]
    themes: { group: string; themes: string[] }[]
    origins: string[]
    providers_tw: string[]
  }
}

// 台灣院線週報（boxoffice_weekly.json，全國電影票房統計資訊網每週票房公告）
export interface BoxEntry {
  rank: number
  id?: string               // 有單片頁時才有
  rerun?: boolean           // 重映（build_web_data.py 的 rerun）
  new?: boolean             // 本週新上映
  name: string
  country: string           // 全國票房網登記的國別（中華民國＝國片）
  group: string             // 產地類型代號（TW、US、JP、KR、CN＝華語、other）
  release: string
  amount: number            // 當週金額（新台幣）
  cum_amount: number        // 到這週為止的累計（官方累計，含事後補報）
  theaters: number | null   // 上映院數；補回的上映當週沒有，為 null
  week_no: number | null    // 上映第幾週（依日曆，上映日所在的週＝1）
  derived: boolean          // 這週是由累計相減補回的上映當週
  tickets: number           // 當週票數
  prev_amount: number | null    // 上一週金額（上週沒上映或上週缺資料為 null）
  prev_theaters: number | null
}

export interface BoxFilm {
  id: string                                      // 單片頁代號（boxoffice_films.json 的 key）
  name: string; country: string; group: string; release: string; total: number; weeks: number
  peak: number | null; peak_week: string | null   // 最高週金額與那週週一（上映後第一個完整週起算；碰到缺週為 null）
  next: number | null                             // 最高週的下一週比它的變化
  multiple: number | null                         // 累計 ÷ 最高週
  genres: string[]                                // TMDB 統一細類型，第一個是主類型；空陣列＝未分類（boxoffice_genres.py）
}

export interface BoxNew { id?: string; name: string; country: string; group: string; release: string; amount: number; theaters: number | null; week_no: number | null }

export interface BoxWeek {
  week_start: string
  week_end: string
  total: number
  tickets: number
  ticketed: number            // 有票數的片的金額；小於 total 代表新片還沒有票數，人次不完整
  complete: boolean           // 當週新片已補齊；false 時大盤偏低，不顯示漲跌
  prev_total: number | null   // 上一週大盤（上週缺資料為 null）
  ly_total: number | null     // 去年同一週（差 52 週）大盤
  films: number
  new: BoxNew[]               // 新片：上映第 1、2 週且上週不在週表
  top: BoxEntry[]
}

export interface BoxPeriods {
  keys: string[]
  total: number[]
  tickets: number[]         // 觀影人次（週票數加總）
  ticketed: number[]        // 有票數的片的金額；平均票價＝ticketed ÷ tickets（剛補的新片還沒有票數）
  weeks: number[]           // 有資料的週數
  missing: number[]         // 缺的週數
  by_group: Record<string, number[]>
}

export interface BoxOffice {
  source: string
  first_week: string
  through: { week_start: string; week_end: string }
  missing_weeks: string[]
  low_weeks: Record<string, number>   // 不完整的週（官方週表少列一成以上）→ 至少少列的金額；大盤仍是官方數字
  groups: string[]
  bench: { from: string; min_prev: number; max_week: number; median: Record<string, number>; n: Record<string, number> }   // 跌幅比一般基準：上映第 k 週比上週的金額變化中位數
  series: { week: string[]; total: number[]; films: number[]; new: number[]; top1: string[] }   // 每個有資料的週（舊到新）：大盤、上映片數、新片數、冠軍
  films: BoxFilm[]          // 2017-10-02 以後上映、累計 ≥ film_min 的片，依總票房排序
  film_min: number
  genre_vocab: string[]     // 票房片出現過的細類型
  weeks: BoxWeek[]          // 新到舊
  year: BoxPeriods
  month: BoxPeriods
}

/** theatrical.json：「院線到串流」頁（格式見 web/README.md） */
export interface WindowStats { n: number; median: number | null; counts: number[] }
export interface Theatrical {
  source: string
  through: string
  chart_start: string
  films: number
  timed: number
  bands: { label: string; min: number; max: number | null; n: number; median_days: number | null; median_best: number | null
           top3: number; no1: number; window_n: number; median_window: number | null }[]
  window: { buckets: string[]; all: WindowStats; by_group: Record<string, WindowStats>; by_year: Record<string, WindowStats> }
}

/** 作品成績單指標（title_metrics.py）；只有上過日榜的作品才有 */
export interface TitleMetrics {
  no1_days: number
  no1_streak: number
  no1_streak_start: string | null
  days_to_no1: number | null
  runs: number
  comeback: { start: string; best: number; days: number; score: number } | null
  pct: number | null
  similar: string[]
}

export interface RecordItem { id: string; value: number; start: string | null; year: string | null; group: string; days?: number }
export type RecordBoard = 'longest_no1' | 'fastest_no1' | 'comeback' | 'longest_streak'
export type Records = Record<Cat, Record<RecordBoard, RecordItem[]>>

/** 生命週期（title_metrics.lifecycle）：首次上榜後第 1–45 天的名次中位數與 25%／75%；11＝榜外；樣本不足為 null */
export interface LifeBand { n: number; median: (number | null)[]; p25: (number | null)[]; p75: (number | null)[] }
export interface Lifecycle { days: number; off_chart: number; min: number; tv: Record<string, LifeBand>; film: Record<string, LifeBand> }

/** 台劇出海（build_web_data.build_overseas）：台灣產地作品在各國週榜與全球週榜的表現；countries＝同一週進了幾國前十（含台灣） */
export interface OverseasTitle {
  type: Cat; en: string; id: string | null; weeks: number; first: string; year: string
  max_countries: number; best: Record<string, number>; global: { lang: string; rank: number; week: string } | null; tw_best: number | null
}
export interface Overseas { through: string | null; first_week: string | null; neighbors: string[]; titles: OverseasTitle[]; by_year: Record<string, { titles: number; title_weeks: number }> }

/** 單片頁（boxoffice_films.json）：weeks 每列＝[週一, 週票房, 票數, 院數, 上映第幾週, 累計, 當週名次, 是否補回的上映當週] */
export type BoxFilmWeek = [string, number, number, number | null, number | null, number, number | null, 0 | 1]
export interface BoxFilmDetail {
  name: string; country: string; group: string; release: string; total: number; aliases: string[]; full_run: boolean
  peak: number | null; peak_week: string | null; next: number | null; multiple: number | null
  gaps: string[]                                  // 官方週表漏了這部片的週或金額空白的週（累計有增加、週表沒寫），標缺不補
  weeks: BoxFilmWeek[]
  genres: string[]                                // TMDB 統一細類型，第一個是主類型；空陣列＝未分類（boxoffice_genres.py）
}
export interface BoxFilms { through: { week_start: string; week_end: string }; missing_weeks: string[]; films: Record<string, BoxFilmDetail>; moved: Record<string, string> }   // moved：重複登記併掉的舊代號 → 現在的代號

/** 全片索引（boxoffice_index.json，scripts/boxoffice_index.py）：films 每列照 cols 的順序，data/boxFilter.ts 的 decode 轉成物件 */
export interface BoxIndex { through: string; genres: string[]; broad: string[]; cols: string[]; films: unknown[][] }

/** 觀看強度（build_web_data.build_strength）：每週每部作品 [id, 觀看次數指數, 觀看時數指數（片長查不到為 null）]；
 *  週是週一到週日，week＝週日。曲線與星期權重由 strength_model.py 用官方週榜校正 */
export type StrengthRow = [string, number, number | null]
export interface StrengthParams { points: number[]; weekday: number[]; accuracy: { train_weeks: number; test_weeks: number; linear_test: number; curve_train: number; curve_test: number } }
export interface Strength {
  from: string; through: string; unit: { views: string; hours: string }
  params: Record<Cat, StrengthParams>
  weeks: ({ week: string; complete: boolean } & Record<Cat, StrengthRow[]>)[]
}
