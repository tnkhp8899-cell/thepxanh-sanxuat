/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />
declare const __BUILD_TIME__: string
declare module '*?worker&url' { const u: string; export default u }
