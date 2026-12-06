import { lazy, Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import { Navigate, Route, Routes } from 'react-router-dom'
import MenuPage from './pages/MenuPage'
import LoginPage from './pages/LoginPage'
import { CartProvider } from './context/CartContext'

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const OrdersBoard = lazy(() => import('./pages/admin/OrdersBoard'))
const SupportPage = lazy(() => import('./pages/admin/SupportPage'))
const ProductsPage = lazy(() => import('./pages/admin/ProductsPage'))
const CategoriesPage = lazy(() => import('./pages/admin/CategoriesPage'))
const AddonsPage = lazy(() => import('./pages/admin/AddonsPage'))
const DeliveryPage = lazy(() => import('./pages/admin/DeliveryPage'))
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage'))

function AdminFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-500">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  )
}

export default function App() {
  return (
    <CartProvider>
      <Suspense fallback={<AdminFallback />}>
        <Routes>
          <Route path="/" element={<MenuPage />} />
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<OrdersBoard />} />
            <Route path="produtos" element={<ProductsPage />} />
            <Route path="atendimentos" element={<SupportPage />} />
            <Route path="categorias" element={<CategoriesPage />} />
            <Route path="adicionais" element={<AddonsPage />} />
            <Route path="entregas" element={<DeliveryPage />} />
            <Route path="configuracoes" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </CartProvider>
  )
}
