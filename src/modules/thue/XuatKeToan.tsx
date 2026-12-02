// Xuất hoá đơn ra / vào ra file CSV (mở bằng Excel) theo mẫu cột MISA / Fast / đầy đủ. Đối chiếu mẫu nhập của phiên bản phần mềm đang dùng trước khi nhập.
import { useEffect, useState } from 'react'
import { FileDown } from 'lucide-react'
import { RangePicker, Select, Toolbar, useRange } from '../../ui/ops'
import { fetchBlob } from '../../core/api'
import { getNganh, sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { MAU_KE_TOAN } from '../../../shared/hoa-don.js'

export default function XuatKeToan() {
  const { from, to, set } = useRange('m'), [loai, setLoai] = useState('vao'), [mau, setMau] = useState('misa'), [busy, setBusy] = useState(false)
  useEffect(() => { sx.getPath<Record<string, any>>('cau-hinh').then((c) => c['hoa-don']?.phanMem && setMau(c['hoa-don'].phanMem)).catch(() => {}) }, [])
  const tai = async () => {
    setBusy(true)
    try {
      const b = await fetchBlob(`/sx/xuat-ke-toan?tu=${from}&den=${to}&loai=${loai}&mau=${mau}&nganh=${encodeURIComponent(getNganh())}`), u = URL.createObjectURL(b), a = document.createElement('a')
      a.href = u; a.download = `hoa-don_${mau}_${loai}_${from}_${to}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000)
    } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  const cot = MAU_KE_TOAN[mau]?.cot ?? []
  return <>
    <Toolbar>
      <RangePicker from={from} to={to} on={set} />
      <Select label="Hoá đơn" value={loai} on={setLoai} opts={[{ v: 'vao', l: 'Mua vào' }, { v: 'ra', l: 'Bán ra' }, { v: 'ca-hai', l: 'Cả hai' }]} />
      <Select label="Mẫu" value={mau} on={setMau} opts={Object.entries(MAU_KE_TOAN).map(([v, m]) => ({ v, l: m.ten }))} />
      <button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void tai()}><FileDown className="w-4 h-4" />{busy ? 'Đang tạo…' : 'Tải file'}</button>
    </Toolbar>
    <div className="card px-3 py-2 text-[12.5px]">
      <b>Cột trong file ({cot.length})</b>
      <div className="flex flex-wrap gap-1 mt-1">{cot.map(([h]) => <span key={h} className="pill">{h}</span>)}</div>
      <div className="text-muted mt-2">Mỗi dòng hàng 1 dòng; hoá đơn không có dòng hàng → 1 dòng theo thuế suất. Bỏ HĐ đã huỷ. Ngày dạng dd/mm/yyyy, thuế suất dạng số (10, 8…). Khung cột theo mẫu nhập Excel phổ biến – kiểm tra với mẫu của phiên bản MISA / Fast đang dùng (đổi tên cột nếu khác) trước khi nhập.</div>
    </div>
  </>
}
