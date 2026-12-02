// Hub chung cho mọi mục lớn: lưới ô lớn dễ bấm (điện thoại 2 cột, máy tính 3–4 cột). Trang con giữ tab sẵn có.
import { useNavigate } from 'react-router'
import { useMemo } from 'react'
import { can } from '../core/perm'
import { useOwnerCtx } from '../apps/owner/ctx'
import { areaById } from './index'

export default function AreaHub({ id }: { id: string }) {
  const { s, user } = useOwnerCtx(), nav = useNavigate()
  const area = areaById(id)
  const items = useMemo(() => (area?.modules ?? []).filter((m) => m.perm.some((p) => can(s.tenant, user, p))), [area, s.tenant, user])
  const groups = useMemo(() => {
    const g: { h: string; items: typeof items }[] = []
    for (const m of items) { const last = g[g.length - 1]; if (last && last.h === m.group) last.items.push(m); else g.push({ h: m.group, items: [m] }) }
    return g
  }, [items])
  if (!area) return <p className="py-10 text-center text-muted text-sm">Không tìm thấy khu vực.</p>
  return (
    <div className="py-2 pb-6">
      <p className="text-[13.5px] text-muted mb-4">Chọn một mục để vào làm việc. Trên điện thoại, ô đủ lớn để bấm bằng ngón tay.</p>
      {groups.length === 0 && <p className="text-muted text-sm">Khu vực này sắp có.</p>}
      {groups.map((g) => (
        <section key={g.h} className="mb-5">
          <h2 className="eyebrow mb-2">{g.h}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
            {g.items.map((m) => (
              <button key={m.to} type="button" onClick={() => nav(m.to, { viewTransition: true })}
                className="card text-left p-3.5 sm:p-4 min-h-[108px] sm:min-h-[120px] flex flex-col gap-2 hover:border-primary/40 hover:shadow-md active:scale-[0.99] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl grid place-items-center text-white shrink-0" style={{ background: 'linear-gradient(135deg, #3b82f6, #1d5fe0 60%, #0b2a5b)' }}>
                  <m.icon className="w-6 h-6" strokeWidth={2} />
                </span>
                <span className="min-w-0"><span className="block font-semibold text-[14.5px] sm:text-[15.5px] text-ink leading-tight">{m.label}</span>
                  <span className="block text-[12px] sm:text-[12.5px] text-muted mt-0.5 leading-snug">{m.desc}</span></span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
