// THAM SỐ VẬN HÀNH: các giá trị dùng chung cho giá vốn, báo giá, công nợ, phân loại khách, cảnh báo (tương ứng sheet THAM_SO + DATA của file Excel cũ).
// Lưu theo từng doanh nghiệp trong tenant.params.ops; định mức dầu từng xe lưu ở bản ghi xe.
import { useState } from 'react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Field } from '../../ui/ops'
import { toast } from '../../ui/kit'
import { Card } from '../../ui/owner'
import { can } from '../../core/perm'
import { update } from '../../core/store'
import { patch } from '../../core/crud'
import { num } from '../../core/format'
import type { OpsParams, Params } from '../../core/types'
import { params } from '../finance/calc'
import { Note } from './ui'

/** Giá trị mặc định khi doanh nghiệp chưa đặt (theo thói quen ngành, có thể sửa). */
export const OPS_DEFAULT: Required<Omit<OpsParams, 'debtCutoff' | 'quoteSigner'>> & Pick<OpsParams, 'debtCutoff' | 'quoteSigner'> = { emptyFactor: 1.2, costNormLPerKm: 0.35, stdPayloadKg: 34000, vatPct: 8, fuelBandPct: 10, lowMarginPct: 20, minTripsRank: 3, defaultCreditDays: 30, vipMonthly: 100_000_000, potentialMonthly: 50_000_000, stopDays: 90, fuelTolLPerKm: 0.02, tyreDeprPerKm: 0, tyreRotatePct: 70, docWarnDays: 10, maintWarnKm: 1000, debtCutoff: '', quoteSigner: '' }
export const ops = (p: Params) => ({ ...OPS_DEFAULT, ...(p.ops ?? {}) })

type NK = Exclude<keyof OpsParams, 'debtCutoff' | 'quoteSigner'>
const GROUPS: { title: string; items: [NK, string, string, string, number?][] }[] = [
  { title: 'Chi phí vận hành', items: [
    ['emptyFactor', 'Hệ số chạy rỗng', 'lần', 'Km tính dầu = km tuyến × hệ số (tính cả chiều về rỗng)', 0.01],
    ['costNormLPerKm', 'Định mức dầu tính giá vốn', 'lít/km', 'Mùa hè 0,36 – mùa đông 0,35 lít/km', 0.001],
    ['stdPayloadKg', 'Tải trọng chuẩn / chuyến', 'kg', 'Dùng khi tuyến chưa có tải chuẩn riêng'],
    ['vatPct', 'Thuế GTGT cước vận tải', '%', 'In trên báo giá, hoá đơn', 0.1],
    ['fuelBandPct', 'Biên độ giá dầu điều chỉnh cước', '%', 'Dầu tăng/giảm quá mức này so với giá cơ sở → đề nghị điều chỉnh cước', 0.1],
    ['fuelTolLPerKm', 'Dung sai dầu “Tiêu chuẩn”', 'lít/km', 'Lít/km thực tế lệch định mức trong khoảng này coi là đạt', 0.001],
  ] },
  { title: 'Mục tiêu & cảnh báo', items: [
    ['lowMarginPct', 'Tỷ suất LN cảnh báo thấp', '%', 'Tuyến/khách dưới mức này bị đánh dấu “Lãi thấp”', 0.1],
    ['minTripsRank', 'Số chuyến tối thiểu để xếp hạng tuyến', 'chuyến', 'Tuyến ít chuyến hơn không đưa vào top / cảnh báo'],
    ['docWarnDays', 'Ngưỡng nhắc hạn giấy tờ', 'ngày', 'Đăng kiểm, bảo hiểm, giấy tờ ngân hàng'],
    ['maintWarnKm', 'Ngưỡng nhắc bảo dưỡng', 'km', 'Còn dưới số km này đến mốc thay dầu/bảo dưỡng → nhắc'],
  ] },
  { title: 'Công nợ & phân loại khách', items: [
    ['defaultCreditDays', 'Hạn thanh toán mặc định', 'ngày', 'Áp cho khách mới; sửa riêng từng khách ở danh sách khách hàng'],
    ['vipMonthly', 'Ngưỡng khách VIP', 'đ/tháng', 'Doanh thu bình quân tháng ≥ mức này'],
    ['potentialMonthly', 'Ngưỡng khách Tiềm năng', 'đ/tháng', 'Doanh thu bình quân tháng ≥ mức này'],
    ['stopDays', 'Số ngày không phát sinh = Ngừng mua', 'ngày', 'Không chạy chuyến nào trong số ngày này'],
  ] },
  { title: 'Lốp', items: [
    ['tyreDeprPerKm', 'Khấu hao lốp mặc định', 'đ/km', 'Chỉ dùng khi xe chưa khai báo lốp'],
    ['tyreRotatePct', 'Ngưỡng cảnh báo đảo lốp', '% hao mòn', 'Lốp chạy quá tỷ lệ này so với định mức → nhắc đảo'],
  ] },
]

export default function OpsParamsTab() {
  const { s, user } = useOwnerCtx(), P = params(s), edit = can(s.tenant, user, 'm:cai-dat') || can(s.tenant, user, 'a:users')
  const [o, setO] = useState(ops(P)), [margin, setMargin] = useState(P.minMarginPct), [fuel, setFuel] = useState(P.fuelPrice)
  const save = () => { update((d) => { const t = d.tenants.find((x) => x.id === s.tenant.id); if (t) t.params = { ...P, ...t.params, minMarginPct: margin, fuelPrice: fuel, ops: { ...o } } as Params }); toast('Đã lưu tham số vận hành') }
  const N = ([k, l, unit, hint, step]: [NK, string, string, string, number?]) => <Field key={k} label={`${l} (${unit})`}><input type="number" inputMode="decimal" step={step ?? 1} className="input" disabled={!edit} value={Number(o[k] ?? 0)} onChange={(e) => setO({ ...o, [k]: Number(e.target.value) })} /><span className="text-xs text-muted font-normal">{hint}</span></Field>
  const tractors = s.vehicles.filter((v) => v.kind === 'tractor' || v.fuelNormL100)
  return (
    <div className="space-y-4 max-w-[980px]">
      <Card title="Thông tin dùng cho báo giá & lệnh điều xe">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Giá dầu hiện hành (đ/lít)"><input type="number" className="input" disabled={!edit} value={fuel} onChange={(e) => setFuel(Number(e.target.value))} /><span className="text-xs text-muted font-normal">Tự lấy giá lần đổ dầu gần nhất nếu sổ đổ dầu có giá; số này dùng khi chưa có</span></Field>
          <Field label="Tỷ suất LN mục tiêu (%)"><input type="number" step={0.1} className="input" disabled={!edit} value={margin} onChange={(e) => setMargin(Number(e.target.value))} /><span className="text-xs text-muted font-normal">Dùng tính giá cước tối thiểu theo tuyến (chung với Tham số công nợ & báo cáo)</span></Field>
          <Field label="Người lập / ký báo giá"><input className="input" disabled={!edit} value={o.quoteSigner ?? ''} onChange={(e) => setO({ ...o, quoteSigner: e.target.value })} /></Field>
          <Field label="Ngày chốt nợ đầu kỳ"><input type="date" className="input" disabled={!edit} value={o.debtCutoff ?? ''} onChange={(e) => setO({ ...o, debtCutoff: e.target.value })} /><span className="text-xs text-muted font-normal">Nợ đầu kỳ của khách tính tuổi nợ từ ngày này</span></Field>
        </div>
      </Card>
      {GROUPS.map((g) => <Card key={g.title} title={g.title}><div className="grid sm:grid-cols-2 gap-3">{g.items.map(N)}</div></Card>)}
      {edit && <div className="flex gap-2"><button type="button" className="btn-primary btn-md" onClick={save}>Lưu tham số</button><button type="button" className="btn-ghost btn-md" onClick={() => { setO(ops(P)); setMargin(P.minMarginPct); setFuel(P.fuelPrice) }}>Hoàn tác</button></div>}
      <Card title="Định mức dầu từng xe">
        {tractors.length ? <div className="overflow-x-auto"><table className="tbl w-full"><thead><tr><th className="text-left">Xe</th><th>ĐM chung (L/100km)</th><th>ĐM chạy rỗng (L/100km)</th><th>ODO đầu (sổ)</th><th>ODO hiện tại</th></tr></thead><tbody>
          {tractors.map((v) => <tr key={v.id}><td><b>{v.plate}</b></td>
            <td><input type="number" step={0.1} className="input !w-[110px]" disabled={!edit} defaultValue={v.fuelNormL100 || ''} aria-label={`Định mức chung ${v.plate}`} onBlur={(e) => { const n = Number(e.target.value) || 0; if (n !== v.fuelNormL100) { patch('vehicles', v.id, { fuelNormL100: n }); toast('Đã lưu định mức ' + v.plate) } }} /></td>
            <td><input type="number" step={0.1} className="input !w-[110px]" disabled={!edit} defaultValue={v.fuelEmptyL100 || ''} placeholder="= ĐM chung" aria-label={`Định mức chạy rỗng ${v.plate}`} onBlur={(e) => { const n = Number(e.target.value) || undefined; if (n !== v.fuelEmptyL100) { patch('vehicles', v.id, { fuelEmptyL100: n }); toast('Đã lưu định mức rỗng ' + v.plate) } }} /></td>
            <td className="text-right">{v.odoBase ? num(v.odoBase) : '—'}</td><td className="text-right">{v.odometerKm ? num(v.odometerKm) : '—'}</td></tr>)}
        </tbody></table></div> : <Note>Chưa có xe.</Note>}
        <Note>ĐM chạy rỗng bỏ trống thì dùng ĐM chung. “ODO đầu (sổ)” là số ghi trong sổ DATA của file Excel cũ, chỉ để đối chiếu.</Note>
      </Card>
    </div>
  )
}
