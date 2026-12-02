// Lái xe / nhân viên chat với chủ (mỗi người một luồng riêng).
import { useDriverCtx } from './ctx'
import { Header } from './parts'
import ChatThread from '../../modules/chat/ChatThread'

export default function ChatScreen() {
  const { s, driver, user } = useDriverCtx()
  return <div className="flex flex-col h-[calc(100svh-76px)]"><Header title="Chat với chủ" back />
    <ChatThread s={s} driverId={driver.id} side="driver" me={user.name || driver.name} meId={user.id} other={`chủ ${s.tenant.name}`.trim()} className="flex-1" /></div>
}
