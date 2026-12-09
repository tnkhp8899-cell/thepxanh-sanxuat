// Góp dòng KQKD theo file Excel (LAI_LO dòng 10, 14, 15, 15b, 16): cấn trừ có hạch toán, xuất hao hụt dây, phân bổ chi phí trả trước.
// Hao hụt thành phẩm: thiếu đã thành phiếu xuất kho TP (giá vốn tự vào KQKD) → chỉ cộng phần THỪA (thu nhập khác).
import { all } from '../db.js'
import { canTruAnh, phanBoThang } from '../../shared/so-excel.js'
import { NHOM_HM } from '../../shared/kqkd.js'
const HT = { 'tai-chinh': 'chi:tai-chinh', 'chi-khac': 'chi:quan-ly', 'thu-khac': 'thu_khac' }
export default {
  id: 'so-excel',
  async kqkd(env, tid, th) {
    const out = []
    for (const r of await all(env, 'SELECT nganh_id, loai, so_tien FROM sx_can_tru WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?', tid, th)) {
      const d = HT[canTruAnh(r.loai, r.so_tien).hach_toan]; if (d) out.push({ mang: r.nganh_id, dong: d, so_tien: Math.abs(r.so_tien) })
    }
    for (const r of await all(env, 'SELECT nganh_id, loai_hang, gia_tri FROM sx_hao_hut WHERE tenant_id=? AND deleted=0 AND gia_tri IS NOT NULL AND substr(ngay,1,7)=?', tid, th)) {
      if (r.loai_hang === 'day') out.push({ mang: r.nganh_id, dong: 'chi:sx-khac', so_tien: r.gia_tri })
      else if (r.gia_tri < 0) out.push({ mang: r.nganh_id, dong: 'thu_khac', so_tien: -r.gia_tri })
    }
    for (const k of await all(env, 'SELECT * FROM sx_phan_bo_cp WHERE tenant_id=? AND deleted=0', tid)) {
      const v = Math.round(phanBoThang(k, th)); if (v) out.push({ mang: k.nganh_id, dong: 'chi:' + k.nhom, so_tien: v })
    }
    // PHAN_BO_CP cột H: phiếu chi gốc đã phân bổ → bỏ khỏi tháng chi để không tính trùng
    for (const r of await all(env, 'SELECT t.nganh_id, t.hang_muc, t.so_tien FROM sx_phan_bo_cp k JOIN sx_thu_chi t ON t.id=k.thu_chi_id AND t.tenant_id=k.tenant_id AND t.deleted=0 WHERE k.tenant_id=? AND k.deleted=0 AND substr(t.ngay,1,7)=?', tid, th)) {
      const n = NHOM_HM[r.hang_muc]; if (n && n !== 'khong' && n !== 'thu-khac') out.push({ mang: r.nganh_id, dong: 'chi:' + n, so_tien: -r.so_tien })
    }
    return out.map((o) => ({ ...o, mang: o.mang || 'chung' }))
  },
}
