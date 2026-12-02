// Đọc project.config.json (cấu hình riêng dự án) cho các script Node. Không chứa bí mật.
import fs from 'node:fs'
import path from 'node:path'
export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
export const DU_AN = JSON.parse(fs.readFileSync(path.join(ROOT, 'project.config.json'), 'utf8'))
export const prefix = () => DU_AN.basePath.replace(/\/$/, '')
