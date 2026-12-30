import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import {
  getAdminProduct,
  updateProduct,
  type ProductData,
} from '../../api/admin'
import { ApiError } from '../../api/client'
import { AdminPageHeader } from '../../components/AdminPageHeader'
import { Alert } from '../../components/Alert'
import { Breadcrumb } from '../../components/Breadcrumb'
import { ButtonLink } from '../../components/ButtonLink'
import { DeleteProductDialog } from '../../components/DeleteProductDialog'
import { EmptyCard } from '../../components/EmptyCard'
import { Icon } from '../../components/Icon'
import { NoMatchesIcon } from '../../components/NoMatchesIcon'
import { ProductForm } from '../../components/ProductForm'
import { ProductPhotos } from '../../components/ProductPhotos'
import { useAdminContext } from '../../hooks/useAdminContext'
import { useLoad } from '../../hooks/useLoad'

/** The location state after creating a product, to say that it's saved. */
export type EditProductState = { isSaved?: boolean } | null

export function AdminEditProductPage() {
  const { id = '' } = useParams()
  // Another product gets a fresh page, without the messages of this one.
  return <EditProduct key={id} id={id} />
}

function EditProduct({ id }: { id: string }) {
  const { reloadSummary } = useAdminContext()
  const navigate = useNavigate()
  const location = useLocation()
  const product = useLoad(id, (signal) => getAdminProduct(id, signal))
  const [isSaved, setIsSaved] = useState(
    (location.state as EditProductState)?.isSaved ?? false,
  )
  // A new form after each save shows what the server has made of the data.
  const [saves, setSaves] = useState(0)
  const [isDeleting, setIsDeleting] = useState(false)
  const savedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = 'Edit product · Admin · Shop'
  }, [])

  // The browser keeps the state, and a reload would show the message again.
  const hasState = location.state !== null
  useEffect(() => {
    if (hasState) {
      void navigate('.', { replace: true, state: null })
    }
  }, [hasState, navigate])

  // The message is at the top and the button far below it.
  useEffect(() => {
    if (saves > 0) {
      savedRef.current?.focus()
    }
  }, [saves])

  const handleSave = async (data: ProductData) => {
    const saved = await updateProduct(Number(id), data)
    product.updateData(() => saved)
    setIsSaved(true)
    setSaves((count) => count + 1)
    reloadSummary()
  }

  const handleDeleted = () => {
    reloadSummary()
    void navigate('/admin/products')
  }

  // 422 is an address that isn't a number.
  const isNotFound =
    product.status === 'error' &&
    product.error instanceof ApiError &&
    [404, 422].includes(product.error.status)

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Breadcrumb
          root={{ to: '/admin/products', name: 'Products' }}
          current={
            product.status === 'ready' ? (
              <span lang="uk">{product.data.name}</span>
            ) : (
              'Edit product'
            )
          }
        />
        <AdminPageHeader heading="Edit product">
          {product.status === 'ready' && (
            <ButtonLink
              to={`/products/${product.data.slug}`}
              target="_blank"
              variant="text"
            >
              View in store
              <Icon>
                <path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
                <path d="M14 4h6v6M20 4l-9 9" />
              </Icon>
              <span className="sr-only">(opens in a new tab)</span>
            </ButtonLink>
          )}
        </AdminPageHeader>
      </div>

      {product.status === 'loading' && (
        <p role="status" className="text-small text-muted">
          Loading product…
        </p>
      )}

      {isNotFound && (
        <EmptyCard
          icon={<NoMatchesIcon />}
          heading="This product doesn't exist"
          message="It may have been deleted, or the link is wrong."
        >
          <ButtonLink to="/admin/products">Go to products</ButtonLink>
        </EmptyCard>
      )}

      {product.status === 'error' && !isNotFound && (
        <Alert variant="danger">
          Couldn&apos;t load this product. Check your connection and try again.
        </Alert>
      )}

      {product.status === 'ready' && (
        <>
          {isSaved && (
            <div ref={savedRef} tabIndex={-1} className="outline-none">
              <Alert variant="success">Product saved</Alert>
            </div>
          )}
          <ProductForm
            key={saves}
            product={product.data}
            photos={
              <ProductPhotos
                productId={product.data.id}
                photos={product.data.photos}
                onChange={(photos) =>
                  product.updateData((data) => ({ ...data, photos }))
                }
              />
            }
            onEdit={() => setIsSaved(false)}
            onSave={handleSave}
            onDelete={() => setIsDeleting(true)}
          />
          {isDeleting && (
            <DeleteProductDialog
              product={product.data}
              onDeleted={handleDeleted}
              onClose={() => setIsDeleting(false)}
            />
          )}
        </>
      )}
    </div>
  )
}
