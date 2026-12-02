// Giấy tờ xe cho lái xe: xem ảnh đăng ký, đăng kiểm, bảo hiểm… cả khi mất mạng (ảnh được tải sẵn về máy).
import { useEffect, useState } from 'react'
import { CloudOff, FileBadge2, X, CheckCircle2 } from 'lucide-react'
import { useDriverCtx } from './ctx'
import { Header, NoVehicle, useOnline } from './parts'
import { Photo } from '../../ui/kit'
import { viDate } from '../../core/format'
import { DOC_KIND, docsOf, docState } from '../../modules/fleet/docs'

export default function DocsScreen() {
  const { s, vehicle } = useDriverCtx(), online = useOnline()
  const [view, setView] = useState<string | null>(null), [saved, setSaved] = useState<number | null>(null)
  const docs = vehicle ? docsOf(s, vehicle) : []
  const ids = docs.flatMap((d) => d.photoIds), key = ids.join(',')
  useEffect(() => { let on = true; if (ids.length) void import('../../core/photos').then((m) => m.prefetchPhotos(ids)).then((n) => on && setSaved(n)); return () => { on = false } }, [key, online]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!vehicle) return <NoVehicle title="Giấy tờ xe" />
  const bad = docs.filter((d) => docState(d.expires).level === 'bad').length, warn = docs.filter((d) => docState(d.expires).level === 'warn').length
  return <div><Header title="Giấy tờ xe" back /><div className="px-3.5 pb-4">
    <div className={`card p-3 flex items-center gap-3 ${bad ? 'lv-khan' : warn ? 'lv-cao' : ''}`}><FileBadge2 className="w-6 h-6 text-primary shrink-0" />
      <div className="min-w-0 flex-1"><b className="block text-ink text-[15px]">Xe {vehicle.plate}</b>
        <span className="text-[12.5px] text-muted">{bad ? `${bad} giấy tờ đã hết hạn – báo điều độ ngay` : warn ? `${warn} giấy tờ sắp hết hạn` : 'Giấy tờ còn hạn'}</span></div></div>
    {ids.length > 0 && <p className="text-[12.5px] mt-2 flex items-center gap-1.5 text-muted">{saved === ids.length ? <><CheckCircle2 className="w-4 h-4 text-[var(--ok)]" />Đã lưu {ids.length} ảnh trên máy – xem được khi mất mạng</> : <><CloudOff className="w-4 h-4" />{online ? 'Đang tải ảnh về máy…' : `Đang mất mạng – đã có ${saved ?? 0}/${ids.length} ảnh trên máy`}</>}</p>}
    <div className="space-y-2.5 mt-3">{docs.map((d) => { const st = docState(d.expires); return <div key={d.id} className="card p-3">
      <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><b className="block text-ink text-[14.5px]">{DOC_KIND[d.kind]}</b>
        <span className="block text-[12.5px] text-muted">{[d.no && `Số ${d.no}`, d.issued && `cấp ${viDate(d.issued)}`, d.expires && `hạn ${viDate(d.expires)}`].filter(Boolean).join(' · ') || d.note}</span></div>
        <span className={`pill ${st.cls} whitespace-nowrap`}>{st.label}</span></div>
      {d.photoIds.length > 0 ? <div className="flex gap-2 mt-2.5 overflow-x-auto no-sb">{d.photoIds.map((p) => <button key={p} type="button" className="shrink-0 rounded-lg overflow-hidden border border-line" onClick={() => setView(p)} aria-label={`Xem ảnh ${DOC_KIND[d.kind]}`}><Photo id={p} className="w-28 h-20" alt={DOC_KIND[d.kind]} /></button>)}</div>
        : <p className="text-[12px] text-muted mt-1.5">{d.note && d.photoIds.length === 0 && !('virtual' in d) ? d.note : 'Chưa có ảnh – nhờ văn phòng chụp và tải lên.'}</p>}
    </div> })}
    {!docs.length && <p className="card p-4 text-center text-muted text-[13.5px]">Văn phòng chưa tải giấy tờ của xe này lên. Khi có, ảnh sẽ tự lưu trên máy để bạn xuất trình cả khi mất mạng.</p>}
    {vehicle.bankDoc && <div className="card p-3"><b className="block text-ink text-[14.5px]">Bản sao đăng ký có xác nhận ngân hàng</b><span className="text-[12.5px] text-muted">{vehicle.bankDoc.bank} · số {vehicle.bankDoc.certNo} · hạn {viDate(vehicle.bankDoc.expires)}</span></div>}
    </div>
    <p className="text-[12px] text-muted mt-3">Bản chụp chỉ dùng để tra cứu nhanh. Khi CSGT yêu cầu bản gốc/bản sao có xác nhận, xuất trình giấy tờ cầm theo xe.</p>
  </div>
  {view && <div className="fixed inset-0 z-[60] bg-black/90 flex flex-col" role="dialog" aria-modal="true" aria-label="Xem ảnh giấy tờ" onClick={() => setView(null)}>
    <div className="flex justify-end p-2 safe-top"><button type="button" className="icon-btn text-white" aria-label="Đóng" onClick={() => setView(null)}><X className="w-7 h-7" /></button></div>
    <div className="flex-1 overflow-auto flex items-center justify-center p-2" onClick={(e) => e.stopPropagation()}><Photo id={view} className="max-w-full max-h-full !object-contain" alt="Ảnh giấy tờ" /></div>
  </div>}
  </div>
}
