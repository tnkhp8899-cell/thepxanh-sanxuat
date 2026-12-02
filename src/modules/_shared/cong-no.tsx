// Bảng công nợ dùng chung: khách (phải thu) / NCC (phải trả). Bấm 1 dòng xem sổ chi tiết.
import { useState } from 'react'
import { DataTable } from '../../ui/ops'
import { Sheet } from '../../ui/kit'
import { num, viDate } from '../../core/format'
import { Live, Loader, useSx, type Row } from './crud'

export function CongNo({ loai }: { loai: 'khach' | 'ncc' }) {
  const { items, loading, err, reload } = useSx<Row>('cong-no?loai=' + loai), [cur, setCur] = useState<Row | null>(null)
  const rows = items.filter((r) => r.phat_sinh || r.da_tra)
  const f = (k: string) => `${num(rows.reduce((a, r) => a + r[k], 0))} đ`
  return <><Live text={loai === 'khach' ? 'Phải thu = phiếu xuất giao khách × đơn giá − phiếu thu “thu-khach”.' : 'Phải trả = phiếu nhập dây có NCC − phiếu chi “chi-ncc”.'} />
    <Loader loading={loading} err={err} reload={reload}><DataTable foot rows={rows} onRow={setCur} empty="Chưa có phát sinh công nợ." cols={[
      { h: loai === 'khach' ? 'Khách hàng' : 'Nhà cung cấp', r: (r) => <b>{r.ma} – {r.ten}</b>, f: 'Cộng' },
      { h: loai === 'khach' ? 'Đã giao' : 'Đã nhập', num: true, r: (r) => `${num(r.phat_sinh)} đ`, f: f('phat_sinh') },
      { h: loai === 'khach' ? 'Đã thu' : 'Đã trả', num: true, r: (r) => `${num(r.da_tra)} đ`, f: f('da_tra') },
      { h: 'Còn nợ', num: true, r: (r) => <b>{num(r.con_no)} đ</b>, f: f('con_no') },
    ]} /></Loader>
    {cur && <ChiTiet loai={loai} r={cur} onClose={() => setCur(null)} />}</>
}
function ChiTiet({ loai, r, onClose }: { loai: string; r: Row; onClose: () => void }) {
  const { data, loading, err, reload } = useSx<Row>(`cong-no?loai=${loai}&id=${r.id}`)
  let du = 0
  const dong = ((data?.dong ?? []) as Row[]).map((d) => { du += d.kieu === 'ps' ? d.so_tien : -d.so_tien; return { ...d, du } as Row })
  return <Sheet open onClose={onClose} title={`Sổ công nợ: ${r.ten}`}><Loader loading={loading} err={err} reload={reload}><DataTable rows={dong} cols={[
    { h: 'Ngày', r: (d) => viDate(d.ngay) }, { h: 'Số', r: (d) => d.so }, { h: 'Diễn giải', r: (d) => d.dien_giai },
    { h: 'Phát sinh', num: true, r: (d) => d.kieu === 'ps' ? num(d.so_tien) : '' }, { h: loai === 'khach' ? 'Thu' : 'Trả', num: true, r: (d) => d.kieu === 'tt' ? num(d.so_tien) : '' }, { h: 'Dư nợ', num: true, r: (d) => <b>{num(d.du)}</b> },
  ]} /></Loader></Sheet>
}
