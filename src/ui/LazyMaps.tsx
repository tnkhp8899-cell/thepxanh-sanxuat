import { lazy, Suspense, type ComponentProps } from 'react'
import { ErrorBoundary } from './kit'

// Map engine is large: load it only when a map is actually on screen.
const MapViewImpl = lazy(() => import('./MapView'))
const RouteMapImpl = lazy(() => import('./RouteMap'))
const ReplayMapImpl = lazy(() => import('./ReplayMap'))

const Placeholder = () => <div className="w-full h-full bg-[#eef1f5] animate-pulse" aria-label="Đang tải bản đồ" />

export function MapView(props: ComponentProps<typeof MapViewImpl>) {
  return <ErrorBoundary compact title="Chưa tải được bản đồ (lần đầu cần có mạng)"><Suspense fallback={<Placeholder />}><MapViewImpl {...props} /></Suspense></ErrorBoundary>
}
export function RouteMap(props: ComponentProps<typeof RouteMapImpl>) {
  return <ErrorBoundary compact title="Chưa tải được bản đồ (lần đầu cần có mạng)"><Suspense fallback={<Placeholder />}><RouteMapImpl {...props} /></Suspense></ErrorBoundary>
}
export function ReplayMap(props: ComponentProps<typeof ReplayMapImpl>) {
  return <ErrorBoundary compact title="Chưa tải được bản đồ (lần đầu cần có mạng)"><Suspense fallback={<Placeholder />}><ReplayMapImpl {...props} /></Suspense></ErrorBoundary>
}
