// Admin: tất cả tài khoản đã đăng ký (mọi công ty) – duyệt, khoá / mở khoá, đổi vai trò. Máy chủ: server/quan-tri-tk.js.
import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { call, ApiError } from '../../core/api'
import { ROLE_LABEL } from '../../core/perm'
import type { Role } from '../../core/types'
import { toast } from '../../ui/kit'

type Tk = { id: string; ten_dang_nhap: string; ten: string; vai_tro: Role; cong_ty: string; ngay_tao: number; trang_thai: 'cho-duyet' | 'hoat-dong' | 'da-khoa' }
const TT = { 'cho-duyet': ['Chờ duyệt', 'pill-warn'], 'hoat-dong': ['Hoạt động', 'pill-ok'], 'da-khoa': ['Đã khoá', 'pill-bad'] } as const
const ngay = (t: number) => { if (!t) return '—'; const d = new Date(t + 7 * 3600e3).toISOString(); return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ${d.slice(11, 16)}` }

export default function TatCaTaiKhoan() {
  const [ds, setDs] = useState<Tk[] | null>(null), [hien, setHien] = useState(false), [busy, setBusy] = useState('')
  const tai = useCallback(async () => {
    try { const r = await call<{ items: Tk[] }>('GET', '/quan-tri/tai-khoan'); setDs(r.items); setHien(true) }
    catch (x) { if (x instanceof ApiError && x.status === 403) setHien(false); else toast(String((x as Error).message || x), 'err') }
  }, [])
  useEffect(() => { void tai() }, [tai])
  if (!hien || !ds) return null
  const lam = async (u: Tk, body: Record<string, string>, ok: string) => {
    setBusy(u.id)
    try { await call('PATCH', '/quan-tri/tai-khoan/' + u.id, body); toast(ok); await tai() } catch (x) { toast(String((x as Error).message || x), 'err') } finally { setBusy('') }
  }
  const cho = ds.filter((u) => u.trang_thai === 'cho-duyet').length
  return (
    <section className="mt-4">
      <h3 className="font-bold text-ink text-[13px] uppercase tracking-wide mb-1.5 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-primary" />Tất cả tài khoản đã đăng ký ({ds.length}){cho > 0 && <span className="pill pill-warn">{cho} chờ duyệt</span>}</h3>
      <p className="text-[12.5px] text-muted mb-1.5">Chỉ admin thấy mục này. Công ty tự đăng ký ở trang Đăng ký sẽ ở trạng thái “Chờ duyệt” cho tới khi admin bấm Duyệt.</p>
      <div className="card overflow-x-auto"><table className="w-full text-[13px]">
        <thead><tr className="text-left text-muted text-[12px]"><th className="p-2">Tên đăng nhập</th><th className="p-2">Tên hiển thị</th><th className="p-2">Công ty</th><th className="p-2">Vai trò</th><th className="p-2">Ngày tạo</th><th className="p-2">Trạng thái</th><th className="p-2">Thao tác</th></tr></thead>
        <tbody className="divide-y divide-line">{ds.map((u) => <tr key={u.id}>
          <td className="p-2 font-medium">{u.ten_dang_nhap || '—'}</td><td className="p-2">{u.ten || '—'}</td><td className="p-2">{u.cong_ty}</td>
          <td className="p-2"><select aria-label={`Vai trò của ${u.ten}`} className="input !w-auto !min-h-9 text-[13px]" value={u.vai_tro} disabled={busy === u.id} onChange={(e) => lam(u, { role: e.target.value }, 'Đã đổi vai trò')}>{u.vai_tro === 'owner' && <option value="owner">{ROLE_LABEL.owner}</option>}{Object.entries(ROLE_LABEL).filter(([r]) => r !== 'owner').map(([r, l]) => <option key={r} value={r}>{l}</option>)}</select></td>
          <td className="p-2 whitespace-nowrap">{ngay(u.ngay_tao)}</td>
          <td className="p-2"><span className={`pill ${TT[u.trang_thai][1]}`}>{TT[u.trang_thai][0]}</span></td>
          <td className="p-2 whitespace-nowrap">
            {u.trang_thai === 'cho-duyet' && <button type="button" className="btn-primary btn-sm" disabled={busy === u.id} onClick={() => lam(u, { hanh_dong: 'duyet' }, 'Đã duyệt – tài khoản đăng nhập được')}>Duyệt</button>}
            {u.trang_thai === 'hoat-dong' && <button type="button" className="btn-ghost btn-sm" disabled={busy === u.id} onClick={() => confirm(`Khoá tài khoản chủ ${u.ten} (${u.cong_ty})?`) && lam(u, { hanh_dong: 'khoa' }, 'Đã khoá')}>Khoá</button>}
            {u.trang_thai === 'da-khoa' && <button type="button" className="btn-ghost btn-sm" disabled={busy === u.id} onClick={() => lam(u, { hanh_dong: 'mo-khoa' }, 'Đã mở khoá')}>Mở khoá</button>}
          </td></tr>)}</tbody></table></div>
    </section>
  )
}
