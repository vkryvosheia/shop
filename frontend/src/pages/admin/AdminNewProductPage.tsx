import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { createProduct, type ProductData } from '../../api/admin'
import { AdminPageHeader } from '../../components/AdminPageHeader'
import { Breadcrumb } from '../../components/Breadcrumb'
import { ProductForm } from '../../components/ProductForm'
import { useAdminContext } from '../../hooks/useAdminContext'
import type { EditProductState } from './AdminEditProductPage'

export function AdminNewProductPage() {
  const { reloadSummary } = useAdminContext()
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'New product · Admin · Shop'
  }, [])

  const handleSave = async (data: ProductData) => {
    const product = await createProduct(data)
    reloadSummary()
    await navigate(`/admin/products/${product.id}`, {
      // Back leads to the list, not to a form for the same product again.
      replace: true,
      state: { isSaved: true } satisfies EditProductState,
    })
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Breadcrumb
          root={{ to: '/admin/products', name: 'Products' }}
          current="New product"
        />
        <AdminPageHeader heading="New product" />
      </div>
      <ProductForm onSave={handleSave} />
    </div>
  )
}
