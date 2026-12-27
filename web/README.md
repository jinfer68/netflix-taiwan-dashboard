# 新版儀表板資料格式

新版儀表板（`web/`）只讀 `web/public/data/` 的 JSON 檔（下表）。這些檔案由 `scripts/build_web_data.py` 從 `data/` 產生，不進版控，也不要手動編輯；要改內容就改建置程式。產生後用 `scripts/check_web_data.py` 驗收。TMDB 欄位來自進版控的 `data/tmdb/details.json`，所以沒有 TMDB 快取的環境（CI、雲端）也能建出完整資料。

```bash
python scripts/tmdb_enrich.py      # 補新片的 TMDB 欄位到 data/tmdb/details.json（進版控）
python scripts/build_web_data.py
python scripts/check_web_data.py
```

影集與電影共用同一種作品格式，「影集／電影」只是 `type` 欄位，畫面上的切換用篩選處理，不分兩套資料。

| 檔案 | 用途 | 大小（2026-10-05） |
|---|---|---|
| `today.json` | 首頁：今日 Top 10、名次變化、今日焦點、本週至今積分，附這些作品的基本資料 | 9 KB |
| `meta.json` | 資料範圍、缺漏日、各篩選條件的可選值 | 8 KB |
| `daily.json` | 全部日榜（2021-04-05 起） | 365 KB |
| `weekly.json` | 台灣官方週榜（2021-06-28 起），附同週全球名次與各國觸及 | 1.0 MB |
| `global.json` | 全球官方週榜（英語／非英語 × 電影／影集），附觀看數與台灣同週名次 | 2.4 MB |
| `trends.json` | 長期趨勢：每月、每年各產地／形式／細類型／主題／原創／上架時距的名額、積分、作品數 | 217 KB |
| `titles.json` | 全部作品的詳細資料與統計 | 1.8 MB |
| `boxoffice_weekly.json` | 台灣院線週報：近 12 週票房 Top 10、每年與每月各國別票房、資料截止週與缺漏週 | 36 KB（2026-11-28） |
| `boxoffice_index.json` | 院線全片索引（查電影、比較片單）：`cols` 是欄位順序、`films` 每列一部；`genres`、`broad` 是類型名稱表，列裡存編號；沒查過類型為 null。見 `scripts/boxoffice_index.py` | 約 1 MB（2026-12-25） |
| `overseas.json` | 「產地與類型」頁的台劇出海：台灣產地作品進了幾國前十、各鄰國最佳名次、全球非英語榜最佳名次、每年出海部數 | 20 KB（2026-11-28） |
| `lifecycle.json` | 作品頁「跟同類比」：同類別、同產地類型作品首次上榜後 45 天的名次中位數與 25%／75% | 20 KB（2026-11-28） |
| `records.json` | 爆款紀錄（該頁 2026-12-26 併進歷年排行，前端改用 `titles.json` 的 `metrics.no1_streak`，不再載入這個檔；仍產生給 `check_web_data.py` 驗收）：最長霸榜、最快登頂、最強回榜、最長連續在榜（每類別各一張榜） | 300 KB（2026-11-28） |
| `theatrical.json` | 「院線到串流」頁：票房級距 × 台灣榜表現、院線到上榜天數分布 | 3 KB（2026-11-28） |
| `strength.json` | 觀看強度（推算，2023 年起）：每週每部作品 `[id, 觀看次數指數, 觀看時數指數]`（時數查不到片長為 `null`），附校正曲線 `params.{tv,film}.points／weekday／accuracy`；作品頁「觀看強度」、歷年排行排序、「上架與續航」頁用。`check_web_data.py` 第 8 項驗收 | 160 KB（2026-12-14） |

首頁只需要 `today.json` 與 `meta.json`；`titles.json`、`daily.json` 等使用者進入長期資料庫或作品頁時再載入，`weekly.json`、`global.json` 在「上週對照」頁再載入，`overseas.json` 在「產地與類型」頁、`strength.json` 在歷年排行與「上架與續航」頁載入；`trends.json` 前端不載入，給 `check_web_data.py` 驗收。

## 共通約定

- **作品編號** `id`：`t` 加四位數字（`t2216`），所有檔案都用它互相對應。編號永久不變；合併掉的作品不會出現。
- **日期**：`YYYY-MM-DD` 字串，台灣時間。日榜的日期是名次所屬日。
- **積分**：每天第 1 名 10 分、第 10 名 1 分（11 − 名次）。
- **空值**：查不到的欄位是 `null` 或空陣列；畫面上直接不顯示，不要寫「無資料」。
- **海報**：`poster` 是 TMDB 路徑，完整網址為 `https://image.tmdb.org/t/p/w342` + `poster`（寬度可換 `w185`、`w500`）。使用 TMDB 資料須在網站註明出處（TMDB 標誌與「This product uses the TMDB API but is not endorsed or certified by TMDB」）。

## titles.json

陣列，每部作品一筆。下表的「有值」是 2,256 部作品中該欄位有內容的數量。

| 欄位 | 型別 | 說明 | 有值 |
|---|---|---|---|
| `id` | 字串 | 作品編號 | 2256 |
| `type` | `"tv"` / `"film"` | 影集或電影 | 2256 |
| `zh` | 字串 | 台灣 Netflix 中文片名 | 2256 |
| `en` | 字串 | 英文片名 | 2201 |
| `aliases` | 字串陣列 | 其他中文寫法（合併前的片名、錯字） | 56 |
| `season` | 整數 | 影集季數；`null` 為不分季（例如多季同時在榜） | 510 |
| `series` | 字串 | 影集的系列編號，同一系列的各季相同（`tv299952`）；電影為 `null` | 807 |
| `form` | 字串陣列 | 形式：劇情、動畫、實境、綜藝、紀實、直播、音樂 | 2255 |
| `genres` | 字串陣列 | 統一細類型（17 類，見 `config/genres.json`） | 2169 |
| `themes` | 字串陣列 | 主題標籤（64 個，見 `config/themes.json`） | 1565 |
| `origin` | 字串 | 主要製作國，ISO 兩碼（`KR`、`TW`） | 2256 |
| `co_origins` | 字串陣列 | 合製國 | 133 |
| `original` | 布林 | 台灣 Netflix 是否標示為 Netflix 作品（N 標記） | 2255 |
| `tmdb_id` | 整數 | TMDB 編號 | 2170 |
| `first_seen` | 日期 | 第一次上日榜 | 2256 |
| `premiere` | 日期 | 首播（該季）或首映日 | 2170 |
| `episodes` | 整數 | 影集集數（有季數時為該季集數） | 754 |
| `runtime` | 整數 | 電影片長（分鐘） | 1397 |
| `tw_release` | 日期 | 電影在台灣院線上映日（只有在台灣上映過的片才有） | 458 |
| `rating_tw` | 字串 | 台灣分級（覆蓋率低，只適合參考） | 513 |
| `cast` | 字串陣列 | 主要演員前 5 位（中文譯名，沒有譯名時為原文） | 2162 |
| `directors` | 字串陣列 | 電影導演 | 1399 |
| `creators` | 字串陣列 | 影集主創 | 426 |
| `companies` | 字串陣列 | 製作公司前 3 家 | 2071 |
| `providers_tw` | 字串陣列 | 目前在台灣可串流的平台（JustWatch 資料，反映「現在」而非上榜當時） | 1838 |
| `collection` | 物件 | 電影所屬系列 `{id, name}` | 407 |
| `vote` | 物件 | TMDB 評分 `{avg, count}`；票數少於 20 時參考價值低 | 2156 |
| `poster` | 字串 | TMDB 海報路徑 | 2170 |
| `release` | 物件 | 台劇上架方式 `{type: all_at_once / weekly / split, weeks, episodes}` | 32 |
| `boxoffice` | 物件 | 電影的台灣院線累計票房，見下方 `boxoffice` 欄位；沒對上的電影與影集沒有這個欄位 | 389（2026-11-28） |
| `stats` | 物件 | 統計，見下表 | 2256 |

`boxoffice` 欄位（`scripts/boxoffice_match.py` 對照，規則與人工對照檔見 `docs/data-format.md`「院線票房對照」）：

| 欄位 | 說明 |
|---|---|
| `amount` / `tickets` | 累計金額（新臺幣元）／累計人次；分開登記的版本（2D、3D、IMAX）已相加 |
| `release` | 院線上映日（幾筆登記中最早的） |
| `names` | 開放資料的登記名 |
| `match` | `auto`（規則對上）或 `manual`（人工對照） |
| `days_to_chart` | 院線上映日到第一次上 Netflix 台灣日榜隔幾天；第一次上榜就是日榜第一天（2021-04-05，之前沒有榜）時為 `null` |
| `through` | 票房資料截止日 |
| `incomplete` | 2016 年 6 月以前上映：當時有些版本沒登錄，金額可能偏低 |

畫面上引用要標「全國電影票房統計資訊網」（`meta.json` 的 `boxoffice.source`）。

`stats` 欄位：

| 欄位 | 說明 |
|---|---|
| `score` | 累計積分 |
| `days` | 在日榜天數 |
| `best` | 最佳名次 |
| `days_at_best` | 在最佳名次的天數 |
| `streak` | 最長連續在榜天數（缺資料日會中斷） |
| `first` / `last` | 第一次／最後一次在日榜的日期 |
| `weeks` | 在台灣官方週榜的週數（對不到週榜時為 `null`） |
| `views` / `hours` | 觀看次數指數／觀看時數指數合計（推算，2023 年起；2023 年起沒上過日榜為 `null`，時數有一週查不到片長也是 `null`）。算法見 `scripts/strength_model.py`、關於資料頁 |

範例（影集）：

```json
{"id": "t2216", "type": "tv", "zh": "早春晴朗", "en": "The Early Spring", "aliases": ["早安晴朗"],
 "season": 1, "series": "tv299952", "form": ["劇情"], "genres": ["劇情"], "themes": ["愛情", "改編網路小說"],
 "origin": "CN", "co_origins": [], "original": false, "tmdb_id": 299952, "first_seen": "2026-08-26",
 "stats": {"score": 352, "days": 40, "best": 1, "days_at_best": 23, "streak": 40,
           "first": "2026-08-26", "last": "2026-10-04", "weeks": 5},
 "cast": ["井柏然", "孫千", "齊天晴", "张晔子", "劉小北"], "companies": ["Youku"], "providers_tw": ["Netflix"],
 "vote": {"avg": 8.5, "count": 24}, "poster": "/nLWFbYv1r99Yy7dWvjoxMRegoe0.jpg",
 "creators": [], "rating_tw": null, "premiere": "2026-08-26", "episodes": 24}
```

範例（電影）：

```json
{"id": "t2276", "type": "film", "zh": "大學炸彈客", "en": "UNABOMBER", "aliases": [], "season": null, "series": null,
 "form": ["劇情"], "genres": ["犯罪", "驚悚", "劇情"], "themes": ["恐怖攻擊", "真實事件改編", "警察辦案"],
 "origin": "US", "co_origins": [], "original": true, "tmdb_id": 1492640, "first_seen": "2026-09-25",
 "stats": {"score": 87, "days": 10, "best": 1, "days_at_best": 6, "streak": 10,
           "first": "2026-09-25", "last": "2026-10-04", "weeks": 1},
 "cast": ["羅素·克洛", "雅各·特倫布雷", "雪琳伍德利", "安娜貝爾・華麗絲", "Alexander Ludwig"],
 "companies": ["MRC", "2.0 Entertainment"], "providers_tw": ["Netflix"], "vote": {"avg": 6.57, "count": 337},
 "poster": "/pZ5jt77v1c48Uq4FQuTGlSWYu7C.jpg", "directors": ["Janus Metz"], "rating_tw": null,
 "tw_release": null, "premiere": "2026-09-25", "runtime": 101, "collection": null}
```

**三種分類怎麼用**：`form` 回答「這是什麼形式的節目」（劇情、動畫、實境），`genres` 回答「什麼類型」（懸疑、愛情），`themes` 回答「講什麼」（復仇、改編網漫）。三者加上 `origin` 可以任意交叉，例如「韓國・實境」「日本・動畫・轉生異世界」。

## daily.json

```json
{"dates":  ["2021-04-05", "..."],
 "status": ["ok", "..."],
 "tv":     [["t0001", "t0002", "...10 個"], null, "..."],
 "film":   [["t0013", "..."], null, "..."]}
```

- 四個陣列等長，同一位置是同一天。日期連續、不跳日。
- `status`：`ok`（兩列各 10 名）、`partial`（有缺名次或推定名次）、`missing`（整天沒有資料；2026-10-14 補齊後已沒有這種日子，`partial` 剩 5 天，都是推定名次）。
- `tv` / `film` 每天是長度 10 的陣列，第 0 個是第 1 名；缺的名次為 `null`；整天沒有資料時是 `null`。
- 畫走勢線時，缺資料日要斷線，不要連過去；連續在榜天數也在缺資料日中斷。

## weekly.json

陣列，每週一筆，依時間排序：

```json
{"week": "2026-09-27", "start": "2026-09-21",
 "tv":   [{"rank": 1, "id": "t2248", "en": "The Fixers: Season 1", "season": 1, "weeks": 2}, "..."],
 "film": ["..."]}
```

- `week` 是週日（官方週次），涵蓋 `start`（週一）到 `week`。每週二公布前一週，所以最新只到上週。
- `id` 對不到作品時是 `null`，畫面上改顯示 `en`（目前 4 筆）。
- `weeks` 是官方的累計上榜週數。
- `global`：同一週在全球週榜的名次 `{lang: "en" / "non_en", rank, views}`，沒進全球榜為 `null`。
- `countries`：同一週在幾個國家（共 93 國，含台灣）進前十。只有台灣一國＝「台灣獨愛」。
- `ranks`：同一週在亞洲鄰國與美國的名次（國家清單見 `meta.json` 的 `neighbors`），沒進前十的國家不列。

範例（2026-09-27 節目榜第 1、5 名）：

```json
{"rank": 1, "id": "t2248", "en": "The Fixers: Season 1", "season": 1, "weeks": 2,
 "global": null, "countries": 6, "ranks": {"HK": 5, "SG": 9, "TH": 7, "VN": 6}}
{"rank": 5, "id": "t2254", "en": "Monster: The Lizzie Borden Story: Season 1", "season": 1, "weeks": 2,
 "global": {"lang": "en", "rank": 1, "views": 14500000}, "countries": 92, "ranks": {"US": 1, "PH": 1, "...": 0}}
```

## global.json

全球官方週榜，陣列，每週一筆：

```json
{"week": "2026-09-27", "start": "2026-09-21",
 "tv": [{"lang": "en", "rank": 1, "id": "t2254", "en": "Monster: The Lizzie Borden Story: Season 1", "season": 1,
         "views": 14500000, "hours": 95900000, "runtime": 6.6333, "weeks": 2,
         "tw_rank": 5, "countries": 92, "ranks": {"US": 1, "...": 0}}, "..."],
 "film": ["..."]}
```

- 每週 `tv`、`film` 各 20 筆：`lang` 為 `en`（英語榜）與 `non_en`（非英語榜）各 10 名。
- `views` 觀看數（觀看時數 ÷ 片長）、`hours` 觀看時數、`runtime` 片長（小時）。這是全球數字，**台灣沒有觀看數**。
- `tw_rank`：台灣同一週的名次，沒上台灣榜為 `null`＝「全球熱門、台灣沒上」。
- `id`：只有台灣上過榜的作品才對得到；其餘為 `null`，顯示 `en`。

## today.json

```json
{"date": "2026-10-04", "status": "ok", "week_start": "2026-09-28",
 "tv": {
   "top": [{"rank": 1, "id": "t2277", "change": 0, "prev": 1, "streak": 7, "days": 7, "returning": false}, "..."],
   "highlights": {"new_top3": [], "returning": [], "biggest_jump": "t2224", "longest_streak": "t2216"},
   "week_to_date": [{"id": "t2277", "score": 67}, "..."]},
 "film": {"...同上"},
 "titles": {"t2277": {"zh": "無可替代", "en": "Irreplaceable", "type": "tv", "season": null, "origin": "CN",
                      "form": ["劇情"], "genres": ["劇情"], "original": false, "poster": "/...jpg",
                      "first_seen": "2026-09-28"}}}
```

- `date` 是最近一個有資料的日子。
- `change`：正數＝名次上升幾名、負數＝下降、`0`＝持平、`"new"`＝前一天不在榜、`null`＝前一天缺資料。
- `streak`：到今天為止連續在榜天數；`days`：累計在榜天數；`returning`：今天新進榜但以前上過榜（重回榜單）。
- `highlights`：`new_top3` 首次上榜就進前三、`returning` 重回榜單、`biggest_jump` 今天上升最多、`longest_streak` 榜上連續最久。
- `week_to_date`：本週（週一到今天）積分前 10。
- `titles`：上面用到的作品的基本資料，首頁不必載入 `titles.json`。

## trends.json

長期趨勢的彙總，前端不必載入兩萬筆日榜重算。結構：

```json
{"month": {"keys": ["2021-04", "..."], "days": [26, "..."],
           "tv":   {"slots": [...], "score": [...], "titles": [...], "top": [["t0001", "...前 10"], "..."],
                    "dims": {"origin": {"KR": {"slots": [...], "score": [...], "titles": [...]}, "...": {}},
                             "form": {}, "genres": {}, "themes": {}, "original": {}, "age": {}}},
           "film": {"...同上"}},
 "year":  {"keys": ["2021", "..."], "...同上"},
 "age_buckets": ["90 天內", "1 年內", "1–5 年", "5 年以上", "未知"]}
```

- 所有數字陣列都與 `keys` 對齊（同一位置是同一個月或同一年）。
- `days`：該期間有資料的天數。**比較不同期間時要用比例或「每天平均」，不要直接比總數**（2021 年只有 169 天有資料，2024 年有 366 天）。
- `slots`：名額（佔了幾個日榜位置）；`score`：積分；`titles`：不同作品數；`top`：積分前 10 的作品編號。
- `dims` 六個面向：`origin` 產地、`form` 形式、`genres` 細類型、`themes` 主題、`original`（原創／非原創／未知）、`age` 上架時距（上榜當天距首播或首映多久）。
- **佔比**＝某值的 `slots` ÷ 同期間總 `slots`。`origin`、`form`、`original`、`age` 每筆只算一個值，加總等於 100%；`genres`、`themes` 一部作品可有多個值，加總會超過 100%，畫圖時用「含此類型的名額比例」而非堆疊到 100%。
- `titles` 不能跨期間相加（同一部作品可能跨月），年度數字請用 `year` 區塊。

範例：韓國影集佔節目名額，2021 年 48%、2025 年 30%（`year.tv.dims.origin.KR.slots` ÷ `year.tv.slots`）。

## theatrical.json

「院線到串流」頁（`#/theatrical`）的彙總，從 `titles.json` 的 `boxoffice` 算（`check_web_data.py` 第 5 項會重算比對）。樣本是有院線票房、也上過 Netflix 台灣日榜的電影。

```json
{"source": "全國電影票房統計資訊網", "through": "2026-10-11", "chart_start": "2021-04-05", "films": 407, "timed": 241,
 "bands": [{"label": "1 億以上", "min": 100000000, "max": null, "n": 98, "median_days": 19.0, "median_best": 2.0,
            "top3": 69, "no1": 40, "window_n": 40, "median_window": 440.5}, "..."],
 "window": {"buckets": ["先上 Netflix", "90 天內", "91–180 天", "181 天–1 年", "1–2 年", "2 年以上"],
            "all": {"n": 241, "median": 350, "counts": [1, 11, 65, 48, 88, 28]},
            "by_group": {"US": {"n": 114, "median": 604.0, "counts": ["..."]}, "...": {}},
            "by_year": {"2021": {"...": 0}, "...": {}}}}
```

- `bands`：院線累計票房五個級距，各自的部數、在榜天數與最佳名次中位數、進過前三與拿過第一的部數、院線到上榜天數中位數（`window_n` 是算這個中位數的部數）。
- `window`：院線上映到第一次上 Netflix 台灣日榜的天數分布；`counts` 與 `buckets` 對齊。**只算院線上映日在 `chart_start` 以後的片**（`timed` 部）：更早上映的片在日榜開始前可能就上過榜。`by_group` 是產地類型（少於 5 部併入 `other`），`by_year` 是院線上映年。最近一兩年上映、還沒上榜的片不在樣本裡，近年中位數偏短。

## meta.json

```json
{"generated_at": "2026-10-05T13:42:33", "first": "2021-04-05", "through": "2026-10-04",
 "weekly_through": "2026-09-27", "counts": {"tv": 807, "film": 1449},
 "missing": ["2021-06-18", "..."], "partial": ["..."],
 "coverage": {"tv": 770, "film": 1399},
 "vocab": {"form": ["劇情", "動畫", "..."], "genres": ["動作冒險", "..."],
           "themes": [{"group": "改編來源", "themes": ["改編小說", "..."]}, "..."],
           "origins": ["AR", "..."], "providers_tw": ["Catchplay", "..."]}}
```

- `boxoffice`：`{source, through, matched}` 院線票房的來源名稱、資料截止日、對上的電影數；沒有票房資料時是空物件。
- `missing` / `partial`：缺資料與不完整的日期，畫面上用來標示「此期間資料不完整」。
- `coverage`：有 TMDB 細類型的作品數；類型分析的分母要用這個，不是全部作品數。
- `vocab`：篩選選單的選項，一律從這裡讀，不在前端寫死（舊版就是寫死年份才漏掉 2021–2023）。

## boxoffice_weekly.json（台灣院線週報）

來源：國家影視聽中心「每週票房公告」（`data/research/boxoffice_weekly.tsv.gz`，`build_boxoffice_weekly.py` 整理），引用時標「全國電影票房統計資訊網／國家影視聽中心每週票房公告」。由 `build_web_data.py` 的 `build_boxoffice()` 產生，口徑一律照 `scripts/boxoffice_data.py`：

- **上映當週補回**：週表漏登週間上映的片的上映當週；用下一週的官方累計 − 當週金額補回，那筆 `derived: true`、`theaters: null`。
- **換名重登合併**：同國別、上映日相差 ≤ 30 天、片名去掉「劇場版」與標點後相同的算同一部；同一週兩筆時金額相加，累計與院數取大。
- **缺週就是缺**：疫情停映、公告缺檔的週列在 `missing_weeks`，沒有 Top 10，也不補值；補回的上映當週剛好落在缺週時，金額照樣算進年、月總額（是官方數字相減），那週仍算缺。
- 週依週一的日期歸年、歸月；2017-10-02 以前的補回列不算。

```json
{"source": "全國電影票房統計資訊網／國家影視聽中心每週票房公告", "first_week": "2017-10-02",
 "through": {"week_start": "2026-11-02", "week_end": "2026-11-08"},
 "missing_weeks": ["2018-02-19", "..."],
 "groups": ["TW", "US", "JP", "KR", "CN", "other"],
 "weeks": [{"week_start": "2026-11-02", "week_end": "2026-11-08", "total": 52580000, "films": 119,
            "top": [{"rank": 1, "name": "泥面人", "country": "美國", "group": "US", "release": "2026-10-21",
                     "amount": 9615804, "cum_amount": 40905367, "theaters": 88, "week_no": 3, "derived": false}, "..."]}, "..."],
 "year":  {"keys": ["2017", "..."], "total": [...], "weeks": [...], "missing": [...], "by_group": {"TW": [...], "...": []}},
 "month": {"keys": ["2017-10", "..."], "...同上"}}
```

- `through`：資料最新一週（週一到週日）。頁面寫「資料到 `week_end`」；沒補到新的一週就照實顯示舊的日期。
- `weeks`：最近 12 個有資料的週，新到舊；`top` 依當週金額排序，最多 10 筆。金額都是新台幣。
- `country` 是全國票房網登記的國別（國片＝中華民國）；`group` 是產地類型代號，香港、澳門、中國大陸併為 `CN`（華語），其餘不在六類的是 `other`，顏色用 `config/design.json`。
- `cum_amount`：到這週為止的官方累計（含事後補報，所以週票房加總會略低於累計）。
- `week_no`：上映第幾週，依日曆算（上映日所在的週＝1）；重映沿用原登記的上映日，所以數字可能很大。
- `year`、`month`：陣列與 `keys` 對齊。`total`＝那期各週週票房加總；`by_group` 各類加總＝`total`；`weeks` 有資料的週數，`missing` 缺的週數。**`weeks` 是 0 的期間占比為空（圖上留白）**；有缺週但不是整段都缺的，照算但要標示不完整。第一年（2017，10 月起）與最新一年不是全年。
- 2026-12-07 院線本週、市場大盤頁新增：`weeks[].tickets`（當週票數）、`prev_total`（上一週大盤，上週缺為 null）、`ly_total`（差 52 週的去年同週，缺為 null）、`new`（上映第 1、2 週且上週不在週表的新片）；`top[].tickets`、`prev_amount`、`prev_theaters`（上週沒有為 null）；`year`／`month` 的 `tickets`（票數加總＝觀影人次；補回的上映當週沒有票數，所以略低）；`bench`（口碑基準：`median` 是上映第 k 週比上週金額變化的中位數，2023 年起、k ≥ 3、前一週 ≥ `min_prev`，`max_week` 週起併一組；`n` 是筆數，少於 20 筆的週次不列）。
- 2026-12-07 檔期、產地與國片頁新增：`series`（每個有資料的週，舊到新：`week`、`total` 大盤、`films` 上映片數、`new` 這週是第一筆的片數〔只算 2017-10-02 以後上映的〕、`top1` 冠軍片名）；`films`（2017-10-02 以後上映、累計 ≥ `film_min`〔千萬〕的片：`name`、`country`、`group`、`release`、`total` 累計、`weeks` 有票房的週數，依累計排序；口碑與長尾頁另有 `peak` 最高週金額、`peak_week` 那週週一〔上映後第一個完整週起算〕、`next` 下一週比最高週的變化、`multiple` 累計 ÷ 最高週，最高週前後碰到缺週時四個都是 null）。
- 2026-12-25 不完整的週：`low_weeks`（週一日期 → 官方週表至少少列的金額；大盤仍是官方數字，網頁標 ＊）；`boxoffice_films.json` 每部片多 `gaps`（官方週表漏列這部片或金額空白的週，網頁標「缺」）。
- 2026-12-08 單片頁：`films`、近幾週 `top`／`new` 加 `id`（`片名|上映日|國別` 的 sha1 前 8 碼，有單片頁才有）。另出 `boxoffice_films.json`：`through`、`missing_weeks`、`films`（id → `name`、`country`、`group`、`release`、`total`、`aliases`、`full_run`、`peak`／`peak_week`／`next`／`multiple`、`weeks`＝每列 `[週一, 週票房, 票數, 院數, 上映第幾週, 累計, 當週名次, 是否補回的上映當週]`）；收單片清單的片加近幾週 Top 10 與新片。
- 2026-12-08 近幾週 `top` 每筆加 `rerun`（重映）、`new`（本週新上映，重映不算）；`new` 清單也排除重映。
- `check_web_data.py` 第 5 項驗收：各年、各月國別加總＝總額，各月加總＝該年，全部加總＝週表，資料截止週＝週表最新一週。

## 資料限制（畫面上要讓讀者知道）

- 只有**名次**，沒有觀看數；所有比較都是排名表現（積分、天數、最佳名次）。
- 2021-04-05 起每天都有日榜（2026-10-14 依原始貼文補齊）；少數名次是推定值（`confidence` < 0.9，共 5 天），計算時照常納入，需要時可依信心值排除。
- 官方週榜從 2021-06-28 開始；全球與各國比較只有週榜，最新只到上週（每週二公布）。
- `providers_tw` 是現在的上架狀況，不是上榜當時。

## records.json 與作品的 metrics 欄位

口徑在 `scripts/title_metrics.py` 開頭；缺資料日會中斷「連續」，不補值。

- 作品（`titles.json`）上過日榜才有 `metrics`：`no1_days`（拿第 1 的天數）、`no1_streak`／`no1_streak_start`（最長連續第 1 與起始日）、`days_to_no1`（首段檔期第幾天拿第 1，沒拿過為 null）、`runs`（檔期段數，相隔 ≥ 30 天切段）、`comeback`（第 2 段以後最好的一段：`start`、`best`、`days`、`score`）、`pct`（同類別同產地類型累計積分贏過幾 %，組內少於 5 部為 null）、`similar`（成績接近、不同系列的 3 部作品編號）。
- `records.json`：`{tv|film: {longest_no1, fastest_no1, comeback, longest_streak: [{id, value, start, year, group, days?}]}}`，已排序、每部作品每張榜一筆；`fastest_no1` 只收 2021-04-15 之後才第一次上榜的作品。`check_web_data.py` 第 7 項驗收。

## lifecycle.json

`{days: 45, off_chart: 11, min: 10, tv|film: {產地類型: {n, median[], p25[], p75[]}}}`。只收 2021-04-15 之後第一次上榜的作品；第 1 天＝第一次上榜那天，不在榜記 11（榜外），缺資料日不算。一組少於 10 部、或某天有值的作品少於 10 部就不給（null）。口徑在 `scripts/title_metrics.py` 的 `lifecycle`。

## overseas.json

`{through, first_week, neighbors[], titles: [{type, en, id, weeks, first, year, max_countries, best: {國家: 名次}, global: {lang, rank, week} | null, tw_best}], by_year: {年: {titles, title_weeks}}}`。來源是 `data/weekly/reach.json`（每週進前十的國家數與鄰國名次）與 `global.json`；作品產地用台灣週榜、全球週榜的 title_id 對到 `titles.json`，對不到的用 `data/weekly/neighbor_origins.json`。同一週進前十的國家數 ≤ 1（只有台灣）不算出海。

題材供需頁不另出資料檔，直接用 `trends.json` 每年的名額與作品數算：（該組名額 ÷ 全部名額）÷（該組作品數 ÷ 全部作品數），一年少於 5 部不算。
