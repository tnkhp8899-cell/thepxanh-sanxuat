// Nhật ký thao tác (chỉ đọc – cơ sở dữ liệu chặn sửa/xoá): ai, lúc nào, làm gì, trước → sau. Lọc ngày, bảng, hành động, người, từ khoá.
import { useState } from 'react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { Live, Loader, today, useSx, type Row } from '../_shared/crud'

const HD: Record<string, string> = { tao: 'Tạo', sua: 'Sửa', xoa: 'Xoá', duyet: 'Duyệt', 'tu-choi': 'Từ chối', chot: 'Chốt', chi: 'Chi tiền', gui: 'Gửi' }
const gio = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1')
const BO = new Set(['updated_at', 'id', 'tenant_id', 'deleted'])
/** Chỉ các cột đổi: a → b. */
function thayDoi(r: Row) {
  let t: Record<string, any> = {}, s: Record<string, any> = {}; try { t = r.truoc ? JSON.parse(r.truoc) : {} } catch { /* rỗng */ } try { s = r.sau ? JSON.parse(r.sau) : {} } catch { /* rỗng */ }
  const ks = [...new Set([...Object.keys(t || {}), ...Object.keys(s || {})])].filter((k) => !BO.has(k) && JSON.stringify(t?.[k]) !== JSON.stringify(s?.[k]))
  const v = (x: unknown) => (x == null || x === '' ? '∅' : typeof x === 'object' ? JSON.stringify(x) : String(x)).slice(0, 40)
  return ks.slice(0, 6).map((k) => (r.hanh_dong === 'tao' ? `${k}: ${v(s?.[k])}` : `${k}: ${v(t?.[k])} → ${v(s?.[k])}`)).join(' · ') + (ks.length > 6 ? ` · +${ks.length - 6} cột` : '')
}
export default function NhatKy() {
  const [tu, setTu] = useState(today()), [den, setDen] = useState(today()), [bang, setBang] = useState(''), [hd, setHd] = useState(''), [tim, setTim] = useState('')
  const qs = new URLSearchParams({ tu, den, ...(bang ? { bang } : {}), ...(hd ? { hanh_dong: hd } : {}), ...(tim ? { q: tim } : {}) }).toString()
  const { items, loading, err, reload } = useSx<Row>('nhat-ky?' + qs)
  return <><Live text="Nhật ký chỉ ghi thêm: không ai sửa / xoá được, kể cả chủ. Tối đa 500 dòng mỗi lần xem – thu hẹp ngày nếu cần." />
    <Toolbar>
      <Field label="Từ ngày"><input className="input" type="date" value={tu} onChange={(e) => setTu(e.target.value)} /></Field>
      <Field label="Đến ngày"><input className="input" type="date" value={den} onChange={(e) => setDen(e.target.value)} /></Field>
      <Field label="Bảng"><input className="input !w-36" placeholder="vd thu-chi" value={bang} onChange={(e) => setBang(e.target.value.trim())} /></Field>
      <Field label="Hành động"><select className="input" value={hd} onChange={(e) => setHd(e.target.value)}><option value="">Tất cả</option>{Object.entries(HD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <Field label="Tìm trong nội dung"><input className="input !w-44" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="mã, số phiếu…" /></Field>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Không có thao tác trong khoảng này." cols={[
      { h: 'Lúc (giờ VN)', r: (r) => gio(r.at) }, { h: 'Người', r: (r) => r.ten_nguoi || r.user_id || 'Hệ thống' }, { h: 'Bảng', r: (r) => r.bang },
      { h: 'Hành động', r: (r) => <span className={`pill ${r.hanh_dong === 'xoa' ? 'pill-bad' : r.hanh_dong === 'sua' ? 'pill-warn' : 'pill-info'}`}>{HD[r.hanh_dong] || r.hanh_dong}</span> },
      { h: 'Thay đổi', r: (r) => <span className="text-[12.5px] break-all">{thayDoi(r)}</span> },
    ]} /></Loader></>
}
