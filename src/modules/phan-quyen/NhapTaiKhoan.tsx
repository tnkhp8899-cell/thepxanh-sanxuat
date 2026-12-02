// Nhập tài khoản nhân viên hàng loạt: dán danh sách (Họ tên; SĐT; Bộ phận; Chức vụ; Vai trò; Hạng mục) → mật khẩu ban đầu NGẪU NHIÊN
// sinh trên máy này (chỉ hiện 1 lần cho chủ in/gửi tay), bắt đổi ở lần đăng nhập đầu. Mật khẩu gốc không gửi lên máy chủ.
import { useState } from 'react'
import { Printer, Upload } from 'lucide-react'
import { DataTable, Toolbar } from '../../ui/ops'
import { toast, explainError } from '../../ui/kit'
import { call } from '../../core/api'
import { normPhone } from '../../core/store'
import { refreshAll, type Row } from '../_shared/crud'
import { keyCua, matKhauNgauNhien } from './index'
import { MANG_OPTS } from '../../core/mang'

const mangTu = (s: string) => s.split(/[,+/]/).map((x) => x.trim().toLowerCase()).map((x) => MANG_OPTS.find((m) => m.v === x || m.l.toLowerCase() === x)?.v).filter(Boolean)
export default function NhapTaiKhoan() {
  const [txt, setTxt] = useState(''), [kq, setKq] = useState<Row[]>([]), [busy, setBusy] = useState(false)
  const chay = async () => {
    const dong = txt.split(/\r?\n/).map((l) => l.split(/[;\t]/).map((x) => x.trim())).filter((c) => c[0])
    if (!dong.length) return toast('Dán danh sách trước', 'err')
    setBusy(true)
    try {
      const rows = await Promise.all(dong.map(async ([ten, sdt, bo_phan, chuc_vu, vai_tro, mang]) => { const mk = matKhauNgauNhien(), p = normPhone(sdt || ''); return { ten, sdt: p, bo_phan, chuc_vu, vai_tro, mang: mangTu(mang || ''), mk, key: await keyCua(p, mk) } }))
      const r = await call<{ items: Row[]; tao: number }>('POST', '/tai-khoan/nhap', { rows: rows.map(({ mk, ...x }) => x) })
      setKq(r.items.map((x, i) => ({ ...x, id: String(i), mk: x.ok ? rows[i].mk : '' }))); toast(`Đã tạo ${r.tao}/${rows.length} tài khoản`); refreshAll()
    } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  return <>
    <p className="text-[13px] text-muted mb-2">Mỗi dòng một người, cách nhau bằng dấu chấm phẩy hoặc Tab (dán thẳng từ Excel): <b>Họ tên; SĐT; Bộ phận; Chức vụ; Vai trò; Hạng mục</b>. Vai trò: giam-doc, ke-toan, quan-doc, thu-kho, sale, cong-nhan, doi-tac (hoặc tên vai trò). Hạng mục: ro-da, nhap-khau, sale (trống = theo vai trò, mặc định Rọ đá).</p>
    <textarea className="input min-h-40 font-mono text-[13px]" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={'Nguyễn Văn A; 0912345678; san-xuat; Thợ hàn; cong-nhan; ro-da'} />
    <Toolbar><button type="button" disabled={busy} className="btn-primary btn-md" onClick={chay}><Upload className="w-4 h-4" />{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</button>
      {kq.some((x) => x.mk) && <button type="button" className="btn-ghost btn-md" onClick={() => window.print()}><Printer className="w-4 h-4" />In danh sách mật khẩu</button>}</Toolbar>
    {kq.length > 0 && <><p className="text-[13px] text-[var(--warn)] mb-1">Mật khẩu ban đầu chỉ hiện lần này (không lưu ở đâu). Gửi tay cho từng người; họ phải đổi ngay ở lần đăng nhập đầu.</p>
      <DataTable rows={kq} cols={[{ h: 'Dòng', r: (r) => r.dong }, { h: 'Họ tên', r: (r) => r.ten }, { h: 'SĐT', r: (r) => r.sdt }, { h: 'Kết quả', r: (r) => (r.ok ? <span className="pill pill-ok">Đã tạo – {r.vai_tro}</span> : <span className="pill pill-bad">{r.loi}</span>) }, { h: 'Mật khẩu ban đầu', r: (r) => <code>{r.mk}</code> }]} /></>}
  </>
}
