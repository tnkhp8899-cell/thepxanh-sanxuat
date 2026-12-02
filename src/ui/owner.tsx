import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Vehicle } from '../core/types'
import { STATUS } from '../modules/vehicles/service'
import type { Scoped } from '../core/store'

export function Card({ title, right, children, className = '', bodyClass = '' }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={`bg-white rounded-xl border border-line shadow-[0_1px_2px_rgba(16,34,63,.04)] flex flex-col min-w-0 ${className}`}>
      {title && <header className="flex items-center justify-between px-3.5 h-[36px] xl:h-[44px] shrink-0"><div className="font-semibold text-[13.5px] xl:text-[15px] text-ink flex items-center gap-2">{title}</div>{right}</header>}
      <div className={`flex-1 min-h-0 ${bodyClass}`}>{children}</div>
    </section>
  )
}
export const Dot = ({ color, size = 9 }: { color: string; size?: number }) => <span className="inline-block rounded-full shrink-0" style={{ width: size, height: size, background: color }} />

export function VehicleRows({ vehicles, s, onSelect, selectedId }: { vehicles: Vehicle[]; s: Scoped; onSelect?: (v: Vehicle) => void; selectedId?: string }) {
  return (
    <ul className="divide-y divide-line">
      {vehicles.map((v) => {
        const d = s.drivers.find((x) => x.id === v.driverId), st = STATUS[v.status]
        return (
          <li key={v.id} onClick={() => onSelect?.(v)} className={`flex items-center gap-1.5 xl:gap-2 px-3 xl:px-3.5 min-h-11 py-[4px] xl:py-[7px] cursor-pointer hover:bg-[#f6f8fc] ${selectedId === v.id ? 'bg-[#eef4ff]' : ''}`}>
            <Dot color={st.color} />
            <span className="font-semibold text-[12.5px] xl:text-[13.5px] text-ink w-[82px] xl:w-[96px] shrink-0 whitespace-nowrap">{v.plate}</span>
            <span className={`text-[12px] xl:text-[12.5px] w-[66px] xl:w-[78px] shrink-0 whitespace-nowrap ${st.text}`}>{st.label}</span>
            <span className="flex-1 min-w-0 text-[12px] leading-[15px] text-[#3b4556]"><span className="block truncate">{v.routeLabel}</span><span className="block truncate">{d?.name}</span></span>
            <ChevronRight className="w-4 h-4 text-[#8a93a3] shrink-0" />
          </li>
        )
      })}
    </ul>
  )
}

/** Biểu đồ cột lãi/lỗ (đơn vị triệu), xanh = lãi, đỏ = lỗ, xám = xe ngoại tuyến. */
export function ProfitBars({ data, height = 130 }: { data: { label: string; value: number; muted?: boolean }[]; height?: number }) {
  const maxV = Math.max(10e6, ...data.map((d) => d.value)), minV = Math.min(-5e6, ...data.map((d) => d.value))
  const step = [5e6, 10e6, 20e6, 25e6, 50e6, 100e6, 200e6].find((st) => (Math.ceil(maxV / st) - Math.floor(minV / st)) <= 6) ?? 500e6, top = Math.ceil(maxV / step) * step, bot = Math.floor(minV / step) * step
  const ticks: number[] = []; for (let t = top; t >= bot; t -= step) ticks.push(t)
  const y = (v: number) => ((top - v) / (top - bot)) * height
  return (
    <div className="flex gap-2 pl-1 pr-3">
      <div className="relative w-8 shrink-0" style={{ height }}>{ticks.map((t) => <span key={t} className="absolute right-0 text-[10px] xl:text-[11px] text-[#3b4556] -translate-y-1/2" style={{ top: y(t) }}>{t === 0 ? '0' : `${t / 1e6}tr`}</span>)}</div>
      <div className="flex-1 min-w-0">
        <div className="relative" style={{ height }}>
          <div className="absolute left-0 right-0 border-t border-[#c9d0db]" style={{ top: y(0) }} />
          <div className="absolute inset-0 flex justify-around">
            {data.map((d) => {
              const h = Math.abs(y(d.value) - y(0)), color = d.muted ? '#a3a8b0' : d.value < 0 ? '#e0262d' : '#2fae4e'
              return <div key={d.label} className="relative w-full flex justify-center" title={`${d.label}: ${(d.value / 1e6).toFixed(1)} triệu`}><div className="absolute w-[46%] max-w-[30px] rounded-[2px]" style={{ background: color, height: Math.max(2, h), top: d.value >= 0 ? y(d.value) : y(0) }} /></div>
            })}
          </div>
        </div>
        <div className="flex justify-around mt-1.5">{data.map((d) => <span key={d.label} className="w-full text-center text-[8.5px] xl:text-[10.5px] text-[#3b4556] whitespace-nowrap tracking-tight">{d.label}</span>)}</div>
      </div>
    </div>
  )
}

export function Table({ head, rows, className = '' }: { head: ReactNode[]; rows: ReactNode[][]; className?: string }) {
  return (
    <div className={`overflow-auto scroll-thin ${className}`}>
      <table className="w-full text-[13px]">
        <thead className="sticky top-0 bg-[#f6f8fb] text-[#4b5566]"><tr>{head.map((h, i) => <th key={i} className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{rows.map((r, i) => <tr key={i} className="hover:bg-[#f9fafc]">{r.map((c, j) => <td key={j} className="px-3 py-2 whitespace-nowrap">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}
export const Money = ({ v, sign = false }: { v: number; sign?: boolean }) => <span className={sign ? (v < 0 ? 'text-[#d9262c] font-semibold' : 'text-[#15803d] font-semibold') : ''}>{new Intl.NumberFormat('vi-VN').format(Math.round(v))}</span>
