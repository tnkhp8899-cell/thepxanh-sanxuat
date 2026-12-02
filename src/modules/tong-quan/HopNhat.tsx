// Tổng quan HỢP NHẤT mọi công ty của chủ đầu tư (GET /api/cong-ty/hop-nhat). Bấm 1 công ty → chuyển sang công ty đó
// (Tổng quan công ty → từng hạng mục). Chỉ hiện khi chủ có từ 2 công ty.
import { Fragment, useEffect, useState } from 'react'
import { ArrowRight, Building2 } from 'lucide-react'
import { call } from '../../core/api'
import { chonCongTy } from '../../core/cong-ty'
import { num } from '../../core/format'
import { toast, explainError } from '../../ui/kit'
import { monthNow } from '../_shared/crud'
import { Note } from '../../ui/Note'

type HM = { id: string; ten: string; dt: number; lai_gop: number; lnst: number }
type CT = { id: string; ten: string; mst?: string; dt: number; lai_gop: number; lnst: number; quy: number; phai_thu: number; nhan_vien: number; hang_muc: HM[] }
type R = { thang: string; items: CT[]; tong: Omit<CT, 'id' | 'ten' | 'hang_muc'> }
const mau = (v: number) => (v < 0 ? 'text-[#dc2626]' : '')
export default function HopNhat({ hienTai }: { hienTai?: string }) {
  const [th, setTh] = useState(monthNow()), [d, setD] = useState<R | null>(null), [mo, setMo] = useState<string | null>(null)
  useEffect(() => { call<R>('GET', '/cong-ty/hop-nhat?thang=' + th).then(setD).catch(() => setD(null)) }, [th])
  if (!d || d.items.length < 2) return null
  const xem = async (id: string) => { try { await chonCongTy(id) } catch (e) { toast(explainError(e), 'err') } }
  return <section className="card p-3 mb-4" aria-label="Hợp nhất các công ty">
    <div className="flex flex-wrap items-center gap-2 mb-2"><h2 className="font-semibold text-[15px] flex items-center gap-1.5"><Building2 className="w-[18px] h-[18px] text-primary" />Hợp nhất {d.items.length} công ty</h2>
      <input className="input !w-40 ml-auto" type="month" value={th} onChange={(e) => setTh(e.target.value)} aria-label="Tháng" /></div>
    <div className="overflow-x-auto"><table className="w-full text-[13px] tabular-nums"><thead><tr className="text-muted text-left"><th className="py-1.5 pr-2">Công ty</th><th className="text-right pr-2">Doanh thu</th><th className="text-right pr-2">Lãi gộp</th><th className="text-right pr-2">LN sau thuế</th><th className="text-right pr-2">Tồn quỹ</th><th className="text-right pr-2">Phải thu</th><th className="text-right pr-2">NV</th><th /></tr></thead>
      <tbody>{d.items.map((c) => <Fragment key={c.id}><tr className="border-t border-line">
        <td className="py-1.5 pr-2"><button type="button" className="font-semibold text-left hover:text-primary min-h-10" onClick={() => setMo(mo === c.id ? null : c.id)} aria-expanded={mo === c.id}>{c.ten}{c.id === hienTai && <span className="pill pill-info ml-1.5">đang mở</span>}</button></td>
        <td className="text-right pr-2">{num(c.dt)}</td><td className={`text-right pr-2 ${mau(c.lai_gop)}`}>{num(c.lai_gop)}</td><td className={`text-right pr-2 font-semibold ${mau(c.lnst)}`}>{num(c.lnst)}</td><td className={`text-right pr-2 ${mau(c.quy)}`}>{num(c.quy)}</td><td className="text-right pr-2">{num(c.phai_thu)}</td><td className="text-right pr-2">{c.nhan_vien}</td>
        <td className="text-right">{c.id !== hienTai && <button type="button" className="btn-ghost btn-sm" onClick={() => xem(c.id)}>Mở<ArrowRight className="w-4 h-4" /></button>}</td></tr>
        {mo === c.id && c.hang_muc.map((h) => <tr key={c.id + h.id} className="text-muted"><td className="pl-4 py-1">↳ {h.ten}</td><td className="text-right pr-2">{num(h.dt)}</td><td className={`text-right pr-2 ${mau(h.lai_gop)}`}>{num(h.lai_gop)}</td><td className={`text-right pr-2 ${mau(h.lnst)}`}>{num(h.lnst)}</td><td colSpan={4} /></tr>)}</Fragment>)}
        <tr className="border-t-2 border-line font-bold"><td className="py-1.5">Tổng hợp nhất</td><td className="text-right pr-2">{num(d.tong.dt)}</td><td className={`text-right pr-2 ${mau(d.tong.lai_gop)}`}>{num(d.tong.lai_gop)}</td><td className={`text-right pr-2 ${mau(d.tong.lnst)}`}>{num(d.tong.lnst)}</td><td className="text-right pr-2">{num(d.tong.quy)}</td><td className="text-right pr-2">{num(d.tong.phai_thu)}</td><td className="text-right pr-2">{d.tong.nhan_vien}</td><td /></tr>
      </tbody></table></div>
    <Note>Số thật từ sổ của từng công ty (tháng {d.thang}); bấm tên công ty để xem từng hạng mục, “Mở” để vào công ty đó. Chưa trừ giao dịch nội bộ giữa các công ty.</Note>
  </section>
}
