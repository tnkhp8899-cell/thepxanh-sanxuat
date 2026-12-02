// Bản đồ nhúng trong trang: KHÔNG giữ cuộn trang.
// - Chuột: cuộn bình thường là cuộn trang; Ctrl/⌘ + cuộn mới phóng to bản đồ.
// - Cảm ứng: một ngón cuộn trang, hai ngón mới kéo/phóng bản đồ.
// - Nút "Phóng to bản đồ": mở toàn màn hình, lúc đó kéo/cuộn điều khiển bản đồ như bình thường.
import * as maplibregl from 'maplibre-gl'

export const COOP: Pick<maplibregl.MapOptions, 'cooperativeGestures' | 'locale'> = {
  cooperativeGestures: true,
  locale: {
    'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl + cuộn để phóng to bản đồ',
    'CooperativeGesturesHandler.MacHelpText': '⌘ + cuộn để phóng to bản đồ',
    'CooperativeGesturesHandler.MobileHelpText': 'Dùng hai ngón tay để di chuyển bản đồ',
  },
}

const ICON_OPEN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>'
const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>'

/** Nút phóng to / thu nhỏ bản đồ. Khi phóng to: chuyển khung bản đồ sang lớp phủ toàn màn hình và tắt chế độ "cuộn trang". */
export class ExpandControl implements maplibregl.IControl {
  private m?: maplibregl.Map; private wrap?: HTMLDivElement; private btn?: HTMLButtonElement
  private home?: { parent: Node; next: Node | null }; private overlay?: HTMLDivElement
  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') this.close() }
  onAdd(m: maplibregl.Map) {
    this.m = m
    const w = document.createElement('div'); w.className = 'maplibregl-ctrl maplibregl-ctrl-group'
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fp-map-expand'; b.dataset.testid = 'map-expand'
    b.style.cssText = 'display:flex;align-items:center;justify-content:center;color:#10223f'
    b.onclick = () => (this.overlay ? this.close() : this.open())
    w.appendChild(b); this.wrap = w; this.btn = b; this.paint()
    return w
  }
  onRemove() { this.close(); this.wrap?.remove(); this.m = undefined }
  private paint() { if (!this.btn) return; const big = !!this.overlay; this.btn.innerHTML = big ? ICON_CLOSE : ICON_OPEN; this.btn.title = big ? 'Thu nhỏ bản đồ (Esc)' : 'Phóng to bản đồ'; this.btn.setAttribute('aria-label', this.btn.title) }
  open() {
    const m = this.m; if (!m || this.overlay) return
    const el = m.getContainer(), host = el.parentElement; if (!host) return
    this.home = { parent: host, next: el.nextSibling }
    const o = document.createElement('div'); o.className = 'fp-map-overlay'; o.dataset.testid = 'map-fullscreen'
    o.style.cssText = 'position:fixed;inset:0;z-index:90;background:#eef1f5;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
    const inner = document.createElement('div'); inner.style.cssText = 'position:relative;width:100%;height:100%'
    o.appendChild(inner); document.body.appendChild(o); inner.appendChild(el)
    this.overlay = o; m.cooperativeGestures.disable(); document.addEventListener('keydown', this.onKey)
    document.documentElement.style.overflow = 'hidden'
    this.paint(); m.resize()
  }
  close() {
    const m = this.m, o = this.overlay; if (!o) return
    this.overlay = undefined; document.removeEventListener('keydown', this.onKey); document.documentElement.style.overflow = ''
    if (m && this.home) { const el = m.getContainer(); if (this.home.parent.isConnected) this.home.parent.insertBefore(el, this.home.next && this.home.next.parentNode === this.home.parent ? this.home.next : null); m.cooperativeGestures.enable(); m.resize() }
    o.remove(); this.paint()
  }
}

/** Gắn hành vi chuẩn cho bản đồ nhúng: nút phóng to ở góc trên phải. */
export function embedMap(m: maplibregl.Map) { m.addControl(new ExpandControl(), 'top-right'); return m }

/** Chạy fn khi kiểu bản đồ đã sẵn sàng (an toàn cả khi 'load' đã qua nhưng isStyleLoaded() tạm thời false). Trả hàm huỷ. */
export function whenStyle(m: maplibregl.Map, fn: () => void) {
  if (m.isStyleLoaded()) { fn(); return () => {} }
  let done = false
  const f = () => { if (done || !m.isStyleLoaded()) return; done = true; m.off('styledata', f); m.off('idle', f); m.off('load', f); fn() }
  m.on('styledata', f); m.on('idle', f); m.on('load', f)
  return () => { done = true; m.off('styledata', f); m.off('idle', f); m.off('load', f) }
}
