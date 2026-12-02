// MÀN CHỈ HUY (đợt giám sát): 8 thẻ = 6 chỉ số vận hành lấy lại từ chi-so.js (không tính 2 lần) + chờ duyệt + cảnh báo nhập liệu.
// Thẻ StatRow trang Giám sát: chờ tôi duyệt · cảnh báo đỏ · cảnh báo vàng · thao tác hôm nay.
import { coQuyen } from '../shared/quyen.js'
import { one } from './db.js'
import { chiSo } from './chi-so.js'
import { canhBao } from './canh-bao.js'
import { dsDuyet } from './duyet.js'

const LAY = ['lenh', 'san-luong', 'ton-day', 'qc', 'cong-no', 'quy', 'di-lam', 'ton-tp', 'don']
export async function theDuyet(env, ctx, q) {
  const ds = await dsDuyet(env, ctx, q, 'cho', ''), toi = ds.filter((d) => d.duoc_duyet).length
  return { k: 'duyet', nhan: 'Chờ tôi duyệt', so: toi, phu: `${ds.length} yêu cầu đang chờ (mọi cấp)`, mau: toi ? 'vang' : 'xanh', canh: toi ? `${toi} yêu cầu chờ bạn duyệt` : '', to: '/owner/giam-sat/duyet' }
}
export async function chiHuy(env, ctx, q, ng) {
  const goc = [...await chiSo(env, ctx, q, 'tong-quan', ng), ...await chiSo(env, ctx, q, 'tai-chinh', ng)]
  const chon = []; for (const k of LAY) { const t = goc.find((x) => x.k === k); if (t && !chon.some((c) => c.k === k) && chon.length < 6) chon.push(t) }
  const out = [await theDuyet(env, ctx, q)]
  if (coQuyen(q, 'giam-sat')) { const cb = await canhBao(env, ctx, q); out.push({ k: 'canh-bao', nhan: 'Cảnh báo nhập liệu', so: cb.do + cb.vang, phu: `${cb.do} đỏ · ${cb.vang} vàng · ${cb.items.length} loại`, mau: cb.do ? 'do' : cb.vang ? 'vang' : 'xanh', canh: cb.items[0]?.tieu_de || '', to: '/owner/giam-sat/canh-bao' }) }
  return [...out, ...chon]
}
export async function theTrangGiamSat(env, ctx, q, hom) {
  const out = [{ ...(await theDuyet(env, ctx, q)), icon: 'cam' }]
  const cb = await canhBao(env, ctx, q)
  out.push({ k: 'do', nhan: 'Cảnh báo đỏ', so: cb.do, phu: cb.items.filter((x) => x.mau === 'do').map((x) => x.tieu_de).slice(0, 2).join(' · ') || 'Không có', icon: cb.do ? 'do' : 'xanh', mau: cb.do ? 'do' : 'xanh', to: '/owner/giam-sat/canh-bao' })
  out.push({ k: 'vang', nhan: 'Cảnh báo vàng', so: cb.vang, phu: cb.items.filter((x) => x.mau === 'vang').map((x) => x.tieu_de).slice(0, 2).join(' · ') || 'Không có', icon: cb.vang ? 'cam' : 'xanh', mau: cb.vang ? 'vang' : 'xanh', to: '/owner/giam-sat/canh-bao' })
  if (coQuyen(q, 'nhat-ky')) {
    const dau = Date.parse(hom + 'T00:00:00+07:00'), r = await one(env, 'SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS u, SUM(hanh_dong=\'xoa\') AS x FROM sx_nhat_ky WHERE tenant_id=? AND at>=?', ctx.tid, dau)
    out.push({ k: 'nk', nhan: 'Thao tác hôm nay', so: r?.n || 0, phu: `${r?.u || 0} người · ${r?.x || 0} lần xoá`, icon: 'lam', to: '/owner/giam-sat/nhat-ky' })
  }
  return out
}
