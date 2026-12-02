// Chi tiết 1 nhân viên: ảnh bằng chứng đã chụp (gắn phiếu), lịch sử thay đổi đầy đủ (ai, lúc nào, trước → sau), báo cáo tháng đã gửi.
// Lịch sử lấy từ nhật ký chỉ-ghi (không sửa/xoá được); người không có quyền xem lương thì máy chủ đã bỏ các cột lương.
import { useEffect, useState } from 'react'
import { FileDown, History, Image as ImageIcon, Trash2 } from 'lucide-react'
import { Sheet } from '../../ui/kit'
import { Tabs } from '../../ui/ops'
import { sx } from '../../core/sx-api'
import { photoURL } from '../../core/photos'
import { explainError, toast } from '../../ui/kit'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { congTyPdf } from '../../core/pdf'
import { xuatPdfBaoCaoNv } from '../_shared/bao-cao-nv'
import type { Row } from '../_shared/crud'

const gio = (t: number) => new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const HD: Record<string, string> = { tao: 'Tạo', sua: 'Sửa', xoa: 'Xoá', duyet: 'Duyệt', 'tu-choi': 'Từ chối', chot: 'Chốt', gui: 'Gửi' }
const BANG: Record<string, string> = { 'nhan-vien': 'Hồ sơ', 'cham-cong': 'Chấm công', 'san-luong': 'Sản lượng', 'giao-viec': 'Giao việc', 'ung-tien': 'Ứng tiền', 'khoan-luong': 'Thưởng/phạt', anh: 'Ảnh', 'bang-luong': 'Bảng lương' }
const TEN: Record<string, string> = { ma: 'Mã', ten: 'Họ tên', sdt: 'SĐT', chuc_vu: 'Chức vụ', bo_phan: 'Bộ phận', mang: 'Hạng mục', kieu_luong: 'Kiểu lương', luong_ngay: 'Đơn giá công', luong_co_ban: 'Lương cố định', phu_cap_thang: 'Phụ cấp', hoa_hong_pct: 'Hoa hồng %', active: 'Đang làm', ngay_vao: 'Ngày vào', ngay_sinh: 'Ngày sinh', cccd: 'CCCD', dia_chi: 'Địa chỉ', user_id: 'Tài khoản app', ca_id: 'Ca', xuong_id: 'Xưởng', ghi_chu: 'Ghi chú', ngay: 'Ngày', vao: 'Vào', ra: 'Ra', cong: 'Công', sl_dat: 'SL đạt', sl_loi: 'SL lỗi', kg_can: 'Kg', so_tien: 'Số tiền', trang_thai: 'Trạng thái', bang: 'Gắn với', ban_ghi_id: 'Phiếu', nhan_vien_id: 'Nhân viên' }
const giaTri = (v: unknown) => (v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))
function doi(truoc: Record<string, unknown> | null, sau: Record<string, unknown> | null) {
  const ks = [...new Set([...Object.keys(truoc || {}), ...Object.keys(sau || {})])].filter((k) => !['updated_at', 'tenant_id', 'id', 'deleted'].includes(k))
  return ks.filter((k) => (truoc && truoc[k] != null && truoc[k] !== '') || (sau && sau[k] != null && sau[k] !== '')).slice(0, 12).map((k) => `${TEN[k] ?? k}: ${truoc && k in truoc ? giaTri(truoc[k]) + ' → ' : ''}${sau && k in sau ? giaTri(sau[k]) : '(bỏ)'}`)
}
function Anh({ media }: { media: string }) {
  const [u, setU] = useState('')
  useEffect(() => { photoURL(media).then(setU).catch(() => {}) }, [media])
  return u ? <a href={u} target="_blank" rel="noreferrer"><img src={u} alt="Ảnh nhân viên chụp" className="w-full aspect-square object-cover rounded-lg" /></a> : <div className="w-full aspect-square rounded-lg bg-line/40" />
}
export default function ChiTietNv({ nv, onClose }: { nv: Row; onClose: () => void }) {
  const { s, user } = useOwnerCtx(), [tab, setTab] = useState('lich-su'), [ls, setLs] = useState<Row[] | null>(null), [anh, setAnh] = useState<Row[] | null>(null), [bc, setBc] = useState<Row[] | null>(null), [err, setErr] = useState('')
  const load = () => {
    sx.getPath<{ items: Row[] }>('lich-su-nv?id=' + nv.id).then((r) => setLs(r.items)).catch((e) => setErr(explainError(e)))
    sx.getPath<{ items: Row[] }>('anh?nhan_vien_id=' + nv.id).then((r) => setAnh(r.items)).catch(() => setAnh([]))
    sx.getPath<{ items: Row[] }>('bao-cao-nv?nhan_vien_id=' + nv.id).then((r) => setBc(r.items)).catch(() => setBc([]))
  }
  useEffect(load, [nv.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const xoa = async (a: Row) => { if (!confirm('Xoá ảnh này? Việc xoá được ghi vào lịch sử.')) return; try { await sx.remove('anh', a.id); load() } catch (e) { toast(explainError(e), 'err') } }
  const pdf = async (b: Row) => { try { const r = await sx.getPath<{ item: any }>('bao-cao-nv/' + b.id); await xuatPdfBaoCaoNv({ thang: r.item.thang, du_lieu: r.item.du_lieu }, congTyPdf(s.tenant), user.name) } catch (e) { toast(explainError(e), 'err') } }
  return <Sheet open onClose={onClose} title={`${nv.ma} · ${nv.ten}`}>
    <Tabs v={tab} on={setTab} label="Chi tiết nhân viên" tabs={[{ k: 'lich-su', label: 'Lịch sử thay đổi', icon: History, cnt: ls?.length }, { k: 'anh', label: 'Ảnh đã chụp', icon: ImageIcon, cnt: anh?.length }, { k: 'bao-cao', label: 'Báo cáo tháng', icon: FileDown, cnt: bc?.length }]} />
    <div className="mt-3" data-testid="nv-chi-tiet">
      {err && <p className="text-[13px] text-[#d9262c]">{err}</p>}
      {tab === 'lich-su' && (!ls ? <p className="text-muted text-[13px]">Đang tải…</p> : !ls.length ? <p className="text-muted text-[13px]">Chưa có thay đổi nào.</p> :
        <ol className="space-y-2">{ls.map((r, i) => <li key={i} className="card p-2.5 text-[13px]">
          <div className="flex flex-wrap gap-x-2"><b>{HD[r.hanh_dong] ?? r.hanh_dong} · {BANG[r.bang] ?? r.bang}</b><span className="text-muted">{gio(r.at)} · {r.nguoi || r.vai_tro || 'hệ thống'}</span></div>
          <ul className="text-[12.5px] text-muted mt-1 break-words">{doi(r.truoc, r.sau).map((d) => <li key={d}>{d}</li>)}</ul>
        </li>)}</ol>)}
      {tab === 'anh' && (!anh ? <p className="text-muted text-[13px]">Đang tải…</p> : !anh.length ? <p className="text-muted text-[13px]">Nhân viên chưa chụp ảnh nào. Ảnh chỉ lưu làm bằng chứng.</p> :
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{anh.map((a) => <figure key={a.id} className="relative"><Anh media={a.media_id} />
          <figcaption className="text-[11.5px] text-muted mt-0.5">{BANG[a.bang] ?? 'Ảnh chung'} · {gio(a.at)}{a.ghi_chu ? ` · ${a.ghi_chu}` : ''}</figcaption>
          <button type="button" aria-label="Xoá ảnh" className="absolute top-1 right-1 p-1.5 rounded-md bg-white/90" onClick={() => void xoa(a)}><Trash2 className="w-4 h-4 text-[#d9262c]" /></button></figure>)}</div>)}
      {tab === 'bao-cao' && (!bc ? <p className="text-muted text-[13px]">Đang tải…</p> : !bc.length ? <p className="text-muted text-[13px]">Chưa gửi báo cáo tháng nào.</p> :
        <ul className="divide-y divide-line">{bc.map((b) => <li key={b.id} className="py-2 flex items-center gap-2 text-[13.5px]">
          <span className="flex-1">Tháng {b.thang} · {b.kieu === 'tu-dong' ? 'tự gửi 07:00' : `gửi tay${b.nguoi_gui ? ' bởi ' + b.nguoi_gui : ''}`} · {gio(b.gui_luc)}{b.da_xem_luc ? ' · đã xem' : ' · chưa xem'}</span>
          <button type="button" className="btn-ghost btn-sm" onClick={() => void pdf(b)}><FileDown className="w-4 h-4" />PDF</button></li>)}</ul>)}
    </div>
  </Sheet>
}
