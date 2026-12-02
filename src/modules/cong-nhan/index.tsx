// Màn hình công nhân (khung). Đợt 2: xem lệnh được giao, báo sản lượng, chấm công ca.
import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'
import { currentUser, logout } from '../../core/store'
import { BRAND } from '../../config'
import { SampleBanner } from '../_shared/bits'
export default function WorkerApp() {
  const nav = useNavigate(), u = currentUser()
  return <div className="h-full overflow-auto p-4 max-w-[640px] mx-auto">
    <div className="flex items-center justify-between mb-3"><div><div className="font-extrabold text-ink">{BRAND.upper}</div><div className="text-muted text-[13px]">Xin chào {u?.name}</div></div>
      <button type="button" className="btn-ghost btn-sm" onClick={async () => { await logout(); nav('/login', { replace: true }) }}><LogOut className="w-4 h-4" />Đăng xuất</button></div>
    <SampleBanner extra="Màn hình công nhân sẽ có: lệnh được giao trong ca, báo sản lượng, chấm công. Chưa làm ở bản khung." />
  </div>
}
