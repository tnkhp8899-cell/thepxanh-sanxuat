import { AlertTriangle, ClipboardList, Factory, PackageCheck, ShieldCheck, Warehouse } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Card } from '../../ui/owner'
import { DataTable, Kpi } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { Grid, kg, Pill, SampleBanner, useLocal } from '../_shared/bits'
import { LENH, PHIEU_DAY, QC, TT_LABEL, MAY } from '../_shared/sample'
import { qcOf, soGc, tonDay } from '../_shared/calc'

export default function SxHome() {
  const nav = useNavigate()
  const [lenh] = useLocal('lenh', LENH), [phieu] = useLocal('phieu-day', PHIEU_DAY)
  const ton = tonDay(phieu), thieu = ton.filter((t) => t.duoi_muc), gc = soGc().flatMap((k) => k.dong.filter((d) => d.canh_bao).map((d) => ({ ...d, khach: k.khach })))
  const dang = lenh.filter((l) => l.trang_thai === 'dang-sx'), kiem = QC.reduce((a, q) => a + q.kiem, 0), loi = QC.reduce((a, q) => a + q.loi, 0)
  const giaTri = ton.reduce((a, t) => a + t.gia_tri, 0)
  return (
    <div className="py-2">
      <SampleBanner />
      <Grid>
        <Kpi icon={ClipboardList} color="#1d6ff2" label="Lệnh đang sản xuất" value={dang.length} sub={`${lenh.filter((l) => l.trang_thai === 'da-duyet' || l.trang_thai === 'moi').length} lệnh chờ`} onClick={() => nav('/owner/lenh-sx')} />
        <Kpi icon={Warehouse} color="#0d9488" label="Giá trị kho dây công ty" value={`${num(giaTri / 1e6, 1)} tr`} sub={`${thieu.length} mã dưới mức tối thiểu`} onClick={() => nav('/owner/kho-day')} />
        <Kpi icon={ShieldCheck} color="#16a34a" label="Tỷ lệ đạt QC" value={`${num(kiem ? (1 - loi / kiem) * 100 : 100, 1)}%`} sub={`${loi}/${kiem} lỗi`} onClick={() => nav('/owner/chat-luong')} />
        <Kpi icon={Factory} color="#f59e0b" label="Máy đang bảo trì / dừng" value={MAY.filter((m) => m.tt !== 'Đang chạy').length} sub={`${MAY.length} máy`} onClick={() => nav('/owner/may-moc')} />
      </Grid>
      <div className="grid lg:grid-cols-3 gap-3">
        <Card title="Lệnh sản xuất đang mở" className="lg:col-span-2">
          <DataTable rows={lenh.filter((l) => !['hoan-thanh', 'huy'].includes(l.trang_thai))} onRow={() => nav('/owner/lenh-sx')} cols={[
            { h: 'Số lệnh', r: (l) => <b>{l.so}</b> }, { h: 'Quy cách', r: (l) => qcOf(l.quy_cach)?.ten ?? '' },
            { h: 'Tiến độ', num: true, r: (l) => `${num(l.da_lam)}/${num(l.so_luong)}` }, { h: 'Hạn', r: (l) => viDate(l.han) },
            { h: 'Trạng thái', r: (l) => <Pill cls={TT_LABEL[l.trang_thai][1]}>{TT_LABEL[l.trang_thai][0]}</Pill> },
          ]} />
        </Card>
        <Card title={<><AlertTriangle className="w-4 h-4 text-[var(--warn)]" />Cần xử lý</>}>
          <ul className="px-3.5 pb-3 space-y-2 text-[13.5px]">
            {thieu.map((t) => <li key={t.ma}><Pill cls="pill-warn">Kho dây</Pill> {t.ma} còn {kg(t.ton_kg)} (tối thiểu {kg(t.min)})</li>)}
            {gc.map((d) => <li key={d.khach + d.ma_day}><Pill cls={d.canh_bao === 'thieu' ? 'pill-bad' : 'pill-warn'}>Gia công</Pill> {d.khach}: {d.ma_day} còn {kg(d.con_lai)}</li>)}
            {QC.filter((q) => q.kq === 'khong-dat').map((q) => <li key={q.lenh}><Pill cls="pill-bad">QC</Pill> {q.lenh} không đạt ({q.loi}/{q.kiem})</li>)}
            {!thieu.length && !gc.length && <li className="text-muted">Không có việc cần xử lý.</li>}
          </ul>
        </Card>
      </div>
      <Card title={<><PackageCheck className="w-4 h-4" />Tồn kho dây theo mã</>} className="mt-3">
        <DataTable rows={ton} cols={[{ h: 'Mã dây', r: (t) => <b>{t.ma}</b> }, { h: 'Tồn', num: true, r: (t) => kg(t.ton_kg) }, { h: 'Giá BQ', num: true, r: (t) => `${num(t.gia_bq)} đ/kg` }, { h: 'Giá trị', num: true, r: (t) => `${num(t.gia_tri)} đ` }]} />
      </Card>
    </div>
  )
}
