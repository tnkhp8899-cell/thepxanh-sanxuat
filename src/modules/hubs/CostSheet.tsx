// Ghi chi phí xe theo nhóm: nhiên liệu · phí cầu đường (ETC/BOT, gắn chuyến) · sửa chữa & bảo dưỡng · phụ tùng · phí bảo trì đường bộ (định kỳ, có nhắc hạn) · khác.
// Mọi khoản đều gắn xe (và chuyến nếu có) → tự vào giá vốn & lãi lỗ theo xe, theo chuyến.
import { useState } from 'react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { toast } from '../../ui/kit'
import { PrevRow, Studio } from '../../ui/Studio'
import { Field } from '../../ui/ops'
import { update } from '../../core/store'
import { addDays, num, todayISO, uid, viDate } from '../../core/format'
import type { CostType } from '../../core/types'
import { COST_TYPE } from '../costs/service'
import { saveDoc } from '../fleet/docs'

export function CostSheet({ open, onClose, vehicleId, type: t0 = 'repair', lock }: { open: boolean; onClose: () => void; vehicleId?: string; type?: CostType; lock?: boolean }) {
  const { s, user } = useOwnerCtx()
  const [f, setF] = useState({ type: t0, vehicleId: vehicleId ?? '', tripId: '', date: todayISO(), amount: '', liters: '', supplierId: '', note: '', until: addDays(todayISO(), 365) })
  const vid = f.vehicleId || vehicleId || s.vehicles[0]?.id || '', type = f.type
  const trips = s.trips.filter((x) => x.vehicleId === vid && x.status !== 'cancelled' && x.date >= addDays(todayISO(), -45)).sort((a, b) => b.date.localeCompare(a.date))
  const amt = Number(f.amount.replace(/\D/g, '')) || 0
  const save = () => {
    if (!vid) return toast('Chọn xe', 'err'); if (!amt) return toast('Nhập số tiền', 'err')
    const lit = Number(f.liters.replace(',', '.')) || undefined
    update((d) => { d.costs.push({ id: uid('c'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, vehicleId: vid, tripId: f.tripId || undefined, driverId: trips.find((x) => x.id === f.tripId)?.driverId, date: f.date, type, amount: amt, liters: type === 'fuel' ? lit : undefined, unitPrice: type === 'fuel' && lit ? Math.round(amt / lit) : undefined, supplierId: f.supplierId || undefined, note: [f.note.trim(), type === 'roadfee' ? `hiệu lực đến ${viDate(f.until)}` : ''].filter(Boolean).join(' · ') || undefined, receipts: [], paidBy: 'company' }) })
    // Phí bảo trì đường bộ: lưu thêm vào "Giấy tờ & phí định kỳ" để hệ thống nhắc trước khi hết hạn
    if (type === 'roadfee' && f.until) { const old = s.vehicleDocs.find((x) => x.vehicleId === vid && x.kind === 'phi-duong-bo'); saveDoc(s, { id: old?.id, vehicleId: vid, kind: 'phi-duong-bo', issued: f.date, expires: f.until, photoIds: old?.photoIds ?? [], note: `Đã nộp ${num(amt)}đ · ${user.name}` }) }
    toast(`Đã ghi ${COST_TYPE[type].toLowerCase()} ${num(amt)}đ`); setF({ ...f, amount: '', liters: '', note: '' }); onClose()
  }
  if (!open) return null
  const veh = s.vehicles.find((x) => x.id === vid), trip = trips.find((x) => x.id === f.tripId), m0 = todayISO().slice(0, 7)
  const monthCost = s.costs.filter((c) => c.vehicleId === vid && c.date.startsWith(m0)).reduce((a, c) => a + c.amount, 0)
  const lit = Number(f.liters.replace(',', '.')) || 0, sup = s.suppliers.find((x) => x.id === f.supplierId)
  const hint = type === 'toll' ? 'Phí cầu đường gắn chuyến được tính thẳng vào giá vốn chuyến đó.' : type === 'roadfee' ? 'Phí bảo trì đường bộ được phân bổ vào giá vốn các chuyến trong tháng và nhắc trước khi hết hạn.' : type === 'parts' ? 'Phụ tùng thuộc nhóm Sửa chữa & bảo dưỡng, ghi vào lịch sử xe và giá vốn tháng.' : 'Khoản này vào chi phí và lãi lỗ của xe.'
  return (
    <Studio title={lock ? `Ghi ${COST_TYPE[t0].toLowerCase()}` : 'Ghi chi phí xe'} onClose={onClose} onSubmit={save} testId="studio-chi-phi"
      steps={[
        { k: 'khoan', label: 'Khoản chi', groups: [
          { k: 'nhom', label: 'Nhóm & xe', hint, body: <>
            {!lock && <Field label="Nhóm chi phí" className="span-all"><select className="input" value={type} onChange={(e) => setF({ ...f, type: e.target.value as CostType })}>{(Object.keys(COST_TYPE) as CostType[]).map((k) => <option key={k} value={k}>{COST_TYPE[k]}</option>)}</select></Field>}
            <Field label="Xe"><select className="input" value={vid} disabled={!!vehicleId} onChange={(e) => setF({ ...f, vehicleId: e.target.value, tripId: '' })}>{s.vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}</select></Field>
            <Field label="Ngày"><input type="date" className="input" value={f.date} max={todayISO()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            {(type === 'toll' || type === 'fuel' || type === 'other') && <Field className="span-all" label={type === 'toll' ? 'Chuyến (phí cầu đường tính vào chuyến)' : 'Chuyến (nếu có)'}><select className="input" value={f.tripId} onChange={(e) => setF({ ...f, tripId: e.target.value })}><option value="">— không gắn chuyến —</option>{trips.map((x) => <option key={x.id} value={x.id}>{viDate(x.date)} · {x.code} · {x.from} → {x.to}</option>)}</select></Field>}
          </> },
        ] },
        { k: 'tien', label: 'Số tiền', groups: [
          { k: 'so-tien', label: 'Số tiền & chi tiết', body: <>
            <Field label="Số tiền (đ)"><input className="input" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: num(Number(e.target.value.replace(/\D/g, '')) || 0) })} /></Field>
            {type === 'fuel' ? <Field label="Số lít"><input className="input" inputMode="decimal" value={f.liters} onChange={(e) => setF({ ...f, liters: e.target.value })} /></Field>
              : type === 'roadfee' ? <Field label="Hiệu lực đến (nhắc hạn)"><input type="date" className="input" value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} /></Field>
              : (type === 'repair' || type === 'parts') ? <Field label="Nhà cung cấp / gara"><select className="input" value={f.supplierId} onChange={(e) => setF({ ...f, supplierId: e.target.value })}><option value="">—</option>{s.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field> : <span />}
            <Field className="span-all" label={type === 'parts' ? 'Tên phụ tùng, số lượng' : 'Ghi chú'}><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={type === 'parts' ? 'VD: Má phanh trước ×2' : type === 'toll' ? 'VD: Trạm BOT Pháp Vân' : ''} /></Field>
          </> },
        ] },
      ]}
      preview={<div className="space-y-3" data-preview="chi-phi"><div className="eyebrow">{COST_TYPE[type]}</div><div className="text-[26px] font-bold text-ink tabular-nums leading-none">{num(amt)}đ</div>
        <div className="flex flex-wrap items-center gap-1.5">{veh && <span className="plate !text-[15px] !min-w-0 !py-1 !px-2.5">{veh.plate}</span>}<span className="text-[12.5px] text-muted">{viDate(f.date)}</span></div>
        <div>{trip && <PrevRow l="Gắn chuyến" v={`${trip.code} · ${trip.from} → ${trip.to}`} />}{type === 'fuel' && <PrevRow l="Đơn giá" v={lit ? `${num(Math.round(amt / lit))}đ/lít` : '—'} />}{type === 'roadfee' && <PrevRow l="Nhắc hạn trước" v={viDate(f.until)} />}{sup && <PrevRow l="Gara / NCC" v={sup.name} />}
          <PrevRow l={`Chi phí xe T${+m0.slice(5)} (đã ghi)`} v={`${num(monthCost)}đ`} /><PrevRow l="Sau khi ghi" v={`${num(monthCost + (f.date.startsWith(m0) ? amt : 0))}đ`} tone={amt ? 'warn' : undefined} /></div>
        <p className="text-[12px] text-muted">{hint}</p></div>}
      footer={<><button type="button" className="btn-ghost btn-md" onClick={onClose}>Huỷ</button><button className="btn-primary btn-md min-w-[120px]">Lưu</button></>} />
  )
}
