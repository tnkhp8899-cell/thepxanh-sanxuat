// Hạng mục kinh doanh của công ty đang chọn: Rọ đá, Nhập khẩu, Sale (+ "Chung"). Chỉ chủ sửa.
// % phân bổ chi phí chung (văn phòng, điện, xe…) cho từng hạng mục → lãi lỗ từng hạng mục.
import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Field, Toolbar } from '../../ui/ops'
import { toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { Live, Loader, refreshAll, useSx } from '../_shared/crud'
import { MANG_TAT_CA } from '../../core/mang'

type Cfg = { phanBo: Record<string, number>; bat?: string[] }
export default function MangPage() {
  const { data, loading, err, reload } = useSx<never>('cau-hinh'), [c, setC] = useState<Cfg>({ phanBo: {} }), [busy, setBusy] = useState(false)
  useEffect(() => { if (data?.mang) setC({ phanBo: { ...(data.mang.phanBo ?? {}) }, bat: Array.isArray(data.mang.bat) && data.mang.bat.length ? [...data.mang.bat] : MANG_TAT_CA.map((m) => m.v) }) }, [data])
  const tongPb = Object.values(c.phanBo).reduce((a, x) => a + (Number(x) || 0), 0)
  const luu = async () => {
    if (tongPb > 100) return toast('Tổng % phân bổ vượt 100%', 'err')
    if (!c.bat?.length) return toast('Bật ít nhất một hạng mục', 'err')
    setBusy(true); try { await sx.postPath('cau-hinh', { k: 'mang', v: c }); toast('Đã lưu'); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  return <Loader loading={loading} err={err} reload={reload}>
    <Live text="Mỗi nhân viên (hạng mục chính, chia tỷ lệ nếu làm nhiều), phiếu thu chi, quỹ, kho, đơn hàng, đầu tư đều gắn một hạng mục; lãi lỗ tính riêng từng hạng mục. Dữ liệu cũ đã gán mặc định Rọ đá." />
    <section className="card p-3 mb-3"><h3 className="font-semibold mb-1">Hạng mục bật ở công ty này</h3>
      <p className="text-[12.5px] text-muted mb-2">Tắt hạng mục công ty không làm: ẩn khỏi menu, ô chọn và báo cáo (dữ liệu cũ vẫn giữ). Thêm hạng mục mới: xem tài liệu “Thêm hạng mục kinh doanh mới”.</p>
      <div className="flex flex-wrap gap-4">{MANG_TAT_CA.map((m) => <label key={m.v} className="flex items-center gap-2 min-h-11"><input type="checkbox" className="w-5 h-5" checked={!!c.bat?.includes(m.v)} onChange={(e) => setC((o) => ({ ...o, bat: e.target.checked ? [...(o.bat ?? []), m.v] : (o.bat ?? []).filter((x) => x !== m.v) }))} />{m.l}</label>)}</div></section>
    <section className="card p-3 mb-3"><h3 className="font-semibold mb-1">Phân bổ chi phí chung</h3>
      <p className="text-[12.5px] text-muted mb-2">Phiếu thu chi chọn hạng mục “Chung” (văn phòng, điện, xe…) sẽ chia cho các hạng mục theo %. Phần còn lại ({Math.max(0, 100 - tongPb)}%) để ở dòng “Chung” của báo cáo.</p>
      <div className="grid sm:grid-cols-3 gap-3">{MANG_TAT_CA.filter((m) => c.bat?.includes(m.v)).map((m) => <Field key={m.v} label={`${m.l} (%)`}><input className="input" type="number" inputMode="decimal" min={0} max={100} value={c.phanBo[m.v] ?? ''} onChange={(e) => setC((o) => ({ ...o, phanBo: { ...o.phanBo, [m.v]: e.target.value === '' ? 0 : Number(e.target.value) } }))} /></Field>)}</div>
      <p className={`text-[13px] mt-1 ${tongPb > 100 ? 'text-[#d9262c]' : 'text-muted'}`}>Tổng: {tongPb}%</p></section>
    <Toolbar><button type="button" disabled={busy} className="btn-primary btn-md" onClick={luu}><Save className="w-4 h-4" />Lưu</button></Toolbar>
  </Loader>
}
