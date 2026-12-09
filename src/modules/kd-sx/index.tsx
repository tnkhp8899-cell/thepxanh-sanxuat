// KINH DOANH & SẢN XUẤT theo file Excel v2: KE_HOACH_SX (A: cần mua dây theo loại mạ, B: cần sản xuất theo mã SP), BANG_GIA, PHAN_BO_CP.
// Mọi số tính từ dữ liệu đã nhập + Tham số (ngày an toàn, ngày dự trữ dây, số ngày bình quân, biên tối thiểu). API: /sx/ke-hoach-sx, /sx/bang-gia, /sx/phan-bo-cp, /sx/phan-bo-tinh.
import { CalendarRange, PiggyBank, Tags } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { CrudTab, Live, Loader, monthNow, useOpts, useSx, type Row } from '../_shared/crud'
import { Dai, kgs, so, tien, tyLe } from '../_shared/excel'

const MAU = '#0E7490'
const UT: Record<string, [string, string]> = { 'thieu-don': ['pill-bad', 'Thiếu cho đơn'], 'duoi-an-toan': ['pill-warn', 'Dưới tồn an toàn'], 'tam-dung': ['pill-info', 'Tồn nhiều – tạm dừng'], 'khong-ban': ['pill-info', 'Không bán 30 ngày'], du: ['pill-ok', 'Đủ'] }
const DG: Record<string, [string, string]> = { 'niem-yet-thap': ['pill-bad', 'Niêm yết dưới giá sàn'], 'ban-duoi-san': ['pill-warn', 'Có phiếu bán dưới sàn'], 'chua-niem-yet': ['pill-info', 'Chưa niêm yết'], on: ['pill-ok', 'Ổn'] }
const MUA: Record<string, [string, string]> = { am: ['pill-bad', 'Tồn âm – kiểm tra'], 'can-mua': ['pill-warn', 'Cần mua'], du: ['pill-ok', 'Đủ'] }
const P = ({ m, k }: { m: Record<string, [string, string]>; k?: string }) => (k && m[k] ? <span className={`pill ${m[k][0]}`}>{m[k][1]}</span> : <span className="text-muted">—</span>)
export default function KdSxPage() {
  return <Hub base="/owner/kd-sx" label="Kinh doanh & sản xuất" sections={[
    { k: 'ke-hoach', label: 'Kế hoạch SX & mua dây', icon: CalendarRange, el: () => <KeHoach /> },
    { k: 'bang-gia', label: 'Bảng giá & giá sàn', icon: Tags, el: () => <BangGia /> },
    { k: 'phan-bo-cp', label: 'Phân bổ chi phí', icon: PiggyBank, el: () => <PhanBo /> },
  ]} />
}
function KeHoach() {
  const { data, loading, err, reload } = useSx<Row>('ke-hoach-sx'), t = data?.tham_so
  return <Loader loading={loading} err={err} reload={reload}>
    {t && <Live text={`Tồn an toàn ${t.an_toan_ngay} ngày bán · dự trữ dây ${t.du_tru_day_ngay} ngày dùng · bình quân ${t.so_ngay_bq} ngày gần nhất (sửa ở Tham số).`} />}
    <Dai mau={MAU}>A. Nhu cầu mua dây theo loại mạ</Dai>
    <DataTable rows={((data?.day ?? []) as Row[]).map((r) => ({ ...r, id: r.loai_ma || '-' }) as Row)} cols={[
      { h: 'Loại mạ', r: (r) => <b>{r.ten}</b> }, { h: 'Tồn kho', num: true, r: (r) => kgs(r.ton) }, { h: 'Cần cho KH', num: true, r: (r) => kgs(r.can_kh) }, { h: 'Dùng BQ/ngày', num: true, r: (r) => (r.dung_bq_ngay ? kgs(r.dung_bq_ngay) : '—') },
      { h: 'Dự trữ', num: true, r: (r) => (r.du_tru ? kgs(r.du_tru) : '—') }, { h: 'Cần mua', num: true, r: (r) => <b>{r.can_mua ? kgs(r.can_mua) : '—'}</b> }, { h: 'NCC gần nhất', r: (r) => r.ncc_gan_nhat ?? '—' },
      { h: 'Giá gần nhất', num: true, r: (r) => tien(r.gia_gan_nhat) }, { h: 'Tiền dự kiến', num: true, r: (r) => (r.can_mua ? tien(r.tien) : '—') }, { h: 'Đánh giá', r: (r) => <P m={MUA} k={r.danh_gia} /> }]} />
    <div className="mt-4"><Dai mau={MAU}>B. Kế hoạch sản xuất theo mã sản phẩm</Dai></div>
    <DataTable rows={(data?.san_pham ?? []) as Row[]} cols={[
      { h: 'Mã SP', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Tồn', num: true, r: (r) => so(r.ton, 0) }, { h: 'Đơn chưa giao', num: true, r: (r) => (r.don_chua_giao ? so(r.don_chua_giao, 0) : '—') },
      { h: 'Bán BQ/ngày', num: true, r: (r) => (r.ban_bq_ngay ? so(r.ban_bq_ngay, 1) : '—') }, { h: 'Tồn an toàn', num: true, r: (r) => (r.an_toan ? so(r.an_toan, 0) : '—') }, { h: 'Cần SX', num: true, r: (r) => <b>{r.can_sx ? so(r.can_sx, 0) : '—'}</b> },
      { h: 'Kg dây cần', num: true, r: (r) => (r.kg_day ? kgs(r.kg_day) : '—') }, { h: 'Đủ bán (ngày)', num: true, r: (r) => (r.so_ngay_du_ban == null ? '—' : so(r.so_ngay_du_ban, 0)) }, { h: 'Ưu tiên', r: (r) => <P m={UT} k={r.uu_tien} /> }]} />
  </Loader>
}
function BangGia() {
  const { data, loading, err, reload } = useSx<Row>('bang-gia')
  return <Loader loading={loading} err={err} reload={reload}>
    {data && <Live text={`Giá vốn = giá dây bình quân × (1 + % hao hụt) + định mức lương + điện. Giá sàn = giá vốn ÷ (1 − ${tyLe(data.bien_min)}). Bán thực tế lấy ${data.so_ngay} ngày gần nhất. Đơn vị: đ/kg.`} />}
    <Dai mau={MAU}>Bảng giá bán & kiểm soát giá sàn (đ/kg)</Dai>
    <DataTable rows={(data?.items ?? []) as Row[]} cols={[
      { h: 'Mã SP', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Giá vốn', num: true, r: (r) => tien(r.gia_von) }, { h: 'Giá niêm yết', num: true, r: (r) => tien(r.gia_ban || null) }, { h: 'Biên niêm yết', num: true, r: (r) => tyLe(r.bien_niem_yet) },
      { h: 'Giá sàn', num: true, r: (r) => <b>{tien(r.gia_san)}</b> }, { h: 'Bán BQ thực tế', num: true, r: (r) => tien(r.gia_ban_bq) }, { h: 'Biên thực tế', num: true, r: (r) => tyLe(r.bien_thuc_te) }, { h: 'Thấp nhất', num: true, r: (r) => tien(r.gia_thap_nhat) },
      { h: 'Phiếu dưới sàn', num: true, r: (r) => r.so_duoi_san || '—' }, { h: 'Đánh giá', r: (r) => <P m={DG} k={r.danh_gia} /> }]} />
  </Loader>
}
function PhanBo() {
  const pc = useOpts('thu-chi', (r) => `${r.so ?? ''} · ${r.ngay ?? ''} · ${r.noi_dung ?? ''}`.slice(0, 90)), { data } = useSx<Row>('phan-bo-tinh?thang=' + monthNow()), by = Object.fromEntries(((data?.items ?? []) as Row[]).map((r) => [r.id, r]))
  return <CrudTab table="phan-bo-cp" title="Khoản chi phí phân bổ" addLabel="Thêm khoản phân bổ" defaults={{ thang_bat_dau: monthNow(), nhom: 'quan-ly' }}
    note="Chi phí trả trước (bảo hiểm, sửa chữa lớn, công cụ…) chia đều nhiều tháng vào Lãi lỗ. Gắn phiếu chi gốc để không tính trùng tháng chi. Tài sản cố định khấu hao ở Quản lý đầu tư."
    cols={[{ h: 'Khoản', r: (r) => <b>{r.ten}</b> }, { h: 'Từ tháng', r: (r) => r.thang_bat_dau }, { h: 'Số tiền', num: true, r: (r) => tien(r.so_tien) }, { h: 'Số tháng', num: true, r: (r) => r.so_thang },
      { h: 'Mỗi tháng', num: true, r: (r) => tien(by[r.id]?.moi_thang) }, { h: 'Tháng này', num: true, r: (r) => (by[r.id]?.thang_nay ? tien(by[r.id].thang_nay) : '—') }, { h: 'Đã phân bổ', num: true, r: (r) => tien(by[r.id]?.da) }, { h: 'Còn lại', num: true, r: (r) => tien(by[r.id]?.con) }, { h: 'Tháng cuối', r: (r) => by[r.id]?.thang_cuoi ?? '—' }]}
    fields={[{ k: 'ten', label: 'Tên khoản', req: true, full: true }, { k: 'thang_bat_dau', label: 'Tháng bắt đầu', type: 'month', req: true }, { k: 'so_thang', label: 'Số tháng phân bổ', type: 'number', req: true }, { k: 'so_tien', label: 'Số tiền (đ)', type: 'number', req: true }, { k: 'thu_hoi', label: 'Giá trị thu hồi (đ)', type: 'number' },
      { k: 'nhom', label: 'Nhóm chi phí', type: 'select', opts: [{ v: 'sx-khac', l: 'CP sản xuất khác' }, { v: 'luong-dien', l: 'Lương + điện SX' }, { v: 'ban-hang', l: 'CP bán hàng' }, { v: 'quan-ly', l: 'CP quản lý' }, { v: 'tai-chinh', l: 'CP tài chính' }] }, { k: 'thu_chi_id', label: 'Phiếu chi gốc (nếu có)', type: 'select', opts: pc }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
