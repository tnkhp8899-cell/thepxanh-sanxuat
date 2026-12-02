// Cài đặt (CMS): giao diện, thông tin công ty, người dùng & phân quyền, thông báo, sao lưu.
import { Bell, Building2, DatabaseBackup, KeyRound, Settings2 } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { can } from '../../core/perm'
import { todayISO } from '../../core/format'
import { Company, General, NotifyTab, Parallel, Perms } from '../../apps/owner/SettingsPage'
import { PROJECT } from '../../project'

export default function SettingsHub() {
  const { s, user } = useOwnerCtx(), set = can(s.tenant, user, 'm:cai-dat')
  return <Hub base="/owner/cai-dat" label="Cài đặt chung" sections={[
    { k: 'chung', label: 'Chung & giao diện', icon: Settings2, el: () => <General /> },
    { k: 'cong-ty', label: 'Thông tin công ty', icon: Building2, hidden: !set, el: () => <Company /> },
    { k: 'nguoi-dung', label: 'Người dùng & phân quyền', icon: KeyRound, hidden: !set, el: () => <Perms /> },
    { k: 'thong-bao', label: 'Thông báo', icon: Bell, el: () => <NotifyTab /> },
    { k: 'sao-luu', label: 'Sao lưu', icon: DatabaseBackup, hidden: !set, el: () => <div className="space-y-4"><Backup /><Parallel /></div> },
  ]} />
}
function Backup() {
  const { s } = useOwnerCtx()
  const json = () => {
    const data = { app: PROJECT.slug, at: new Date().toISOString(), tenant: { id: s.tenant.id, name: s.tenant.name, profile: s.tenant.profile, params: s.tenant.params }, users: undefined as unknown, notices: s.notices }
    const b = new Blob([JSON.stringify(data)], { type: 'application/json' }), a = document.createElement('a')
    a.href = URL.createObjectURL(b); a.download = `sao-luu_${todayISO()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  return (
    <Card title="Sao lưu dữ liệu">
      <p className="p-3.5 text-[13.5px]">Dữ liệu công ty tự đồng bộ lên máy chủ khi có mạng và lưu trên máy này khi mất mạng. Tải thêm bản sao về máy:</p>
      <div className="px-3.5 pb-3"><button type="button" className="btn-primary btn-md" onClick={json}><DatabaseBackup className="w-4 h-4" />Tải bản sao lưu (.json)</button></div>
      <p className="px-3.5 pb-3 text-[12.5px] text-muted">Bản sao lưu không chứa mật khẩu. Dữ liệu sản xuất trên máy chủ (D1/SQLite) sao lưu riêng lúc 02:00.</p>
    </Card>
  )
}
