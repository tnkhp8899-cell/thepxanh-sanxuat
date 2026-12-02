import { BRAND } from '../config'
/** Logo thương hiệu. */
export function LogoMark({ size = 36, plate = false }: { size?: number; plate?: boolean }) {
  const img = <img src={import.meta.env.BASE_URL + BRAND.logo + '?v=5'} width={size} height={size} alt={BRAND.name} className="block object-contain" style={{ width: size, height: size }} />
  return plate ? <span className="inline-grid place-items-center rounded-full bg-white shrink-0 shadow-sm" style={{ width: size + 8, height: size + 8 }}>{img}</span> : img
}
export function Wordmark({ dark = false }: { dark?: boolean }) {
  return <div className="leading-tight"><div className={`font-extrabold tracking-wide ${dark ? 'text-white' : 'text-navy'}`}>{BRAND.upper}</div><div className={`text-xs ${dark ? 'text-white/80' : 'text-muted'}`}>{BRAND.tagline}</div><div className={`text-[10.5px] ${dark ? 'text-white/60' : 'text-muted/80'}`}>{BRAND.site}</div></div>
}
