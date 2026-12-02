// File đính kèm dùng chung (hồ sơ pháp lý, máy, NV, tai nạn, đơn, khách, hoá đơn…): ảnh (nén WebP) hoặc PDF ≤ 10 MB, lưu trên VPS.
// API: GET/POST /sx/tep?bang=&id=, DELETE /sx/tep/<id>; file: PUT/GET /api/media/<id>. Quyền theo mục của bảng gốc (server/ho-so.js › TEP_MUC).
import { useEffect, useRef, useState } from 'react'
import { FileText, Image as ImageIcon, Paperclip, Trash2 } from 'lucide-react'
import { call, fetchBlob } from '../../core/api'
import { compressToWebp } from '../../core/photos'
import { uid } from '../../core/format'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import type { Row } from './crud'

export function TepDinhKem({ bang, id, label = 'File đính kèm' }: { bang: string; id: string; label?: string }) {
  const [ds, setDs] = useState<Row[] | null>(null), [busy, setBusy] = useState(false), inp = useRef<HTMLInputElement>(null)
  const load = () => { sx.getPath<{ items: Row[] }>(`tep?bang=${encodeURIComponent(bang)}&id=${encodeURIComponent(id)}`).then((r) => setDs(r.items)).catch(() => setDs([])) }
  useEffect(load, [bang, id]) // eslint-disable-line react-hooks/exhaustive-deps
  const tai = async (f: File) => {
    const pdf = f.type === 'application/pdf'
    if (!pdf && !f.type.startsWith('image/')) return toast('Chỉ nhận ảnh hoặc PDF', 'err')
    if (pdf && f.size > 10 * 1024 * 1024) return toast('PDF tối đa 10 MB', 'err')
    setBusy(true)
    try {
      const b: Blob = pdf ? f : await compressToWebp(f, 2000, 0.82), mid = uid('tp')
      await call('PUT', '/media/' + mid, undefined, { raw: b, type: b.type, timeout: 90000 })
      await sx.create('tep', { bang, ban_ghi_id: id, ten: f.name, media_id: mid, mime: b.type, kich_thuoc: b.size }); toast('Đã đính kèm'); load()
    } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false); if (inp.current) inp.current.value = '' }
  }
  const mo = async (t: Row) => { try { const u = URL.createObjectURL(await fetchBlob('/media/' + encodeURIComponent(t.media_id))); window.open(u, '_blank', 'noopener') } catch (e) { toast(explainError(e), 'err') } }
  const xoa = async (t: Row) => { if (!confirm(`Xoá file “${t.ten}”? Việc xoá được ghi nhật ký.`)) return; try { await sx.remove('tep', t.id); load() } catch (e) { toast(explainError(e), 'err') } }
  return <div className="mt-3 border-t border-line pt-2" data-testid="tep">
    <div className="flex items-center gap-2"><b className="text-[13px]">{label}</b><span className="text-[12px] text-muted">{ds?.length ?? 0} file</span>
      <button type="button" className="btn-ghost btn-sm ml-auto" disabled={busy} onClick={() => inp.current?.click()}><Paperclip />{busy ? 'Đang tải…' : 'Thêm ảnh / PDF'}</button>
      <input ref={inp} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void tai(f) }} /></div>
    {!!ds?.length && <ul className="mt-1 divide-y divide-line">{ds.map((t) => <li key={t.id} className="flex items-center gap-2 py-1 text-[12.5px]">
      {t.mime === 'application/pdf' ? <FileText className="w-4 h-4 text-muted shrink-0" /> : <ImageIcon className="w-4 h-4 text-muted shrink-0" />}
      <button type="button" className="link truncate text-left" onClick={() => void mo(t)}>{t.ten}</button>
      <span className="text-muted shrink-0 ml-auto">{Math.max(1, Math.round((t.kich_thuoc || 0) / 1024))} KB</span>
      <button type="button" aria-label={`Xoá ${t.ten}`} className="p-1" onClick={() => void xoa(t)}><Trash2 className="w-4 h-4 text-[var(--bad)]" /></button></li>)}</ul>}
  </div>
}
