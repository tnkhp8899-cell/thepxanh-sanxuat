// CÀI ĐẶT CHUNG: chỉ những gì áp dụng cho cả công ty — chung & giao diện · thông tin công ty · người dùng & phân quyền · thông báo · sao lưu & nhập dữ liệu.
// Tham số nghiệp vụ nằm ở đúng mục của nó (Quản lý xe, Lái xe, Khách hàng, Báo cáo).
import { Bell, Building2, DatabaseBackup, KeyRound, Settings2 } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { exportXlsx } from '../../ui/ops'
import { can } from '../../core/perm'
import { COLLECTIONS } from '../../core/store'
import { todayISO } from '../../core/format'
import { Company, General, NotifyTab, Parallel, Perms } from '../../apps/owner/SettingsPage'
import { Note } from './ui'


export default function SettingsHub() {
  const { s, user } = useOwnerCtx(), c = (k: string) => can(s.tenant, user, k), set = c('m:cai-dat')
  return <Hub base="/owner/cai-dat" label="Cài đặt chung" sections={[
    { k: 'chung', label: 'Chung & giao diện', icon: Settings2, el: () => <General /> },
    { k: 'cong-ty', label: 'Thông tin công ty', icon: Building2, hidden: !set, el: () => <Company /> },
    { k: 'nguoi-dung', label: 'Người dùng & phân quyền', icon: KeyRound, hidden: !set, el: () => <Perms /> },
    { k: 'thong-bao', label: 'Thông báo', icon: Bell, el: () => <NotifyTab /> },
    { k: 'sao-luu', label: 'Sao lưu & chạy song song', icon: DatabaseBackup, hidden: !set, el: () => <div className="space-y-4"><Backup /><Note>Nhập từ Excel nay nằm ngay trong từng mục: Khách hàng › Danh sách · Lái xe › Danh sách · Báo cáo › Sổ quỹ & thu chi (sao kê ngân hàng) · Quản lý xe › Phí cầu đường (sao kê ETC).</Note><Parallel /></div> },
  ]} />
}
function Backup() {
  const { s } = useOwnerCtx()
  const json = () => { const data: Record<string, unknown> = { app: 'thepxanh-sx', at: new Date().toISOString(), tenant: { id: s.tenant.id, name: s.tenant.name, profile: s.tenant.profile, params: s.tenant.params } }; for (const k of COLLECTIONS) data[k] = s[k]; const b = new Blob([JSON.stringify(data)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `sao-luu_${todayISO()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
  const xlsx = () => { const sheet = (name: string, rows: Record<string, unknown>[]) => { const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !['tenantId', 'synced', 'photos', 'receipts', 'photoIds', 'signature'].includes(k)); return { name, rows: [keys, ...rows.map((r) => keys.map((k) => { const v = r[k]; return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : (v as string | number) }))] } }
    void exportXlsx(`Du-lieu_${todayISO()}`, [sheet('Xe', s.vehicles as never), sheet('Lái xe', s.drivers as never), sheet('Khách hàng', s.customers as never), sheet('Chuyến', s.trips as never), sheet('Chi phí', s.costs as never), sheet('Phiếu thu chi', s.vouchers as never), sheet('Tạm ứng', s.advances as never), sheet('Chấm công', s.attendance as never)]) }
  const n = COLLECTIONS.reduce((a, k) => a + s[k].length, 0)
  return (
    <Card title="Sao lưu dữ liệu">
      <p className="text-[13.5px]">Dữ liệu công ty ({n.toLocaleString('vi-VN')} bản ghi) tự đồng bộ lên máy chủ mỗi khi có mạng và lưu trên máy này để dùng khi mất sóng. Tải thêm bản sao về máy để lưu trữ riêng:</p>
      <div className="flex flex-wrap gap-2 mt-3"><button type="button" className="btn-primary btn-md" onClick={json}><DatabaseBackup className="w-4 h-4" />Tải bản sao lưu đầy đủ (.json)</button><button type="button" className="btn-ghost btn-md" onClick={xlsx}>Xuất dữ liệu chính ra Excel</button></div>
      <Note>Bản sao lưu không chứa mật khẩu. Ảnh chứng từ vẫn nằm trên máy chủ.</Note>
    </Card>
  )
}
