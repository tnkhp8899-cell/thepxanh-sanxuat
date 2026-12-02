// App nhân viên › Hồ sơ: báo cáo tháng (tự gửi 07:00 ngày 1 + quản lý gửi tay) → xem / tải PDF; ảnh bằng chứng đã chụp.
// Ảnh: nén trên máy (WebP ~1600px) → lưu kho ảnh máy chủ → gắn phiếu. Chỉ lưu làm bằng chứng, KHÔNG đọc chữ tự động.
import { useEffect, useRef, useState } from 'react'
import { Camera, FileDown } from 'lucide-react'
import { sx } from '../../core/sx-api'
import { call } from '../../core/api'
import { compressToWebp, photoURL } from '../../core/photos'
import { viDate } from '../../core/format'
import { explainError, toast } from '../../ui/kit'
import { currentUser } from '../../core/store'
import { xuatPdfBaoCaoNv } from '../_shared/bao-cao-nv'

const maAnh = () => Array.from(crypto.getRandomValues(new Uint8Array(15)), (b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[b & 63]).join('')
const pos = () => new Promise<{ lat?: number; lng?: number }>((ok) => { if (!navigator.geolocation) return ok({}); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok({}), { timeout: 6000, maximumAge: 60000 }) })

/** Nút chụp ảnh bằng chứng, gắn vào 1 phiếu của chính mình (bang + banGhiId) hoặc ảnh chung. */
export function ChupAnh({ bang = 'khac', banGhiId, nhan = 'Chụp ảnh', onXong }: { bang?: string; banGhiId?: string; nhan?: string; onXong?: () => void }) {
  const ref = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false)
  const chon = async (f?: File) => {
    if (!f) return; setBusy(true)
    try {
      const b = await compressToWebp(f), id = maAnh(), p = await pos()
      await call('PUT', '/media/' + id, undefined, { raw: b, type: b.type || 'image/webp', timeout: 60000 })
      await sx.postPath('toi/anh', { media_id: id, bang, ban_ghi_id: banGhiId, kich_thuoc: b.size, ...p })
      toast('Đã lưu ảnh'); onXong?.()
    } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false); if (ref.current) ref.current.value = '' }
  }
  return <><input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void chon(e.target.files?.[0])} />
    <button type="button" disabled={busy} className="btn-ghost btn-sm" onClick={() => ref.current?.click()}><Camera className="w-4 h-4" />{busy ? 'Đang gửi…' : nhan}</button></>
}
function Anh({ media }: { media: string }) {
  const [u, setU] = useState('')
  useEffect(() => { photoURL(media).then(setU).catch(() => {}) }, [media])
  return u ? <img src={u} alt="Ảnh đã chụp" className="w-full aspect-square object-cover rounded-lg" /> : <div className="w-full aspect-square rounded-lg bg-line/40" />
}
type Bc = { id: string; thang: string; kieu: string; gui_luc: number; da_xem_luc?: number }
const BANG: Record<string, string> = { 'san-luong': 'Báo sản lượng', 'cham-cong': 'Chấm công', 'giao-viec': 'Việc', 'ung-tien': 'Ứng tiền', khac: 'Ảnh chung' }
export function HoSo() {
  const [bc, setBc] = useState<Bc[]>([]), [anh, setAnh] = useState<{ id: string; media_id: string; bang: string; at: number; ghi_chu?: string }[]>([]), [busy, setBusy] = useState('')
  const load = () => { sx.getPath<{ items: Bc[] }>('toi/bao-cao').then((r) => setBc(r.items)).catch(() => {}); sx.getPath<{ items: any[] }>('toi/anh').then((r) => setAnh(r.items)).catch(() => {}) }
  useEffect(load, [])
  const tai = async (b: Bc) => {
    setBusy(b.id)
    try { const r = await sx.getPath<{ item: any }>('toi/bao-cao?id=' + b.id); await xuatPdfBaoCaoNv(r.item, r.item.cong_ty, currentUser()?.name); load() } catch (e) { toast(explainError(e), 'err') } finally { setBusy('') }
  }
  return <div className="space-y-3">
    <section className="card p-4"><b className="text-[15px]">Báo cáo tháng</b>
      <p className="text-[12.5px] text-muted">Tự gửi lúc 07:00 ngày 1 hằng tháng: công, sản lượng, lương của tháng trước.</p>
      {!bc.length ? <p className="text-muted text-[13px] mt-2">Chưa có báo cáo.</p> : <ul className="mt-2 divide-y divide-line">{bc.map((b) => <li key={b.id} className="py-2 flex items-center gap-2">
        <div className="flex-1 min-w-0"><div className="font-semibold text-[14px]">Tháng {b.thang.slice(5)}/{b.thang.slice(0, 4)}{!b.da_xem_luc && <span className="pill pill-info ml-2">Mới</span>}</div><div className="text-[12px] text-muted">{b.kieu === 'tu-dong' ? 'Tự gửi' : 'Quản lý gửi'} · {viDate(new Date(b.gui_luc + 7 * 3600e3).toISOString().slice(0, 10))}</div></div>
        <button type="button" disabled={busy === b.id} className="btn-primary btn-sm" onClick={() => void tai(b)}><FileDown className="w-4 h-4" />{busy === b.id ? 'Đang tạo…' : 'Tải PDF'}</button>
      </li>)}</ul>}
    </section>
    <section className="card p-4"><div className="flex items-center gap-2"><b className="text-[15px] flex-1">Ảnh bằng chứng</b><ChupAnh onXong={load} /></div>
      <p className="text-[12.5px] text-muted">Ảnh được nén trên máy rồi lưu trên máy chủ công ty. Gắn ảnh vào phiếu sản lượng ở mục Báo SL.</p>
      {!anh.length ? <p className="text-muted text-[13px] mt-2">Chưa có ảnh.</p> : <div className="grid grid-cols-3 gap-2 mt-2">{anh.map((a) => <figure key={a.id}><Anh media={a.media_id} /><figcaption className="text-[11px] text-muted mt-0.5 truncate">{BANG[a.bang] ?? a.bang} · {viDate(new Date(a.at + 7 * 3600e3).toISOString().slice(0, 10))}</figcaption></figure>)}</div>}
    </section>
  </div>
}
