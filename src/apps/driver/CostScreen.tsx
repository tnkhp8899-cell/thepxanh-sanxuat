import { NoVehicle } from './parts'
import { useRef, useState } from 'react'
import { Fuel, Ticket, Box, Image as ImageIcon, Camera, Plus, Send, ShieldCheck, Sparkles, X, Loader2, RotateCw } from 'lucide-react'
import { explainError } from '../../ui/kit'
import { useDriverCtx } from './ctx'
import { Header, Flash, useFlash } from './parts'
import { addCosts, lastFuelPrice } from '../../modules/costs/service'
import { recognizeReceipt, type OcrResult } from '../../modules/ai/ocr'
import { compressImage } from '../../ui/image'
import { useDirtyForm } from '../../core/forms'
import { hhmm, num } from '../../core/format'
import type { Cost } from '../../core/types'

const parse = (s: string) => Number(s.replace(/\./g, '').replace(',', '.')) || 0
const fmtMoney = (s: string) => { const d = s.replace(/\D/g, ''); return d ? num(Number(d)) : '' }

export default function CostScreen() {
  const { vehicle } = useDriverCtx()
  if (!vehicle) return <NoVehicle title="Chi phí" />
  return <CostScreenInner />
}
function CostScreenInner() {
  const { driver, vehicle, tenantId, s } = useDriverCtx()
  const initPrice = num(lastFuelPrice(tenantId, vehicle!.id))
  const [liters, setLiters] = useState(''), [price, setPrice] = useState(initPrice), [toll, setToll] = useState(''), [repair, setRepair] = useState('')
  const [photos, setPhotos] = useState<string[]>([])
  const [ocr, setOcr] = useState<OcrResult | null>(null), [ocrBusy, setOcrBusy] = useState<string>('')
  const [ocrErr, setOcrErr] = useState<{ cause: string; img: string } | null>(null)
  const [flash, setFlash] = useFlash()
  const fileRef = useRef<HTMLInputElement>(null)
  const total = Math.round(parse(liters) * parse(price))
  const dirty = !!(liters || toll || repair || photos.length)
  useDirtyForm('cost', dirty)
  const runningTrip = s.trips.find((t) => t.driverId === driver.id && t.status === 'running')

  const runOcr = async (img: string) => {
    setOcrBusy('Đang tải mô hình AI…'); setOcr(null); setOcrErr(null)
    try {
      const r = await recognizeReceipt(img, (p, st) => setOcrBusy(st.includes('recogn') ? `AI đang đọc hoá đơn… ${Math.round(p * 100)}%` : 'Đang tải mô hình tiếng Việt (lần đầu ~10MB)…'))
      setOcr(r)
      if (r.liters) setLiters(String(r.liters).replace('.', ','))
      if (r.unitPrice) setPrice(num(r.unitPrice))
      if (!r.liters && r.total && r.unitPrice) setLiters(String(Math.round((r.total / r.unitPrice) * 100) / 100).replace('.', ','))
    } catch (e) { setOcrErr({ img, cause: !navigator.onLine ? 'Đang mất mạng – lần đầu cần mạng để tải mô hình AI (~10MB).' : explainError(e) }) }
    setOcrBusy('')
  }
  const submit = async () => {
    const base = { tenantId, vehicleId: vehicle!.id, driverId: driver.id, tripId: runningTrip?.id, receipts: photos }
    const items: Omit<Cost, 'id' | 'updatedAt' | 'synced' | 'date'>[] = []
    if (total > 0) items.push({ ...base, type: 'fuel', liters: parse(liters), unitPrice: parse(price), amount: total, ocrText: ocr?.text })
    if (parse(toll) > 0) items.push({ ...base, type: 'toll', amount: parse(toll), receipts: [] })
    if (parse(repair) > 0) items.push({ ...base, type: 'repair', amount: parse(repair), receipts: [] })
    if (!items.length) return setFlash('Vui lòng nhập ít nhất một khoản chi phí')
    const fuel = items.find((c) => c.type === 'fuel')
    if (fuel) { // chống gian lận: vị trí điện thoại lúc đổ dầu vs vị trí xe (hộp đen GPS) cùng thời điểm
      const g = await import('../../modules/hr/service').then((m) => m.getGPS()).catch(() => null)
      Object.assign(fuel, { time: hhmm(), fillLat: g?.lat, fillLng: g?.lng, gpsLat: vehicle!.lat, gpsLng: vehicle!.lng })
    }
    addCosts(items)
    setLiters(''); setToll(''); setRepair(''); setPhotos([]); setOcr(null); setPrice(num(parse(price)))
    setFlash(navigator.onLine ? `Đã gửi báo cáo ${num(items.reduce((a, c) => a + c.amount, 0))}đ` : 'Đã lưu trên máy, sẽ tự gửi khi có mạng')
  }

  return (
    <div>
      <Header title="Báo chi phí" back />
      <div className="px-3.5">
        <div className="card px-3.5 py-4">
          <div className="flex items-center gap-3.5">
            <span className="w-12 h-12 rounded-full bg-[#e8f0ff] flex items-center justify-center"><Fuel className="w-6 h-6 text-primary" /></span>
            <div><div className="text-[17px] font-bold text-ink">Đổ dầu</div><div className="text-[12.5px] text-muted">Nhập thông tin chi phí đổ dầu</div></div>
          </div>
          <div className="grid grid-cols-2 min-[400px]:grid-cols-3 gap-2 mt-4">
            <label className="text-[12px] text-ink">Số lít (lít)<input className="input mt-1.5 text-[13px]" inputMode="decimal" placeholder="VD: 120" value={liters} onChange={(e) => setLiters(e.target.value.replace(/[^\d,.]/g, ''))} /></label>
            <label className="text-[12px] text-ink">Đơn giá (VNĐ)<input className="input mt-1.5 text-[13px]" inputMode="numeric" placeholder="VD: 19.850" value={price} onChange={(e) => setPrice(fmtMoney(e.target.value))} /></label>
            <label className="text-[12px] text-ink col-span-2 min-[400px]:col-span-1">Thành tiền (VNĐ)<input className="input mt-1.5 text-[13px] bg-[#f7f9fc] font-semibold text-primary placeholder:text-[#9aa3b2] placeholder:font-normal" readOnly placeholder="Tự tính" value={total ? num(total) : ''} /></label>
          </div>
          <div className="text-right text-[12px] text-muted mt-2">Tổng = Số lít × Đơn giá{price === initPrice && !liters ? ' · đơn giá lần trước' : ''}</div>
          <div className="border-t border-line mt-3 pt-3 space-y-3">
            <Row icon={<Ticket className="w-5 h-5" />} label="Phí cầu đường" value={toll} set={setToll} />
            <Row icon={<Box className="w-5 h-5" />} label="Sửa chữa" value={repair} set={setRepair} />
          </div>
          <div className="border-t border-line mt-3 pt-3">
            <div className="flex items-start gap-3"><ImageIcon className="w-5 h-5 text-ink mt-0.5" /><div><div className="text-[14px] text-ink">Hóa đơn / biên nhận</div><div className="text-[12px] text-muted">(Tối đa 3 ảnh)</div></div></div>
            {photos.length < 3 && <button onClick={() => fileRef.current?.click()} className="mt-3 w-full h-[92px] rounded-xl border-2 border-dashed border-[#cdd4df] flex items-center justify-center gap-4 text-ink">
              <Camera className="w-9 h-9" strokeWidth={1.4} /><span className="flex flex-col items-center text-[13px]"><Plus className="w-5 h-5" />Chụp / Chọn ảnh</span>
            </button>}
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const d = await compressImage(f, 1400, 0.8); setPhotos((p) => [...p, d]); runOcr(d) } e.target.value = '' }} />
            {photos.length > 0 && <div className="flex gap-2 mt-2">{photos.map((p, i) => <div key={i} className="relative"><img src={p} className="w-16 h-16 object-cover rounded-lg border border-line" /><button onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 bg-ink text-white rounded-full p-0.5"><X className="w-3 h-3" /></button></div>)}</div>}
            <div className="mt-2.5 rounded-lg bg-[#f4f7ff] border border-[#dbe5ff] px-3 py-2 text-[12.5px]">
              <div className="flex items-center gap-1.5 font-semibold text-primary"><Sparkles className="w-4 h-4" />AI đọc hoá đơn</div>
              {ocrErr ? <div role="alert" className="mt-1 text-[#b91c1c]"><b>Không đọc được hoá đơn.</b> Nguyên nhân: {ocrErr.cause} <button type="button" className="btn-primary inline-flex items-center gap-1.5 min-h-10 px-3 mt-1.5 text-[13px]" onClick={() => runOcr(ocrErr.img)}><RotateCw className="w-4 h-4" />Thử lại</button></div>
                : ocrBusy ? <div className="flex items-center gap-2 text-muted mt-1"><Loader2 className="w-4 h-4 animate-spin" />{ocrBusy}</div>
                : ocr ? <div className="mt-1 text-ink">Đọc được: {ocr.liters ? <b>{num(ocr.liters, 2)} lít</b> : '—'} · {ocr.unitPrice ? <b>{num(ocr.unitPrice)}đ/lít</b> : '—'} · {ocr.total ? <b>{num(ocr.total)}đ</b> : '—'} <span className="text-muted">(độ tin cậy {Math.round(ocr.confidence)}%)</span><details className="mt-1"><summary className="text-muted cursor-pointer">Xem chữ nhận dạng</summary><pre className="whitespace-pre-wrap text-[11px] text-muted max-h-32 overflow-auto">{ocr.text}</pre></details></div>
                : <div className="text-muted mt-0.5">Chụp hoá đơn để tự điền số lít, đơn giá.</div>}
            </div>
          </div>
        </div>
        <button onClick={submit} className="btn-accent w-full h-[50px] mt-3 text-[17px] flex items-center justify-center gap-2.5 shadow-[0_4px_12px_rgba(245,124,31,.3)]"><Send className="w-5 h-5" />Gửi báo cáo</button>
        <div className="flex items-center justify-center gap-1.5 text-[12px] text-ink mt-2.5 mb-4"><ShieldCheck className="w-4 h-4 text-white" fill="#22a447" />Dữ liệu được bảo mật và lưu trữ an toàn.</div>
      </div>
      <Flash msg={flash} />
    </div>
  )
}
function Row({ icon, label, value, set }: { icon: React.ReactNode; label: string; value: string; set: (s: string) => void }) {
  return <label className="flex items-center gap-3"><span className="text-ink">{icon}</span><span className="flex-1 text-[14px] text-ink">{label}</span><input className="input !w-[132px] text-[13px]" inputMode="numeric" placeholder="0" value={value} onChange={(e) => set(fmtMoney(e.target.value))} /></label>
}
