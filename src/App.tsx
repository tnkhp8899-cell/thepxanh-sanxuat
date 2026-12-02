import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { currentUser, useDB } from './core/store'
import Login from './pages/Login'
import UpdateManager from './pwa/UpdateManager'
import { ErrorBoundary, ToastHost } from './ui/kit'

const AppNhanVien = lazy(() => import('./modules/app-nv'))
const OwnerApp = lazy(() => import('./apps/owner/OwnerApp'))
const Register = lazy(() => import('./pages/Register'))
const PrintPage = lazy(() => import('./modules/in-phieu'))
/** Bản in chứng từ sản xuất (phiếu xuất kho kiêm biên bản giao hàng, phiếu nhập kho, phiếu trả hàng gia công). */
function PrintGate({ children }: { children: React.ReactNode }) { return currentUser() ? <>{children}</> : <Navigate to="/login" replace /> }

function Home() {
  const u = currentUser()
  return <Navigate to={!u ? '/login' : u.role !== 'driver' ? '/owner' : '/nv'} replace />
}
/** 'staff' = chủ/quản trị, quản lý, kế toán–thủ kho, quản đốc (dùng trang quản trị); 'driver' = công nhân (màn hình công nhân). */
function Guard({ role, children }: { role: 'staff' | 'driver'; children: React.ReactNode }) {
  useDB((d) => d) // phiên bị xoá → chuyển về /login ngay
  const u = currentUser()
  if (!u) return <Navigate to="/login" replace />
  const r = u.role === 'driver' ? 'driver' : 'staff'
  if (r !== role) return <Navigate to={r === 'staff' ? '/owner' : '/nv'} replace />
  return <>{children}</>
}
const Loading = () => <div className="h-full flex items-center justify-center text-muted text-sm" role="status">Đang tải…</div>

function Shell() {
  const path = useLocation().pathname
  return (
    <>
      <UpdateManager />
      <ErrorBoundary resetKey={path}>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
      <ToastHost />
    </>
  )
}

const basename = (import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '/'

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <Home /> },
      { path: 'login', element: <Login /> },
      { path: 'dang-ky', element: <Register /> },
      { path: 'nv/*', element: <Guard role="driver"><AppNhanVien /></Guard> },
      { path: 'driver/*', element: <Navigate to="/nv" replace /> },
      { path: 'owner/*', element: <Guard role="staff"><OwnerApp /></Guard> },
      { path: 'in/:kind/:id', element: <PrintGate><PrintPage /></PrintGate> },
      { path: '*', element: <Home /> },
    ],
  },
], { basename })

export default function App() {
  return <RouterProvider router={router} />
}
