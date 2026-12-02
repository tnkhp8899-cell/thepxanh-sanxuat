// Mảng kinh doanh (business unit): Rọ đá (làm chung với đối tác), Nhập khẩu (riêng), Sale. Chỉ chủ sửa.
// (1) % phân bổ chi phí chung (văn phòng, điện, xe…) cho từng mảng; (2) tỷ lệ góp vốn từng mảng → báo cáo chia lãi.
import { useEffect, useState } from 'react'
import { Plus, Save, Trash2 } from 'lucide-react'
import { Field, Toolbar } from '../../ui/ops'
import { toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { Live, Loader, refreshAll, useSx } from '../_shared/crud'
import { MANG_OPTS } from '../../core/mang'

type Gop = { ten: string; pct: number }
type Cfg = { phanBo: Record<string, number>; gopVon: Record<string, Gop[]> }
export default function MangPage() {
  const { data, loading, err, reload } = useSx<never>('cau-hinh'), [c, setC] = useState<Cfg>({ phanBo: {}, gopVon: {} }), [busy, setBusy] = useState(false)
  useEffect(() => { if (data?.mang) setC({ phanBo: { ...(data.mang.phanBo ?? {}) }, gopVon: JSON.parse(JSON.stringify(data.mang.gopVon ?? {})) }) }, [data])
  const tongPb = Object.values(c.phanBo).reduce((a, x) => a + (Number(x) || 0), 0)
  const luu = async () => {
    if (tongPb > 100) return toast('Tổng % phân bổ vượt 100%', 'err')
    for (const [k, g] of Object.entries(c.gopVon)) { const t = g.reduce((a, x) => a + (Number(x.pct) || 0), 0); if (t > 100) return toast(`Góp vốn ${k}: tổng vượt 100%`, 'err') }
    setBusy(true); try { await sx.postPath('cau-hinh', { k: 'mang', v: c }); toast('Đã lưu'); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  const setGop = (k: string, f: (g: Gop[]) => Gop[]) => setC((o) => ({ ...o, gopVon: { ...o.gopVon, [k]: f(o.gopVon[k] ?? []) } }))
  return <Loader loading={loading} err={err} reload={reload}>
    <Live text="Mỗi nhân viên, phiếu thu chi, quỹ, kho, đơn hàng, đầu tư đều gắn một mảng; lãi lỗ tính riêng từng mảng. Dữ liệu cũ đã gán mặc định Rọ đá." />
    <section className="card p-3 mb-3"><h3 className="font-semibold mb-1">Phân bổ chi phí chung</h3>
      <p className="text-[12.5px] text-muted mb-2">Phiếu thu chi chọn mảng “Chung” (văn phòng, điện, xe…) sẽ chia cho các mảng theo %. Phần còn lại ({Math.max(0, 100 - tongPb)}%) để ở dòng “Chung” của báo cáo.</p>
      <div className="grid sm:grid-cols-3 gap-3">{MANG_OPTS.map((m) => <Field key={m.v} label={`${m.l} (%)`}><input className="input" type="number" inputMode="decimal" min={0} max={100} value={c.phanBo[m.v] ?? ''} onChange={(e) => setC((o) => ({ ...o, phanBo: { ...o.phanBo, [m.v]: e.target.value === '' ? 0 : Number(e.target.value) } }))} /></Field>)}</div>
      <p className={`text-[13px] mt-1 ${tongPb > 100 ? 'text-[#d9262c]' : 'text-muted'}`}>Tổng: {tongPb}%</p></section>
    <section className="card p-3 mb-3"><h3 className="font-semibold mb-1">Tỷ lệ góp vốn (chia lãi)</h3>
      <p className="text-[12.5px] text-muted mb-2">Lợi nhuận sau thuế của mảng × tỷ lệ = phần được chia. Vai trò “Đối tác” chỉ xem báo cáo mảng Rọ đá và bảng chia lãi này.</p>
      {MANG_OPTS.map((m) => { const g = c.gopVon[m.v] ?? [], t = g.reduce((a, x) => a + (Number(x.pct) || 0), 0); return <div key={m.v} className="mb-3"><b className="text-[13.5px]">{m.l}</b>{g.length > 0 && <span className={`ml-2 text-[12.5px] ${t > 100 ? 'text-[#d9262c]' : 'text-muted'}`}>tổng {t}%</span>}
        {g.map((x, i) => <div key={i} className="flex flex-wrap items-end gap-2 mt-1"><Field label="Bên góp vốn"><input className="input" value={x.ten} onChange={(e) => setGop(m.v, (a) => a.map((y, j) => (j === i ? { ...y, ten: e.target.value } : y)))} /></Field>
          <Field label="Tỷ lệ (%)"><input className="input !w-28" type="number" inputMode="decimal" value={x.pct} onChange={(e) => setGop(m.v, (a) => a.map((y, j) => (j === i ? { ...y, pct: Number(e.target.value) || 0 } : y)))} /></Field>
          <button type="button" className="icon-btn" aria-label="Xoá bên góp vốn" onClick={() => setGop(m.v, (a) => a.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button></div>)}
        <button type="button" className="btn-ghost btn-sm mt-1" onClick={() => setGop(m.v, (a) => [...a, { ten: '', pct: 0 }])}><Plus className="w-4 h-4" />Thêm bên góp vốn</button></div> })}
    </section>
    <Toolbar><button type="button" disabled={busy} className="btn-primary btn-md" onClick={luu}><Save className="w-4 h-4" />Lưu</button></Toolbar>
  </Loader>
}
