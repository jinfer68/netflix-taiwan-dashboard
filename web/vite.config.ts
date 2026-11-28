import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 相對路徑：部署到任何子路徑（GitHub Pages 的 /repo/）都不用改設定；路由用網址 # 之後的部分
export default defineConfig({
  plugins: [react()],
  base: './',
})
