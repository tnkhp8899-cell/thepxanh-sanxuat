import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Đường dẫn gốc: mặc định /thepxanh/ (bản demo vkwebapp.com/thepxanh/). Đổi bằng VITE_BASE nếu chạy chỗ khác. */
const base = (process.env.VITE_BASE || '/thepxanh/').replace(/\/?$/, '/')
/** Tên file trung tính (chỉ mã băm), không lộ tên module/thư viện. */
const NEUTRAL = { entryFileNames: 'assets/[hash].js', chunkFileNames: 'assets/[hash].js', assetFileNames: 'assets/[hash][extname]' }

// Bản build: tắt "Xem bản demo" trừ khi VITE_DEMO=1. Dev: mặc định bật.
if (process.env.VITE_DEMO == null && process.env.npm_lifecycle_event === 'build') process.env.VITE_DEMO = '0'

export default defineConfig({
  base,
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __DEMO__: JSON.stringify((process.env.VITE_DEMO ?? (process.env.npm_lifecycle_event === 'build' ? '0' : '1')) !== '0'),
  },
  // Máy dev: /thepxanh/api → API cục bộ (npm run api:local, cổng 3820). Không trỏ tới máy chủ của app khác.
  server: { proxy: { [`${base}api`]: { target: 'http://127.0.0.1:3820', changeOrigin: true, headers: { origin: 'http://127.0.0.1:3820' } } } },
  preview: { proxy: { [`${base}api`]: { target: 'http://127.0.0.1:3820', changeOrigin: true, headers: { origin: 'http://127.0.0.1:3820' } } } },
  plugins: [
    react(),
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
      includeAssets: ['robots.txt', 'theme-init.js', 'brand-mark.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon.png', 'icon.svg'],
      manifest: {
        name: 'Thép Xanh – Quản lý sản xuất',
        short_name: 'Thép Xanh SX',
        description: 'Thép Xanh – quản lý sản xuất rọ đá, lưới thép: lệnh sản xuất, kho dây, thành phẩm, chất lượng',
        lang: 'vi',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#0b2a5b',
        icons: [
          { src: 'icon-192.png?v=4', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png?v=4', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-192.png?v=4', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-maskable-512.png?v=4', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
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
