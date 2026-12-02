// Quản lý ảnh giấy tờ xe (chủ / điều xe). Lái xe của xe đó xem được trong app, kể cả khi mất mạng.
import { useState } from 'react'
import { FilePlus2 } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Field } from '../../ui/ops'
import { HoldButton, Photo, toast } from '../../ui/kit'
import { PrevRow, Studio } from '../../ui/Studio'
import PhotoPicker from '../../ui/PhotoPicker'
import { viDate } from '../../core/format'
import { can } from '../../core/perm'
import type { VehicleDoc, VehicleDocKind } from '../../core/types'
import { deleteDoc, DOC_KIND, docState, saveDoc } from './docs'

type Draft = { id?: string; vehicleId: string; kind: VehicleDocKind; no: string; issued: string; expires: string; photoIds: string[]; note: string }
export default function DocsPanel({ vehicleId }: { vehicleId?: string } = {}) {
  const { s, user } = useOwnerCtx(), edit = can(s.tenant, user, 'a:catalog'), vs = vehicleId ? s.vehicles.filter((v) => v.id === vehicleId) : s.vehicles
  const [d, setD] = useState<Draft | null>(null)
  const open = (v: string, x?: VehicleDoc) => setD(x ? { id: x.id, vehicleId: x.vehicleId, kind: x.kind, no: x.no ?? '', issued: x.issued ?? '', expires: x.expires ?? '', photoIds: x.photoIds, note: x.note ?? '' } : { vehicleId: v, kind: 'dang-ky', no: '', issued: '', expires: '', photoIds: [], note: '' })
  return (
    <section className={vehicleId ? '' : 'mt-5'}>
      <div className="flex flex-wrap items-center gap-2 mb-2"><h3 className="text-[15px] font-bold text-ink flex-1 min-w-[220px]">Ảnh giấy tờ theo xe</h3>
        {edit && vs.length > 0 && <button type="button" className="btn-primary btn-md" onClick={() => open(vs[0].id)}><FilePlus2 className="w-4 h-4" />Thêm giấy tờ</button>}</div>
      <p className="text-[12.5px] text-muted mb-3">Chụp rõ đăng ký, đăng kiểm, bảo hiểm, phù hiệu… Lái xe của xe đó mở được trong app (ảnh tự lưu trên điện thoại để xuất trình khi mất sóng). Hạn đăng kiểm/bảo hiểm nhập ở đây sẽ cập nhật bảng hạn phía trên.</p>
      {!s.vehicles.length && <p className="card p-4 text-center text-muted text-[13.5px]">Chưa có xe. Thêm xe trong Danh mục trước.</p>}
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{vs.map((v) => { const list = s.vehicleDocs.filter((x) => x.vehicleId === v.id); return (
        <div key={v.id} className="card p-3 min-w-0">
          <div className="flex items-center gap-2"><b className="flex-1 text-ink">{v.plate}</b><span className="text-[12px] text-muted">{list.length} giấy tờ</span>{edit && <button type="button" className="btn-ghost btn-sm" onClick={() => open(v.id)}>+ Thêm</button>}</div>
          <div className="mt-2 divide-y divide-line">{list.length ? list.map((x) => { const st = docState(x.expires); return (
            <button key={x.id} type="button" disabled={!edit} onClick={() => open(v.id, x)} className="w-full text-left flex items-center gap-2.5 py-2 min-h-11">
              {x.photoIds[0] ? <Photo id={x.photoIds[0]} className="w-14 h-10 rounded-md shrink-0" alt="" /> : <span className="w-14 h-10 rounded-md photo-ph shrink-0" />}
              <span className="flex-1 min-w-0"><span className="block text-[13.5px] text-ink font-semibold truncate">{DOC_KIND[x.kind]}</span><span className="block text-[12px] text-muted truncate">{[x.no && `Số ${x.no}`, x.expires && `hạn ${viDate(x.expires)}`, `${x.photoIds.length} ảnh`].filter(Boolean).join(' · ')}</span></span>
              <span className={`pill ${st.cls} whitespace-nowrap`}>{st.level === 'ok' ? 'Còn hạn' : st.label}</span></button>) }) : <p className="text-[12.5px] text-muted py-2">Chưa có ảnh giấy tờ.</p>}</div>
        </div>) })}</div>
      {d && (() => { const v = s.vehicles.find((x) => x.id === d.vehicleId), st = docState(d.expires || undefined), save = () => { if (!d.photoIds.length && !d.expires) return toast('Chụp ít nhất 1 ảnh hoặc nhập hạn', 'err'); saveDoc(s, { id: d.id, vehicleId: d.vehicleId, kind: d.kind, no: d.no.trim() || undefined, issued: d.issued || undefined, expires: d.expires || undefined, photoIds: d.photoIds, note: d.note.trim() || undefined }); toast('Đã lưu – lái xe sẽ nhận khi đồng bộ'); setD(null) }
        return <Studio title={d.id ? 'Sửa giấy tờ xe' : 'Thêm giấy tờ xe'} onClose={() => setD(null)} onSubmit={save} testId="studio-giay-to"
          steps={[
            { k: 'loai', label: 'Loại giấy tờ', groups: [{ k: 'xe-loai', label: 'Xe & loại', body: <><Field label="Xe"><select className="input" value={d.vehicleId} onChange={(e) => setD({ ...d, vehicleId: e.target.value })}>{s.vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}</select></Field>
              <Field label="Loại giấy tờ"><select className="input" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as VehicleDocKind })}>{Object.entries(DOC_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
              <Field label="Số giấy tờ (nếu có)" className="span-all"><input className="input" value={d.no} onChange={(e) => setD({ ...d, no: e.target.value })} /></Field></> }] },
            { k: 'han', label: 'Hiệu lực', groups: [{ k: 'ngay', label: 'Ngày cấp & hết hạn', hint: 'Hạn đăng kiểm/bảo hiểm cập nhật bảng hạn và nhắc trước', body: <><Field label="Ngày cấp"><input type="date" className="input" value={d.issued} onChange={(e) => setD({ ...d, issued: e.target.value })} /></Field><Field label="Hết hạn"><input type="date" className="input" value={d.expires} onChange={(e) => setD({ ...d, expires: e.target.value })} /></Field></> }] },
            { k: 'anh', label: 'Ảnh & ghi chú', groups: [{ k: 'anh-gt', label: 'Ảnh giấy tờ', hint: 'Lái xe xem được cả khi mất sóng', body: <><div className="span-all"><div className="text-[13px] text-muted mb-1.5">Ảnh (mặt trước, mặt sau…)</div><PhotoPicker ids={d.photoIds} onChange={(ids) => setD({ ...d, photoIds: ids })} label="Chụp / chọn ảnh" max={4} hires /></div>
              <Field label="Ghi chú" className="span-all"><input className="input" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} placeholder="VD: Bản gốc để ở văn phòng" /></Field></> }] },
          ]}
          preview={<div className="space-y-3" data-preview="giay-to"><div className="eyebrow">{DOC_KIND[d.kind]}</div>{v && <span className="plate !text-[15px] !min-w-0 !py-1 !px-2.5">{v.plate}</span>}
            {d.photoIds[0] ? <Photo id={d.photoIds[0]} className="w-full aspect-[3/2] rounded-xl" alt="" /> : <div className="w-full aspect-[3/2] rounded-xl photo-ph grid place-items-center text-[12px] text-muted">Chưa có ảnh</div>}
            <div><PrevRow l="Số" v={d.no || '—'} /><PrevRow l="Ngày cấp" v={d.issued ? viDate(d.issued) : '—'} /><PrevRow l="Hết hạn" v={d.expires ? viDate(d.expires) : '—'} tone={!d.expires ? undefined : st.level === 'ok' ? 'ok' : st.level === 'bad' ? 'bad' : 'warn'} /><PrevRow l="Số ảnh" v={`${d.photoIds.length}/4`} /></div>
            {d.expires && <span className={`pill ${st.cls}`}>{st.level === 'ok' ? 'Còn hạn' : st.label}</span>}</div>}
          footer={<>{d.id && <HoldButton label="Giữ để xoá" className="btn-ghost btn-md text-[var(--bad)] mr-auto" onConfirm={() => { deleteDoc(d.id!); toast('Đã xoá'); setD(null) }}>Xoá</HoldButton>}<button type="button" className="btn-ghost btn-md" onClick={() => setD(null)}>Huỷ</button><button className="btn-primary btn-md min-w-[120px]">Lưu</button></>} /> })()}
    </section>
  )
}
