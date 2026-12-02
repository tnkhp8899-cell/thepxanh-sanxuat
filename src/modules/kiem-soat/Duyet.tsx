// Danh sách yêu cầu duyệt (đề nghị chi, ứng lương, giảm giá): mỗi yêu cầu cần N cấp theo số tiền; nút Duyệt chỉ hiện khi đến lượt mình.
import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { vnd } from '../../core/format'
import { toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { Live, Loader, refreshAll, useSx, type Row } from '../_shared/crud'

const TT: Record<string, [string, string]> = { cho: ['Chờ duyệt', 'pill-warn'], duyet: ['Đã duyệt đủ cấp', 'pill-ok'], 'tu-choi': ['Từ chối', 'pill-bad'], huy: ['Đã huỷ', 'pill-mute'] }
const VT: Record<string, string> = { 'giam-doc': 'Giám đốc', 'ke-toan': 'Kế toán', 'quan-doc': 'Quản đốc', 'thu-kho': 'Thủ kho', sale: 'Sale' }
const gio = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2')
export default function Duyet() {
  const [tt, setTt] = useState('cho'), [loai, setLoai] = useState('')
  const { items, loading, err, reload } = useSx<Row>(`duyet?trang_thai=${tt}${loai ? '&loai=' + loai : ''}`)
  const lam = async (r: Row, a: 'duyet' | 'tu-choi') => {
    const ghi = a === 'tu-choi' ? prompt('Lý do từ chối') : ''; if (a === 'tu-choi' && !ghi) return
    try { const x = await sx.postPath<Row>(`duyet/${r.id}/${a}`, { ghi_chu: ghi }); toast(a === 'tu-choi' ? 'Đã từ chối' : x.xong ? 'Đã duyệt đủ cấp' : `Đã duyệt cấp ${r.cap + 1} – chuyển cấp ${r.cap + 2}`); refreshAll() } catch (e) { toast(explainError(e), 'err') }
  }
  return <><Live text="Phiếu chi từ ngưỡng, ứng lương, giảm giá sâu trên đơn phải qua đủ cấp. Người lập không tự duyệt phiếu của mình. Mọi bước ghi nhật ký." />
    <Toolbar>
      <Field label="Trạng thái"><select className="input" value={tt} onChange={(e) => setTt(e.target.value)}><option value="cho">Đang chờ</option><option value="xong">Đã xử lý</option><option value="tat-ca">Tất cả</option></select></Field>
      <Field label="Loại"><select className="input" value={loai} onChange={(e) => setLoai(e.target.value)}><option value="">Mọi loại</option><option value="chi-tien">Đề nghị chi tiền</option><option value="ung-luong">Ứng lương</option><option value="giam-gia">Giảm giá trên đơn</option></select></Field>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty={tt === 'cho' ? 'Không có yêu cầu chờ duyệt.' : 'Chưa có.'} cols={[
      { h: 'Lúc', r: (r) => gio(r.updated_at) }, { h: 'Loại', r: (r) => <b>{r.ten_loai}</b> }, { h: 'Nội dung', r: (r) => <span className="text-[13px]">{r.ly_do || r.du_lieu?.noi_dung || ''}</span> },
      { h: 'Số tiền', num: true, r: (r) => (r.so_tien != null ? vnd(r.so_tien) : '') }, { h: 'Người lập', r: (r) => r.ten_nguoi_tao || '' },
      { h: 'Cấp', r: (r) => <span title={r.lich_su.map((l: Row) => `Cấp ${l.cap}: ${l.ten} ${l.ket_qua === 'duyet' ? 'duyệt' : 'từ chối'}${l.ghi_chu ? ' – ' + l.ghi_chu : ''}`).join('\n')}>{Math.min(r.cap, r.cap_can)}/{r.cap_can}{r.trang_thai === 'cho' && r.vai_tro_cap_sau?.length ? <span className="text-muted text-[12px]"> · cấp {r.cap + 1}: {r.vai_tro_cap_sau.map((v: string) => VT[v] || v).join(', ')}</span> : null}</span> },
      { h: 'Trạng thái', r: (r) => <span className={`pill ${(TT[r.trang_thai] ?? TT.cho)[1]}`}>{(TT[r.trang_thai] ?? TT.cho)[0]}</span> },
      { h: '', r: (r) => (r.duoc_duyet ? <span className="flex gap-1"><button type="button" className="btn-primary btn-sm" onClick={() => lam(r, 'duyet')}><Check className="w-4 h-4" />Duyệt cấp {r.cap + 1}</button><button type="button" className="btn-ghost btn-sm" onClick={() => lam(r, 'tu-choi')}><X className="w-4 h-4" />Từ chối</button></span> : null) },
    ]} /></Loader></>
}
