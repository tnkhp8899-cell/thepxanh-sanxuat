// Thu chi & sổ quỹ — dữ liệu thật: nhiều quỹ, phiếu thu/chi gắn khách/NCC/đơn (thu khách giảm phải thu, chi NCC giảm phải trả).
import { useState } from 'react'
import { BookOpen, Landmark, ReceiptText } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num, viDate, todayISO } from '../../core/format'
import { CrudTab, FormSheet, Live, Loader, nameOf, today, useOpts, useSx, type Row, maTuCap } from '../_shared/crud'
import { sx, getNganh } from '../../core/sx-api'
import { toast } from '../../ui/kit'
import { HANG_MUC } from '../../../shared/kqkd.js'
import { MANG_CHUNG, MANG_OPTS, tenMang } from '../../core/mang'

export const HM: Record<string, string> = Object.fromEntries([...HANG_MUC.thu, ...HANG_MUC.chi].map(([k, l]) => [k, l]))
const mangTc = () => [...MANG_OPTS, MANG_CHUNG]   // hạng mục đang bật ở công ty + Chung
export default function ThuChiPage() {
  return <Hub base="/owner/thu-chi" label="Thu chi" sections={[
    { k: 'so-quy', label: 'Sổ quỹ', icon: BookOpen, el: () => <SoQuy /> },
    { k: 'phieu', label: 'Phiếu thu / chi', icon: ReceiptText, el: () => <Phieu /> },
    { k: 'quy', label: 'Quỹ / tài khoản', icon: Landmark, el: () => <CrudTab table="quy" title="Quỹ" addLabel="Thêm quỹ" defaults={{ ngay_dau: today(), so_du_dau: 0 }} cols={[{ h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Hạng mục', r: (r) => tenMang(r.nganh_id) }, { h: 'Số dư đầu', num: true, r: (r) => num(r.so_du_dau ?? 0) }, { h: 'Từ ngày', r: (r) => viDate(r.ngay_dau) }]} fields={[...maTuCap('Mã quỹ'), { k: 'ten', label: 'Tên', req: true }, { k: 'nganh_id', label: 'Quỹ của hạng mục', type: 'select', opts: MANG_OPTS, empty: 'Quỹ chung toàn công ty' }, { k: 'so_du_dau', label: 'Số dư đầu (đ)', type: 'number' }, { k: 'ngay_dau', label: 'Từ ngày', type: 'date' }]} /> },
  ]} />
}
function SoQuy() {
  const m = todayISO().slice(0, 8), [tu, setTu] = useState(m + '01'), [den, setDen] = useState(todayISO())
  const { items, data, loading, err, reload } = useSx<Row>(`so-quy?tu=${tu}&den=${den}`), q = useOpts('quy')
  const f = (k: string) => `${num(items.reduce((a, r) => a + r[k], 0))} đ`
  return <><Live text="Đầu kỳ = số dư đầu + thu − chi trước kỳ." />
    <Toolbar><Field label="Từ ngày"><input className="input" type="date" value={tu} onChange={(e) => setTu(e.target.value)} /></Field><Field label="Đến ngày"><input className="input" type="date" value={den} onChange={(e) => setDen(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable foot rows={items} empty="Chưa có quỹ — vào tab “Quỹ / tài khoản” để thêm." cols={[{ h: 'Quỹ', r: (r) => <b>{r.ma} – {r.ten}</b>, f: 'Cộng' }, { h: 'Đầu kỳ', num: true, r: (r) => num(r.dau_ky), f: f('dau_ky') }, { h: 'Thu', num: true, r: (r) => num(r.thu), f: f('thu') }, { h: 'Chi', num: true, r: (r) => num(r.chi), f: f('chi') }, { h: 'Cuối kỳ', num: true, r: (r) => <b>{num(r.cuoi_ky)}</b>, f: f('cuoi_ky') }]} />
      <h3 className="font-semibold mt-4 mb-1">Phát sinh trong kỳ</h3>
      <Dong rows={(data?.dong ?? []) as Row[]} q={q} />
    </Loader></>
}
function Dong({ rows, q }: { rows: Row[]; q: { v: string; l: string }[] }) {
  return <DataTable rows={rows} empty="Không có phiếu trong kỳ." cols={[{ h: 'Số', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Khoản mục', r: (r) => HM[r.hang_muc] ?? r.hang_muc }, { h: 'Hạng mục', r: (r) => tenMang(r.nganh_id) }, { h: 'Quỹ', r: (r) => nameOf(q, r.quy_id) }, { h: 'Thu', num: true, r: (r) => (r.loai === 'thu' ? num(r.so_tien) : '') }, { h: 'Chi', num: true, r: (r) => (r.loai === 'chi' ? num(r.so_tien) : '') }, { h: 'Nội dung', r: (r) => r.noi_dung ?? '' }]} />
}
function Phieu() {
  const { items, loading, err, reload } = useSx<Row>('thu-chi'), q = useOpts('quy'), kh = useOpts('khach'), ncc = useOpts('ncc'), dh = useOpts('don-hang', (r) => r.so), vay = useOpts('vay', (r) => `${r.ma} – ${r.ben_cho_vay ?? ''}`), [loai, setLoai] = useState<'thu' | 'chi' | null>(null)
  const hm = Object.entries(HM).filter(([k]) => loai && k.startsWith(loai)).map(([v, l]) => ({ v, l }))
  return <><Live text="Thu tiền khách → giảm công nợ phải thu; Trả NCC → giảm công nợ phải trả." />
    <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setLoai('thu')}>Lập phiếu thu</button><button type="button" className="btn-ghost btn-md" onClick={() => setLoai('chi')}>Lập phiếu chi</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><Dong rows={items} q={q} /></Loader>
    <FormSheet open={!!loai} title={loai === 'thu' ? 'Phiếu thu' : 'Phiếu chi'} init={{ ngay: today(), hang_muc: loai === 'thu' ? 'thu-khach' : 'chi-ncc', quy_id: q[0]?.v, mang: getNganh() }} onClose={() => setLoai(null)} submitLabel="Ghi phiếu"
      fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'hang_muc', label: 'Khoản mục', type: 'select', opts: hm, req: true }, { k: 'quy_id', label: 'Quỹ', type: 'select', opts: q, req: true }, { k: 'mang', label: 'Thuộc hạng mục', type: 'select', opts: mangTc(), req: true, hint: 'Chung = chi phí văn phòng, điện, xe… chia cho các hạng mục theo %' }, { k: 'so_tien', label: 'Số tiền (đ)', type: 'number', req: true },
        ...(loai === 'thu' ? [{ k: 'khach_id', label: 'Khách', type: 'select' as const, opts: kh }, { k: 'don_id', label: 'Đơn hàng', type: 'select' as const, opts: dh }] : [{ k: 'ncc_id', label: 'Nhà cung cấp', type: 'select' as const, opts: ncc }]), { k: 'vay_id', label: 'Khoản vay (nếu là tiền vay / trả gốc / lãi vay)', type: 'select', opts: vay }, { k: 'thang', label: 'Thuộc tháng', type: 'month' }, { k: 'noi_dung', label: 'Nội dung', full: true }]}
      onSubmit={async (b) => { const r = await sx.postPath<Row>('thu-chi', { ...b, loai }); if (r?.cho_duyet) setTimeout(() => toast(r.thong_bao), 60) }} />   {/* chi từ ngưỡng → đề nghị chi chờ duyệt (Giám sát › Duyệt) */}
  </>
}
