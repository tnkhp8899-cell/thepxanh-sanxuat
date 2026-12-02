// Cảnh báo nhập liệu (từ 113 cảnh báo của file Excel đặc tả): mỗi loại 1 thẻ đỏ/vàng, số dòng, cách xử lý, ví dụ, nút mở trang sửa.
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { viDate } from '../../core/format'
import { Live, Loader, useSx, type Row } from '../_shared/crud'

export default function CanhBao() {
  const { data, loading, err, reload } = useSx<Row>('canh-bao'), nav = useNavigate(), items = (data?.items ?? []) as Row[]
  return <><Live text="Lỗi chặn được (sai mã, chưa có danh mục, tiền âm…) đã chặn khi nhập; ở đây là mục cho lưu nhưng cần xem lại." />
    <Loader loading={loading} err={err} reload={reload}>
      {!items.length ? <div className="card p-6 text-center text-muted">Không có cảnh báo nào. Dữ liệu sạch.</div> : <div className="grid lg:grid-cols-2 gap-2">{items.map((c) => (
        <section key={c.k} className={`card px-3 py-2.5 border-l-[3px] ${c.mau === 'do' ? 'border-l-bad' : 'border-l-warn'}`}>
          <div className="flex items-start justify-between gap-2"><div><b className="text-[13.5px]">{c.tieu_de}</b><p className="text-[12px] text-muted truncate" title={c.xu_ly}>{c.xu_ly}</p></div>
            <span className={`pill ${c.mau === 'do' ? 'pill-bad' : 'pill-warn'} shrink-0`}>{c.so} dòng</span></div>
          <ul className="mt-1 text-[12.5px] divide-y divide-line">{(c.vd as Row[]).slice(0, 3).map((v, i) => <li key={v.id ?? i} className="py-0.5 flex gap-2"><b className="min-w-0 truncate">{v.ma}</b>{v.ngay && <span className="text-muted">{viDate(v.ngay)}</span>}<span className="text-muted truncate">{v.mo_ta}</span></li>)}</ul>
          <div className="flex items-center gap-2 mt-1.5"><button type="button" className="btn-ghost btn-sm" onClick={() => nav(c.vd?.[0]?.to || c.to)}>Mở để sửa<ArrowRight className="w-4 h-4" /></button>{c.so > 3 && <span className="text-[11.5px] text-muted">+{c.so - 3} dòng nữa</span>}</div>
        </section>))}</div>}
    </Loader></>
}
