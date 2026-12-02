/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />
declare const __BUILD_TIME__: string
declare module '*?worker&url' { const u: string; export default u }

interface ImportMetaEnv {
  readonly VITE_API?: string
  readonly VITE_DEMO?: string
  readonly VITE_BASE?: string
}
interface ImportMeta { readonly env: ImportMetaEnv }

declare const __DEMO__: boolean

declare const __PROJECT__: { slug: string; tenCongTy: string; tenApp: string; tenNgan: string; tenHoa: string; khauHieu: string; site: string; maLuuTru: string; muoiMatKhau: string; tenIdb: string; uaApp: string; nganhBat: string[]; khuSanXuat: { ten: string; nganh: string }; boPhan: { id: string; ten: string }[] }
