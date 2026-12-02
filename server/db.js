// Tiện ích truy vấn dùng chung cho các file API (prepared statement, danh sách trắng cột).
export const rid = () => 'sx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function clean(def, body, partial) {
  const out = {}
  for (const [k, ty] of Object.entries(def.cols)) {
    if (!(k in body)) continue
    let v = body[k]
    if (v === null || v === '') { out[k] = null; continue }
    if (ty === 'n' || ty === 'i') { v = Number(v); if (!Number.isFinite(v)) return { err: `Trường ${k} phải là số` }; if (ty === 'i') v = Math.round(v) }
    else if (ty === 'd') { v = String(v); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { err: `Trường ${k} phải là ngày YYYY-MM-DD` } }
    else if (ty === 'j') { v = typeof v === 'string' ? v : JSON.stringify(v); try { JSON.parse(v) } catch { return { err: `Trường ${k} phải là JSON` } } if (v.length > 2000) return { err: `Trường ${k} quá dài` } }
    else if (ty === 'm') { v = String(v); if (!/^\d{4}-\d{2}$/.test(v)) return { err: `Trường ${k} phải là tháng YYYY-MM` } }
    else v = String(v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 500)
    if (def.enums?.[k] && !def.enums[k].includes(v)) return { err: `Giá trị ${k} không hợp lệ` }
    out[k] = v
  }
  if (!partial) for (const k of def.req) if (out[k] == null) return { err: `Thiếu trường ${k}` }
  return { out }
}
export const one = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).first()
export const all = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results
export const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n)
