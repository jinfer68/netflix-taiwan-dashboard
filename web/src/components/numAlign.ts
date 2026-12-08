// 數字欄自動靠右（2026-12-07 設計檢視：數字靠左時位數對不齊，比大小要逐格讀）。
// 不必每頁每格手動加 class：某欄的內容全是數字（可帶單位、名次、▲▼）就整欄加 .num；含條圖的欄不動。
const NUM = /^(?:[▲▼+\-−]\s*)?(?:第\s*)?[\d,.]+\s*(?:%|萬|億|分鐘|分|天|週|名|部|席|集|點|筆|票)?(?:\s*[（(].*[)）])?$/
const EMPTY = /^[\s—–-]*$/

export function alignNumbers(root: HTMLElement) {
  root.querySelectorAll('table').forEach(table => {
    if (table.matches('.crosstab, .matrix, .today-table')) return
    const rows = [...table.tBodies].flatMap(b => [...b.rows])
    if (!rows.length) return
    const n = Math.max(...rows.map(r => r.cells.length))
    for (let c = 0; c < n; c++) {
      const cells = rows.map(r => r.cells[c]).filter(Boolean)
      const texts = cells.map(td => td.textContent?.trim() ?? '')
      const isNum = texts.some(t => !EMPTY.test(t)) && texts.every(t => EMPTY.test(t) || NUM.test(t))
        && !cells.some(td => td.querySelector('.length-bar, .stack, .bar, button, select'))
      ;[...cells, table.tHead?.rows[table.tHead.rows.length - 1]?.cells[c]].forEach(el => el?.classList.toggle('num', isNum))
    }
  })
}
