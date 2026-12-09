// Dùng chung cho các trang nối theo file Excel nghiệp vụ v2: ô trống hiện «—» (không hiện 0), tiền làm tròn nghìn + «đ», dải tiêu đề nhóm màu.
import { useState, type ReactNode } from 'react'
import { Plus, RotateCw } from 'lucide-react'
import { vnd, num } from '../../core/format'
import { DataTable, Toolbar, type Col } from '../../ui/ops'
import { FormSheet, Loader, useSx, type FieldSpec, type Row } from './crud'
import { sx } from '../../core/sx-api'
import { Note } from '../../ui/Note'

export const tien = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? '—' : vnd(Number(v)))
export const so = (v: unknown, d = 1) => (v == null || v === '' || !Number.isFinite(Number(v)) ? '—' : num(Number(v), d))
export const kgs = (v: unknown) => (v == null || v === '' ? '—' : num(Number(v), 1) + ' kg')
export const tyLe = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? '—' : num(Number(v) * 100, 1) + '%')
/** Dải tiêu đề nhóm: chữ trắng đậm trên nền màu đậm (tương phản ≥ 4,5:1). */
export const Dai = ({ mau = '#1D4ED8', children, phai }: { mau?: string; children: ReactNode; phai?: ReactNode }) => (
  <div className="dai-nhom" style={{ background: mau }}><span>{children}</span>{phai && <span className="ml-auto font-normal text-[12px] opacity-95">{phai}</span>}</div>
)
/** Báo phần còn dở (khung tối thiểu) — ghi rõ cho người xem. */
export const Do = ({ children }: { children: ReactNode }) => <div className="khung-do" role="note"><b>Bản khung – chưa hoàn chỉnh.</b> {children}</div>
/** Danh sách chỉ đọc + nút Thêm (POST) — cho bảng ghi qua quy trình riêng (hao hụt…). */
export function ThemTab({ path, table, title, cols, fields, defaults = {}, note, addLabel = 'Thêm', toolbar }: { path?: string; table: string; title: string; cols: Col<Row>[]; fields: FieldSpec[]; defaults?: Record<string, unknown>; note?: ReactNode; addLabel?: string; toolbar?: ReactNode }) {
  const { items, loading, err, reload } = useSx<Row>(path ?? table), [mo, setMo] = useState(false)
  return <>
    {note && <Note>{note}</Note>}
    <Toolbar>
      <button type="button" className="btn-primary btn-md" onClick={() => setMo(true)}><Plus className="w-4 h-4" />{addLabel}</button>
      <button type="button" className="btn-ghost btn-md" onClick={reload}><RotateCw className="w-4 h-4" />Tải lại</button>
      {toolbar}<span className="text-[12.5px] text-muted ml-auto">{items.length} dòng</span>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} cols={cols} empty={`Chưa có ${title.toLowerCase()} – bấm “${addLabel}”.`} /></Loader>
    <FormSheet open={mo} title={`${addLabel}: ${title}`} fields={fields} init={defaults} onClose={() => setMo(false)} onSubmit={(b) => sx.create(table, b)} />
  </>
}
