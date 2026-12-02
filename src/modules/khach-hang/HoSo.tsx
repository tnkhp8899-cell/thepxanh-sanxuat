// Hồ sơ theo khách: file của khách (HĐ nguyên tắc, GPKD, hồ sơ năng lực…) + file gắn ở từng đơn / báo giá của khách. Dùng chung sx_tep (không bảng mới).
// API: GET/POST /sx/tep?bang=khach&id=, GET /sx/tep-khach?id= (gộp file đơn + báo giá).
import { useEffect, useState } from 'react'
import { FileText, Image as ImageIcon } from 'lucide-react'
import { Field, Toolbar } from '../../ui/ops'
import { viDate } from '../../core/format'
import { fetchBlob } from '../../core/api'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { Live, useOpts, type Row } from '../_shared/crud'
import { TepDinhKem } from '../_shared/tep'

export default function HoSoKhach() {
  const kh = useOpts('khach', (r) => `${r.ma} – ${r.ten}`), [id, setId] = useState(''), [ds, setDs] = useState<Row[] | null>(null)
  useEffect(() => { if (!id) return setDs(null); sx.getPath<{ items: Row[] }>('tep-khach?id=' + encodeURIComponent(id)).then((r) => setDs(r.items.filter((t) => t.bang !== 'khach')), () => setDs([])) }, [id])
  const mo = async (t: Row) => { try { window.open(URL.createObjectURL(await fetchBlob('/media/' + encodeURIComponent(t.media_id))), '_blank', 'noopener') } catch (e) { toast(explainError(e), 'err') } }
  return <><Live text="Chọn khách: file của khách + file đính kèm ở các đơn / báo giá của khách (thêm ở Đơn hàng › mở đơn)." />
    <Toolbar><Field label="Khách hàng"><select className="input !w-[320px]" value={id} onChange={(e) => setId(e.target.value)}><option value="">— Chọn khách —</option>{kh.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field></Toolbar>
    {id && <div className="card p-3">
      <TepDinhKem bang="khach" id={id} label="File của khách" />
      <div className="mt-3 border-t border-line pt-2"><b className="text-[13px]">File ở đơn / báo giá</b> <span className="text-[12px] text-muted">{ds?.length ?? 0} file</span>
        {!!ds?.length && <ul className="mt-1 divide-y divide-line">{ds.map((t) => <li key={t.id} className="flex items-center gap-2 py-1 text-[12.5px]">
          {t.mime === 'application/pdf' ? <FileText className="w-4 h-4 text-muted shrink-0" /> : <ImageIcon className="w-4 h-4 text-muted shrink-0" />}
          <button type="button" className="link truncate text-left" onClick={() => void mo(t)}>{t.ten}</button>
          <span className="text-muted shrink-0 ml-auto">{t.don_tt === 'bao-gia' ? 'Báo giá' : 'Đơn'} {t.don_so} · {viDate(new Date(t.at + 7 * 3600e3).toISOString().slice(0, 10))}</span></li>)}</ul>}
      </div></div>}
  </>
}
