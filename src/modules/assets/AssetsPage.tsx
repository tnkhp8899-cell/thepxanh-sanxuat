// Tài sản giao lái xe: theo xe (so sánh ảnh lần đầu ↔ gần nhất), biên bản, thiếu/hỏng/mất, lịch sử theo xe & lái xe.
import { useMemo, useState } from 'react'
import { ClipboardPlus, History, PackageX, ShieldCheck } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, Kpi, PrintBtn, Select, Tabs, Toolbar, useTab } from '../../ui/ops'
import { Photo, Sheet, toast } from '../../ui/kit'
import PhotoPicker from '../../ui/PhotoPicker'
import { num, todayISO, tr, viDate } from '../../core/format'
import { COND, createHandover, GROUP, KIND, lossOf, vehicleAssets, addAssetItem } from './service'
import { ASSET_TEMPLATE } from '../../core/assets-template'
import type { AssetGroup, Condition, Handover, HandoverLine } from '../../core/types'
import { can } from '../../core/perm'

const TABS = ['theo-xe', 'bien-ban', 'mat-hong', 'lich-su'] as const
export default function AssetsPage() {
  const { s, user } = useOwnerCtx()
  const [tab, setTab] = useTab<typeof TABS[number]>('theo-xe', TABS)
  const [veh, setVeh] = useState(s.vehicles[0]?.id ?? ''), [form, setForm] = useState(false)
  const lost = s.handovers.filter((h) => lossOf(h) > 0)
  const value = s.assets.filter((a) => a.status === 'active').reduce((x, a) => x + a.qty * a.unitValue, 0)
  return (
    <div className="py-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi icon={ShieldCheck} color="#0f766e" label="Tài sản đang giao" value={tr(value)} sub={`${s.assets.filter((a) => a.status === 'active').length} món · ${new Set(s.assets.map((a) => a.vehicleId)).size} xe`} />
        <Kpi icon={ClipboardPlus} color="#1d6ff2" label="Biên bản" value={num(s.handovers.length)} sub={`${s.handovers.filter((h) => !h.confirmedAt).length} chờ lái xe ký`} onClick={() => setTab('bien-ban')} />
        <Kpi icon={PackageX} color="#dc2626" label="Thiếu / hỏng / mất" value={tr(lost.reduce((a, h) => a + lossOf(h), 0))} sub={`${lost.length} biên bản`} onClick={() => setTab('mat-hong')} />
        <Kpi icon={History} color="#7c3aed" label="Kiểm tra gần nhất" value={(() => { const h = [...s.handovers].sort((a, b) => b.date.localeCompare(a.date))[0]; return h ? viDate(h.date) : '—' })()} sub="Nên kiểm tra định kỳ hàng tháng" />
      </div>
      <div className="flex flex-wrap gap-2 items-center mt-3">
        <Tabs v={tab} on={setTab} label="Tài sản" tabs={[{ k: 'theo-xe', label: 'Theo xe – so sánh ảnh' }, { k: 'bien-ban', label: 'Biên bản giao nhận', cnt: s.handovers.filter((h) => !h.confirmedAt).length }, { k: 'mat-hong', label: 'Thiếu / hỏng / mất' }, { k: 'lich-su', label: 'Lịch sử' }]} />
        {can(s.tenant, user, 'a:asset') && <button type="button" className="btn-primary btn-md ml-auto" onClick={() => setForm(true)}><ClipboardPlus className="w-4 h-4" />Lập biên bản</button>}
      </div>
      {tab === 'theo-xe' && <ByVehicle veh={veh} setVeh={setVeh} />}
      {tab === 'bien-ban' && <List rows={[...s.handovers].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))} />}
      {tab === 'mat-hong' && <Losses />}
      {tab === 'lich-su' && <Timeline />}
      {form && <HandoverForm defVeh={veh} onClose={() => setForm(false)} />}
    </div>
  )
}
function ByVehicle({ veh, setVeh }: { veh: string; setVeh: (v: string) => void }) {
  const { s } = useOwnerCtx()
  const items = useMemo(() => vehicleAssets(s, veh), [s, veh])
  const v = s.vehicles.find((x) => x.id === veh)
  return (
    <>
      <Toolbar><Select label="Xe" value={veh} on={setVeh} opts={s.vehicles.map((x) => ({ v: x.id, l: `${x.plate} · ${s.drivers.find((d) => d.id === x.driverId)?.name ?? ''}` }))} />
        <p className="text-[12.5px] text-muted">Mỗi món: ảnh lúc giao lần đầu (trái) và ảnh lần kiểm tra gần nhất (phải). Ảnh tự nén nhẹ và đồng bộ lên máy chủ.</p></Toolbar>
      {(['dung-cu', 'phu-tung', 'hang'] as AssetGroup[]).map((g) => { const rows = items.filter((x) => x.a.group === g); if (!rows.length) return null; return (
        <section key={g} className="mt-3"><h3 className="text-[12.5px] font-bold uppercase tracking-wide text-muted mb-1.5">{GROUP[g]} ({rows.length})</h3>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{rows.map(({ a, first, last, latest }) => (
            <article key={a.id} className="card p-2.5 min-w-0">
              <div className="flex items-start gap-2 mb-2"><b className="text-[14px] text-ink flex-1 min-w-0">{a.name}</b>{latest && <span className={`pill ${COND[latest.l.condition].cls}`}>{COND[latest.l.condition].label}</span>}</div>
              <div className="cmp"><figure><Photo id={first?.l.photoIds[0]} className="w-full aspect-[4/3]" alt={`${a.name} lần đầu`} /><figcaption>Lần đầu {first ? viDate(first.h.date) : ''}</figcaption></figure>
                <figure><Photo id={last && last !== first ? last.l.photoIds[0] : undefined} className="w-full aspect-[4/3]" alt={`${a.name} gần nhất`} /><figcaption>{last && last !== first ? `Gần nhất ${viDate(last.h.date)}` : 'Chưa kiểm tra lại'}</figcaption></figure></div>
              <div className="text-[12px] text-muted mt-1.5">SL {a.qty} · {num(a.unitValue)}đ/cái{a.serial ? ` · ${a.serial}` : ''}{latest?.l.note ? ` · ${latest.l.note}` : ''}</div>
            </article>))}</div>
        </section>) })}
      {!items.length && <div className="card p-8 text-center text-muted mt-3">Xe {v?.plate} chưa có biên bản giao tài sản. Bấm “Lập biên bản” để giao lần đầu theo danh mục chuẩn.</div>}
    </>
  )
}
function List({ rows }: { rows: Handover[] }) {
  const { s } = useOwnerCtx()
  return <DataTable rows={rows} cols={[
    { h: 'Số', r: (h) => <b>{h.code}</b> }, { h: 'Ngày', r: (h) => `${viDate(h.date)} ${h.time}` }, { h: 'Loại', r: (h) => KIND[h.kind] }, { h: 'Xe', r: (h) => s.vehicles.find((v) => v.id === h.vehicleId)?.plate },
    { h: 'Lái xe nhận', r: (h) => s.drivers.find((d) => d.id === h.driverId)?.name }, { h: 'Số món', num: true, r: (h) => h.lines.length },
    { h: 'Thiếu/hỏng/mất', num: true, r: (h) => lossOf(h) ? <b className="text-[var(--bad)]">{num(lossOf(h))}</b> : '—' },
    { h: 'Lái xe xác nhận', r: (h) => h.confirmedAt ? <span className="pill pill-ok">Đã ký {new Date(h.confirmedAt).toLocaleDateString('vi-VN')}</span> : <span className="pill pill-warn">Chờ ký</span> },
    { h: '', r: (h) => <PrintBtn sm kind="giao-nhan" id={h.id} label="In" /> },
  ]} />
}
function Losses() {
  const { s } = useOwnerCtx()
  const rows = s.handovers.flatMap((h) => h.lines.filter((l) => l.lossValue || l.condition === 'mat' || l.condition === 'hong' || l.condition === 'thieu').map((l) => ({ h, l, a: s.assets.find((x) => x.id === l.itemId) }))).sort((a, b) => b.h.date.localeCompare(a.h.date))
  return (
    <>
      <Toolbar><p className="text-[12.5px] text-muted">Giá trị bồi thường do điều độ ghi khi kiểm tra; lái xe xác nhận trên app. Có thể khấu trừ qua mục “phạt” trong phiếu lương.</p>
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx('Bao-cao-mat-hong-tai-san', [{ name: 'Thiếu hỏng mất', rows: [['Ngày', 'Biên bản', 'Xe', 'Lái xe', 'Tài sản', 'Tình trạng', 'Ghi chú', 'Giá trị', 'Lái xe đã ký'], ...rows.map((x) => [viDate(x.h.date), x.h.code, s.vehicles.find((v) => v.id === x.h.vehicleId)?.plate ?? '', s.drivers.find((d) => d.id === x.h.driverId)?.name ?? '', x.a?.name ?? '', COND[x.l.condition].label, x.l.note ?? '', x.l.lossValue ?? 0, x.h.confirmedAt ? 'Có' : 'Chưa'])] }])} /></div></Toolbar>
      <DataTable rows={rows} foot empty="Không có tài sản thiếu/hỏng/mất" cols={[
        { h: 'Ngày', r: (x) => viDate(x.h.date), f: 'Cộng' }, { h: 'Biên bản', r: (x) => x.h.code }, { h: 'Xe', r: (x) => s.vehicles.find((v) => v.id === x.h.vehicleId)?.plate }, { h: 'Lái xe', r: (x) => s.drivers.find((d) => d.id === x.h.driverId)?.name },
        { h: 'Tài sản', r: (x) => <b>{x.a?.name}</b> }, { h: 'Tình trạng', r: (x) => <span className={`pill ${COND[x.l.condition].cls}`}>{COND[x.l.condition].label}</span> }, { h: 'Ghi chú', r: (x) => <span className="whitespace-normal inline-block min-w-[180px]">{x.l.note}</span> },
        { h: 'Giá trị', num: true, r: (x) => num(x.l.lossValue ?? 0), f: num(rows.reduce((a, x) => a + (x.l.lossValue ?? 0), 0)) }, { h: 'Ảnh', r: (x) => <Photo id={x.l.photoIds[0]} className="w-14 h-10 rounded" alt="" /> },
        { h: 'Đã ký', r: (x) => x.h.confirmedAt ? <span className="pill pill-ok">Có</span> : <span className="pill pill-warn">Chưa</span> },
      ]} />
    </>
  )
}
function Timeline() {
  const { s } = useOwnerCtx()
  const [by, setBy] = useState<'xe' | 'lai'>('xe'), [id, setId] = useState('')
  const opts = by === 'xe' ? s.vehicles.map((v) => ({ v: v.id, l: v.plate })) : s.drivers.map((d) => ({ v: d.id, l: d.name }))
  const cur = id || opts[0]?.v || ''
  const rows = s.handovers.filter((h) => (by === 'xe' ? h.vehicleId === cur : h.driverId === cur || h.fromDriverId === cur)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
  return (
    <>
      <Toolbar><Select label="Theo" value={by} on={(v) => { setBy(v as 'xe' | 'lai'); setId('') }} opts={[{ v: 'xe', l: 'Xe' }, { v: 'lai', l: 'Lái xe' }]} /><Select label={by === 'xe' ? 'Xe' : 'Lái xe'} value={cur} on={setId} opts={opts} /></Toolbar>
      <ol className="relative border-l-2 border-line ml-3 space-y-3">{rows.map((h) => (
        <li key={h.id} className="ml-4"><span className={`absolute -left-[9px] mt-1.5 w-4 h-4 rounded-full border-2 border-[var(--surface)] ${lossOf(h) ? 'bg-[#dc2626]' : h.kind === 'giao' ? 'bg-[#16a34a]' : 'bg-[#1d6ff2]'}`} />
          <div className="card p-3"><div className="flex flex-wrap gap-2 items-center"><b className="text-ink">{KIND[h.kind]}</b><span className="text-muted text-[13px]">{viDate(h.date)} {h.time} · {h.code}</span>{h.confirmedAt ? <span className="pill pill-ok">Lái xe đã ký</span> : <span className="pill pill-warn">Chờ ký</span>}<span className="ml-auto"><PrintBtn sm kind="giao-nhan" id={h.id} label="In" /></span></div>
            <p className="text-[13px] text-muted mt-1">{by === 'xe' ? `Lái xe: ${s.drivers.find((d) => d.id === h.driverId)?.name}` : `Xe: ${s.vehicles.find((v) => v.id === h.vehicleId)?.plate}`}{h.fromDriverId ? ` · nhận lại từ ${s.drivers.find((d) => d.id === h.fromDriverId)?.name}` : ''} · {h.lines.length} món{lossOf(h) ? ` · thiếu/hỏng/mất ${num(lossOf(h))}đ` : ''}</p>
            {h.note && <p className="text-[13px] mt-0.5">{h.note}</p>}</div></li>))}
        {!rows.length && <li className="ml-4 text-muted text-sm">Chưa có biên bản.</li>}</ol>
    </>
  )
}
function HandoverForm({ defVeh, onClose }: { defVeh: string; onClose: () => void }) {
  const { s, user } = useOwnerCtx()
  const [kind, setKind] = useState<Handover['kind']>('kiem-tra'), [veh, setVeh] = useState(defVeh), v = s.vehicles.find((x) => x.id === veh)
  const [drv, setDrv] = useState(''), [from, setFrom] = useState(''), [note, setNote] = useState('')
  const items = s.assets.filter((a) => a.vehicleId === veh && a.status === 'active')
  const useTpl = items.length === 0
  const base = useTpl ? ASSET_TEMPLATE.map((t, k) => ({ id: `tpl-${k}`, name: t.name, qty: t.qty, unitValue: t.unitValue, group: t.group })) : items.map((a) => ({ id: a.id, name: a.name, qty: a.qty, unitValue: a.unitValue, group: a.group }))
  const [lines, setLines] = useState<Record<string, { qty: number; condition: Condition; photoIds: string[]; note: string; lossValue: string; on: boolean }>>({})
  const L = (id: string, q: number) => lines[id] ?? { qty: q, condition: 'tot' as Condition, photoIds: [], note: '', lossValue: '', on: true }
  const setL = (id: string, q: number, p: Partial<ReturnType<typeof L>>) => setLines((x) => ({ ...x, [id]: { ...L(id, q), ...p } }))
  const driverId = drv || v?.driverId || s.drivers[0]?.id || ''
  const save = () => {
    const chosen = base.filter((b) => L(b.id, b.qty).on)
    if (!chosen.length) return toast('Chọn ít nhất 1 món', 'err')
    const missing = chosen.filter((b) => !L(b.id, b.qty).photoIds.length).length
    let idMap: Record<string, string> = {}
    if (useTpl) idMap = Object.fromEntries(chosen.map((b) => [b.id, addAssetItem(s, veh, { name: b.name, group: b.group, qty: L(b.id, b.qty).qty, unitValue: b.unitValue }).id]))
    const ls: HandoverLine[] = chosen.map((b) => { const x = L(b.id, b.qty), auto = x.condition === 'mat' ? b.unitValue * b.qty : x.condition === 'thieu' ? b.unitValue * Math.max(0, b.qty - x.qty) : 0; return { itemId: idMap[b.id] ?? b.id, qty: x.qty, condition: x.condition, photoIds: x.photoIds, note: x.note || undefined, lossValue: Number(x.lossValue.replace(/\D/g, '')) || auto || undefined } })
    const h = createHandover({ ...s }, { kind: useTpl ? 'giao' : kind, vehicleId: veh, driverId, fromDriverId: kind === 'doi-lai' ? from || undefined : undefined, lines: ls, note }, user.name)
    toast(`Đã lập ${h.code}${missing ? ` (${missing} món chưa có ảnh)` : ''}, đã gửi lái xe xác nhận`); onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Biên bản giao nhận tài sản">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Loại"><select className="input" value={useTpl ? 'giao' : kind} disabled={useTpl} onChange={(e) => setKind(e.target.value as Handover['kind'])}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Xe"><select className="input" value={veh} onChange={(e) => { setVeh(e.target.value); setLines({}) }}>{s.vehicles.map((x) => <option key={x.id} value={x.id}>{x.plate}</option>)}</select></Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Lái xe nhận / được kiểm tra"><select className="input" value={driverId} onChange={(e) => setDrv(e.target.value)}>{s.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          {kind === 'doi-lai' && !useTpl && <Field label="Lái xe bàn giao lại"><select className="input" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">—</option>{s.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>}
        </div>
        {useTpl && <p className="text-[13px] text-muted">Xe chưa có danh mục tài sản: dùng danh mục chuẩn đầu kéo + moóc chở thép (bỏ tích món không giao).</p>}
        <ul className="space-y-2">{base.map((b) => { const x = L(b.id, b.qty); return (
          <li key={b.id} className={`card p-2.5 ${x.on ? '' : 'opacity-60'}`}>
            <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 min-h-11 flex-1 min-w-[180px]"><input type="checkbox" className="w-5 h-5" checked={x.on} onChange={(e) => setL(b.id, b.qty, { on: e.target.checked })} /><b className="text-[13.5px] min-w-0 flex-1">{b.name}</b><span className="text-[12px] text-muted whitespace-nowrap">{GROUP[b.group]}</span></label>
              <input aria-label="Số lượng" inputMode="numeric" className="input !w-[70px] !min-h-10 text-right" value={x.qty} onChange={(e) => setL(b.id, b.qty, { qty: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
              <select aria-label="Tình trạng" className="input !w-auto !min-h-10" value={x.condition} onChange={(e) => setL(b.id, b.qty, { condition: e.target.value as Condition })}>{Object.entries(COND).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}</select></div>
            {x.on && <div className="mt-2 space-y-2"><PhotoPicker ids={x.photoIds} onChange={(ids) => setL(b.id, b.qty, { photoIds: ids })} max={3} />
              {x.condition !== 'tot' && <div className="grid grid-cols-[1fr_140px] gap-2"><input className="input" placeholder="Ghi chú / serial" value={x.note} onChange={(e) => setL(b.id, b.qty, { note: e.target.value })} /><input className="input" inputMode="numeric" placeholder={`Giá trị (${x.condition === 'mat' ? num(b.unitValue * b.qty) : '0'})`} value={x.lossValue} onChange={(e) => setL(b.id, b.qty, { lossValue: e.target.value })} /></div>}</div>}
          </li>) })}</ul>
        <Field label="Ghi chú biên bản"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={`Kiểm tra ngày ${viDate(todayISO())}`} /></Field>
        <button type="button" className="btn-primary btn-md w-full" onClick={save}>Lập biên bản & gửi lái xe ký</button>
      </div>
    </Sheet>
  )
}
