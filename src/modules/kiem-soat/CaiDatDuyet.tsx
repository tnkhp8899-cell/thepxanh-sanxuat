// Ngưỡng duyệt nhiều cấp (lưu trong Tham số › duyet): mỗi loại bật/tắt, các cấp "từ X đồng → vai trò duyệt", giảm giá: % dưới giá bán.
import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Field } from '../../ui/ops'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { Live } from '../_shared/crud'

type Buoc = { tu: number; vai_tro: string[] }
type Cfg = Record<string, { bat: boolean; pct?: number; buoc: Buoc[] }>
const MAC: Cfg = { 'chi-tien': { bat: true, buoc: [{ tu: 20_000_000, vai_tro: [] }, { tu: 100_000_000, vai_tro: ['giam-doc'] }] }, 'ung-luong': { bat: true, buoc: [{ tu: 0, vai_tro: [] }, { tu: 5_000_000, vai_tro: ['giam-doc'] }] }, 'giam-gia': { bat: true, pct: 10, buoc: [{ tu: 0, vai_tro: ['giam-doc'] }] } }
const TEN: Record<string, string> = { 'chi-tien': 'Phiếu chi tiền (thu chi)', 'ung-luong': 'Ứng lương', 'giam-gia': 'Giảm giá trên đơn (đơn giá thấp hơn giá bán)' }
const VT = [['giam-doc', 'Giám đốc'], ['ke-toan', 'Kế toán'], ['quan-doc', 'Quản đốc'], ['thu-kho', 'Thủ kho'], ['sale', 'Sale']]
export default function CaiDatDuyet() {
  const [ts, setTs] = useState<Record<string, any> | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { sx.getPath<Record<string, any>>('cau-hinh').then((c) => setTs(c['tham-so'])).catch((e) => toast(explainError(e), 'err')) }, [])
  if (!ts) return <p className="text-muted text-sm py-6">Đang tải…</p>
  const cfg: Cfg = Object.fromEntries(Object.entries(MAC).map(([k, v]) => [k, { ...v, ...(ts.duyet?.[k] || {}) }]))
  const set = (k: string, v: Partial<Cfg[string]>) => setTs({ ...ts, duyet: { ...cfg, [k]: { ...cfg[k], ...v } } })
  const luu = async () => { setBusy(true); try { setTs((await sx.postPath<Record<string, any>>('cau-hinh', { k: 'tham-so', v: { ...ts, duyet: cfg } }))['tham-so']); toast('Đã lưu ngưỡng duyệt') } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  return <div className="max-w-4xl"><Live text="Số cấp = số dòng có ngưỡng ≤ số tiền. Vai trò trống = mọi người có quyền Duyệt ở mục đó. Chủ công ty luôn duyệt được; chủ tự lập phiếu không cần duyệt." />
    {Object.keys(MAC).map((k) => <section key={k} className="card p-4 mb-3">
      <div className="flex items-center justify-between gap-2"><b>{TEN[k]}</b><label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="w-5 h-5" checked={cfg[k].bat} onChange={(e) => set(k, { bat: e.target.checked })} />Bật</label></div>
      {k === 'giam-gia' && <Field label="Cần duyệt khi đơn giá thấp hơn giá bán quá (%)"><input className="input !w-28" type="number" value={cfg[k].pct ?? 10} onChange={(e) => set(k, { pct: +e.target.value })} /></Field>}
      {cfg[k].buoc.map((b, i) => <div key={i} className="flex flex-wrap items-end gap-3 mt-2 border-t border-line pt-2">
        <span className="font-semibold text-[13px] min-w-14">Cấp {i + 1}</span>
        <Field label={k === 'giam-gia' ? 'Từ số tiền giảm (đ)' : 'Từ số tiền (đ)'}><input className="input !w-40" type="number" value={b.tu} onChange={(e) => set(k, { buoc: cfg[k].buoc.map((x, j) => (j === i ? { ...x, tu: +e.target.value } : x)) })} /></Field>
        <span className="flex flex-wrap gap-x-3 gap-y-1 min-h-11 items-center">{VT.map(([v, l]) => <label key={v} className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" className="w-4 h-4" checked={b.vai_tro.includes(v)} onChange={(e) => set(k, { buoc: cfg[k].buoc.map((x, j) => (j === i ? { ...x, vai_tro: e.target.checked ? [...x.vai_tro, v] : x.vai_tro.filter((y) => y !== v) } : x)) })} />{l}</label>)}</span>
        <button type="button" className="btn-ghost btn-sm" aria-label="Xoá cấp" onClick={() => set(k, { buoc: cfg[k].buoc.filter((_, j) => j !== i) })}><Trash2 className="w-4 h-4" /></button>
      </div>)}
      <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => set(k, { buoc: [...cfg[k].buoc, { tu: (cfg[k].buoc.at(-1)?.tu || 0) * 2 || 1_000_000, vai_tro: ['giam-doc'] }] })}><Plus className="w-4 h-4" />Thêm cấp</button>
    </section>)}
    <div className="flex justify-end"><button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void luu()}>Lưu ngưỡng duyệt</button></div>
  </div>
}
