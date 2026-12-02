// Nhật ký thao tác (bảng sx_nhat_ky, chỉ ghi thêm). Gọi sau mỗi lần ghi; lỗi ghi nhật ký không chặn nghiệp vụ.
// Đợt giám sát sẽ thêm: màn xem nhật ký, luồng duyệt (sx_duyet), cảnh báo.
import { rid } from './db.js'

const BO = new Set(['updated_at', 'tenant_id'])
/** Chỉ giữ các cột thay đổi để nhật ký gọn. */
export function khac(truoc, sau) {
  if (!truoc || !sau) return [truoc || null, sau || null]
  const a = {}, b = {}
  for (const k of Object.keys(sau)) if (!BO.has(k) && truoc[k] !== sau[k]) { a[k] = truoc[k] ?? null; b[k] = sau[k] }
  return [a, b]
}
export async function nhatKy(env, ctx, bang, id, hanh_dong, truoc, sau) {
  try {
    const [a, b] = hanh_dong === 'sua' ? khac(truoc, sau) : [truoc || null, sau || null]
    const js = (o) => (o ? JSON.stringify(o).slice(0, 4000) : null)
    await env.DB.prepare('INSERT INTO sx_nhat_ky(id,tenant_id,at,user_id,vai_tro,bang,doi_tuong_id,hanh_dong,truoc,sau) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(rid(), ctx.tid, ctx.now, ctx.me?.id ?? null, ctx.me?.role ?? null, bang, id ?? null, hanh_dong, js(a), js(b)).run()
  } catch (e) { console.error('nhat-ky', e && e.message) }
}
