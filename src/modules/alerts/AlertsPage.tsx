// Cảnh báo & nhắc việc: Cần xử lý / Đã xử lý – đang hoãn / Nhắc việc tự động, + nhắc việc thủ công.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BellPlus, CheckCheck, Clock3, ExternalLink, RotateCcw, Siren, TriangleAlert, ListTodo, DatabaseZap } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Sheet, toast } from '../../ui/kit'
import { Field, Kpi, Tabs } from '../../ui/ops'
import { addTask, allAlerts, autoAlerts, LEVELS, RANK, RULES, setAlertStatus, type Alert, type Level } from './rules'
import { todayISO, viDate } from '../../core/format'
import { chime } from '../../core/notify'

export default function AlertsPage() {
  const { s } = useOwnerCtx()
  const nav = useNavigate()
  const [tab, setTab] = useState<'open' | 'closed' | 'auto'>('open')
  const [add, setAdd] = useState(false)
  const { open, closed } = allAlerts(s)
  const cnt = (l: Level) => open.filter((a) => a.level === l).length
  const list = (tab === 'open' ? open : closed).sort((a, b) => RANK[a.level] - RANK[b.level])
  return (
    <div className=" py-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi icon={Siren} color="#dc2626" label="Quá hạn – khẩn" value={cnt('urgent')} />
        <Kpi icon={TriangleAlert} color="#ea580c" label="Mức cao" value={cnt('high')} />
        <Kpi icon={ListTodo} color="#1d6ff2" label="Cần làm" value={cnt('todo')} />
        <Kpi icon={DatabaseZap} color="#7c3aed" label="Thiếu dữ liệu" value={cnt('data')} />
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <Tabs v={tab} on={setTab} tabs={[{ k: 'open', label: 'Cần xử lý', cnt: open.length }, { k: 'closed', label: 'Đã xử lý / đang hoãn' }, { k: 'auto', label: 'Nhắc việc tự động' }]} />
        <button type="button" onClick={() => setAdd(true)} className="btn-primary btn-md ml-auto"><BellPlus className="w-4 h-4" />Nhắc việc</button>
      </div>
      {tab !== 'auto' && (['urgent', 'high', 'todo', 'data'] as Level[]).map((l) => {
        const rows = list.filter((a) => a.level === l); if (!rows.length) return null
        return (
          <section key={l} className="mt-4">
            <h2 className={`flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-wide text-muted mb-1.5 ${LEVELS[l].cls}`}><span className="lv-dot" />{LEVELS[l].label} <span className="text-ink">({rows.length})</span></h2>
            <div className="card divide-y divide-line">{rows.map((a) => <AlertRow key={a.key} a={a} closed={tab === 'closed'} onOpen={() => nav(a.to, { viewTransition: true })} />)}</div>
          </section>
        )
      })}
      {tab !== 'auto' && !list.length && <div className="card p-10 text-center text-muted mt-4"><CheckCheck className="w-9 h-9 mx-auto text-[#15803d]" /><p className="mt-2 font-semibold text-ink">{tab === 'open' ? 'Không còn việc cần xử lý' : 'Chưa có việc đã xử lý'}</p></div>}
      {tab === 'auto' && (
        <div className="card divide-y divide-line mt-4">
          {RULES.map((r) => { const n = autoAlerts(s).filter((a) => a.rule === r.k).length; return (
            <div key={r.k} className="row"><span className="row-ic" style={{ background: n ? '#ea580c' : '#15803d' }}><Clock3 className="w-[18px] h-[18px] text-white" /></span><span className="flex-1 min-w-0"><b className="block text-[14px] text-ink">{r.label}</b><span className="block text-[12.5px] text-muted">{r.desc}</span></span><span className={`pill ${n ? 'pill-warn' : 'pill-ok'}`}>{n ? `${n} việc` : 'Ổn'}</span></div>) })}
          <div className="p-3 text-[12.5px] text-muted">Hệ thống quét lại mỗi khi dữ liệu thay đổi. Ngưỡng (số ngày chặn công nợ, % dầu cho phép) chỉnh ở <b>Tham số & cài đặt</b>. Việc khẩn kêu chuông kể cả giờ yên lặng.</div>
        </div>
      )}
      <AddTask open={add} onClose={() => setAdd(false)} onSave={(p) => { addTask(s, p); chime(p.level === 'urgent' ? 'khan' : p.level === 'high' ? 'cao' : 'thuong'); toast('Đã thêm nhắc việc'); setAdd(false) }} />
    </div>
  )
}
function AlertRow({ a, closed, onOpen }: { a: Alert; closed: boolean; onOpen: () => void }) {
  const { s } = useOwnerCtx()
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 ${LEVELS[a.level].cls}`}>
      <span className="lv-dot" />
      <div className="flex-1 min-w-[200px]">
        <div className="text-[14px] font-semibold text-ink">{a.title}{a.manual && <span className="pill pill-mute ml-2 align-middle">Nhập tay</span>}</div>
        <div className="text-[12.5px] text-muted">{[a.detail, a.due && `Hạn ${viDate(a.due)}`].filter(Boolean).join(' · ')}{closed && a.task && ` · ${a.task.status === 'done' ? 'Đã xong' : `Hoãn đến ${viDate(a.task.snoozeTo ?? todayISO())}`}`}</div>
      </div>
      <div className="flex gap-1.5 ml-auto">
        <button type="button" onClick={onOpen} className="btn-ghost btn-sm"><ExternalLink className="w-3.5 h-3.5" />Mở</button>
        {closed ? <button type="button" onClick={() => setAlertStatus(s, a, 'open')} className="btn-ghost btn-sm"><RotateCcw className="w-3.5 h-3.5" />Mở lại</button> : <>
          <button type="button" onClick={() => { setAlertStatus(s, a, 'done'); toast('Đã đánh dấu xong') }} className="btn-ghost btn-sm text-[#15803d]"><CheckCheck className="w-3.5 h-3.5" />Đã xong</button>
          <button type="button" onClick={() => { setAlertStatus(s, a, 'snoozed', 3); toast('Hoãn 3 ngày') }} className="btn-ghost btn-sm"><Clock3 className="w-3.5 h-3.5" />Hoãn</button></>}
      </div>
    </div>
  )
}
function AddTask({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (p: { title: string; detail: string; level: Level; due?: string }) => void }) {
  const [title, setTitle] = useState(''), [detail, setDetail] = useState(''), [level, setLevel] = useState<Level>('todo'), [due, setDue] = useState('')
  return (
    <Sheet open={open} onClose={onClose} title="Thêm nhắc việc">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return toast('Nhập nội dung việc', 'err'); onSave({ title: title.trim(), detail: detail.trim(), level, due: due || undefined }); setTitle(''); setDetail('') }}>
        <Field label="Việc cần làm"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Gọi KH Minh Long đối chiếu công nợ" /></Field>
        <Field label="Chi tiết"><textarea className="input" rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Mức độ"><select className="input" value={level} onChange={(e) => setLevel(e.target.value as Level)}>{(['urgent', 'high', 'todo'] as Level[]).map((l) => <option key={l} value={l}>{LEVELS[l].label}</option>)}</select></Field>
          <Field label="Hạn"><input type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        <button className="btn-primary btn-md w-full">Lưu nhắc việc</button>
      </form>
    </Sheet>
  )
}
