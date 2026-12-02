// BÁO CÁO: mọi báo cáo trên MỘT trang, chia tab theo nhóm: tổng quan · kinh doanh · xe & giá vốn · lái xe · khách hàng · chi phí · sổ quỹ.
import { ImportCard } from '../import/ImportPage'
import { lazy, useMemo } from 'react'
import { ChartNoAxesCombined, Fuel, Trophy, BadgeDollarSign, BarChart3, Building2, CircleDollarSign, Landmark, LayoutDashboard, PiggyBank, Receipt, SlidersHorizontal, Truck, UsersRound, Wallet } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import Hub from '../../ui/Hub'
import HubOverview from '../../ui/HubOverview'
import { DataTable, ExportBtn, exportXlsx, Only, RangePicker, Toolbar, useRange } from '../../ui/ops'
import { can } from '../../core/perm'
import { num, tr } from '../../core/format'
import { debts } from '../finance/calc'
import { ParamsTab } from '../../apps/owner/SettingsPage'
import { AttendanceMonth } from './DriverHub'
import { by, collected, costGroups, costTotal, customerOf, gross, revenue, tripsIn } from './lib'

const ReportsPage = lazy(() => import('../reports/ReportsPage'))
const HrPage = lazy(() => import('../hr/HrPage'))
const CashPage = lazy(() => import('../finance/CashPage'))
const FleetPage = lazy(() => import('../fleet/FleetPage'))
const DebtPage = lazy(() => import('../finance/DebtPage'))
const CatalogPage = lazy(() => import('../catalog/CatalogPage'))
const OpsAnalysis = lazy(() => import('../reports/Analysis').then((m) => ({ default: m.OpsAnalysis })))
const Proposals = lazy(() => import('../reports/Analysis').then((m) => ({ default: m.Proposals })))
const FuelPriceAnalysis = lazy(() => import('../reports/Analysis').then((m) => ({ default: m.FuelPriceAnalysis })))

export default function ReportHub() {
  const { s, user } = useOwnerCtx(), c = (k: string) => can(s.tenant, user, k), rep = c('m:bao-cao')
  return <Hub base="/owner/bao-cao" label="Báo cáo" sections={[
    { k: 'tong-quan', label: 'Tổng quan', icon: LayoutDashboard, el: () => <ReportOverview /> },
    { k: 'kinh-doanh', label: 'Kết quả kinh doanh', icon: BarChart3, hidden: !rep, el: () => <Only k={['kqkd', 'ke-hoach', 'nhanh']}><ReportsPage /></Only> },
    { k: 'phan-tich', label: 'Phân tích hoạt động', icon: ChartNoAxesCombined, hidden: !rep, el: () => <OpsAnalysis /> },
    { k: 'de-xuat', label: 'Xếp hạng & đề xuất', icon: Trophy, hidden: !rep, el: () => <Proposals /> },
    { k: 'gia-dau', label: 'Phân tích giá dầu', icon: Fuel, hidden: !rep, el: () => <FuelPriceAnalysis /> },
    { k: 'xe', label: 'Xe & giá vốn', icon: Truck, hidden: !rep, el: () => <Only k={['theo-xe', 'gia-von', 'phan-bo']}><ReportsPage /></Only> },
    { k: 'lai-xe', label: 'Lái xe', icon: UsersRound, hidden: !c('m:nhan-su'), el: () => <><Only k={['bao-cao-doi']}><HrPage /></Only><AttendanceMonth /></> },
    { k: 'khach-hang', label: 'Khách hàng', icon: Building2, hidden: !rep && !c('m:cong-no'), el: () => <><CustomerReport /><Only k={['tong-hop']}><DebtPage /></Only></> },
    { k: 'chi-phi', label: 'Chi phí', icon: Receipt, hidden: !c('m:xe'), el: () => <Only k={['chi-phi']}><FleetPage /></Only> },
    { k: 'so-quy', label: 'Sổ quỹ & thu chi', icon: Landmark, hidden: !c('m:so-quy'), el: () => <><ImportCard k="sao-ke-nh" /><Only k={['phieu', 'so-quy', 'hang-muc', 'kiem-ke']}><CashPage /></Only></> },
    { k: 'so-quy-danh-muc', label: 'Quỹ & tài khoản', icon: PiggyBank, hidden: !c('m:so-quy'), el: () => <Only k={['quy']}><CatalogPage /></Only> },
    { k: 'tham-so', label: 'Tham số báo cáo', icon: SlidersHorizontal, hidden: !rep, el: () => <ParamsTab keys={['mgmtMonthly']} note="Chi phí quản lý cố định dùng khi xem báo cáo theo định mức. Để 0 để lấy theo phiếu chi “Chi phí quản lý” thực tế." /> },
  ]} />
}
function ReportOverview() {
  const { s } = useOwnerCtx()
  return <HubOverview id="bao-cao" chartTitle="Doanh thu, chi phí xe & lãi gộp" metrics={[
    { k: 'rev', label: 'Doanh thu', unit: 'vnd', icon: CircleDollarSign, better: 'up', chart: true, color: '#1d6ff2', get: (p) => revenue(s, p), to: '/owner/bao-cao/kinh-doanh' },
    { k: 'cost', label: 'Chi phí xe', unit: 'vnd', icon: Wallet, better: 'down', chart: true, color: '#f59e0b', get: (p) => costTotal(s, p), to: '/owner/bao-cao/chi-phi' },
    { k: 'gross', label: 'Lãi gộp', unit: 'vnd', icon: BadgeDollarSign, better: 'up', chart: true, line: true, color: '#16a34a', get: (p) => gross(s, p) },
    { k: 'in', label: 'Tiền thu', unit: 'vnd', icon: Landmark, better: 'up', get: (p) => s.vouchers.filter((v) => v.kind === 'thu' && !v.transferId && v.date >= p.from && v.date <= p.to).reduce((a, v) => a + v.amount, 0), to: '/owner/bao-cao/so-quy' },
    { k: 'out', label: 'Tiền chi', unit: 'vnd', icon: Receipt, better: 'down', get: (p) => s.vouchers.filter((v) => v.kind === 'chi' && !v.transferId && v.date >= p.from && v.date <= p.to).reduce((a, v) => a + v.amount, 0), to: '/owner/bao-cao/so-quy' },
    { k: 'trips', label: 'Chuyến', icon: Truck, better: 'up', get: (p) => tripsIn(s, p).length },
  ]} donuts={[{ title: 'Chi phí theo nhóm', unit: 'vnd', get: (p) => costGroups(s, p) }, { title: 'Doanh thu theo khách hàng', unit: 'vnd', get: (p) => by(tripsIn(s, p), (t) => customerOf(s, t), (t) => t.revenue) }]} />
}
function CustomerReport() {
  const { s } = useOwnerCtx(), r = useRange('m'), sp = { from: r.from, to: r.to }
  const dd = useMemo(() => new Map(debts(s, r.from, r.to).map((d) => [d.c.id, d])), [s, r.from, r.to])
  const rows = s.customers.map((c) => ({ c, trips: tripsIn(s, sp, { customerId: c.id }).length, rev: revenue(s, sp, { customerId: c.id }), g: gross(s, sp, { customerId: c.id }), paid: collected(s, sp, c.id), debt: dd.get(c.id)?.closing ?? 0 })).filter((x) => x.trips || x.paid || x.debt).sort((a, b) => b.rev - a.rev)
  const tot = rows.reduce((a, x) => a + x.rev, 0)
  return (
    <div className="pt-1">
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /><div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Doanh-thu-khach-hang_${r.from}_${r.to}`, [{ name: 'Khách hàng', rows: [['Khách hàng', 'Chuyến', 'Doanh thu', '% doanh thu', 'Lãi gộp', 'Đã thu', 'Còn nợ'], ...rows.map((x) => [x.c.name, x.trips, Math.round(x.rev), tot ? Math.round((x.rev / tot) * 1000) / 10 : 0, Math.round(x.g), Math.round(x.paid), Math.round(x.debt)])] }])} /></div></Toolbar>
      <DataTable rows={rows} foot importable={false} empty="Không có doanh thu trong kỳ" cols={[{ h: 'Khách hàng', r: (x) => <b>{x.c.name}</b>, f: 'Cộng' }, { h: 'Chuyến', num: true, r: (x) => x.trips, f: num(rows.reduce((a, x) => a + x.trips, 0)) }, { h: 'Doanh thu', num: true, r: (x) => num(x.rev), f: num(tot) }, { h: '%', num: true, r: (x) => tot ? `${num((x.rev / tot) * 100, 1)}%` : '' }, { h: 'Lãi gộp', num: true, r: (x) => num(x.g), f: num(rows.reduce((a, x) => a + x.g, 0)) }, { h: 'Đã thu', num: true, r: (x) => num(x.paid), f: num(rows.reduce((a, x) => a + x.paid, 0)) }, { h: 'Còn nợ', num: true, r: (x) => tr(x.debt) }]} />
    </div>
  )
}
