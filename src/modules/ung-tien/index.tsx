// Ứng tiền: NV xin trên app /nv hoặc quản lý lập hộ → duyệt / từ chối → chi tiền (sinh phiếu chi) → tự trừ vào lương tháng trừ.
import { useState } from 'react'
import { StatRow } from '../../ui/StatRow'
import { Check, Plus, Wallet, X } from 'lucide-react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { Sheet, toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { FormSheet, Live, Loader, nameOf, refreshAll, today, useOpts, useSx, type Row } from '../_shared/crud'

const TT: Record<string, [string, string]> = { cho: ['Chờ duyệt', 'pill-warn'], duyet: ['Đã duyệt – chờ chi', 'pill-info'], 'da-chi': ['Đã chi', 'pill-ok'], 'tu-choi': ['Từ chối', 'pill-bad'] }
export default function UngTienPage() {
  const { items, loading, err, reload } = useSx<Row>('ung-tien'), nv = useOpts('nhan-vien'), quy = useOpts('quy')
  const [moi, setMoi] = useState(false), [chi, setChi] = useState<Row | null>(null), [qid, setQ] = useState(''), [ngay, setNgay] = useState(today())
  const act = async (r: Row, a: 'duyet' | 'tu-choi') => { try { const x = await sx.postPath<Row>(`ung-tien/${r.id}/${a}`, {}); toast(a === 'tu-choi' ? 'Đã từ chối' : x.xong === false ? 'Đã duyệt cấp này – chờ cấp sau (Giám sát › Duyệt)' : 'Đã duyệt'); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  const doChi = async () => { if (!chi || !qid) return toast('Chọn quỹ chi', 'err'); try { await sx.postPath(`ung-tien/${chi.id}/chi`, { quy_id: qid, ngay }); toast('Đã chi – đã sinh phiếu chi, sẽ trừ vào lương'); setChi(null); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  return <><div className="pt-2"><StatRow trang="ung-tien" /></div><Live text="Đã chi → trừ vào lương của tháng trừ (tháng đã chốt lương thì sang tháng sau)." />
    <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}><Plus className="w-4 h-4" />Lập phiếu ứng hộ</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Chưa có phiếu ứng." cols={[
      { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Nhân viên', r: (r) => nameOf(nv, r.nhan_vien_id) }, { h: 'Số tiền', num: true, r: (r) => num(r.so_tien) }, { h: 'Lý do', r: (r) => r.ly_do ?? '' },
      { h: 'Trừ lương tháng', r: (r) => r.thang_tru ?? '' }, { h: 'Trạng thái', r: (r) => <span className={`pill ${(TT[r.trang_thai] ?? TT.cho)[1]}`}>{(TT[r.trang_thai] ?? TT.cho)[0]}</span> },
      { h: '', r: (r) => <span className="flex gap-1">{r.trang_thai === 'cho' && <><button type="button" className="btn-primary btn-sm" onClick={() => act(r, 'duyet')}><Check className="w-4 h-4" />Duyệt</button><button type="button" className="btn-ghost btn-sm" onClick={() => act(r, 'tu-choi')}><X className="w-4 h-4" />Từ chối</button></>}
        {r.trang_thai === 'duyet' && <button type="button" className="btn-primary btn-sm" onClick={() => { setChi(r); setQ(quy[0]?.v ?? '') }}><Wallet className="w-4 h-4" />Chi tiền</button>}</span> }]} /></Loader>
    <FormSheet open={moi} title="Lập phiếu ứng hộ nhân viên" init={{ ngay: today() }} onClose={() => setMoi(false)} submitLabel="Tạo phiếu (chờ duyệt)"
      fields={[{ k: 'nhan_vien_id', label: 'Nhân viên', type: 'select', opts: nv, req: true }, { k: 'ngay', label: 'Ngày', type: 'date' }, { k: 'so_tien', label: 'Số tiền (đ)', type: 'number', req: true }, { k: 'ly_do', label: 'Lý do', full: true }]}
      onSubmit={(b) => sx.create('ung-tien', b)} />
    <Sheet open={!!chi} onClose={() => setChi(null)} title={`Chi ứng ${num(chi?.so_tien ?? 0)} đ`}>
      <div className="grid sm:grid-cols-2 gap-3"><Field label="Chi từ quỹ *"><select className="input" value={qid} onChange={(e) => setQ(e.target.value)}>{quy.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="Ngày chi"><input className="input" type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} /></Field></div>
      <div className="flex justify-end gap-2 mt-4"><button type="button" className="btn-ghost btn-md" onClick={() => setChi(null)}>Huỷ</button><button type="button" className="btn-primary btn-md" onClick={doChi}>Chi tiền</button></div>
    </Sheet></>
}
