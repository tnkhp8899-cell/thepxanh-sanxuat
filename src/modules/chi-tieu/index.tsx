// Ngân sách & chỉ tiêu tháng: đặt kế hoạch (doanh thu, lãi gộp, LNST, sản lượng, chi phí) cho toàn công ty hoặc từng hạng mục → so thực tế (KQKD tháng).
// Thu: so với tiến độ tháng (KH × phần tháng đã qua); chi: so với cả tháng. Ngưỡng vàng ở Tham số (khGanDat, khChiPhi). API /sx/chi-tieu, /sx/chi-tieu/sao-chep.
import { useEffect, useState } from 'react'
import { Copy, Save, Target } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { Live, Loader, monthNow, refreshAll, useSx, type Row } from '../_shared/crud'
import { CHI_TIEU } from '../../../shared/dot-cuoi.js'

const CLS: Record<string, string> = { xanh: 'pill-ok', vang: 'pill-warn', do: 'pill-bad' }
const NHAN: Record<string, Record<string, string>> = { thu: { xanh: 'Đạt tiến độ', vang: 'Gần đạt', do: 'Chậm' }, chi: { xanh: 'Trong ngân sách', vang: 'Vượt nhẹ', do: 'Vượt ngân sách' } }
const so = (v: string) => (v === '' || v === '-' ? v : Number(v).toLocaleString('vi-VN'))
const truoc = (th: string) => { const [y, m] = th.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}` }
export default function ChiTieuPage() {
  return <Hub base="/owner/chi-tieu" label="Ngân sách & chỉ tiêu" sections={[{ k: 'thang', label: 'Chỉ tiêu tháng', icon: Target, el: () => <ChiTieu /> }]} />
}
function ChiTieu() {
  const [th, setTh] = useState(monthNow()), [mang, setMang] = useState('cong_ty'), { data, loading, err, reload } = useSx<Row>('chi-tieu?thang=' + th)
  const [kh, setKh] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false)
  const ds: Row[] = data?.items ?? [], cua = (k: string) => ds.find((r) => r.mang === mang && r.chi_so === k)
  useEffect(() => { setKh(Object.fromEntries(CHI_TIEU.map((c) => [c.k, cua(c.k)?.ke_hoach != null ? String(cua(c.k)!.ke_hoach) : '']))) }, [data, mang]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast(ok); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  const rows = CHI_TIEU.map((c) => ({ id: c.k, ...c, r: cua(c.k) }))
  const dv = (c: { dv?: string }, v: number) => (c.dv === 'kg' ? num(v) + ' kg' : num(v))
  return <><Live text={`Tháng đã qua ${data?.tien_do_thang ?? 0}%. Doanh thu, lãi, sản lượng so với tiến độ tháng; chi phí so với cả tháng. Số thực tế lấy từ Lãi lỗ theo hạng mục.`} />
    <Toolbar>
      <Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => e.target.value && setTh(e.target.value)} /></Field>
      <Field label="Phạm vi"><select className="input !w-[220px]" value={mang} onChange={(e) => setMang(e.target.value)}>{((data?.mang ?? [{ id: 'cong_ty', ten: 'Toàn công ty' }]) as Row[]).map((m) => <option key={m.id} value={m.id}>{m.ten}</option>)}</select></Field>
      <button type="button" className="btn-ghost btn-md self-end" disabled={busy} onClick={() => void run(() => sx.postPath('chi-tieu/sao-chep', { tu: truoc(th), den: th }), 'Đã chép chỉ tiêu tháng trước (giữ dòng đã có)')}><Copy className="w-4 h-4" />Chép từ tháng trước</button>
      <button type="button" className="btn-primary btn-md self-end ml-auto" disabled={busy} onClick={() => void run(() => sx.postPath('chi-tieu', { thang: th, mang, dong: CHI_TIEU.map((c) => ({ chi_so: c.k, gia_tri: kh[c.k] === '' ? null : Number(kh[c.k]) })) }), 'Đã lưu chỉ tiêu')}><Save className="w-4 h-4" />Lưu chỉ tiêu</button>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} cols={[
      { h: 'Chỉ tiêu', r: (c) => <b>{c.ten}</b> },
      { h: 'Kế hoạch', num: true, r: (c) => <input className="input !w-[118px] sm:!w-[150px] text-right" inputMode="numeric" aria-label={'Kế hoạch ' + c.ten} value={so(kh[c.k] ?? '')} placeholder="—" onChange={(e) => setKh((o) => ({ ...o, [c.k]: e.target.value.replace(/[^\d-]/g, '') }))} /> },
      { h: 'Thực tế', num: true, r: (c) => (c.r ? dv(c, c.r.thuc_te) : '—') }, { h: '% KH', num: true, r: (c) => (c.r ? `${num(c.r.pct, 1)}%` : '—') },
      { h: 'Dự kiến cả tháng', num: true, r: (c) => (c.r?.du_kien != null ? dv(c, c.r.du_kien) : '—') },
      { h: 'Đánh giá', r: (c) => (c.r ? <span className={`pill ${CLS[c.r.mau]}`}>{NHAN[c.loai][c.r.mau]}</span> : <span className="text-muted">Chưa đặt</span>) },
    ]} /></Loader></>
}
