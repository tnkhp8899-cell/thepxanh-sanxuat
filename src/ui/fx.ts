// Hiệu ứng chạm toàn cục: gợn sóng (ripple) + rung nhẹ.
// Gợn sóng vẽ ở lớp phủ cố định nên không đổi bố cục / không gây tràn ngang.
import { buzz } from '../core/prefs'

const SEL = 'button, a[href], [role=button], summary'
const SKIP = '[role=switch], input, .hold-btn, [data-noripple], .maplibregl-map'
export function installFx() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  document.addEventListener('pointerdown', (e) => {
    const el = (e.target as Element).closest?.(SEL) as HTMLElement | null
    if (!el || el.closest(SKIP) || (el as HTMLButtonElement).disabled) return
    if (e.pointerType !== 'mouse') buzz(6)
    if (reduce.matches) return
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    // Gợn sóng chỉ cho nút nhỏ; thẻ/hàng lớn chỉ tối nền (tránh lớp phủ mờ cả khung)
    if (r.width > 240 || r.height > 72) return
    const layer = document.createElement('span'); layer.className = 'rip-layer'
    Object.assign(layer.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: cs.borderRadius })
    const d = Math.hypot(r.width, r.height) * 1.2, dot = document.createElement('i')
    Object.assign(dot.style, { width: d + 'px', height: d + 'px', left: e.clientX - r.left - d / 2 + 'px', top: e.clientY - r.top - d / 2 + 'px' })
    layer.appendChild(dot); document.body.appendChild(layer)
    let ended = false
    const end = () => { if (ended) return; ended = true; layer.classList.add('out'); setTimeout(() => layer.remove(), 200) }
    addEventListener('pointerup', end, { once: true }); addEventListener('pointercancel', end, { once: true })
    setTimeout(end, 450)
  }, { passive: true })
}
