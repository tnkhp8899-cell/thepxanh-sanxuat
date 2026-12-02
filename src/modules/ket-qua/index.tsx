// Kết quả kinh doanh tháng: toàn công ty + từng mảng (Rọ đá / Nhập khẩu / Sale / chung), chi phí chung phân bổ theo % cài đặt,
// chia lãi theo tỷ lệ góp vốn (người có quyền "xem chia lãi"), khoá sổ tháng. Số 0 = chưa có dữ liệu, không bịa số.
import { useState } from 'react'
import { Lock, LockOpen, TrendingUp, Handshake } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { DONG_KQKD } from '../../../shared/kqkd.js'
import { Live, Loader, monthNow, refreshAll, useSx, type Row } from '../_shared/crud'
import { dacBiet } from '../../core/quyen'

export default function KetQuaPage() {
  return <Hub base="/owner/ket-qua" label="Lãi lỗ" sections={[
    { k: 'kqkd', label: 'Lãi lỗ theo mảng', icon: TrendingUp, el: () => <Kqkd /> },
    { k: 'chia-lai', label: 'Chia lãi theo vốn góp', icon: Handshake, el: () => <ChiaLai />, hidden: dacBiet('xem-chia-lai') === false },
    { k: 'khoa-so', label: 'Khoá sổ tháng', icon: Lock, el: () => <KhoaSo />, hidden: dacBiet('khoa-so') === false },
  ]} />
}
const useKq = (th: string) => useSx<Row>('kqkd?thang=' + th)
function Kqkd() {
  const [th, setTh] = useState(monthNow()), { data, loading, err, reload } = useKq(th)
  const cot = [{ id: 'cong_ty', ten: data?.mang?.length === 1 ? 'Tổng (mảng được xem)' : 'Toàn công ty', ...(data?.cong_ty ?? {}) }, ...((data?.mang ?? []) as Row[])]
  const rows = DONG_KQKD.map(([k, ten, dam]) => ({ id: k, k, ten, dam }))
  return <><Live text="Chi phí chung (văn phòng, điện, xe…) chia cho từng mảng theo % ở Cài đặt chung › Mảng & chia lãi." />
    <Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={rows} rowCls={(r) => (r.dam ? 'hl' : '')} cols={[{ h: 'Chỉ tiêu', r: (r) => (r.dam ? <b>{r.ten}</b> : r.ten) },
        ...cot.map((c) => ({ h: c.ten, num: true, r: (r: Row) => { const v = (c as Row)[r.k] ?? 0; return r.dam ? <b>{num(v)}</b> : num(v) } }))]} />
      {(data?.ghi_chu ?? []).map((g: string) => <p key={g} className="text-[12.5px] text-muted mt-1">• {g}</p>)}
    </Loader></>
}
function ChiaLai() {
  const [th, setTh] = useState(monthNow()), { data, loading, err, reload } = useKq(th)
  return <><Live text="Lợi nhuận sau thuế của mảng × tỷ lệ góp vốn. Tỷ lệ nhập ở Cài đặt chung › Mảng & chia lãi." />
    <Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      {!(data?.chia_lai ?? []).length && <p className="text-muted text-sm">Chưa có mảng nào khai báo góp vốn.</p>}
      {((data?.chia_lai ?? []) as Row[]).map((c) => <div key={c.mang} className="card p-3 mb-3">
        <h3 className="font-semibold">{c.ten}: LN sau thuế tháng {num(c.lnst)} đ</h3>
        {c.chua_nhap && <p className="text-[13px] text-[var(--warn)] my-1">Chưa nhập tỷ lệ góp vốn – số chia đang là 0.</p>}
        <DataTable rows={(c.ds as Row[]).map((x, i) => ({ ...x, id: String(i) }) as Row)} cols={[{ h: 'Bên góp vốn', r: (r) => r.ten }, { h: 'Tỷ lệ', num: true, r: (r) => `${num(r.pct, 1)}%` }, { h: 'Được chia', num: true, r: (r) => <b>{num(r.so_tien)}</b> }]} />
      </div>)}
    </Loader></>
}
function KhoaSo() {
  const { items, loading, err, reload } = useSx<Row>('khoa-so'), [th, setTh] = useState(monthNow())
  const go = async (thang: string, khoa: boolean) => { if (!confirm(khoa ? `Khoá sổ tháng ${thang}? Mọi chứng từ của tháng sẽ không thêm/sửa/xoá được.` : `Mở khoá tháng ${thang}?`)) return; try { await sx.postPath('khoa-so', { thang, khoa: khoa ? 1 : 0 }); toast(khoa ? 'Đã khoá sổ' : 'Đã mở khoá'); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  return <><Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field><button type="button" className="btn-primary btn-md" onClick={() => go(th, true)}><Lock className="w-4 h-4" />Khoá sổ</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items.map((r) => ({ ...r, id: r.thang }) as Row)} empty="Chưa khoá tháng nào." cols={[{ h: 'Tháng', r: (r) => <b>{r.thang}</b> }, { h: 'Trạng thái', r: (r) => <span className={`pill ${r.khoa ? 'pill-bad' : 'pill-ok'}`}>{r.khoa ? 'Đã khoá' : 'Mở'}</span> },
      { h: '', r: (r) => (r.khoa ? <button type="button" className="btn-ghost btn-sm" onClick={() => go(r.thang, false)}><LockOpen className="w-4 h-4" />Mở khoá</button> : <button type="button" className="btn-ghost btn-sm" onClick={() => go(r.thang, true)}><Lock className="w-4 h-4" />Khoá</button>) }]} /></Loader></>
}
