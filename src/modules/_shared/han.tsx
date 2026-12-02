// Pill hạn dùng chung (hồ sơ pháp lý, kiểm định máy, nối đất, HĐLĐ, khám SK, BHLĐ).
import { viDate } from '../../core/format'
import { Pill } from './bits'

/** Pill hạn: đỏ quá hạn, vàng trong số ngày nhắc, xanh còn hạn. */
export function HanPill({ han, nhac = 30 }: { han?: string | null; nhac?: number | null }) {
  if (!han) return <span className="text-muted">—</span>
  const con = Math.round((Date.parse(han) - Date.parse(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10))) / 864e5)
  return <Pill cls={con < 0 ? 'pill-bad' : con <= (nhac ?? 30) ? 'pill-warn' : 'pill-ok'}>{viDate(han)}{con < 0 ? ` · quá ${-con} ngày` : con <= (nhac ?? 30) ? ` · còn ${con} ngày` : ''}</Pill>
}
