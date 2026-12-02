// Thương hiệu: lấy từ project.config.json (một chỗ duy nhất cho mỗi dự án).
import { PROJECT } from './project'
export const BRAND = {
  name: PROJECT.tenApp,
  upper: PROJECT.tenHoa,
  logo: 'brand-mark.png',
  tagline: PROJECT.khauHieu,
  site: PROJECT.site,
  version: '0.1.0',
} as const
