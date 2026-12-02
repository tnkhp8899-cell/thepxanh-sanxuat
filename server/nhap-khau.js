// Hạng mục Nhập khẩu: lô hàng (đơn nhập ngoại tệ × tỷ giá) + chi phí nhập → giá vốn từng mặt hàng; "Về kho" lập phiếu nhập kho có giá vốn.
import { giaVonLo } from '../shared/kqkd.js'
import { rid, one, all } from './db.js'
import { nhatKy } from './audit.js'
import { soDaKhoa } from './khoa-so.js'

export const T_NK = {
  'nk-lo': { t: 'sx_nk_lo', ng: 1, req: ['so', 'ngay'], w: [], dau: 'nguoi_lap', cols: { so: 's', ngay: 'd', ncc_id: 's', tien_te: 's', ty_gia: 'n', phan_bo: 's', ghi_chu: 's' }, order: 'ngay DESC, so DESC', enums: { phan_bo: ['gia-tri', 'so-luong'] } },
  'nk-dong': { t: 'sx_nk_dong', req: ['lo_id', 'san_pham_id', 'so_luong'], w: [], cols: { lo_id: 's', san_pham_id: 's', so_luong: 'n', don_gia_nt: 'n' }, order: 'lo_id' },
  'nk-chi-phi': { t: 'sx_nk_chi_phi', req: ['lo_id', 'loai', 'so_tien'], w: [], cols: { lo_id: 's', loai: 's', so_tien: 'i', ncc_id: 's', ghi_chu: 's' }, order: 'lo_id', enums: { loai: ['van-chuyen', 'thue-nk', 'hai-quan', 'bao-hiem', 'luu-kho', 'khac'] } },
}
async function tinhLo(env, tid, id) {
  const lo = await one(env, 'SELECT * FROM sx_nk_lo WHERE tenant_id=? AND id=? AND deleted=0', tid, id); if (!lo) return null
  const dong = await all(env, 'SELECT d.*, sp.ma, sp.ten, sp.dvt FROM sx_nk_dong d LEFT JOIN sx_san_pham sp ON sp.id=d.san_pham_id WHERE d.tenant_id=? AND d.lo_id=? AND d.deleted=0', tid, id)
  const cp = await all(env, 'SELECT * FROM sx_nk_chi_phi WHERE tenant_id=? AND lo_id=? AND deleted=0', tid, id)
  return { lo, chi_phi: cp, ...giaVonLo(lo, dong, cp) }
}
export async function nkRoute(req, env, ctx, m, name, id, act, body, url, J, E) {
  const { tid, now, me } = ctx
  if (name === 'nk-gia-von' && m === 'GET') { const r = await tinhLo(env, tid, url.searchParams.get('lo') || ''); return r ? J(req, r) : E(req, 'Không tìm thấy lô', 404) }
  if (name === 'nk-lo' && id && act === 've-kho' && m === 'POST') {
    const r = await tinhLo(env, tid, id); if (!r) return E(req, 'Không tìm thấy lô', 404)
    if (r.lo.trang_thai !== 'dat') return E(req, 'Lô đã về kho hoặc đã huỷ', 409)
    if (!r.dong.length) return E(req, 'Lô chưa có mặt hàng')
    const ngay = /^\d{4}-\d{2}-\d{2}$/.test(String(body.ngay || '')) ? body.ngay : r.lo.ngay
    const ks = await soDaKhoa(env, tid, ngay); if (ks) return E(req, ks, 409)
    await env.DB.batch([...r.dong.map((d, i) => env.DB.prepare("INSERT INTO sx_kho_tp_phieu(id,tenant_id,so,ngay,loai,san_pham_id,so_luong,lenh_id,nguoi_lap,nganh_id,gia_von,nk_lo_id,updated_at) VALUES(?,?,?,?,'nhap',?,?,NULL,?,?,?,?,?)")
      .bind(rid(), tid, `NK-${r.lo.so}-${i + 1}`, ngay, d.san_pham_id, d.so_luong, me.id, r.lo.nganh_id, d.gia_von, id, now)),
      env.DB.prepare("UPDATE sx_nk_lo SET trang_thai='ve-kho', ngay_ve=?, updated_at=? WHERE id=?").bind(ngay, now, id)])
    await nhatKy(env, ctx, 'nk-lo', id, 've-kho', null, { ngay, tong: r.tong })
    return J(req, { ok: true, tong: r.tong, dong: r.dong.length })
  }
  return null
}
