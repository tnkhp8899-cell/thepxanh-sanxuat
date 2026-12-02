import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Truck, Camera, Signature, Check } from 'lucide-react'
import { useDriverCtx } from './ctx'
import { Header, Flash, useFlash } from './parts'
import { RouteMap } from '../../ui/LazyMaps'
import SignaturePad from '../../ui/SignaturePad'
import { CHECKLIST, completeTrip, saveTripProgress } from '../../modules/trips/service'
import PhotoPicker from '../../ui/PhotoPicker'
import { Photo } from '../../ui/kit'
import { tripInfo } from './tripInfo'
import { Navigation, Phone } from 'lucide-react'
import { useDirtyForm } from '../../core/forms'
import { todayISO } from '../../core/format'
import { saveSignature, ShareReceipt, SigView, signerLine } from '../../modules/trips/receipt'

export default function DeliveryScreen() {
  const { id } = useParams()
  const { s, driver } = useDriverCtx()
  const nav = useNavigate()
  const mine = s.trips.filter((t) => t.driverId === driver.id && t.date === todayISO())
  const trip = (id && s.trips.find((t) => t.id === id)) || mine.find((t) => t.status === 'running')
  const [check, setCheck] = useState<boolean[]>(trip?.checklist ?? [false, false, false, false, false])
  const photos = trip?.photos ?? []
  const [pod, setPod] = useState<string[]>(trip?.podPhotoIds ?? [])
  const podRef = useRef<HTMLDivElement>(null)
  const [sig, setSig] = useState<string | undefined>(trip?.signature)
  const [flash, setFlash] = useFlash()
  const info0 = trip ? tripInfo(s, trip) : undefined
  const [sName, setSName] = useState(trip?.signedBy?.name ?? info0?.receiver ?? ''), [sPhone, setSPhone] = useState(trip?.signedBy?.phone ?? info0?.phone ?? ''), [busy, setBusy] = useState(false)
  const sigRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (sig) setCheck((c) => { const n = [...c]; n[4] = true; return n }) }, [sig])
  const dirty = !!trip && trip.status !== 'delivered' && (JSON.stringify(check) !== JSON.stringify(trip.checklist) || pod.length !== (trip.podPhotoIds ?? []).length || sig !== trip.signature)
  useDirtyForm('delivery', dirty)

  if (!trip) return (<><Header title="Giao hàng" /><div className="p-6 text-center text-muted">Chưa có chuyến đang chạy.<br /><button onClick={() => nav('/driver', { viewTransition: true })} className="mt-4 btn-accent px-5 py-2.5">Xem danh sách chuyến</button></div></>)
  const done = trip.status === 'delivered'
  const canFinish = check.every(Boolean) && !!sig && sName.trim().length >= 2 && !busy

  return (
    <div>
      <Header title="Giao hàng" back />
      <div className="px-3.5 space-y-2.5">
        <div className="card overflow-hidden">
          <div className="h-[190px] bg-[#eef1f5]"><RouteMap from={trip.from} to={trip.to} progress={done ? 0.98 : 0.5} /></div>
          <div className="flex items-center gap-3 px-3 py-2.5 border-t border-line">
            <Truck className="w-7 h-7 text-ink" strokeWidth={1.5} />
            <div className="flex-1 text-[12.5px] leading-[18px] text-[#3b4556]">
              <div className="text-[14px] font-semibold text-ink">Chuyến: {trip.from} → {trip.to}</div>
              <div>Mã đơn: {trip.orderNo ?? trip.code}</div><div>Khách hàng: {trip.customer}</div>{(() => { const i = tripInfo(s, trip); return <><div>Giao tới: {i.address}</div>{(i.receiver || i.phone) && <div>Người nhận: {i.receiver} {i.phone}</div>}</> })()}
            </div>
            <span className={`text-[12px] font-medium px-2.5 py-1 rounded-md text-white ${done ? 'bg-[#15803d]' : 'bg-primary'}`}>{done ? 'Đã giao' : 'Đang giao'}</span>
          </div>
        </div>

        {(() => { const i = tripInfo(s, trip); return <div className="grid grid-cols-2 gap-2"><a className="btn-ghost btn-md" href={i.nav} target="_blank" rel="noopener"><Navigation className="w-4 h-4" />Dẫn đường</a>{i.phone ? <a className="btn-ghost btn-md" href={`tel:${i.phone}`}><Phone className="w-4 h-4" />Gọi người nhận</a> : <span className="btn-ghost btn-md opacity-50">Chưa có SĐT</span>}</div> })()}
        <div>
          <h3 className="text-[14px] font-semibold text-ink mb-1.5">Checklist giao hàng</h3>
          <div className="card px-3 py-1.5">
            {CHECKLIST.map((c, i) => (
              <label key={c} className="flex items-center gap-2.5 py-[5px] text-[13.5px] text-ink cursor-pointer">
                <input type="checkbox" disabled={done} checked={check[i]} onChange={() => setCheck((x) => x.map((v, j) => (j === i ? !v : v)))} className="peer sr-only" />
                <span className={`w-[18px] h-[18px] rounded-[4px] border flex items-center justify-center ${check[i] ? 'bg-primary border-primary' : 'border-[#b8c0cc] bg-white'}`}>{check[i] && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}</span>{c}
              </label>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-[14px] font-semibold text-ink mb-1.5">Xác nhận giao hàng</h3>
          <div className="grid grid-cols-2 gap-2.5">
            <button disabled={done} onClick={() => podRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="h-11 rounded-lg border border-primary/70 bg-[#f3f7ff] text-primary text-[13.5px] flex items-center justify-center gap-2"><Camera className="w-5 h-5" />Chụp ảnh giao hàng</button>
            <button disabled={done} onClick={() => sigRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="h-11 rounded-lg border border-accent/80 bg-[#fffaf5] text-accent text-[13.5px] flex items-center justify-center gap-2"><Signature className="w-5 h-5" />Ký nhận</button>
          </div>

          <div ref={podRef} className="mt-2" data-testid="pod-photos">{!done ? <PhotoPicker ids={pod} onChange={setPod} label="Chụp ảnh hàng đã giao / phiếu giao" max={4} /> : <div className="flex flex-wrap gap-2">{(trip.podPhotoIds ?? []).map((p) => <Photo key={p} id={p} className="w-20 h-20 rounded-lg" alt="Ảnh giao hàng" />)}{photos.map((p, i) => <img key={i} src={p} alt="Ảnh giao hàng" className="w-20 h-20 object-cover rounded-lg border border-line" />)}</div>}</div>
        </div>

        <div ref={sigRef}>
          <h3 className="text-[14px] font-semibold text-ink mb-1.5">Chữ ký khách hàng</h3>
          {done ? <div className="card p-2.5 space-y-1.5" data-testid="delivered-sign"><SigView id={trip.signatureId} legacy={trip.signature} className="h-[72px] w-full" /><div className="text-[13px] text-ink">{signerLine(trip)}</div></div>
            : <div className="space-y-2"><div className="grid grid-cols-2 gap-2"><input className="input" aria-label="Họ tên người ký nhận" placeholder="Họ tên người ký nhận" value={sName} onChange={(e) => setSName(e.target.value)} /><input className="input" aria-label="SĐT người ký nhận" inputMode="tel" placeholder="SĐT người ký" value={sPhone} onChange={(e) => setSPhone(e.target.value)} /></div><SignaturePad value={sig} onChange={setSig} /></div>}
        </div>

        {!done ? (
          <>
            <button onClick={async () => { setBusy(true); const sid = await saveSignature(sig!); completeTrip(trip.id, { checklist: check, photos, podPhotoIds: pod, signature: undefined, signatureId: sid, signedBy: { name: sName.trim(), phone: sPhone.replace(/[^\d+]/g, '') || undefined, at: Date.now() } }); setBusy(false); setFlash(navigator.onLine ? 'Đã hoàn tất giao hàng!' : 'Đã lưu. Sẽ gửi khi có mạng.') }}
              disabled={!canFinish} className={`w-full h-11 rounded-lg text-[15px] font-semibold text-white ${canFinish ? 'bg-primary' : 'bg-primary/45'}`}>Hoàn tất giao hàng</button>
            {!canFinish && <div className="text-[12px] text-muted text-center -mt-1">Cần tick đủ checklist, ghi tên người nhận và có chữ ký · <button className="hit text-primary" onClick={() => { saveTripProgress(trip.id, { checklist: check, photos, podPhotoIds: pod, signature: sig }); setFlash('Đã lưu nháp') }}>Lưu nháp</button></div>}
          </>
        ) : <><div className="text-center text-sm text-[#15803d] font-medium py-1">✓ Chuyến đã giao thành công</div>
          <div className="grid grid-cols-2 gap-2"><ShareReceipt t={trip} className="btn-primary btn-md col-span-2" /><button type="button" className="btn-ghost btn-md col-span-2" onClick={() => nav(`/in/bien-nhan/${trip.id}`)}>Xem / lưu PDF biên nhận</button></div></>}
        <div className="h-4" />
      </div>
      <Flash msg={flash} />
    </div>
  )
}
