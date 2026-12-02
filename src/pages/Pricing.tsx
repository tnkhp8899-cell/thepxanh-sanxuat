import { useEffect } from 'react'
import { Link } from 'react-router'
import { Check } from 'lucide-react'
import { BRAND, PLANS } from '../config'
import { LogoMark } from '../ui/Logo'
import { num } from '../core/format'

export default function Pricing() {
  useEffect(() => { const t = document.title; document.title = `Bảng giá thuê phần mềm – ${BRAND.name}`; return () => { document.title = t } }, [])
  return (
    <div className="min-h-full bg-bg">
      <header className="bg-navy text-white"><div className="max-w-6xl mx-auto px-5 py-4 flex items-center gap-3"><LogoMark size={34} plate /><span className="font-extrabold tracking-wide">{BRAND.upper}</span><Link viewTransition to="/login" className="ml-auto text-sm bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg">Đăng nhập</Link></div></header>
      <div className="max-w-6xl mx-auto px-5 py-10">
        <h1 className="text-3xl font-bold text-center">Bảng giá thuê phần mềm</h1>
        <p className="text-center text-muted mt-2">Tính theo số xe, trả hàng tháng, không ràng buộc hợp đồng dài. Giá chưa gồm VAT.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
          {PLANS.map((p) => (
            <div key={p.id} className={`card p-6 flex flex-col relative ${'highlight' in p ? 'border-2 border-primary shadow-lg' : ''}`}>
              {'highlight' in p && <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#c2410c] text-white text-xs font-semibold px-3 py-1 rounded-full">Phổ biến nhất</span>}
              <div className="font-semibold text-lg">{p.name}</div>
              <div className="text-sm text-muted">{p.desc}</div>
              <div className="mt-4">{p.price > 0 ? <><span className="text-3xl font-extrabold text-primary">{num(p.price)}</span><span className="text-muted text-sm"> {p.unit}</span></> : p.price === 0 ? <><span className="text-3xl font-extrabold text-primary">0đ</span><span className="text-muted text-sm"> {p.unit}</span></> : <span className="text-3xl font-extrabold text-primary">Liên hệ</span>}</div>
              <ul className="mt-5 space-y-2 text-sm flex-1">{p.features.map((f) => <li key={f} className="flex gap-2"><Check className="w-4 h-4 text-[#22a447] mt-0.5 shrink-0" />{f}</li>)}</ul>
              <Link viewTransition to={p.price < 0 ? '/login' : '/dang-ky'} className={`mt-6 text-center py-2.5 rounded-lg font-semibold ${'highlight' in p ? 'btn-accent' : 'border border-primary text-primary'}`}>{p.price < 0 ? 'Liên hệ tư vấn' : 'Dùng thử miễn phí'}</Link>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted mt-6">* Kết nối GPS từ hộp đen đã lắp (Vietmap, Bình Anh, Adsun…) tuỳ theo hãng có mở API hay không. Giá có thể thay đổi theo số xe và tính năng.</p>
      </div>
    </div>
  )
}
