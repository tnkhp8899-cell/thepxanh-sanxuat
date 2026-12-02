// Kết quả kinh doanh tháng của công ty đang chọn: toàn công ty + từng hạng mục (Rọ đá / Nhập khẩu / Sale / chung),
// chi phí chung phân bổ theo % cài đặt, khoá sổ tháng. Số 0 = chưa có dữ liệu, không bịa số.
import { lazy, useState } from 'react'
import { Lock, LockOpen, Percent, TrendingUp } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { DONG_KQKD } from '../../../shared/kqkd.js'
import { Live, Loader, monthNow, refreshAll, useSx, type Row } from '../_shared/crud'
import { dacBiet } from '../../core/quyen'
const LaiGop = lazy(() => import('./LaiGop'))

export default function KetQuaPage() {
  return <Hub base="/owner/ket-qua" label="Lãi lỗ" sections={[
    { k: 'kqkd', label: 'Lãi lỗ theo hạng mục', icon: TrendingUp, el: () => <Kqkd /> },
    { k: 'lai-gop', label: 'Lãi gộp theo mặt hàng', icon: Percent, el: () => <LaiGop />, hidden: dacBiet('xem-gia-von') === false },
    { k: 'khoa-so', label: 'Khoá sổ tháng', icon: Lock, el: () => <KhoaSo />, hidden: dacBiet('khoa-so') === false },
  ]} />
}
const useKq = (th: string) => useSx<Row>('kqkd?thang=' + th)
function Kqkd() {
  const [th, setTh] = useState(monthNow()), { data, loading, err, reload } = useKq(th)
  const cot = [{ id: 'cong_ty', ten: data?.mang?.length === 1 ? 'Tổng (hạng mục được xem)' : 'Toàn công ty', ...(data?.cong_ty ?? {}) }, ...((data?.mang ?? []) as Row[])]
  const rows = DONG_KQKD.map(([k, ten, dam]) => ({ id: k, k, ten, dam }))
  return <><Live text="Chi phí chung (văn phòng, điện, xe…) chia cho từng hạng mục theo % ở Cài đặt chung › Hạng mục kinh doanh." />
    <Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={rows} rowCls={(r) => (r.dam ? 'hl' : '')} cols={[{ h: 'Chỉ tiêu', r: (r) => (r.dam ? <b>{r.ten}</b> : r.ten) },
        ...cot.map((c) => ({ h: c.ten, num: true, r: (r: Row) => { const v = (c as Row)[r.k] ?? 0; return r.dam ? <b>{num(v)}</b> : num(v) } }))]} />
      {(data?.ghi_chu ?? []).map((g: string) => <p key={g} className="text-[12.5px] text-muted mt-1">• {g}</p>)}
    </Loader></>
}
function KhoaSo() {
  const { items, loading, err, reload } = useSx<Row>('khoa-so'), [th, setTh] = useState(monthNow())
  const go = async (thang: string, khoa: boolean) => { if (!confirm(khoa ? `Khoá sổ tháng ${thang}? Mọi chứng từ của tháng sẽ không thêm/sửa/xoá được.` : `Mở khoá tháng ${thang}?`)) return; try { await sx.postPath('khoa-so', { thang, khoa: khoa ? 1 : 0 }); toast(khoa ? 'Đã khoá sổ' : 'Đã mở khoá'); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  return <><Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field><button type="button" className="btn-primary btn-md" onClick={() => go(th, true)}><Lock className="w-4 h-4" />Khoá sổ</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items.map((r) => ({ ...r, id: r.thang }) as Row)} empty="Chưa khoá tháng nào." cols={[{ h: 'Tháng', r: (r) => <b>{r.thang}</b> }, { h: 'Trạng thái', r: (r) => <span className={`pill ${r.khoa ? 'pill-bad' : 'pill-ok'}`}>{r.khoa ? 'Đã khoá' : 'Mở'}</span> },
      { h: '', r: (r) => (r.khoa ? <button type="button" className="btn-ghost btn-sm" onClick={() => go(r.thang, false)}><LockOpen className="w-4 h-4" />Mở khoá</button> : <button type="button" className="btn-ghost btn-sm" onClick={() => go(r.thang, true)}><Lock className="w-4 h-4" />Khoá</button>) }]} /></Loader></>
}
