import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 纯静态站点：相对 base，便于部署到任意子路径；地图数据按运行时 fetch 加载
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
  },
})
