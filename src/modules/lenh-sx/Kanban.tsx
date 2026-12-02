// Kanban lệnh sản xuất: cột = trạng thái lệnh (sx_lenh.trang_thai, không bảng mới). Kéo thả (máy tính) hoặc nút ‹ › (điện thoại) để chuyển cột.
// Thẻ: % đã làm, hạn (trễ = đỏ), ưu tiên, andon đang mở của lệnh. Tem QR in từ thẻ; quét tem (?lenh=<id>) → mở trang này và làm nổi thẻ.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, QrCode, Siren } from 'lucide-react'
import { num, viDate, todayISO } from '../../core/format'
import { sx } from '../../core/sx-api'
import { openPrint } from '../../ui/ops'
import { explainError, toast } from '../../ui/kit'
import { Loader, nameOf, refreshAll, useOpts, useSx, type Row } from '../_shared/crud'
import { docAnhQr, docTem } from '../_shared/qr'

const COT: [string, string][] = [['moi', 'Mới'], ['da-duyet', 'Đã duyệt'], ['dang-sx', 'Đang SX'], ['tam-dung', 'Tạm dừng'], ['hoan-thanh', 'Hoàn thành']]
const UT: Record<string, string> = { khan: 'pill-bad', cao: 'pill-warn' }
export default function Kanban({ daLam }: { daLam: Record<string, number> }) {
  const { items, loading, err, reload } = useSx<Row>('lenh'), ad = useSx<Row>('andon?mo=1'), sp = useOpts('san-pham'), qc = useOpts('quy-cach')
  const [sp0] = useSearchParams(), [noi, setNoi] = useState(sp0.get('lenh') || ''), [keo, setKeo] = useState(''), [xemHt, setXemHt] = useState(false), f = useRef<HTMLInputElement>(null), hom = todayISO()
  const adTheoLenh = useMemo(() => { const m: Record<string, number> = {}; for (const a of ad.items) if (a.lenh_id) m[a.lenh_id] = (m[a.lenh_id] ?? 0) + 1; return m }, [ad.items])
  useEffect(() => { if (noi) setTimeout(() => document.getElementById('kb-' + noi)?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }), 300) }, [noi, items.length])
  const chuyen = async (r: Row, tt: string) => { if (tt === r.trang_thai) return; try { await sx.patch('lenh', r.id, { trang_thai: tt }); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  const quet = async (fl?: File) => { if (!fl) return; try { const s = await docAnhQr(fl), t = s ? docTem(s) : null; if (f.current) f.current.value = ''; if (t?.loai !== 'lenh') return toast('Không phải tem QR lệnh', 'err'); setNoi(t.id); if (!items.some((x) => x.id === t.id)) toast('Lệnh không có trong hạng mục đang xem', 'err') } catch (e) { toast(explainError(e), 'err') } }
  const cot = COT.filter(([k]) => xemHt || k !== 'hoan-thanh')
  return <>
    <div className="tb flex flex-wrap items-center gap-2">
      <button type="button" className="btn-ghost btn-md" onClick={() => f.current?.click()}><QrCode className="w-4 h-4" />Quét tem lệnh</button>
      <input ref={f} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void quet(e.target.files?.[0])} />
      <label className="flex items-center gap-1.5 text-[12.5px]"><input type="checkbox" className="w-4 h-4" checked={xemHt} onChange={(e) => setXemHt(e.target.checked)} />Hiện cột Hoàn thành</label>
      <span className="text-[12px] text-muted ml-auto">Kéo thẻ sang cột khác, hoặc bấm ‹ ›</span>
    </div>
    <Loader loading={loading} err={err} reload={reload}>
      <div className="flex gap-2 overflow-x-auto pb-2 snap-x" data-testid="kanban">
        {cot.map(([k, l]) => { const ds = items.filter((r) => r.trang_thai === k); return <section key={k} className="snap-start shrink-0 w-[78vw] sm:w-[250px] bg-[var(--surface-2,#f1f4f8)] rounded-lg p-1.5"
          onDragOver={(e) => e.preventDefault()} onDrop={() => { const r = items.find((x) => x.id === keo); if (r) void chuyen(r, k); setKeo('') }}>
          <div className="flex items-center px-1 pb-1 text-[12.5px] font-semibold">{l}<span className="ml-auto text-muted font-normal">{ds.length}</span></div>
          <div className="space-y-1.5 max-h-[62vh] overflow-y-auto">{ds.map((r) => {
            const d = daLam[r.id] ?? 0, pc = r.so_luong ? Math.min(100, (d / r.so_luong) * 100) : 0, tre = r.han_hoan_thanh && r.han_hoan_thanh < hom && k !== 'hoan-thanh', i = COT.findIndex((c) => c[0] === k)
            return <article key={r.id} id={'kb-' + r.id} draggable onDragStart={() => setKeo(r.id)} className={`card px-2 py-1.5 text-[12.5px] cursor-grab ${noi === r.id ? 'ring-2 ring-[var(--brand,#2563eb)]' : ''} ${adTheoLenh[r.id] ? 'border-l-[3px] border-l-[var(--bad)]' : ''}`}>
              <div className="flex items-center gap-1"><b className="text-[13px]">{r.so}</b>{r.uu_tien && UT[r.uu_tien] && <span className={`pill ${UT[r.uu_tien]}`}>{r.uu_tien === 'khan' ? 'Khẩn' : 'Cao'}</span>}{adTheoLenh[r.id] ? <span className="pill pill-bad"><Siren className="w-3 h-3" />{adTheoLenh[r.id]}</span> : null}
                <button type="button" className="ml-auto p-0.5" aria-label={`In tem QR ${r.so}`} onClick={() => openPrint('tem-lenh', r.id)}><QrCode className="w-4 h-4 text-muted" /></button></div>
              <div className="text-muted line-clamp-1">{r.san_pham_id ? nameOf(sp, r.san_pham_id) : nameOf(qc, r.quy_cach_id)}</div>
              <div className="h-1.5 rounded bg-[var(--line,#e5e7eb)] mt-1"><div className="h-1.5 rounded bg-[var(--ok,#16a34a)]" style={{ width: pc + '%' }} /></div>
              <div className="flex items-center gap-1 mt-0.5">
                <button type="button" className="btn-ghost btn-sm !px-1 !min-h-0 !h-6" disabled={i <= 0} aria-label="Lùi cột" onClick={() => void chuyen(r, COT[i - 1][0])}><ChevronLeft /></button>
                <span>{num(d)}/{num(r.so_luong)} {r.dvt ?? ''}</span><span className={`ml-auto ${tre ? 'text-[var(--bad)] font-semibold' : 'text-muted'}`}>{r.han_hoan_thanh ? (tre ? 'Trễ ' : 'Hạn ') + viDate(r.han_hoan_thanh) : ''}</span>
                <button type="button" className="btn-ghost btn-sm !px-1 !min-h-0 !h-6" disabled={i >= COT.length - 1} aria-label="Sang cột sau" onClick={() => void chuyen(r, COT[i + 1][0])}><ChevronRight /></button>
              </div>
            </article>
          })}{!ds.length && <div className="text-[12px] text-muted px-1 py-3 text-center">Trống</div>}</div>
        </section> })}
      </div>
    </Loader>
  </>
}
