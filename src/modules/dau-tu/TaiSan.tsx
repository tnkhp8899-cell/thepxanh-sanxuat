// Sổ tài sản & khấu hao (dùng chung bảng Quản lý đầu tư sx_dau_tu): nguyên giá, khấu hao tháng, luỹ kế, còn lại, tháng hết khấu hao, máy gắn.
// Thanh lý: ghi ngày + giá bán → dừng khấu hao sau tháng thanh lý; lãi/lỗ = giá bán − còn lại → "Thu nhập khác" KQKD tháng đó. Tiền bán: phiếu thu "Thu bán / thanh lý tài sản".
// API: GET /sx/tai-san?thang, POST /sx/dau-tu/<id>/thanh-ly {ngay, gia} | {huy: true}
import { useState } from 'react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { FormSheet, Live, Loader, monthNow, refreshAll, today, useSx, type Row } from '../_shared/crud'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { tenMang } from '../../core/mang'

const LOAI: Record<string, string> = { may: 'Máy móc', 'nha-xuong': 'Nhà xưởng', xe: 'Xe', 'lo-hang': 'Lô hàng', khac: 'Khác' }
const thang = (s?: string | null) => (s ? s.split('-').reverse().join('/') : '—')
export default function TaiSan() {
  const [th, setTh] = useState(monthNow()), { items, data, loading, err, reload } = useSx<Row>('tai-san?thang=' + th), t = data?.tong ?? {}, [tl, setTl] = useState<Row | null>(null)
  const bo = async (r: Row) => { if (!confirm(`Bỏ thanh lý ${r.ma}? Khấu hao chạy lại như cũ.`)) return; try { await sx.postPath(`dau-tu/${encodeURIComponent(r.id)}/thanh-ly`, { huy: true }); toast('Đã bỏ thanh lý'); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  return <><Live text="Khấu hao đường thẳng = (nguyên giá − giá trị thu hồi) ÷ số tháng; vào KQKD dòng “Khấu hao đầu tư”. Thêm / sửa tài sản ở tab Khoản đầu tư." />
    <Toolbar><Field label="Đến tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable foot rows={items} empty="Chưa có tài sản / khoản đầu tư." rowCls={(r) => (r.trang_thai === 'thanh-ly' ? 'opacity-60' : '')} cols={[
      { h: 'Tài sản', r: (r) => <b>{r.ma} – {r.ten}</b>, f: 'Cộng' }, { h: 'Loại', r: (r) => LOAI[r.loai] ?? r.loai ?? '' }, { h: 'Hạng mục', r: (r) => tenMang(r.mang) }, { h: 'Máy', r: (r) => r.may_ma ?? '—' },
      { h: 'Nguyên giá', num: true, r: (r) => num(r.von), f: num(t.von ?? 0) }, { h: 'Bắt đầu', r: (r) => viDate(r.ngay_bat_dau) }, { h: 'KH tháng', num: true, r: (r) => num(r.khau_hao_thang), f: num(t.khau_hao_thang ?? 0) },
      { h: 'Luỹ kế', num: true, r: (r) => num(r.luy_ke), f: num(t.luy_ke ?? 0) }, { h: 'Còn lại', num: true, r: (r) => <b>{num(r.con_lai)}</b>, f: num(t.con_lai ?? 0) },
      { h: 'Hết KH', r: (r) => (r.trang_thai === 'thanh-ly' ? 'Đã thanh lý' : `${thang(r.het_kh)}${r.thang_con ? ` · còn ${r.thang_con} th` : ''}`) },
      { h: 'Thanh lý', r: (r) => (r.trang_thai === 'thanh-ly' ? <span>{viDate(r.ngay_thanh_ly)} · {num(r.gia_thanh_ly ?? 0)} <span className={(r.lai_thanh_ly ?? 0) < 0 ? 'text-[var(--bad)]' : 'text-[var(--ok,#15803d)]'}>({(r.lai_thanh_ly ?? 0) < 0 ? 'lỗ' : 'lãi'} {num(Math.abs(r.lai_thanh_ly ?? 0))})</span></span> : '') },
      { h: '', r: (r) => (r.trang_thai === 'thanh-ly' ? <button type="button" className="btn-ghost btn-sm" onClick={() => void bo(r)}>Bỏ thanh lý</button> : <button type="button" className="btn-ghost btn-sm" onClick={() => setTl(r)}>Thanh lý</button>) }]} /></Loader>
    <FormSheet open={!!tl} title={`Thanh lý ${tl?.ma ?? ''} – ${tl?.ten ?? ''}`} init={{ ngay: today(), gia: 0 }} onClose={() => setTl(null)}
      fields={[{ k: 'ngay', label: 'Ngày thanh lý', type: 'date', req: true }, { k: 'gia', label: 'Giá bán / thu hồi (đ)', type: 'number' }]}
      onSubmit={(b) => sx.postPath(`dau-tu/${encodeURIComponent(tl!.id)}/thanh-ly`, b)} />
  </>
}
