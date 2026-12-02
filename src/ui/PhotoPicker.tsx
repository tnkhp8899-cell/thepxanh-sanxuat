// Chụp / chọn ảnh → nén WebP ~1600px trên máy → lưu IndexedDB, trả về mã ảnh.
import { useRef, useState } from 'react'
import { Camera, X } from 'lucide-react'
import { Photo, toast } from './kit'

export default function PhotoPicker({ ids, onChange, label = 'Chụp ảnh', max = 6, selfie = false, hires = false }: { ids: string[]; onChange: (ids: string[]) => void; label?: string; max?: number; selfie?: boolean; hires?: boolean }) {
  const ref = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try { const { savePhoto } = await import('../core/photos'); const out: string[] = []; for (const f of [...files].slice(0, max - ids.length)) out.push(await savePhoto(f, selfie ? { max: 720, q: 0.7 } : hires ? { max: 2200, q: 0.86 } : {})); onChange([...ids, ...out]) }
    catch (e) { toast('Không lưu được ảnh: ' + String((e as Error)?.message ?? e), 'err') }
    finally { setBusy(false); if (ref.current) ref.current.value = '' }
  }
  return (
    <div className="flex flex-wrap gap-2 items-center">
      {ids.map((id) => <span key={id} className="relative"><Photo id={id} className="w-16 h-16 rounded-lg" alt="Ảnh đã chụp" /><button type="button" aria-label="Bỏ ảnh" onClick={() => onChange(ids.filter((x) => x !== id))} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#0b1e3f] text-white grid place-items-center"><X className="w-3.5 h-3.5" /></button></span>)}
      {ids.length < max && <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="btn-ghost btn-md"><Camera className="w-4 h-4" />{busy ? 'Đang nén ảnh…' : label}</button>}
      <input ref={ref} type="file" accept="image/*" capture={hires ? undefined : selfie ? 'user' : 'environment'} multiple={!selfie} hidden onChange={(e) => pick(e.target.files)} />
    </div>
  )
}
