// Andon: sự cố xưởng đang mở (đỏ, số phút) + báo mới + đóng khi xử lý xong; lịch sử theo kỳ. Công nhân báo từ app NV (/sx/toi/andon).
import { useEffect, useState } from 'react'
import { CheckCircle2, Siren } from 'lucide-react'
import { DataTable, RangePicker, Toolbar, useRange } from '../../ui/ops'
import { viDate } from '../../core/format'
import { sx } from '../../core/sx-api'
import { FormSheet, Loader, useOpts, useSx, type Row } from '../_shared/crud'

export const LOAI = [{ v: 'dung-may', l: 'Dừng máy' }, { v: 'thieu-vat-tu', l: 'Thiếu vật tư' }, { v: 'chat-luong', l: 'Chất lượng' }, { v: 'an-toan', l: 'An toàn' }, { v: 'khac', l: 'Khác' }]
export const LY_DO = ['Hỏng cơ khí', 'Mất điện / sự cố điện', 'Đứt dây', 'Chờ dây / vật tư', 'Đổi khuôn / chỉnh máy', 'Lỗi chất lượng', 'Thiếu người', 'Bảo trì đột xuất']
const gio = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
const ngay = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
const phut = (a: number, b: number) => { const p = Math.round((b - a) / 60000); return p >= 60 ? `${Math.floor(p / 60)} giờ ${p % 60} phút` : `${p} phút` }
export default function Andon() {
  const mo = useSx<Row>('andon?mo=1'), { from, to, set } = useRange('m'), ls = useSx<Row>(`andon?tu=${from}&den=${to}`), may = useOpts('may'), le = useOpts('lenh', (r) => r.so)
  const [moi, setMoi] = useState(false), [dong, setDong] = useState<Row | null>(null), [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => { setNow(Date.now()); mo.reload() }, 60000); return () => clearInterval(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const L = (v: string) => LOAI.find((x) => x.v === v)?.l ?? v
  return <>
    <Toolbar>
      <button type="button" className="btn-primary btn-md" style={{ background: "#d9262c", borderColor: "#d9262c" }} onClick={() => setMoi(true)}><Siren className="w-4 h-4" />Báo sự cố</button>
      <span className="text-[12.5px] text-muted ml-auto">{mo.items.length} đang mở · tự tải lại mỗi phút</span>
    </Toolbar>
    <Loader loading={mo.loading} err={mo.err} reload={mo.reload}>
      {mo.items.length ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-3">{mo.items.map((a) => <div key={a.id} className="card px-3 py-2 border-l-[3px] border-l-[var(--bad)] text-[12.5px]">
        <div className="flex items-center gap-1.5"><Siren className="w-4 h-4 text-[var(--bad)]" /><b className="text-[13px]">{a.may_ma ? `${a.may_ma} · ` : ''}{L(a.loai)}</b><span className="ml-auto font-semibold text-[var(--bad)]">{phut(a.bat_dau, now)}</span></div>
        <div>{a.ly_do || '—'}{a.lenh_so ? ` · lệnh ${a.lenh_so}` : ''}{a.cong_doan ? ` · ${a.cong_doan}` : ''}</div>
        <div className="flex items-center gap-2 mt-1 text-muted">Từ {gio(a.bat_dau)} · {a.nguoi_bao_ten ?? ''}{a.dung_may ? ' · máy dừng' : ''}<button type="button" className="btn-ghost btn-sm ml-auto" onClick={() => setDong(a)}><CheckCircle2 />Đã xử lý</button></div>
      </div>)}</div> : <div className="card px-3 py-2 mb-3 text-[12.5px] text-[var(--ok)]">Không có sự cố đang mở.</div>}
    </Loader>
    <Toolbar><b className="text-[13px] self-center mr-2">Lịch sử</b><RangePicker from={from} to={to} on={set} /></Toolbar>
    <Loader loading={ls.loading} err={ls.err} reload={ls.reload}><DataTable rows={ls.items} empty="Chưa có sự cố trong kỳ." cols={[
      { h: 'Ngày', r: (a) => viDate(ngay(a.bat_dau)) }, { h: 'Giờ', r: (a) => `${gio(a.bat_dau)}${a.ket_thuc ? '–' + gio(a.ket_thuc) : ''}` }, { h: 'Máy', r: (a) => a.may_ma ?? '' }, { h: 'Loại', r: (a) => L(a.loai) },
      { h: 'Lý do', r: (a) => a.ly_do ?? '' }, { h: 'Dừng', num: true, r: (a) => (a.ket_thuc ? phut(a.bat_dau, a.ket_thuc) : <b className="text-[var(--bad)]">đang mở</b>) }, { h: 'Xử lý', r: (a) => a.xu_ly ?? '' }, { h: 'Người báo', r: (a) => a.nguoi_bao_ten ?? '' },
    ]} /></Loader>
    <FormSheet open={moi} title="Báo sự cố (andon)" init={{ loai: 'dung-may' }} onClose={() => setMoi(false)} submitLabel="Báo ngay"
      fields={[{ k: 'loai', label: 'Loại', type: 'select', opts: LOAI, req: true }, { k: 'may_id', label: 'Máy', type: 'select', opts: may, hint: 'Bắt buộc khi dừng máy / thiếu vật tư' }, { k: 'ly_do', label: 'Lý do', hint: LY_DO.join(' · ') }, { k: 'lenh_id', label: 'Lệnh đang chạy', type: 'select', opts: le }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]}
      onSubmit={(b) => sx.create('andon', b)} />
    <FormSheet open={!!dong} title={`Đóng sự cố${dong?.may_ma ? ' – ' + dong.may_ma : ''}`} init={{ ly_do: dong?.ly_do ?? '' }} onClose={() => setDong(null)} submitLabel="Đã xử lý xong"
      fields={[{ k: 'ly_do', label: 'Lý do (chốt để thống kê)', hint: LY_DO.join(' · ') }, { k: 'xu_ly', label: 'Đã xử lý thế nào', type: 'area' }]}
      onSubmit={(b) => sx.postPath(`andon/${encodeURIComponent(dong!.id)}/xong`, b)} />
  </>
}
