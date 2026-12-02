// Kho thành phẩm — dữ liệu thật: tồn (nhập tự động từ báo sản lượng), phiếu xuất giao khách theo đơn (→ công nợ khách), in biên bản.
import { useState } from 'react'
import { Bus, Download, History, Package, Printer, Route, Truck } from 'lucide-react'
import { ChiPhiGiao, Chuyen, Xe } from './GiaoHang'
import { useNavigate } from 'react-router'
import Hub from '../../ui/Hub'
import { DataTable, Toolbar } from '../../ui/ops'
import { num, viDate, todayISO } from '../../core/format'
import { kg } from '../_shared/bits'
import { FormSheet, Live, Loader, nameOf, today, useOpts, useSx, type Row } from '../_shared/crud'
import { sx } from '../../core/sx-api'
import { fetchBlob } from '../../core/api'
import { toast, explainError } from '../../ui/kit'

async function taiCsv(tu: string, den: string) {
  try { const b = await fetchBlob(`/sx/xuat-hoa-don?tu=${tu}&den=${den}`), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `xuat-hoa-don_${tu}_${den}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) } catch (e) { toast(explainError(e), 'err') }
}

export default function ThanhPhamPage() {
  return <Hub base="/owner/thanh-pham" label="Thành phẩm" sections={[
    { k: 'ton', label: 'Tồn thành phẩm', icon: Package, el: () => <Ton /> },
    { k: 'giao-hang', label: 'Xuất kho / giao hàng', icon: Truck, el: () => <Phieu xuat /> },
    { k: 'lich-su', label: 'Nhập kho TP', icon: History, el: () => <Phieu /> },
    { k: 'chuyen', label: 'Chuyến xe', icon: Route, el: () => <Chuyen /> },
    { k: 'chi-phi-giao', label: 'Chi phí giao theo đơn', icon: Truck, el: () => <ChiPhiGiao /> },
    { k: 'xe', label: 'Xe', icon: Bus, el: () => <Xe /> },
  ]} />
}
function Ton() {
  const { items, loading, err, reload } = useSx<Row>('ton-tp')
  return <><Live text="Nhập kho TP tự sinh khi báo sản lượng ở công đoạn trừ kho; xuất khi giao khách." /><Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Chưa có sản phẩm." cols={[
    { h: 'Mã hàng', r: (t) => <b>{t.ma}</b> }, { h: 'Tên', r: (t) => t.ten }, { h: 'ĐVT', r: (t) => t.dvt ?? '' }, { h: 'Tồn', num: true, r: (t) => num(t.ton) }, { h: 'Khối lượng', num: true, r: (t) => kg(t.ton_kg) },
  ]} /></Loader></>
}
function Phieu({ xuat = false }: { xuat?: boolean }) {
  const nav = useNavigate(), { items, loading, err, reload } = useSx<Row>('kho-tp'), sp = useOpts('san-pham?nganh=tat-ca'), kh = useOpts('khach'), dh = useOpts('don-hang', (r) => r.so), ncc = useOpts('ncc'), [open, setOpen] = useState(false)
  const rows = items.filter((p) => (xuat ? p.loai !== 'nhap' : p.loai === 'nhap')), m = todayISO().slice(0, 8)
  return <><Live text={xuat ? 'Chọn đơn hàng: phiếu tự lấy khách + đơn giá → cộng công nợ khách.' : 'Phiếu nhập kho hàng bán: tự sinh từ báo sản lượng / lô nhập khẩu, hoặc nhập tay hàng mua về bán lại (chọn NCC + giá mua → cộng nợ NCC).'} />
    <Toolbar>
      <button type="button" className="btn-primary btn-md" onClick={() => setOpen(true)}>{xuat ? 'Lập phiếu xuất giao hàng' : 'Nhập hàng tay / hàng mua'}</button>
      {xuat && <button type="button" className="btn-ghost btn-md" onClick={() => void taiCsv(m + '01', m + '31')}><Download className="w-4 h-4" />Xuất CSV hoá đơn tháng</button>}
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} empty="Chưa có phiếu." cols={[
      { h: 'Số phiếu', r: (p) => <b>{p.so}</b> }, { h: 'Ngày', r: (p) => viDate(p.ngay) }, { h: 'Sản phẩm', r: (p) => nameOf(sp, p.san_pham_id) }, { h: 'SL', num: true, r: (p) => num(p.so_luong) }, { h: 'Kg', num: true, r: (p) => p.kg_can != null ? kg(p.kg_can) : '—' },
      ...(xuat ? [{ h: 'Khách', r: (p: Row) => nameOf(kh, p.khach_id) }, { h: 'Đơn', r: (p: Row) => nameOf(dh, p.don_id) }, { h: 'Thành tiền', num: true, r: (p: Row) => num((p.don_gia ?? 0) * p.so_luong) }, { h: 'Xe', r: (p: Row) => p.xe ?? '' },
        { h: '', r: (p: Row) => <button type="button" className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); nav(`/in/xuat-kho/${p.id}`) }}><Printer className="w-4 h-4" />In</button> }] : [{ h: 'Nguồn', r: (p: Row) => (p.san_luong_id ? 'Báo sản lượng' : p.ncc_id ? 'Mua: ' + nameOf(ncc, p.ncc_id) : p.nk_lo_id ? 'Lô nhập khẩu' : 'Nhập tay') }]),
    ]} /></Loader>
    <FormSheet open={open} title={xuat ? 'Phiếu xuất kho kiêm giao hàng' : 'Nhập thành phẩm'} init={{ ngay: today(), loai: xuat ? 'xuat' : 'nhap' }} onClose={() => setOpen(false)} submitLabel="Ghi phiếu"
      fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, ...(xuat ? [{ k: 'don_id', label: 'Đơn hàng', type: 'select' as const, opts: dh, req: true }] : []), { k: 'san_pham_id', label: 'Sản phẩm', type: 'select', opts: sp, req: true }, { k: 'so_luong', label: 'Số lượng', type: 'number', req: true }, { k: 'kg_can', label: 'Kg cân', type: 'number' },
        ...(xuat ? [{ k: 'don_gia', label: 'Đơn giá (để trống = theo đơn)', type: 'number' as const }, { k: 'xe', label: 'Xe / biển số' }, { k: 'nguoi_nhan', label: 'Người nhận' }] : [{ k: 'ncc_id', label: 'Nhà cung cấp (hàng mua về bán)', type: 'select' as const, opts: ncc, empty: '— tự sản xuất / tồn đầu —' }, { k: 'gia_von', label: 'Giá mua / giá vốn mỗi đơn vị (đ)', type: 'number' as const }]), { k: 'ghi_chu', label: 'Ghi chú', full: true }]}
      onSubmit={(b) => sx.create('kho-tp', { ...b, loai: xuat ? 'xuat' : 'nhap' })} />
  </>
}
