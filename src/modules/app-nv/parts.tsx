// Các màn của app nhân viên. Nút to, ít chữ, dùng được bằng 1 tay.
import { useEffect, useRef, useState } from 'react'
import { LogIn, LogOut, MapPin, QrCode } from 'lucide-react'
import { sx } from '../../core/sx-api'
import { num, viDate } from '../../core/format'
import { explainError, toast } from '../../ui/kit'
import { Pill } from '../_shared/bits'
import { ChupAnh } from './HoSo'
import { SuCo } from './SuCo'
import { docAnhQr, docTem } from '../_shared/qr'

type Viec = { id: string; ngay: string; tieu_de?: string; lenh_id?: string; lenh_so?: string; cong_doan?: string; sl_giao?: number; trang_thai: string; ghi_chu?: string }
export type HomNayData = { nv: { id: string; ma: string; ten: string; kieu_luong: string }; ngay: string; gio: string; ca: { ten: string; gio_vao: string; gio_ra: string }; xuong: { ten: string } | null; cham_cong: { vao?: string; ra?: string; co_vao?: string; co_ra?: string; cong?: number } | null; viec: Viec[]; san_luong: { id: string; lenh_so: string; sl_dat: number; sl_loi: number; kg_can?: number }[] }
const CO: Record<string, string> = { muon: 'Muộn', som: 'Về sớm', xa: 'Xa xưởng', 'khong-gps': 'Không có GPS' }
const TT: Record<string, [string, string]> = { giao: ['Mới giao', 'pill-info'], 'dang-lam': ['Đang làm', 'pill-warn'], xong: ['Xong', 'pill-ok'] }
const coTxt = (v?: string) => String(v || '').split(',').filter((c) => CO[c]).map((c) => CO[c]).join(', ')
const pos = () => new Promise<{ lat?: number; lng?: number }>((ok) => { if (!navigator.geolocation) return ok({}); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok({}), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }) })

export function HomNay({ d, reload }: { d: HomNayData; reload: () => void }) {
  const cc = d.cham_cong, [busy, setBusy] = useState(false)
  const cham = async (kieu: 'vao' | 'ra') => {
    setBusy(true)
    try { const p = await pos(), r = await sx.postPath<{ co: string[] }>('toi/cham-cong', { kieu, ...p }); const c = coTxt(r.co.join(',')); toast(kieu === 'vao' ? 'Đã vào ca' + (c ? ` (${c})` : '') : 'Đã tan ca' + (c ? ` (${c})` : '')); reload() }
    catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  const tt = async (v: Viec, trang_thai: string) => { try { await sx.postPath('toi/giao-viec', { id: v.id, trang_thai }); reload() } catch (e) { toast(explainError(e), 'err') } }
  return <div className="space-y-3">
    <section className="card p-4">
      <div className="flex items-baseline justify-between"><b className="text-[15px]">{viDate(d.ngay)}</b><span className="text-muted text-[13px]">{d.ca.ten} {d.ca.gio_vao}–{d.ca.gio_ra}</span></div>
      <div className="grid grid-cols-2 gap-2 mt-3 text-center">
        <div className="rounded-xl bg-black/5 dark:bg-white/5 p-2"><div className="text-[12px] text-muted">Vào ca</div><div className="text-[20px] font-bold">{cc?.vao ?? '--:--'}</div><div className="text-[11.5px] text-amber-600">{coTxt(cc?.co_vao)}</div></div>
        <div className="rounded-xl bg-black/5 dark:bg-white/5 p-2"><div className="text-[12px] text-muted">Tan ca</div><div className="text-[20px] font-bold">{cc?.ra ?? '--:--'}</div><div className="text-[11.5px] text-amber-600">{coTxt(cc?.co_ra)}</div></div>
      </div>
      {!cc?.vao ? <button type="button" disabled={busy} className="btn-primary w-full min-h-14 mt-3 text-[16px] flex items-center justify-center gap-2" onClick={() => void cham('vao')}><LogIn className="w-5 h-5" />{busy ? 'Đang lấy vị trí…' : 'Vào ca'}</button>
        : !cc.ra ? <button type="button" disabled={busy} className="btn-primary w-full min-h-14 mt-3 text-[16px] flex items-center justify-center gap-2 !bg-emerald-600" onClick={() => void cham('ra')}><LogOut className="w-5 h-5" />{busy ? 'Đang lấy vị trí…' : 'Tan ca'}</button>
        : <div className="mt-3 text-center text-[14px]">Hôm nay: <b>{num(cc.cong ?? 0, 1)} công</b></div>}
      <p className="text-[11.5px] text-muted mt-2 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />Giờ lấy theo máy chủ; vị trí so với {d.xuong?.ten ?? 'xưởng (chưa đặt)'}.</p>
    </section>
    <section className="card p-4">
      <b className="text-[15px]">Việc của tôi</b>
      {!d.viec.length && <p className="text-muted text-[13.5px] mt-2">Chưa có việc được giao hôm nay.</p>}
      <ul className="mt-2 space-y-2">{d.viec.map((v) => { const t = TT[v.trang_thai] ?? [v.trang_thai, 'pill-mute']; return <li key={v.id} className="rounded-xl border border-line p-3">
        <div className="flex items-start gap-2"><div className="flex-1 min-w-0"><div className="font-semibold text-[14px]">{v.tieu_de || [v.lenh_so, v.cong_doan].filter(Boolean).join(' · ')}</div><div className="text-[12.5px] text-muted">{v.ngay !== d.ngay ? `Từ ${viDate(v.ngay)} · ` : ''}{v.sl_giao ? `Giao ${num(v.sl_giao)}` : ''} {v.ghi_chu ?? ''}</div></div><Pill cls={t[1]}>{t[0]}</Pill></div>
        <div className="flex gap-2 mt-2">{v.trang_thai === 'giao' && <button type="button" className="btn-ghost btn-sm" onClick={() => void tt(v, 'dang-lam')}>Nhận việc</button>}{v.trang_thai !== 'xong' && <button type="button" className="btn-ghost btn-sm" onClick={() => void tt(v, 'xong')}>Xong</button>}</div>
      </li> })}</ul>
    </section>
  </div>
}
type LenhNv = { id: string; so: string; nganh_id?: string; sp_ma?: string; sp_ten?: string }
type DmNv = { items: LenhNv[]; cong_doan: { id: string; ten: string; nganh_id?: string }[]; may: { id: string; ma: string; ten: string; nganh_id?: string; cong_doan_id?: string }[] }
export function BaoSl({ d, reload }: { d: HomNayData; reload: () => void }) {
  // Gán đúng việc: lệnh (→ sản phẩm), công đoạn, máy, giờ làm → tính giá thành thật từng lệnh / sản phẩm / hạng mục.
  const viec = d.viec.filter((v) => v.lenh_id && v.trang_thai !== 'xong'), [dm, setDm] = useState<DmNv>({ items: [], cong_doan: [], may: [] })
  const [f, setF] = useState({ giao_viec_id: viec[0]?.id ?? '', lenh_id: '', cong_doan_id: '', may_id: '', sl_dat: '', sl_loi: '', kg_can: '', gio_lam: '' }), [busy, setBusy] = useState(false)
  useEffect(() => { sx.getPath<DmNv>('toi/lenh').then(setDm).catch(() => {}) }, [])
  const set = (k: string, v: string) => setF((o) => ({ ...o, [k]: v })), fq = useRef<HTMLInputElement>(null)
  const quet = async (fl?: File) => { if (!fl) return; try { const s = await docAnhQr(fl), t = s ? docTem(s) : null; if (fq.current) fq.current.value = ''; if (t?.loai !== 'lenh') return toast('Không phải tem lệnh', 'err'); const g = viec.find((v) => v.lenh_id === t.id); if (g) setF((o) => ({ ...o, giao_viec_id: g.id })); else if (dm.items.some((l) => l.id === t.id)) setF((o) => ({ ...o, giao_viec_id: '', lenh_id: t.id })); else toast('Lệnh không còn mở', 'err') } catch (e) { toast(explainError(e), 'err') } }
  const gv = viec.find((v) => v.id === f.giao_viec_id), lenhId = gv?.lenh_id || f.lenh_id, lenh = dm.items.find((l) => l.id === lenhId)
  const cds = dm.cong_doan.filter((c) => !lenh?.nganh_id || !c.nganh_id || c.nganh_id === lenh.nganh_id), mays = dm.may.filter((m) => (!lenh?.nganh_id || !m.nganh_id || m.nganh_id === lenh.nganh_id) && (!f.cong_doan_id || !m.cong_doan_id || m.cong_doan_id === f.cong_doan_id))
  const gui = async () => {
    if (!(+f.sl_dat > 0) && !(+f.kg_can > 0)) return toast('Nhập số lượng đạt hoặc số kg', 'err')
    if (!lenhId) return toast('Chọn lệnh sản xuất', 'err')
    setBusy(true)
    try { await sx.postPath('toi/san-luong', { giao_viec_id: f.giao_viec_id || undefined, lenh_id: f.giao_viec_id ? undefined : f.lenh_id || undefined, cong_doan_id: f.cong_doan_id || undefined, may_id: f.may_id || undefined, gio_lam: +f.gio_lam || undefined, sl_dat: +f.sl_dat || 0, sl_loi: +f.sl_loi || 0, kg_can: +f.kg_can || undefined }); toast('Đã báo sản lượng'); setF((o) => ({ ...o, sl_dat: '', sl_loi: '', kg_can: '', gio_lam: '' })); reload() }
    catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  return <div className="space-y-3"><section className="card p-4 space-y-3">
    <div className="flex items-center"><b className="text-[15px]">Báo sản lượng</b><button type="button" className="btn-ghost btn-sm ml-auto" onClick={() => fq.current?.click()}><QrCode />Quét tem lệnh</button><input ref={fq} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void quet(e.target.files?.[0])} /></div>
    {viec.length > 0 && <label className="block text-[13px]">Việc được giao<select className="input mt-1" value={f.giao_viec_id} onChange={(e) => set('giao_viec_id', e.target.value)}>{viec.map((v) => <option key={v.id} value={v.id}>{[v.lenh_so, v.cong_doan].filter(Boolean).join(' · ')}</option>)}<option value="">— việc khác (chọn lệnh) —</option></select></label>}
    {!f.giao_viec_id && <label className="block text-[13px]">Lệnh sản xuất<select className="input mt-1" value={f.lenh_id} onChange={(e) => set('lenh_id', e.target.value)}><option value="">— chọn lệnh —</option>{dm.items.map((l) => <option key={l.id} value={l.id}>{l.so}{l.sp_ma ? ` · ${l.sp_ma}` : ''}</option>)}</select></label>}
    {lenh && <p className="text-[12.5px] text-muted -mt-1">Sản phẩm: <b className="text-ink">{lenh.sp_ma ? `${lenh.sp_ma} – ${lenh.sp_ten}` : 'lệnh chưa gắn sản phẩm'}</b></p>}
    <div className="grid grid-cols-2 gap-2">
      <label className="block text-[13px]">Công đoạn<select className="input mt-1" value={f.cong_doan_id} onChange={(e) => set('cong_doan_id', e.target.value)}><option value="">{gv?.cong_doan ? `Theo việc: ${gv.cong_doan}` : '— chọn —'}</option>{cds.map((c) => <option key={c.id} value={c.id}>{c.ten}</option>)}</select></label>
      <label className="block text-[13px]">Máy<select className="input mt-1" value={f.may_id} onChange={(e) => set('may_id', e.target.value)}><option value="">— không dùng máy —</option>{mays.map((m) => <option key={m.id} value={m.id}>{m.ma} · {m.ten}</option>)}</select></label>
    </div>
    <div className="grid grid-cols-2 gap-2">{([['sl_dat', 'SL đạt'], ['sl_loi', 'SL lỗi'], ['kg_can', 'Kg cân'], ['gio_lam', 'Giờ làm']] as const).map(([k, l]) => <label key={k} className="block text-[13px]">{l}<input className="input mt-1 text-[18px]" inputMode="decimal" type="number" min="0" value={f[k]} onChange={(e) => set(k, e.target.value)} /></label>)}</div>
    <button type="button" disabled={busy} className="btn-primary w-full min-h-12 text-[15px] flex items-center justify-center gap-2" onClick={() => void gui()}>{busy ? 'Đang gửi…' : 'Gửi sản lượng'}</button>
  </section>
  <SuCo may={dm.may} lenhId={lenhId} />
  <section className="card p-4"><b className="text-[14px]">Đã báo hôm nay</b>{!d.san_luong.length ? <p className="text-muted text-[13px] mt-1">Chưa có.</p> : <ul className="mt-2 text-[13.5px] divide-y divide-line">{d.san_luong.map((s) => <li key={s.id} className="py-1.5 flex items-center gap-2"><span className="flex-1 min-w-0">{s.lenh_so}<span className="block text-[12.5px] text-muted">{num(s.sl_dat)} đạt{s.sl_loi ? ` · ${num(s.sl_loi)} lỗi` : ''}{s.kg_can ? ` · ${num(s.kg_can, 1)} kg` : ''}</span></span><ChupAnh bang="san-luong" banGhiId={s.id} nhan="Ảnh" /></li>)}</ul>}</section></div>
}
type L = { thang: string; kieu_luong: string; cong: number; tien_cong: number; co_ban: number; tien_sl: number; hoa_hong: number; doanh_so: number; phu_cap: number; thuong: number; phat: number; ung: number; bhxh: number; tong_thu_nhap: number; thuc_linh: number; sl_chua_gia: number }
export function Luong() {
  const now = new Date(), [th, setTh] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`), [l, setL] = useState<L | null>(null)
  useEffect(() => { setL(null); sx.getPath<L>(`toi/luong?thang=${th}`).then(setL).catch((e) => toast(explainError(e), 'err')) }, [th])
  const row = (t: string, v: number, sign = '') => (v ? <div className="flex justify-between py-1.5"><span>{t}</span><b>{sign}{num(v)}đ</b></div> : null)
  return <section className="card p-4">
    <div className="flex items-center justify-between gap-2"><b className="text-[15px]">Lương tạm tính</b><input className="input !w-auto" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></div>
    {!l ? <p className="text-muted mt-3">Đang tính…</p> : <>
      <div className="text-center my-4"><div className="text-[12.5px] text-muted">Thực lĩnh dự kiến</div><div className="text-[30px] font-extrabold text-primary">{num(l.thuc_linh)}đ</div><div className="text-[12.5px] text-muted">{num(l.cong, 1)} công</div></div>
      <div className="text-[14px] divide-y divide-line">{row('Tiền công', l.tien_cong)}{row('Lương cố định / cứng', l.co_ban)}{row('Tiền sản lượng', l.tien_sl)}{row(`Hoa hồng (doanh số ${num(l.doanh_so)}đ)`, l.hoa_hong)}{row('Phụ cấp', l.phu_cap)}{row('Thưởng', l.thuong)}{row('Phạt', l.phat, '−')}{row('Đã ứng', l.ung, '−')}{row('BHXH', l.bhxh, '−')}</div>
      {l.sl_chua_gia > 0 && <p className="text-[12px] text-amber-600 mt-2">Có {num(l.sl_chua_gia)} sản lượng chưa có đơn giá — quản lý sẽ cập nhật.</p>}
      <p className="text-[11.5px] text-muted mt-3">Tạm tính theo dữ liệu đến hiện tại; số chính thức sau khi chốt lương cuối tháng.</p>
    </>}
  </section>
}
type U = { id: string; ngay: string; so_tien: number; ly_do?: string; trang_thai: string; ghi_chu_duyet?: string }
const TU: Record<string, [string, string]> = { cho: ['Chờ duyệt', 'pill-warn'], duyet: ['Đã duyệt', 'pill-info'], 'da-chi': ['Đã nhận tiền', 'pill-ok'], 'tu-choi': ['Từ chối', 'pill-bad'], huy: ['Huỷ', 'pill-mute'] }
export function Ung() {
  const [items, setItems] = useState<U[] | null>(null), [tien, setTien] = useState(''), [lyDo, setLyDo] = useState(''), [busy, setBusy] = useState(false)
  const load = () => sx.getPath<{ items: U[] }>('toi/ung').then((r) => setItems(r.items)).catch((e) => toast(explainError(e), 'err'))
  useEffect(() => { void load() }, [])
  const gui = async () => { setBusy(true); try { await sx.postPath('toi/ung', { so_tien: +tien, ly_do: lyDo }); toast('Đã gửi yêu cầu ứng'); setTien(''); setLyDo(''); void load() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  return <div className="space-y-3"><section className="card p-4 space-y-3">
    <b className="text-[15px]">Xin ứng tiền</b>
    <label className="block text-[13px]">Số tiền (đ)<input className="input mt-1 text-[18px]" inputMode="numeric" type="number" min="0" step="50000" value={tien} onChange={(e) => setTien(e.target.value)} /></label>
    <label className="block text-[13px]">Lý do<input className="input mt-1" value={lyDo} maxLength={200} onChange={(e) => setLyDo(e.target.value)} /></label>
    <button type="button" disabled={busy || !(+tien > 0)} className="btn-primary w-full min-h-12 text-[15px] flex items-center justify-center gap-2" onClick={() => void gui()}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
    <p className="text-[11.5px] text-muted">Quản lý duyệt rồi chi; số đã ứng trừ vào lương tháng này.</p>
  </section>
  <section className="card p-4"><b className="text-[14px]">Lịch sử</b>{!items ? <p className="text-muted mt-1">Đang tải…</p> : !items.length ? <p className="text-muted text-[13px] mt-1">Chưa có yêu cầu.</p> : <ul className="mt-2 divide-y divide-line text-[13.5px]">{items.map((u) => { const t = TU[u.trang_thai] ?? [u.trang_thai, 'pill-mute']; return <li key={u.id} className="py-2 flex items-center gap-2"><div className="flex-1 min-w-0"><b>{num(u.so_tien)}đ</b> <span className="text-muted">· {viDate(u.ngay)}</span><div className="text-[12px] text-muted truncate">{u.ly_do}{u.ghi_chu_duyet ? ` — ${u.ghi_chu_duyet}` : ''}</div></div><Pill cls={t[1]}>{t[0]}</Pill></li> })}</ul>}</section></div>
}
