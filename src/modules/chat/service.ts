// Chat lái xe / nhân viên ↔ chủ: mỗi lái xe một luồng, lưu D1 (bảng rows, coll 'chats'), ảnh lên R2 qua PhotoPicker.
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import type { ChatMsg } from '../../core/types'
import { uid } from '../../core/format'
import { notify } from '../../core/notify'

export function sendChat(s: Scoped, p: { driverId: string; from: ChatMsg['from']; byName: string; byUserId?: string; text: string; photoIds?: string[] }) {
  const now = Date.now(), m: ChatMsg = { id: uid('ch'), tenantId: s.tenant.id, updatedAt: now, synced: false, driverId: p.driverId, from: p.from, byName: p.byName, byUserId: p.byUserId, text: p.text.trim().slice(0, 2000), photoIds: p.photoIds?.length ? p.photoIds : undefined, at: now }
  update((d) => { d.chats.push(m) })
  const short = m.text ? (m.text.length > 80 ? m.text.slice(0, 80) + '…' : m.text) : `Gửi ${m.photoIds?.length ?? 0} ảnh`
  if (p.from === 'driver') for (const role of ['owner', 'manager', 'dispatcher'] as const) notify({ tenantId: s.tenant.id, role, level: 'cao', title: `Tin nhắn từ ${p.byName}`, body: short, to: `/owner/lai-xe/chat?d=${p.driverId}` }, { local: false })
  else notify({ tenantId: s.tenant.id, driverId: p.driverId, level: 'cao', title: `Tin nhắn từ ${p.byName}`, body: short, to: '/driver/chat' }, { local: false })
  return m
}
/** Đánh dấu đã đọc các tin của phía bên kia trong 1 luồng. side = phía đang xem. */
export function markRead(s: Scoped, driverId: string, side: ChatMsg['from']) {
  const other = side === 'driver' ? 'staff' : 'driver'
  if (!s.chats.some((c) => c.driverId === driverId && c.from === other && !c.readAt)) return
  const now = Date.now()
  update((d) => { for (const c of d.chats) if (c.tenantId === s.tenant.id && c.driverId === driverId && c.from === other && !c.readAt) { c.readAt = now; c.updatedAt = now; c.synced = false } })
}
export const unreadFor = (s: Scoped, side: ChatMsg['from'], driverId?: string) => s.chats.filter((c) => c.from !== side && !c.readAt && (!driverId || c.driverId === driverId)).length
export function threads(s: Scoped) {
  const by = new Map<string, ChatMsg[]>()
  for (const c of s.chats) { const l = by.get(c.driverId) ?? []; l.push(c); by.set(c.driverId, l) }
  return [...by.entries()].map(([driverId, l]) => { l.sort((a, b) => a.at - b.at); return { driverId, last: l[l.length - 1], unread: l.filter((c) => c.from === 'driver' && !c.readAt).length, n: l.length } }).sort((a, b) => b.last.at - a.last.at)
}
