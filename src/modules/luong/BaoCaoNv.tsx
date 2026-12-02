// Lương › Báo cáo tháng NV: máy chủ tự gửi 07:00 ngày 1 (tháng trước) vào trang của từng nhân viên; ở đây gửi tay + xem lịch sử gửi + tải PDF.
import { useState } from 'react'
import { FileDown, Send } from 'lucide-react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { sx } from '../../core/sx-api'
import { toast, explainError } from '../../ui/kit'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { congTyPdf } from '../../core/pdf'
import { xuatPdfBaoCaoNv } from '../_shared/bao-cao-nv'
import { Live, Loader, refreshAll, useOpts, useSx, type Row } from '../_shared/crud'

const gio = (t: number) => new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const thangTruoc = () => { const d = new Date(); d.setDate(0); return d.toISOString().slice(0, 7) }
export default function BaoCaoNv() {
  const { s, user } = useOwnerCtx(), nvs = useOpts('nhan-vien'), [th, setTh] = useState(thangTruoc()), [nv, setNv] = useState(''), [loc, setLoc] = useState(''), [busy, setBusy] = useState(false)
  const { items, loading, err, reload } = useSx<Row>(`bao-cao-nv${loc ? '?thang=' + loc : ''}`)
  const gui = async () => {
    if (!confirm(nv ? `Gửi báo cáo tháng ${th} cho ${nvs.find((x) => x.v === nv)?.l}?` : `Gửi báo cáo tháng ${th} cho MỌI nhân viên đang làm?`)) return
    setBusy(true); try { const r = await sx.postPath<{ so_nv: number }>('bao-cao-nv', { thang: th, nhan_vien_ids: nv ? [nv] : undefined }); toast(`Đã gửi ${r.so_nv} báo cáo`); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  const pdf = async (b: Row) => { try { const r = await sx.getPath<{ item: any }>('bao-cao-nv/' + b.id); await xuatPdfBaoCaoNv({ thang: r.item.thang, du_lieu: r.item.du_lieu }, congTyPdf(s.tenant), user.name) } catch (e) { toast(explainError(e), 'err') } }
  return <><Live text="Tự động: 07:00 ngày 1 hằng tháng, mỗi nhân viên nhận báo cáo công, sản lượng, lương tháng trước trong app. Gửi tay khi cần gửi lại (vd sau khi chốt lương)." />
    <Toolbar>
      <Field label="Tháng gửi"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field>
      <Field label="Nhân viên"><select className="input" value={nv} onChange={(e) => setNv(e.target.value)}><option value="">Mọi nhân viên đang làm</option>{nvs.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
      <button type="button" disabled={busy} className="btn-primary btn-md" onClick={() => void gui()}><Send className="w-4 h-4" />{busy ? 'Đang gửi…' : 'Gửi báo cáo'}</button>
    </Toolbar>
    <Toolbar><Field label="Lịch sử tháng"><input className="input" type="month" value={loc} onChange={(e) => setLoc(e.target.value)} /></Field>{loc && <button type="button" className="btn-ghost btn-sm" onClick={() => setLoc('')}>Mọi tháng</button>}</Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Chưa gửi báo cáo nào." cols={[
      { h: 'Tháng', r: (r) => <b>{r.thang}</b> }, { h: 'Nhân viên', r: (r) => `${r.ma} – ${r.ten}` }, { h: 'Cách gửi', r: (r) => (r.kieu === 'tu-dong' ? 'Tự động 07:00' : 'Gửi tay') },
      { h: 'Người gửi', r: (r) => r.nguoi_gui ?? (r.kieu === 'tu-dong' ? 'Hệ thống' : '') }, { h: 'Lúc gửi', r: (r) => gio(r.gui_luc) }, { h: 'NV đã xem', r: (r) => (r.da_xem_luc ? gio(r.da_xem_luc) : 'Chưa') },
      { h: '', r: (r) => <button type="button" className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); void pdf(r) }}><FileDown className="w-4 h-4" />PDF</button> },
    ]} /></Loader></>
}
