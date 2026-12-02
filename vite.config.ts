import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'node:fs'

/** Cấu hình riêng dự án (tên, base path, cổng, khoá lưu trữ…) — project.config.json. */
const DA = JSON.parse(fs.readFileSync(new URL('./project.config.json', import.meta.url), 'utf8'))
/** Phần đưa vào trình duyệt (không có thông tin triển khai máy chủ). */
const PUBLIC = { slug: DA.slug, tenCongTy: DA.tenCongTy, tenApp: DA.tenApp, tenNgan: DA.tenNgan, tenHoa: DA.tenHoa, khauHieu: DA.khauHieu, site: DA.site, maLuuTru: DA.maLuuTru, muoiMatKhau: DA.muoiMatKhau, tenIdb: DA.tenIdb, uaApp: DA.uaApp, nganhBat: DA.nganhBat, khuSanXuat: DA.khuSanXuat, boPhan: DA.boPhan }
const API_DEV = `http://127.0.0.1:${DA.cong.apiDev}`

/** Đường dẫn gốc: project.config.json › basePath. Đổi tạm bằng VITE_BASE nếu chạy chỗ khác. */
const base = (process.env.VITE_BASE || DA.basePath).replace(/\/?$/, '/')
/** Tên file trung tính (chỉ mã băm), không lộ tên module/thư viện. */
const NEUTRAL = { entryFileNames: 'assets/[hash].js', chunkFileNames: 'assets/[hash].js', assetFileNames: 'assets/[hash][extname]' }

// Bản build: tắt "Xem bản demo" trừ khi VITE_DEMO=1. Dev: mặc định bật.
if (process.env.VITE_DEMO == null && process.env.npm_lifecycle_event === 'build') process.env.VITE_DEMO = '0'

export default defineConfig({
  base,
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __PROJECT__: JSON.stringify(PUBLIC),
    __DEMO__: JSON.stringify((process.env.VITE_DEMO ?? (process.env.npm_lifecycle_event === 'build' ? '0' : '1')) !== '0'),
  },
  // Máy dev: <base>api → API cục bộ (npm run api:local, cổng cong.apiDev). Không trỏ tới máy chủ của app khác.
  server: { port: DA.cong.vite, proxy: { [`${base}api`]: { target: API_DEV, changeOrigin: true, headers: { origin: API_DEV } } } },
  preview: { proxy: { [`${base}api`]: { target: API_DEV, changeOrigin: true, headers: { origin: API_DEV } } } },
  plugins: [
    react(),
    // index.html: %DA_xxx% → giá trị trong project.config.json
    { name: 'du-an-html', transformIndexHtml: (h: string) => h.replace(/%DA_(\w+)%/g, (_m: string, k: string) => String(k === 'prefs' ? DA.maLuuTru + '-prefs' : DA[k] ?? '').replace(/"/g, '&quot;')) },
    tailwindcss(),
    VitePWA({
      // Keep 'prompt' (not 'autoUpdate'). vite-plugin-pwa's autoUpdate mode
      // sets __SW_AUTO_UPDATE__ so the client reloads as soon as the new SW
      // activates, and updateServiceWorker() becomes a no-op. Combined with
      // skipWaiting/clientsClaim, that would bypass the dirty-form /
      // unsynced-record gate. 'prompt' leaves the new SW waiting; we then
      // auto-call updateServiceWorker(true) once the gate is clear (no button).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['robots.txt', 'theme-init.js', 'brand-mark.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon.png'],
      manifest: {
        name: DA.tenApp,
        short_name: DA.tenNgan,
        description: DA.moTa,
        lang: 'vi',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: DA.mauChinh,
        icons: [
          { src: 'icon-192.png?v=5', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png?v=5', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-192.png?v=5', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-maskable-512.png?v=5', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        importScripts: ['push-sw.js'], // thông báo đẩy (public/push-sw.js)
        globIgnores: ['**/*.apk'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/\/api\//, /robots\.txt$/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 1500, sourcemap: false, minify: true, cssMinify: true, rolldownOptions: { output: NEUTRAL } },
})
