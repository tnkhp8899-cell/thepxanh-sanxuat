// Phiếu lương lái xe: lương chuyến + phụ cấp/thưởng − phạt − ứng lương − BH; trả qua VietQR (mã tạo ngay trên máy).
import { useEffect, useState } from 'react'
import { QrCode } from 'lucide-react'
import type { Scoped } from '../../core/store'
import { payslip } from '../finance/calc'
import { num, viDate } from '../../core/format'
import { bankName, vietqr } from '../../core/vietqr'
import { PI_LABEL } from './service'
import { payBank } from './payroll'

export function VietQR({ bin, account, amount, note, holder }: { bin?: string; account?: string; amount: number; note: string; holder?: string }) {
  const [svg, setSvg] = useState(''), [err, setErr] = useState('')
  useEffect(() => { let on = true; setErr(''); setSvg(''); if (!bin || !account) { setErr('Lái xe chưa có tài khoản ngân hàng đã xác minh.'); return } try { const payload = vietqr({ bin, account, amount, note }); import('../../core/vietqr').then((m) => m.qrSvg(payload, 220)).then((x) => on && setSvg(x)).catch((e) => on && setErr(String(e?.message ?? e))) } catch (e) { setErr(String((e as Error).message)) } return () => { on = false } }, [bin, account, amount, note])
  return (
    <div className="card p-3 flex flex-col sm:flex-row gap-3 items-center">
      {svg ? <div className="w-[200px] h-[200px] rounded-xl overflow-hidden bg-white shrink-0 p-1" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="w-[200px] h-[200px] rounded-xl photo-ph shrink-0 text-center p-3">{err || <QrCode className="w-10 h-10 animate-pulse" />}</div>}
      <div className="text-[13px] space-y-0.5 min-w-0"><b className="block text-[14px] text-ink">Quét bằng app ngân hàng để chuyển</b><span className="block">Ngân hàng: <b>{bankName(bin)}</b></span><span className="block">Số TK: <b className="tabular-nums">{account ?? '—'}</b></span>{holder && <span className="block">Chủ TK: <b>{holder}</b></span>}<span className="block">Số tiền: <b className="text-primary">{num(amount)}đ</b></span><span className="block break-words">Nội dung: <b>{note}</b></span><span className="block text-muted text-[12px]">Mã VietQR chuẩn NAPAS 247, tạo trên máy, không gửi dữ liệu ra ngoài.</span></div>
    </div>
  )
}
export default function PayslipView({ s, driverId, month, qr = true }: { s: Scoped; driverId: string; month: string; qr?: boolean }) {
  const p = payslip(s, driverId, month)
  const Row = ({ l, v, neg, b }: { l: string; v: number; neg?: boolean; b?: boolean }) => <tr className={b ? 'hl' : ''}><td>{l}</td><td className="num">{neg && v ? '−' : ''}{num(v)}</td></tr>
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center"><b className="text-[15px] text-ink">{p.d.name}</b><span className="text-muted text-[13px]">Tháng {month.slice(5)}/{month.slice(0, 4)} · {p.trips.length} chuyến · {num(p.km)} km · {num(p.tons)} tấn · {p.days} ngày chạy xe</span>{p.paid ? <span className="pill pill-ok">Đã trả {viDate(p.paid.paidAt.slice(0, 10))}</span> : <span className="pill pill-warn">Chưa trả</span>}</div>
      <table className="tbl"><tbody>
        <Row l={`Lương chuyến (${p.trips.length} chuyến)`} v={p.tripPay} /><Row l="Phụ cấp / tăng ca" v={p.allowance} /><Row l="Thưởng" v={p.bonus} />
        <Row l="Phạt" v={p.penalty} neg /><Row l="Ứng lương trong tháng" v={p.advance} neg /><Row l="BHXH, BHYT, BHTN (10,5%)" v={p.ins} neg /><Row l="THỰC LĨNH" v={p.net} b />
      </tbody></table>
      {!!p.items.length && <details className="card p-2.5 text-[13px]"><summary className="cursor-pointer font-semibold min-h-11 flex items-center">Chi tiết {p.items.length} khoản điều chỉnh</summary><ul className="mt-1 space-y-1">{p.items.map((i) => <li key={i.id} className="flex gap-2"><span className="pill pill-mute">{PI_LABEL[i.type]}</span><span className="flex-1">{i.note}</span><b className="tabular-nums">{num(i.amount)}</b></li>)}</ul></details>}
      {qr && p.net > 0 && (() => { const b = payBank(s, driverId); return <VietQR bin={b?.bin} account={b?.account} holder={b?.holder} amount={p.net} note={`Luong T${+month.slice(5)} ${p.d.name}`} /> })()}
    </div>
  )
}
