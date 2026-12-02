// Kho dây & vật tư — dữ liệu thật /api/sx: mã dây, phiếu nhập (gắn NCC → công nợ NCC), xuất/điều chỉnh, tồn + giá BQ, gộp loại mạ.
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { BookOpen, Boxes, Layers, PackagePlus, PackageMinus, QrCode, Tags } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, PrintBtn, Toolbar } from '../../ui/ops'
import { explainError, toast } from '../../ui/kit'
import { docAnhQr, docTem } from '../_shared/qr'
import { num, viDate } from '../../core/format'
import { LOAI_MA } from '../../../shared/sx-logic.js'
import { kg, Pill } from '../_shared/bits'
import { CrudTab, FormSheet, Live, Loader, nameOf, today, useOpts, useSx, type Row } from '../_shared/crud'
import { sx } from '../../core/sx-api'

const LM = Object.entries(LOAI_MA as Record<string, string>).map(([v, l]) => ({ v, l }))
export default function KhoDayPage() {
  return <Hub base="/owner/kho-day" label="Kho dây" sections={[
    { k: 'ton', label: 'Tồn theo mã dây', icon: Boxes, el: () => <Ton /> },
    { k: 'loai-ma', label: 'Gộp theo loại mạ', icon: Layers, el: () => <LoaiMa /> },
    { k: 'nhap', label: 'Phiếu nhập', icon: PackagePlus, el: () => <Phieu loai="nhap" /> },
    { k: 'xuat', label: 'Xuất / điều chỉnh', icon: PackageMinus, el: () => <Phieu loai="xuat" /> },
    { k: 'so-chi-tiet', label: 'Sổ chi tiết (giá BQ)', icon: BookOpen, el: () => <SoChiTiet /> },
    { k: 'ma-day', label: 'Danh mục mã dây', icon: Tags, el: () => <DanhMuc /> },
  ]} />
}
function Ton() {
  const { items, loading, err, reload } = useSx<Row>('ton-day')
  return <><Live text="Tồn theo TỪNG mã dây, giá bình quân di động theo mã. Dây gia công của khách ở mục riêng." />
    <Loader loading={loading} err={err} reload={reload}><DataTable foot rows={items} empty="Chưa có mã dây — vào “Danh mục mã dây” để thêm." cols={[
      { h: 'Mã dây', r: (t) => <b>{t.ma}</b>, f: 'Cộng' }, { h: 'Đường kính', num: true, r: (t) => t.duong_kinh_mm ? `Ø${num(t.duong_kinh_mm, 1)} mm` : '—' }, { h: 'Loại mạ', r: (t) => LOAI_MA[t.loai_ma] ?? t.loai_ma ?? '—' },
      { h: 'Tồn', num: true, r: (t) => kg(t.ton_kg), f: kg(items.reduce((a, t) => a + t.ton_kg, 0)) }, { h: 'Giá BQ', num: true, r: (t) => `${num(t.gia_bq)} đ/kg` },
      { h: 'Giá trị', num: true, r: (t) => `${num(t.gia_tri)} đ`, f: `${num(items.reduce((a, t) => a + t.gia_tri, 0))} đ` },
      { h: 'Mức tối thiểu', num: true, r: (t) => t.duoi_muc ? <Pill cls="pill-warn">{kg(t.ton_toi_thieu_kg)}</Pill> : kg(t.ton_toi_thieu_kg || 0) },
      { h: 'Cần mua (gợi ý)', num: true, r: (t) => (t.duoi_muc ? <b className="text-[var(--warn)]">{kg(Math.max(0, t.ton_toi_thieu_kg * 2 - t.ton_kg))}</b> : '') },
    ]} /></Loader></>
}
function LoaiMa() {
  const { items, loading, err, reload } = useSx<Row>('ton-day?gop=loai-ma')
  return <><Live text="Giá trị tồn gộp theo loại mạ (đen / mạ kẽm / bọc nhựa…)." /><Loader loading={loading} err={err} reload={reload}><DataTable foot rows={items} cols={[
    { h: 'Loại mạ', r: (t) => <b>{LOAI_MA[t.loai_ma] ?? t.loai_ma ?? 'Chưa ghi'}</b>, f: 'Cộng' }, { h: 'Số mã', num: true, r: (t) => t.so_ma },
    { h: 'Tồn', num: true, r: (t) => kg(t.ton_kg), f: kg(items.reduce((a, t) => a + t.ton_kg, 0)) }, { h: 'Giá trị', num: true, r: (t) => `${num(t.gia_tri)} đ`, f: `${num(items.reduce((a, t) => a + t.gia_tri, 0))} đ` },
  ]} /></Loader></>
}
function Phieu({ loai }: { loai: 'nhap' | 'xuat' }) {
  const { items, loading, err, reload } = useSx<Row>('kho-day'), md = useOpts('ma-day'), ncc = useOpts('ncc')
  const [open, setOpen] = useState(false), [sp, setSp] = useSearchParams(), cuon = loai === 'nhap' ? sp.get('cuon') || '' : '', fq = useRef<HTMLInputElement>(null)
  const rows = items.filter((p) => (loai === 'nhap' ? p.loai === 'nhap' : p.loai !== 'nhap')), c = cuon ? rows.find((p) => p.id === cuon) : null
  const quet = async (fl?: File) => { if (!fl) return; try { const s = await docAnhQr(fl), t = s ? docTem(s) : null; if (fq.current) fq.current.value = ''; if (t?.loai !== 'cuon') return toast('Không phải tem cuộn dây', 'err'); setSp({ cuon: t.id }) } catch (e) { toast(explainError(e), 'err') } }
  const fields = loai === 'nhap'
    ? [{ k: 'ngay', label: 'Ngày', type: 'date' as const, req: true }, { k: 'ncc_id', label: 'Nhà cung cấp', type: 'select' as const, opts: ncc, hint: 'Gắn NCC để tính công nợ phải trả' }, { k: 'ma_day_id', label: 'Mã dây', type: 'select' as const, opts: md, req: true }, { k: 'kg', label: 'Số kg', type: 'number' as const, req: true }, { k: 'don_gia', label: 'Đơn giá (đ/kg)', type: 'number' as const, req: true }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]
    : [{ k: 'ngay', label: 'Ngày', type: 'date' as const, req: true }, { k: 'loai', label: 'Loại', type: 'select' as const, req: true, opts: [{ v: 'xuat', l: 'Xuất kho' }, { v: 'dieu-chinh', l: 'Điều chỉnh (+/− kg sau kiểm kê)' }] }, { k: 'ma_day_id', label: 'Mã dây', type: 'select' as const, opts: md, req: true }, { k: 'kg', label: 'Số kg (điều chỉnh: âm = giảm)', type: 'number' as const, req: true }, { k: 'ghi_chu', label: 'Lý do / ghi chú', full: true }]
  return <><Live text={loai === 'nhap' ? 'Phiếu nhập cập nhật giá BQ của mã dây và cộng công nợ NCC.' : 'Xuất cho sản xuất được tự tạo khi báo sản lượng; ở đây là xuất/điều chỉnh tay.'} />
    <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setOpen(true)}>{loai === 'nhap' ? 'Lập phiếu nhập' : 'Lập phiếu xuất / điều chỉnh'}</button>
      {loai === 'nhap' && <><button type="button" className="btn-ghost btn-md" onClick={() => fq.current?.click()}><QrCode className="w-4 h-4" />Quét tem cuộn</button><input ref={fq} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void quet(e.target.files?.[0])} /></>}</Toolbar>
    {cuon && <div className="card px-3 py-2 mb-2 text-[13px] border-l-[3px] border-l-[var(--brand,#2563eb)]" data-testid="cuon">{c ? <>Cuộn / phiếu <b>{c.so}</b> · {nameOf(md, c.ma_day_id)} · <b>{kg(c.kg)}</b> · nhập {viDate(c.ngay)}{c.ncc_id ? ` · ${nameOf(ncc, c.ncc_id)}` : ''}{c.ghi_chu ? ` · ${c.ghi_chu}` : ''}</> : 'Không tìm thấy cuộn này trong hạng mục đang xem.'}<button type="button" className="link ml-2 text-[12.5px]" onClick={() => setSp({})}>Bỏ chọn</button></div>}
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} empty="Chưa có phiếu." rowCls={(p) => (p.id === cuon ? 'bg-[var(--brand-soft,#e8f0fe)]' : '')} cols={[
      { h: 'Số phiếu', r: (p) => <b>{p.so}</b> }, { h: 'Ngày', r: (p) => viDate(p.ngay) }, { h: 'Loại', r: (p) => ({ nhap: 'Nhập', xuat: 'Xuất', 'dieu-chinh': 'Điều chỉnh' } as Record<string, string>)[p.loai] ?? p.loai },
      { h: 'Mã dây', r: (p) => nameOf(md, p.ma_day_id) }, ...(loai === 'nhap' ? [{ h: 'NCC', r: (p: Row) => nameOf(ncc, p.ncc_id) }] : []),
      { h: 'Số kg', num: true, r: (p) => kg(p.kg) }, { h: 'Đơn giá', num: true, r: (p) => p.don_gia != null ? num(p.don_gia) : '—' }, { h: 'Trị giá', num: true, r: (p) => `${num(p.tri_gia ?? 0)} đ` }, { h: 'Ghi chú', r: (p) => p.ghi_chu ?? '' },
      ...(loai === 'nhap' ? [{ h: '', r: (p: Row) => <PrintBtn sm kind="tem-cuon" id={p.id} label="Tem QR" /> }] : []),
    ]} /></Loader>
    <FormSheet open={open} title={loai === 'nhap' ? 'Phiếu nhập dây' : 'Phiếu xuất / điều chỉnh'} fields={fields} init={{ ngay: today(), loai }} onClose={() => setOpen(false)} onSubmit={(b) => sx.create('kho-day', { ...b, loai: loai === 'nhap' ? 'nhap' : b.loai })} submitLabel="Ghi phiếu" />
  </>
}
function SoChiTiet() {
  const md = useOpts('ma-day'), [ma, setMa] = useState(''), { items, loading, err, reload } = useSx<Row>('kho-day')
  const rows = items.filter((p) => !ma || p.ma_day_id === ma)
  return <><Toolbar><select className="input max-w-xs" value={ma} onChange={(e) => setMa(e.target.value)}><option value="">Tất cả mã dây</option>{md.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} cols={[
      { h: 'Ngày', r: (p) => viDate(p.ngay) }, { h: 'Số', r: (p) => p.so }, { h: 'Mã dây', r: (p) => nameOf(md, p.ma_day_id) }, { h: 'Nhập/xuất', num: true, r: (p) => (p.loai === 'xuat' ? '−' : '+') + kg(Math.abs(p.kg)) },
      { h: 'Trị giá', num: true, r: (p) => num(p.tri_gia ?? 0) }, { h: 'Tồn sau', num: true, r: (p) => p.ton_sau != null ? kg(p.ton_sau) : '—' }, { h: 'Giá BQ sau', num: true, r: (p) => p.gia_bq_sau != null ? num(p.gia_bq_sau) : '—' }, { h: 'Nguồn', r: (p) => String(p.nguon ?? 'tay').startsWith('san-luong') ? 'Báo sản lượng' : 'Lập tay' },
    ]} /></Loader></>
}
function DanhMuc() {
  return <CrudTab table="ma-day" title="Mã dây" addLabel="Thêm mã dây" note="Mỗi mã = 1 loại dây (đường kính + loại mạ). Tồn & giá BQ do phiếu kho tự tính." cols={[
    { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten ?? '' }, { h: 'Đường kính', num: true, r: (r) => r.duong_kinh_mm ? `Ø${num(r.duong_kinh_mm, 1)}` : '—' }, { h: 'Loại mạ', r: (r) => LOAI_MA[r.loai_ma] ?? r.loai_ma ?? '—' }, { h: 'Tồn', num: true, r: (r) => kg(r.ton_kg ?? 0) }, { h: 'Tối thiểu', num: true, r: (r) => kg(r.ton_toi_thieu_kg ?? 0) },
  ]} fields={[{ k: 'ma', label: 'Mã dây', req: true, hint: 'vd DV_27_DP' }, { k: 'ten', label: 'Tên' }, { k: 'duong_kinh_mm', label: 'Đường kính (mm)', type: 'number', req: true }, { k: 'loai_ma', label: 'Loại mạ', type: 'select', opts: LM, req: true }, { k: 'nhom', label: 'Nhóm' }, { k: 'ton_toi_thieu_kg', label: 'Tồn tối thiểu (kg)', type: 'number' }]} />
}
