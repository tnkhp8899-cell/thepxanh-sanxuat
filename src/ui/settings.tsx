// Nhóm cài đặt dùng chung cho Cài đặt (chủ xe) và tab "Tôi" (tài xế).
import { useState } from 'react'
import { Accessibility, BellRing, Check, Contrast, Gift, Info, MoonStar, RefreshCw, Sun, Vibrate, VibrateOff, Wind } from 'lucide-react'
import { BRAND } from '../config'
import { isDark, setPrefs, setThemeSmooth, usePrefs, type Theme } from '../core/prefs'
import { Group, Row, Sheet, Slider, Toggle } from './kit'

const SEG: [Theme, string][] = [['light', 'Sáng'], ['dark', 'Tối'], ['auto', 'Tự động']]
export const BUILD_ID = `${BRAND.version}-${__BUILD_TIME__}`
const NEWS = [
  'Giao diện tối (bấm nút mặt trời/mặt trăng ở góc trên, giữ để chọn Tự động).',
  'Chế độ người cao tuổi: chữ và nút bấm to hơn.',
  'Thông báo gom theo ngày; lỗi tải dữ liệu có nút "Thử lại".',
  'Thao tác xoá/huỷ phải nhấn giữ 1 giây để tránh bấm nhầm.',
  'In phiếu xuất kho kiêm biên bản giao hàng, phiếu nhập kho, phiếu trả hàng gia công.',
]

export function AppearanceGroup({ reminders = false }: { reminders?: boolean }) {
  const p = usePrefs()
  const ThemeIc = p.theme === 'auto' ? Contrast : isDark() ? MoonStar : Sun
  return (
    <Group title="Giao diện">
      <div className="row flex-wrap">
        <span className="row-ic" style={{ background: isDark() ? '#4338ca' : '#f59e0b' }}><ThemeIc className="w-[18px] h-[18px] text-white" /></span>
        <span className="flex-1 min-w-[120px] text-[14.5px] font-medium text-ink">Sáng / tối</span>
        <div className="seg" role="radiogroup" aria-label="Giao diện">
          {SEG.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={p.theme === k} className={p.theme === k ? 'sel' : ''} onClick={() => setThemeSmooth(k)}>{p.theme === k && <Check className="w-3.5 h-3.5" />}{l}</button>)}
        </div>
      </div>
      <Row icon={Wind} color="#a87a26" title="Giảm chuyển động" desc={p.calm ? 'Đang bật: tắt hiệu ứng trượt, hiện dần' : 'Tắt để giữ hiệu ứng chuyển cảnh mượt'} right={<Toggle on={p.calm} onChange={(v) => setPrefs({ calm: v })} label="Giảm chuyển động" />} />
      <Row icon={Accessibility} color="#0f766e" title="Chế độ người cao tuổi" desc="Chữ to hơn, nút bấm lớn hơn, dễ chạm" right={<Toggle on={p.elder} onChange={(v) => setPrefs({ elder: v })} label="Chế độ người cao tuổi" />} />
      <Row icon={p.haptics ? Vibrate : VibrateOff} color={p.haptics ? '#7b4ddb' : '#64748b'} title="Rung nhẹ khi chạm" desc={p.haptics ? 'Đang bật (trên máy hỗ trợ rung)' : 'Đang tắt'} right={<Toggle on={p.haptics} onChange={(v) => setPrefs({ haptics: v })} label="Rung nhẹ khi chạm" />} />
      {reminders && <div className="row"><span className="row-ic" style={{ background: '#c2410c' }}><BellRing className="w-[18px] h-[18px] text-white" /></span><div className="flex-1 min-w-0 pt-7 pb-1"><Slider label="Nhắc hạn giấy tờ trước" value={p.remindDays} min={7} max={60} suffix=" ngày" onChange={(v) => setPrefs({ remindDays: v })} /></div></div>}
    </Group>
  )
}

export function AppGroup({ extra }: { extra?: React.ReactNode }) {
  const p = usePrefs()
  const [news, setNews] = useState(false)
  const [msg, setMsg] = useState('')
  const isNew = p.seenVersion !== BUILD_ID
  return (
    <>
      <Group title="Ứng dụng">
        <Row icon={Gift} color="#e0262d" title="Có gì mới" desc={isNew ? 'Có tính năng mới, chạm để xem' : 'Bạn đã xem bản mới nhất'} dot={isNew} onClick={() => { setNews(true); setPrefs({ seenVersion: BUILD_ID }) }} />
        <Row icon={RefreshCw} color="#1d5fe0" title="Kiểm tra cập nhật" desc={msg || 'App tự cập nhật, không cần cài lại'} onClick={async () => { const r = await navigator.serviceWorker?.getRegistration(); await r?.update().catch(() => {}); setMsg(!navigator.onLine ? 'Đang mất mạng – sẽ kiểm tra lại khi có mạng' : r?.waiting || r?.installing ? 'Đang tải bản mới…' : 'Bạn đang dùng bản mới nhất') }} />
        <Row icon={Info} color="#64748b" title={`${BRAND.name} ${BRAND.version}`} desc={`Bản dựng ${new Date(__BUILD_TIME__).toLocaleString('vi-VN')}`} />
        {extra}
      </Group>
      <Sheet open={news} onClose={() => setNews(false)} title="Có gì mới">
        <ul className="space-y-2 text-[14px] text-ink">{NEWS.map((n) => <li key={n} className="flex gap-2"><Check className="w-4 h-4 text-[#15803d] mt-1 shrink-0" />{n}</li>)}</ul>
      </Sheet>
    </>
  )
}
