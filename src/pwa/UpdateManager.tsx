import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useHasDirtyForms } from '../core/forms'
import { flushPersist, pendingCount, useDB } from '../core/store'

/**
 * Tự cập nhật, không cần bấm nút:
 * - Dùng registerType 'prompt' của vite-plugin-pwa để service worker mới
 *   ở trạng thái waiting (autoUpdate sẽ skipWaiting ngay và tải lại trang,
 *   bỏ qua cổng an toàn bên dưới).
 * - Kiểm tra bản mới mỗi 60 giây khi tab đang hiện, và khi tab được mở lại.
 * - Chỉ kích hoạt khi KHÔNG còn biểu mẫu đang nhập dở và KHÔNG còn bản ghi
 *   synced:false. Gọi flushPersist() rồi mới updateServiceWorker(true).
 * - IndexedDB giữ nguyên qua lần cập nhật; flush thêm ở pagehide (store.ts).
 */
export default function UpdateManager() {
  const dirty = useHasDirtyForms()
  const pending = useDB(() => pendingCount())
  const blocked = dirty || pending > 0
  const [applying, setApplying] = useState(false)
  const { needRefresh: [needRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) void reg.update()
      }
      setInterval(check, 60_000)
      document.addEventListener('visibilitychange', check)
    },
  })
  useEffect(() => {
    if (needRefresh && !blocked && !applying) {
      setApplying(true)
      void (async () => {
        await flushPersist()
        await new Promise((r) => setTimeout(r, 400))
        await updateServiceWorker(true)
      })()
    }
  }, [needRefresh, blocked, applying, updateServiceWorker])
  useEffect(() => { if (offlineReady) { const t = setTimeout(() => setOfflineReady(false), 3500); return () => clearTimeout(t) } }, [offlineReady, setOfflineReady])

  if (applying) return <Toast tone="blue">Đang cập nhật phiên bản mới…</Toast>
  if (needRefresh && dirty) return <Toast tone="orange">Có phiên bản mới. App sẽ tự cập nhật ngay sau khi bạn lưu biểu mẫu đang nhập.</Toast>
  if (needRefresh && pending > 0) return <Toast tone="orange">Có phiên bản mới. App sẽ tự cập nhật sau khi gửi xong dữ liệu đang chờ đồng bộ.</Toast>
  if (offlineReady) return <Toast tone="green">Đã sẵn sàng dùng khi mất mạng</Toast>
  return null
}
function Toast({ children, tone }: { children: React.ReactNode; tone: 'blue' | 'orange' | 'green' }) {
  const c = { blue: 'bg-[#1d5fe0]', orange: 'bg-[#c2410c]', green: 'bg-[#15803d]' }[tone]
  return <div role="status" className={`${tone === 'green' ? 'pointer-events-none ' : ''}fixed z-[1000] inset-x-0 mx-auto w-fit top-[calc(env(safe-area-inset-top)+10px)] ${c} text-white text-[13.5px] px-4 py-2 rounded-2xl shadow-lg max-w-[min(92vw,520px)] text-center text-balance`}>{children}</div>
}
