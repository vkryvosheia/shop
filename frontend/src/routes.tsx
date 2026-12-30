import { Navigate, type RouteObject } from 'react-router'
import { AdminLayout } from './components/AdminLayout'
import { StoreLayout } from './components/StoreLayout'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProductListPage } from './pages/ProductListPage'
import { ProductPage } from './pages/ProductPage'
import { SearchPage } from './pages/SearchPage'
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage'
import { AdminEditProductPage } from './pages/admin/AdminEditProductPage'
import { AdminNewProductPage } from './pages/admin/AdminNewProductPage'
import { AdminProductsPage } from './pages/admin/AdminProductsPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <StoreLayout />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'products',
        element: <ProductListPage />,
      },
      {
        path: 'products/:slug',
        element: <ProductPage />,
      },
      {
        path: 'categories/:slug',
        element: <ProductListPage />,
      },
      {
        path: 'search',
        element: <SearchPage />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/admin/products" replace />,
      },
      {
        path: 'products',
        element: <AdminProductsPage />,
      },
      {
        path: 'products/new',
        element: <AdminNewProductPage />,
      },
      {
        path: 'products/:id',
        element: <AdminEditProductPage />,
      },
      {
        path: 'categories',
        element: <AdminCategoriesPage />,
      },
    ],
  },
]
