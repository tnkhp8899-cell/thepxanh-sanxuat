// Chủ / điều độ: kết quả kiểm tra xe trước chuyến + lệnh sửa chữa (phụ tùng, tiền công, gara, trạng thái).
import { PrevRow, Studio } from '../../ui/Studio'
import { useMemo, useState } from 'react'
import { ClipboardCheck, ClipboardX, Plus, Trash2, Wrench, Coins } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, Field, Kpi, Select, Toolbar } from '../../ui/ops'
import { HoldButton, toast } from '../../ui/kit'
import { num, todayISO, tr, viDate } from '../../core/format'
import { can } from '../../core/perm'
import type { WorkOrder } from '../../core/types'
import { CHECKS, checkDef, completeWO, newWO, openWOs, saveWO, woFromItem, woTotal, WO_STATUS } from './service'

const PRI: Record<WorkOrder['priority'], { label: string; pill: string }> = { khan: { label: 'Khẩn – an toàn', pill: 'pill-bad' }, cao: { label: 'Cao', pill: 'pill-warn' }, thuong: { label: 'Thường', pill: 'pill-mute' } }
const KINDS = [...new Set([...CHECKS.map((c) => c.kind), 'Bảo dưỡng – thay dầu', 'Đăng kiểm', 'Sửa chữa khác'])]

export default function InspectPage() {
  const { s, user } = useOwnerCtx()
  const t = todayISO(), m = t.slice(0, 7), edit = can(s.tenant, user, 'a:trip')
  const [veh, setVeh] = useState(''), [open, setOpen] = useState<string | null>(null), [nv, setNv] = useState('')
  const ins = useMemo(() => s.inspections.filter((i) => !veh || i.vehicleId === veh).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)), [s, veh])
  const wos = useMemo(() => s.workOrders.filter((w) => !veh || w.vehicleId === veh).sort((a, b) => (a.status === 'xong' || a.status === 'huy' ? 1 : 0) - (b.status === 'xong' || b.status === 'huy' ? 1 : 0) || b.date.localeCompare(a.date)), [s, veh])
  const today = s.inspections.filter((i) => i.date === t), fail = today.filter((i) => !i.passed)
  const costM = s.workOrders.filter((w) => w.status === 'xong' && (w.doneDate ?? '').startsWith(m)).reduce((a, w) => a + woTotal(w), 0)
  const plate = (id: string) => s.vehicles.find((v) => v.id === id)?.plate ?? ''
  const mk = (i: typeof ins[number], key: string) => { const w = woFromItem(s, i, key, user.name); toast(`Đã tạo lệnh sửa chữa ${w.code}`); setOpen(w.id) }
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi icon={ClipboardCheck} color="#16a34a" label="Kiểm tra hôm nay" value={`${today.length}/${s.vehicles.length} xe`} sub={`${today.length - fail.length} đạt`} />
        <Kpi icon={ClipboardX} color="#dc2626" label="Không đạt" value={num(fail.length)} sub={fail.map((i) => plate(i.vehicleId)).join(', ') || 'Không có'} />
        <Kpi icon={Wrench} color="#ea580c" label="Lệnh sửa đang mở" value={num(openWOs(s).length)} sub={`${openWOs(s).filter((w) => w.priority === 'khan').length} khẩn`} />
        <Kpi icon={Coins} color="#7c3aed" label={`Chi phí sửa T${m.slice(5)}`} value={tr(costM)} sub="Đã vào sổ bảo dưỡng" />
      </div>
      <Toolbar><Select label="Xe" value={veh} on={setVeh} all="Tất cả xe" opts={s.vehicles.map((v) => ({ v: v.id, l: v.plate }))} />
        {edit && <div className="ml-auto flex items-end gap-2"><Select label="Xe cần sửa" value={nv} on={setNv} all="— chọn xe —" opts={s.vehicles.map((v) => ({ v: v.id, l: v.plate }))} /><button type="button" className="btn-primary btn-md" onClick={() => { if (!nv) return toast('Chọn xe', 'err'); const w = newWO(s, nv, user.name); setOpen(w.id) }}><Plus className="w-4 h-4" />Lệnh sửa chữa</button></div>}
      </Toolbar>
      <h2 className="font-bold text-ink mt-1 mb-2">Lệnh sửa chữa</h2>
      <DataTable importable={false} rows={wos} maxH="50vh" empty="Chưa có lệnh sửa chữa" onRow={(w) => setOpen(w.id)} cols={[
        { h: 'Số lệnh', r: (w) => <b>{w.code}</b> }, { h: 'Ngày', r: (w) => viDate(w.date) }, { h: 'Xe', r: (w) => <b>{plate(w.vehicleId)}</b> },
        { h: 'Nội dung', r: (w) => <span className="block max-w-[280px] whitespace-normal">{w.title}</span> }, { h: 'Gara', r: (w) => s.suppliers.find((x) => x.id === w.supplierId)?.name ?? '—' },
        { h: 'Phụ tùng + công', num: true, r: (w) => num(woTotal(w)) }, { h: 'Ưu tiên', r: (w) => <span className={`pill ${PRI[w.priority].pill}`}>{PRI[w.priority].label}</span> },
        { h: 'Trạng thái', r: (w) => <span className={`pill ${WO_STATUS[w.status].pill}`}>{WO_STATUS[w.status].label}</span> },
      ]} />
      <h2 className="font-bold text-ink mt-5 mb-2">Kiểm tra xe trước chuyến</h2>
      <DataTable importable={false} rows={ins} maxH="50vh" empty="Lái xe chưa gửi phiếu kiểm tra" cols={[
        { h: 'Mã', r: (i) => i.code }, { h: 'Ngày giờ', r: (i) => `${viDate(i.date)} ${i.time}` }, { h: 'Xe', r: (i) => <b>{plate(i.vehicleId)}</b> },
        { h: 'Lái xe', r: (i) => s.drivers.find((d) => d.id === i.driverId)?.name ?? '' }, { h: 'ODO', num: true, r: (i) => num(i.odo) },
        { h: 'Kết quả', r: (i) => i.passed ? <span className="pill pill-ok">Đạt {i.items.length}/{i.items.length}</span> : <span className="pill pill-bad">Không đạt {i.items.filter((x) => !x.ok).length}</span> },
        { h: 'Hạng mục không đạt', r: (i) => <span className="flex flex-col gap-1">{i.items.filter((x) => !x.ok).map((x) => <span key={x.key} className="flex flex-wrap items-center gap-2"><span className="whitespace-normal">{checkDef(x.key)?.short}{x.note ? `: ${x.note}` : ''}</span>{x.woId ? <button type="button" className="text-primary font-semibold hit" onClick={() => setOpen(x.woId!)}>{s.workOrders.find((w) => w.id === x.woId)?.code}</button> : edit && <button type="button" className="btn-accent btn-sm min-h-11" onClick={() => mk(i, x.key)}><Wrench className="w-4 h-4" />Tạo lệnh sửa</button>}</span>)}</span> },
      ]} />
      <WOSheet id={open} onClose={() => setOpen(null)} edit={edit} />
    </>
  )
}

function WOSheet({ id, onClose, edit }: { id: string | null; onClose: () => void; edit: boolean }) {
  const { s } = useOwnerCtx()
  const src = s.workOrders.find((w) => w.id === id)
  const [w, setW] = useState<WorkOrder | null>(null)
  if (src && (!w || w.id !== src.id)) setW(structuredClone(src))
  const cur = w && src && w.id === src.id ? w : null
  const set = (p: Partial<WorkOrder>) => setW((x) => (x ? { ...x, ...p } : x))
  const gar = s.suppliers.filter((x) => x.kind === 'garage' || x.kind === 'parts' || x.kind === 'tyre')
  const ro = !edit || src?.status === 'xong' || src?.status === 'huy'
  const n = (v: string) => Number(v.replace(/[^\d.]/g, '')) || 0
  return (
    cur ? (() => { const v = s.vehicles.find((x) => x.id === cur.vehicleId), partSum = cur.parts.reduce((a, x) => a + (x.qty || 0) * (x.price || 0), 0), close = () => { setW(null); onClose() }, sup = s.suppliers.find((x) => x.id === cur.supplierId)
      return <Studio title={`Lệnh sửa chữa ${cur.code} · ${v?.plate ?? ''}`} onClose={close} onSubmit={() => { saveWO(cur); toast('Đã lưu lệnh sửa chữa'); close() }} testId="studio-lenh-sua"
        steps={[
          { k: 'cong-viec', label: 'Công việc', groups: [{ k: 'noi-dung', label: 'Nội dung & gara', body: <fieldset disabled={ro} className="contents"><div className="span-all"><Field label="Nội dung"><input className="input" value={cur.title} onChange={(e) => set({ title: e.target.value })} /></Field></div><Field label="Loại công việc"><select className="input" value={cur.kind} onChange={(e) => set({ kind: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field><Field label="Gara / nơi sửa"><select className="input" value={cur.supplierId ?? ''} onChange={(e) => set({ supplierId: e.target.value || undefined })}><option value="">— chưa chọn —</option>{gar.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field></fieldset> }, { k: 'trang-thai', label: 'Trạng thái & ưu tiên', body: <fieldset disabled={ro} className="contents"><Field label="Trạng thái"><select className="input" value={cur.status} onChange={(e) => set({ status: e.target.value as WorkOrder['status'] })}>{(['moi', 'dang-sua', 'huy'] as const).map((k) => <option key={k} value={k}>{WO_STATUS[k].label}</option>)}{cur.status === 'xong' && <option value="xong">Đã xong</option>}</select></Field><Field label="Ưu tiên"><select className="input" value={cur.priority} onChange={(e) => set({ priority: e.target.value as WorkOrder['priority'] })}>{(['khan', 'cao', 'thuong'] as const).map((k) => <option key={k} value={k}>{PRI[k].label}</option>)}</select></Field></fieldset> }] },
          { k: 'vat-tu', label: 'Phụ tùng & công', groups: [{ k: 'phu-tung', label: 'Phụ tùng / vật tư', hint: 'Tên · số lượng · đơn giá', body: <fieldset disabled={ro} className="span-all"><div className="space-y-2">{cur.parts.map((p, k) => (
              <div key={k} className="grid grid-cols-[1fr_64px_110px_44px] gap-1.5 items-end">
                <input aria-label="Tên phụ tùng" className="input" value={p.name} onChange={(e) => set({ parts: cur.parts.map((x, j) => j === k ? { ...x, name: e.target.value } : x) })} />
                <input aria-label="Số lượng" className="input" inputMode="decimal" value={p.qty || ''} onChange={(e) => set({ parts: cur.parts.map((x, j) => j === k ? { ...x, qty: n(e.target.value) } : x) })} />
                <input aria-label="Đơn giá" className="input" inputMode="numeric" value={p.price ? num(p.price) : ''} onChange={(e) => set({ parts: cur.parts.map((x, j) => j === k ? { ...x, price: n(e.target.value.replace(/\./g, '')) } : x) })} />
                <button type="button" aria-label="Xoá dòng" className="icon-btn" onClick={() => set({ parts: cur.parts.filter((_, j) => j !== k) })}><Trash2 className="w-4 h-4" /></button>
              </div>))}
              <button type="button" className="btn-ghost btn-md" onClick={() => set({ parts: [...cur.parts, { name: '', qty: 1, price: 0 }] })}><Plus className="w-4 h-4" />Thêm phụ tùng</button>
            </div></fieldset> }, { k: 'cong', label: 'Tiền công & ODO', body: <fieldset disabled={ro} className="contents"><Field label="Tiền công (đ)"><input className="input" inputMode="numeric" value={cur.labor ? num(cur.labor) : ''} onChange={(e) => set({ labor: n(e.target.value.replace(/\./g, '')) })} /></Field><Field label="ODO khi sửa"><input className="input" inputMode="numeric" value={cur.odo ? num(cur.odo) : ''} onChange={(e) => set({ odo: n(e.target.value.replace(/\./g, '')) })} /></Field><div className="span-all"><Field label="Ghi chú"><input className="input" value={cur.note ?? ''} onChange={(e) => set({ note: e.target.value || undefined })} /></Field></div></fieldset> }] },
        ]}
        preview={<div className="space-y-3" data-preview="lenh-sua"><div className="flex items-center gap-2"><span className="eyebrow flex-1">{cur.kind}</span><span className={`pill ${PRI[cur.priority].pill}`}>{PRI[cur.priority].label}</span></div><div className="text-[17px] font-bold text-ink leading-snug">{cur.title || 'Chưa nhập nội dung'}</div>
          <div className="flex flex-wrap items-center gap-1.5">{v && <span className="plate !text-[15px] !min-w-0 !py-1 !px-2.5">{v.plate}</span>}<span className="text-[12.5px] text-muted">{WO_STATUS[cur.status].label}</span></div>
          <div><PrevRow l="Gara" v={sup?.name ?? '—'} /><PrevRow l={`Phụ tùng (${cur.parts.filter((x) => x.name).length} dòng)`} v={`${num(partSum)}đ`} /><PrevRow l="Tiền công" v={`${num(cur.labor || 0)}đ`} /><PrevRow l="Tổng lệnh sửa" v={`${num(woTotal(cur))}đ`} tone="warn" /><PrevRow l="ODO khi sửa" v={cur.odo ? `${num(cur.odo)} km` : '—'} />{/bảo dưỡng|dầu/i.test(cur.kind) && v && <PrevRow l="Mốc bảo dưỡng mới" v={`${num((cur.odo ?? v.odometerKm) + 10000)} km`} tone="ok" />}</div>
          {cur.status === 'xong' && cur.doneDate && <p className="pill pill-ok !whitespace-normal">Hoàn thành {viDate(cur.doneDate)}, đã ghi sổ bảo dưỡng</p>}</div>}
        footer={!ro ? <><button className="btn-ghost btn-md">Lưu</button><HoldButton label="Giữ để hoàn thành lệnh sửa" className="btn-primary btn-md" onConfirm={() => { if (!woTotal(cur)) return toast('Nhập phụ tùng hoặc tiền công trước khi hoàn thành', 'err'); completeWO(cur); const v = s.vehicles.find((x) => x.id === cur.vehicleId); toast(/bảo dưỡng|dầu/i.test(cur.kind) && v ? `Đã xong · mốc bảo dưỡng mới ${num((cur.odo ?? v.odometerKm) + 10000)} km` : 'Đã xong · đã ghi vào sổ bảo dưỡng'); setW(null); onClose() }}>Giữ để hoàn thành</HoldButton></> : <button type="button" className="btn-ghost btn-md" onClick={close}>Đóng</button>} /> })() : null
  )
}
