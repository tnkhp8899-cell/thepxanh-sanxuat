// Thông tin dự án (từ project.config.json, nạp lúc build qua vite define). Mã lõi KHÔNG ghi cứng tên/khoá dự án.
export const PROJECT = __PROJECT__
/** Khoá localStorage riêng dự án: <maLuuTru>-<tên>. */
export const sk = (k: string) => `${PROJECT.maLuuTru}-${k}`
