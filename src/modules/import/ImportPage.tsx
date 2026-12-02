// Nhập dữ liệu từ Excel/CSV (mỗi loại nằm trong module của nó, nút “Nhập từ Excel”): chọn mẫu → tải file → ghép cột (tự đoán) → xem trước & kiểm lỗi → ghi dữ liệu. Thư viện đọc Excel chỉ tải khi dùng.
import { useState, type ReactNode } from 'react'
import { CheckCircle2, FileDown, FileSpreadsheet, Upload } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { Sheet, toast } from '../../ui/kit'
import { can } from '../../core/perm'
import { SPECS, guessCol, toDate, type Spec } from './spec'
import { num } from '../../core/format'

type Cell = string | number
export type ImportKind = 'khach-hang' | 'lai-xe' | 'sao-ke-nh' | 'sao-ke-etc'
/** Thẻ một dòng: giải thích ngắn + nút “Nhập từ Excel” mở trình nhập của đúng loại dữ liệu. */
export function ImportCard({ k, extra }: { k: ImportKind; extra?: ReactNode }) {
  const { s, user } = useOwnerCtx(), [open, setOpen] = useState(false), spec = SPECS.find((x) => x.k === k)!
  if (!(user.role === 'owner' || can(s.tenant, user, 'm:nhap-du-lieu'))) return null
  return <div className="card p-3 flex flex-wrap items-center gap-x-3 gap-y-2 mb-3" data-import={k}>
    <FileSpreadsheet className="w-5 h-5 text-primary shrink-0" /><div className="min-w-0 flex-1 text-[13.5px]"><b className="text-ink">{spec.label}</b><span className="text-muted"> – {spec.desc}</span></div>
    {extra}<button type="button" className="btn-primary btn-md" onClick={() => setOpen(true)}><Upload className="w-4 h-4" />Nhập từ Excel</button>
    <Sheet open={open} onClose={() => setOpen(false)} title={`Nhập từ Excel: ${spec.label}`}><p className="text-[13.5px] text-muted mb-1">{spec.desc}</p><Importer k={k} /></Sheet></div>
}
export function Importer({ k }: { k: ImportKind }) {
  const { s, user } = useOwnerCtx(), spec = SPECS.find((x) => x.k === k)!
  const [file, setFile] = useState(''), [head, setHead] = useState<string[]>([]), [data, setData] = useState<Cell[][]>([]), [map, setMap] = useState<Record<string, number>>({}), [busy, setBusy] = useState(false), [res, setRes] = useState<ReturnType<Spec['run']> | null>(null)
  const load = async (f: File) => {
    setBusy(true); setRes(null)
    try {
      const X = await import('xlsx'), wb = X.read(await f.arrayBuffer(), { cellDates: false }), ws = wb.Sheets[wb.SheetNames[0]]
      const aoa = X.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: '' }).filter((r) => r.some((c) => String(c).trim() !== ''))
      // dòng tiêu đề = dòng đầu tiên khớp nhiều trường nhất trong 10 dòng đầu
      let hi = 0, best = -1; aoa.slice(0, 10).forEach((r, i) => { const h = r.map(String), sc = spec.fields.filter((t) => guessCol(h, t) >= 0).length; if (sc > best) { best = sc; hi = i } })
      const h = (aoa[hi] ?? []).map((c) => String(c).trim()); setHead(h); setData(aoa.slice(hi + 1)); setFile(f.name)
      setMap(Object.fromEntries(spec.fields.map((t) => [t.k, guessCol(h, t)])))
    } catch (e) { toast('Không đọc được file: ' + String((e as Error)?.message ?? e), 'err') } finally { setBusy(false) }
  }
  const sample = async () => { const X = await import('xlsx'), wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet(spec.sample(s)); ws['!cols'] = spec.sample(s)[0].map(() => ({ wch: 22 })); X.utils.book_append_sheet(wb, ws, 'Mau'); X.writeFile(wb, `Mau-nhap_${spec.k}.xlsx`) }
  const rows = data.map((r) => Object.fromEntries(spec.fields.map((t) => [t.k, map[t.k] >= 0 ? r[map[t.k]] ?? '' : ''])) as Record<string, Cell>)
  const errOf = (r: Record<string, Cell>) => spec.fields.filter((t) => (t.req && String(r[t.k] ?? '').trim() === '') || (t.date && r[t.k] !== '' && !toDate(r[t.k]))).map((t) => t.label)
  const ok = rows.filter((r) => !errOf(r).length)
  const missingReq = spec.fields.filter((t) => t.req && !(map[t.k] >= 0))
  return (
    <div className="py-1">
      <Toolbar>
        <label className="btn-primary btn-md cursor-pointer"><Upload className="w-4 h-4" />{busy ? 'Đang đọc…' : 'Chọn file Excel / CSV'}<input type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = '' }} /></label>
        <button type="button" className="btn-ghost btn-md" onClick={sample}><FileDown className="w-4 h-4" />Tải file mẫu</button>
        {file && <span className="text-[13px] text-muted">{file} · {data.length} dòng dữ liệu</span>}
      </Toolbar>
      {head.length > 0 && <>
        <h3 className="font-bold text-ink text-[13px] uppercase tracking-wide mt-2 mb-1.5">1. Ghép cột trong file với trường dữ liệu</h3>
        <div className="card p-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">{spec.fields.map((t) => (
          <Field key={t.k} label={`${t.label}${t.req ? ' *' : ''}`}><select className={`input ${t.req && !(map[t.k] >= 0) ? '!border-[var(--bad)]' : ''}`} value={map[t.k] ?? -1} onChange={(e) => setMap({ ...map, [t.k]: Number(e.target.value) })}><option value={-1}>— bỏ qua —</option>{head.map((h, i) => <option key={i} value={i}>{h || `Cột ${i + 1}`}</option>)}</select></Field>))}</div>
        <h3 className="font-bold text-ink text-[13px] uppercase tracking-wide mt-4 mb-1.5">2. Xem trước ({ok.length}/{rows.length} dòng hợp lệ)</h3>
        <DataTable rows={rows.slice(0, 50)} maxH="360px" cols={[{ h: '#', r: (_r, i) => i + 1 }, ...spec.fields.filter((t) => map[t.k] >= 0).map((t) => ({ h: t.label, num: t.num, r: (r: Record<string, Cell>) => t.num ? num(Number(String(r[t.k]).replace(/[^\d.-]/g, '')) || 0) : t.date ? (toDate(r[t.k]) ? toDate(r[t.k]).split('-').reverse().join('/') : String(r[t.k])) : String(r[t.k]) })), { h: 'Kiểm tra', r: (r) => { const e = errOf(r); return e.length ? <span className="pill pill-bad">Thiếu/sai: {e.join(', ')}</span> : <span className="pill pill-ok">OK</span> } }]} />
        <div className="flex flex-wrap gap-2 items-center mt-3"><button type="button" className="btn-primary btn-md" disabled={!!missingReq.length || !ok.length} onClick={() => { const r = spec.run(s, ok, user.name); setRes(r); toast(`Đã nhập ${r.added} dòng`) }}>3. Nhập {ok.length} dòng hợp lệ</button>
          {missingReq.length > 0 && <span className="text-[13px] text-[var(--bad)]">Chưa ghép cột bắt buộc: {missingReq.map((t) => t.label).join(', ')}</span>}</div>
      </>}
      {res && <div className="card p-3 mt-3 text-[13.5px]"><b className="flex items-center gap-2 text-[var(--ok)]"><CheckCircle2 className="w-5 h-5" />Hoàn tất</b><p className="mt-1">Thêm mới <b>{res.added}</b> · Khớp/cập nhật <b>{res.matched}</b> · Bỏ qua (trùng/không khớp) <b>{res.skipped}</b></p>{res.notes.length > 0 && <ul className="list-disc pl-5 mt-1 text-muted">{res.notes.slice(0, 10).map((n2, i) => <li key={i}>{n2}</li>)}</ul>}</div>}
      {!head.length && <div className="card p-6 mt-2 text-[13.5px] text-muted"><b className="text-ink">Cách dùng:</b> “Tải file mẫu” để xem định dạng (hoặc dùng file xuất từ phần mềm kế toán / Internet Banking / VETC) → “Chọn file”. Hệ thống tự nhận dòng tiêu đề và đoán cột; bạn chỉnh lại nếu cần trước khi nhập. Giao dịch ngân hàng trùng số tham chiếu và lượt ETC trùng sẽ tự bỏ qua.</div>}
    </div>
  )
}
