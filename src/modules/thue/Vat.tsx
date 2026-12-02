// VAT tạm tính kỳ (tháng / quý) = thuế đầu ra − thuế đầu vào theo thuế suất, cộng ước VAT của phiếu xuất chưa có hoá đơn. Chỉ để tham khảo, KHÔNG phải tờ khai.
import { useState } from 'react'
import { DataTable, Toolbar } from '../../ui/ops'
import { num, todayISO } from '../../core/format'
import { Loader, useSx, type Row } from '../_shared/crud'
import { Note } from '../../ui/Note'

const kyNay = (quy: boolean) => { const d = todayISO(); return quy ? `${d.slice(0, 4)}-Q${Math.ceil(+d.slice(5, 7) / 3)}` : d.slice(0, 7) }
export default function Vat() {
  const [quy, setQuy] = useState(false), [ky, setKy] = useState(kyNay(false)), { data, loading, err, reload } = useSx<Row>(`vat?ky=${ky}`)
  const v = data as unknown as Row | null, nam = +ky.slice(0, 4)
  const cols = [{ h: 'Thuế suất', r: (r: Row) => r.thue_suat }, { h: 'Số HĐ', num: true, r: (r: Row) => r.so_hd }, { h: 'Tiền hàng', num: true, r: (r: Row) => num(r.tien_hang) }, { h: 'Tiền thuế', num: true, r: (r: Row) => num(r.tien_thue) }]
  return <>
    <Toolbar>
      <div className="flex gap-1" role="group" aria-label="Kỳ"><button type="button" className={`btn-sm ${!quy ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setQuy(false); setKy(kyNay(false)) }}>Tháng</button><button type="button" className={`btn-sm ${quy ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setQuy(true); setKy(kyNay(true)) }}>Quý</button></div>
      {quy ? <select className="input w-auto" aria-label="Quý" value={ky} onChange={(e) => setKy(e.target.value)}>{[nam - 1, nam].flatMap((y) => [1, 2, 3, 4].map((q) => `${y}-Q${q}`)).map((k) => <option key={k}>{k}</option>)}</select>
        : <input type="month" className="input w-auto" aria-label="Tháng" value={ky} onChange={(e) => e.target.value && setKy(e.target.value)} />}
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}>{v && <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-2">
        {([['Thuế đầu ra', v.vat_ra], ['Thuế đầu vào', v.vat_vao], [v.chenh >= 0 ? 'Phải nộp (theo HĐ)' : 'Còn được khấu trừ', Math.abs(v.chenh)], ['Ước nếu xuất đủ HĐ', v.phai_nop_uoc]] as [string, number][]).map(([l, n], i) =>
          <div key={l} className={`card px-3 py-2 border-l-[3px] ${i === 2 ? (v.chenh >= 0 ? 'border-l-[var(--warn)]' : 'border-l-[var(--ok)]') : 'border-l-transparent'}`}><div className="text-[12px] text-muted">{l}</div><b className="text-[16px] num">{num(n)}</b></div>)}
      </div>
      {v.chua_hd?.so_phieu > 0 && <Note>{v.chua_hd.so_phieu} phiếu xuất trong kỳ chưa gắn hoá đơn bán ra · tiền hàng {num(v.chua_hd.tien_hang)} · VAT ước {num(v.chua_hd.thue_uoc)} (thuế suất {v.chua_hd.thue_suat} trong Tham số › Hoá đơn).</Note>}
      <div className="grid lg:grid-cols-2 gap-3">
        <section><b className="text-[13px]">Bán ra</b><DataTable rows={v.ra ?? []} cols={cols} empty="Không có hoá đơn bán ra" /></section>
        <section><b className="text-[13px]">Mua vào</b><DataTable rows={v.vao ?? []} cols={cols} empty="Không có hoá đơn mua vào" /></section>
      </div>
      <div className="text-[12px] text-muted mt-2">Tạm tính từ hoá đơn đã nhập (bỏ HĐ đã huỷ). Không phải tờ khai thuế – số nộp chính thức do kế toán lập.</div>
    </>}</Loader>
  </>
}
