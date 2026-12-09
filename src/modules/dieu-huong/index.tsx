// ĐIỀU HƯỚNG & THAM SỐ theo file Excel v2: BAO_CAO_NGAY (một ngày: sản xuất, bán, nhập dây, thu chi), HUONG_DAN (luồng dữ liệu), DM_THU_CHI (khoản mục).
import { useState } from 'react'
import { BookOpen, CalendarDays, ListTree } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { Loader, today, useSx, type Row } from '../_shared/crud'
import { Dai, kgs, tien } from '../_shared/excel'
import { HANG_MUC } from '../../../shared/kqkd.js'

const MAU = '#1D4ED8'
export default function DieuHuongPage() {
  return <Hub base="/owner/dieu-huong" label="Điều hướng & tham số" sections={[
    { k: 'bao-cao-ngay', label: 'Báo cáo ngày', icon: CalendarDays, el: () => <BaoCaoNgay /> },
    { k: 'huong-dan', label: 'Hướng dẫn luồng', icon: BookOpen, el: () => <HuongDan /> },
    { k: 'khoan-muc', label: 'Khoản mục thu chi', icon: ListTree, el: () => <KhoanMuc /> },
  ]} />
}
const The = ({ l, v, s }: { l: string; v: string; s?: string }) => <div className="card px-3 py-2"><div className="text-[12px] text-muted">{l}</div><div className="text-[17px] font-bold text-ink leading-tight">{v}</div>{s && <div className="text-[11.5px] text-muted">{s}</div>}</div>
function BaoCaoNgay() {
  const [ngay, setNgay] = useState(today()), { data, loading, err, reload } = useSx<Row>('bao-cao-ngay?ngay=' + ngay), t = data?.the
  return <><Toolbar><Field label="Ngày"><input className="input" type="date" value={ngay} onChange={(e) => e.target.value && setNgay(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}>{t && <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-3">
        <The l="Sản xuất trong ngày" v={kgs(t.sx_kg)} s={`Luỹ kế tháng ${kgs(t.sx_kg_thang)}`} /><The l="Doanh thu bán trong ngày" v={tien(t.dt)} s={`${kgs(t.kg_ban)} · tháng ${tien(t.dt_thang)}`} />
        <The l="Nhập dây trong ngày" v={kgs(t.nhap_kg)} s={`${tien(t.nhap_tien)} · tháng ${kgs(t.nhap_kg_thang)}`} /><The l="Thu / chi trong ngày" v={`${tien(t.thu)} / ${tien(t.chi)}`} s={`Tồn quỹ cuối ngày ${tien(t.ton_quy)}`} />
      </div>
      <Dai mau={MAU}>Phiếu bán hàng trong ngày</Dai>
      <DataTable rows={((data.phieu ?? []) as Row[]).map((r, i) => ({ ...r, id: r.so + i }) as Row)} empty="Không có phiếu bán trong ngày" cols={[{ h: 'Số', r: (r) => <b>{r.so}</b> }, { h: 'Khách', r: (r) => r.khach ?? '—' }, { h: 'Mã SP', r: (r) => r.ma_sp }, { h: 'Số lượng', num: true, r: (r) => r.so_luong }, { h: 'Kg', num: true, r: (r) => kgs(r.kg_can) }, { h: 'Thành tiền', num: true, r: (r) => tien(r.thanh_tien || null) }]} />
      <div className="mt-3"><Dai mau={MAU}>Thu – chi trong ngày</Dai></div>
      <DataTable rows={((data.thu_chi ?? []) as Row[]).map((r, i) => ({ ...r, id: r.so + i }) as Row)} empty="Không có phiếu thu chi trong ngày" cols={[{ h: 'Số', r: (r) => <b>{r.so}</b> }, { h: 'Loại', r: (r) => (r.loai === 'thu' ? 'Thu' : 'Chi') }, { h: 'Khoản mục', r: (r) => [...HANG_MUC.thu, ...HANG_MUC.chi].find((h) => h[0] === r.hang_muc)?.[1] ?? '—' }, { h: 'Nội dung', r: (r) => r.noi_dung ?? '—' }, { h: 'Quỹ', r: (r) => r.quy ?? '—' }, { h: 'Số tiền', num: true, r: (r) => tien(r.so_tien) }]} />
    </>}</Loader></>
}
const LUONG: [string, string, string][] = [
  ['#7C3AED', 'Danh mục', 'Sản phẩm, quy cách, mã dây, khách, NCC, khoản mục thu chi → là danh sách chọn trong mọi phiếu nhập liệu.'],
  ['#15803D', 'Nhập liệu hằng ngày', 'Nhập dây, sản xuất, mua TP, gia công, bán hàng, thu chi, hao hụt, phế liệu, kiểm kê → mỗi phiếu tự cập nhật Kho và Công nợ.'],
  ['#C2410C', 'Kho', 'Tồn dây theo giá bình quân, tồn thành phẩm tự SX / mua ngoài; hao hụt và kiểm kê điều chỉnh tồn.'],
  ['#B91C1C', 'Công nợ', 'Nợ đầu kỳ + bán / nhập − thu / trả − cấn trừ; tuổi nợ theo hạn thanh toán; đối chiếu từng đối tác.'],
  ['#0E7490', 'Kinh doanh & sản xuất', 'Kế hoạch SX và mua dây từ tồn + đơn chưa giao + bán bình quân; bảng giá sàn từ giá vốn.'],
  ['#BE185D', 'Báo cáo & phân tích', 'Lãi lỗ, so sánh tháng, cân đối, lưu chuyển tiền, chỉ số tài chính, dự báo dòng tiền — tính từ số đã nhập, không nhập tay.'],
]
function HuongDan() {
  return <div className="space-y-2">{LUONG.map(([m, t, d], i) => <div key={t} className="card overflow-hidden"><Dai mau={m}>{i + 1}. {t}</Dai><p className="px-3 py-2 text-[13.5px] text-ink">{d}</p></div>)}
    <p className="text-[12.5px] text-muted">Ô không có dữ liệu hiển thị «—» (không phải 0). Tham số (hạn thanh toán, ngày an toàn, biên giá sàn…) sửa ở Tham số chung.</p></div>
}
function KhoanMuc() {
  const NHOM: Record<string, string> = { khong: 'Không vào lãi lỗ (công nợ / vốn)', 'thu-khac': 'Thu nhập khác', 'sx-khac': 'CP sản xuất khác', 'luong-dien': 'Lương + điện SX', 'ban-hang': 'CP bán hàng', 'quan-ly': 'CP quản lý', 'tai-chinh': 'CP tài chính' }
  const rows = [...HANG_MUC.thu.map((h) => ({ id: h[0], loai: 'Thu', ten: h[1], nhom: h[2] })), ...HANG_MUC.chi.map((h) => ({ id: h[0], loai: 'Chi', ten: h[1], nhom: h[2] }))]
  return <><Dai mau={MAU}>Danh mục khoản mục thu chi → nhóm lãi lỗ</Dai><DataTable rows={rows} cols={[{ h: 'Loại', r: (r) => r.loai }, { h: 'Khoản mục', r: (r) => <b>{r.ten}</b> }, { h: 'Vào lãi lỗ', r: (r) => NHOM[r.nhom] ?? r.nhom }]} /></>
}
