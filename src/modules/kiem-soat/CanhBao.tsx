// Cảnh báo nhập liệu (từ 113 cảnh báo của file Excel đặc tả): mỗi loại 1 thẻ đỏ/vàng, số dòng, cách xử lý, ví dụ, nút mở trang sửa.
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { viDate } from '../../core/format'
import { Live, Loader, useSx, type Row } from '../_shared/crud'

export default function CanhBao() {
  const { data, loading, err, reload } = useSx<Row>('canh-bao'), nav = useNavigate(), items = (data?.items ?? []) as Row[]
  return <><Live text="Chạy lại mỗi lần mở trang. Lỗi chặn được (sai mã, khách/NCC chưa có, số tiền âm…) app đã chặn ngay khi nhập; ở đây là các mục cho lưu nhưng cần xem lại." />
    <Loader loading={loading} err={err} reload={reload}>
      {!items.length ? <div className="card p-6 text-center text-muted">Không có cảnh báo nào. Dữ liệu sạch.</div> : <div className="grid lg:grid-cols-2 gap-3">{items.map((c) => (
        <section key={c.k} className={`card p-4 border-l-4 ${c.mau === 'do' ? 'border-l-bad' : 'border-l-warn'}`}>
          <div className="flex items-start justify-between gap-2"><div><b className="text-[14.5px]">{c.tieu_de}</b><p className="text-[12.5px] text-muted mt-0.5">{c.xu_ly}</p></div>
            <span className={`pill ${c.mau === 'do' ? 'pill-bad' : 'pill-warn'} shrink-0`}>{c.so} dòng</span></div>
          <ul className="mt-2 text-[13px] divide-y divide-line">{(c.vd as Row[]).slice(0, 6).map((v, i) => <li key={v.id ?? i} className="py-1 flex gap-2"><b className="min-w-0 truncate">{v.ma}</b>{v.ngay && <span className="text-muted">{viDate(v.ngay)}</span>}<span className="text-muted truncate">{v.mo_ta}</span></li>)}</ul>
          {c.so > 6 && <p className="text-[12px] text-muted mt-1">… và {c.so - 6} dòng nữa</p>}
          <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => nav(c.vd?.[0]?.to || c.to)}>Mở trang để sửa<ArrowRight className="w-4 h-4" /></button>
        </section>))}</div>}
    </Loader></>
}
