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
