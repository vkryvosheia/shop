import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate, useSearchParams } from 'react-router'
import {
  getAdminProducts,
  STOCK_FILTERS,
  updateProduct,
  updateProductVisibility,
  VISIBILITY_FILTERS,
  type AdminProductListItem,
  type GetAdminProductsParams,
} from '../../api/admin'
import {
  AdminProductFilters,
  type AdminProductFilterValues,
} from '../../components/AdminProductFilters'
import { AdminPageHeader } from '../../components/AdminPageHeader'
import { AdminProductTable } from '../../components/AdminProductTable'
import { Alert } from '../../components/Alert'
import { BulkActions } from '../../components/BulkActions'
import { ButtonLink } from '../../components/ButtonLink'
import { DeleteProductDialog } from '../../components/DeleteProductDialog'
import { EmptyCard } from '../../components/EmptyCard'
import { NoMatchesIcon } from '../../components/NoMatchesIcon'
import { PlusIcon } from '../../components/PlusIcon'
import { PreviousNext } from '../../components/PreviousNext'
import { useAdminContext } from '../../hooks/useAdminContext'
import { useLoad } from '../../hooks/useLoad'
import { formatProductCount } from '../../utils/formatProductCount'
import { readPage } from '../../utils/readPage'

const PAGE_SIZE = 20

/** Reads the filters from the URL. Values that aren't filters are ignored. */
function readFilters(searchParams: URLSearchParams): AdminProductFilterValues {
  const category = searchParams.get('category') ?? ''
  const stock = searchParams.get('stock')
  const visibility = searchParams.get('visibility')
  return {
    q: (searchParams.get('q') ?? '').trim(),
    category: /^[1-9]\d{0,8}$/.test(category) ? category : '',
    stock: STOCK_FILTERS.find((value) => value === stock) ?? '',
    visibility: VISIBILITY_FILTERS.find((value) => value === visibility) ?? '',
  }
}

export function AdminProductsPage() {
  const { summary, reloadSummary } = useAdminContext()
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = readFilters(searchParams)
  const hasFilters = Object.values(filters).some((value) => value !== '')
  const page = readPage(searchParams)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const params: GetAdminProductsParams = {
    q: filters.q || undefined,
    category_id: filters.category ? Number(filters.category) : undefined,
    stock: filters.stock || undefined,
    visibility: filters.visibility || undefined,
    page,
    page_size: PAGE_SIZE,
  }
  const listKey = JSON.stringify(params)
  const products = useLoad(listKey, (signal) =>
    getAdminProducts(params, signal),
  )

  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [productToDelete, setProductToDelete] =
    useState<AdminProductListItem | null>(null)
  const [isSavingBulk, setIsSavingBulk] = useState(false)
  const [previousKey, setPreviousKey] = useState(listKey)
  if (previousKey !== listKey) {
    setPreviousKey(listKey)
    setSelectedIds([])
    setError(null)
  }

  useEffect(() => {
    document.title = 'Products · Admin · Shop'
  }, [])

  const getPageSearch = (target: number) => {
    const nextParams = new URLSearchParams(searchParams)
    if (target === 1) {
      nextParams.delete('page')
    } else {
      nextParams.set('page', String(target))
    }
    return nextParams.toString()
  }

  /** Changes filters in the URL and goes back to page 1. */
  const updateFilters = (changes: Partial<Record<string, string>>) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('page')
    for (const [name, value] of Object.entries(changes)) {
      if (value) {
        nextParams.set(name, value)
      } else {
        nextParams.delete(name)
      }
    }
    // Each pause in typing would otherwise be a step for the Back button.
    setSearchParams(nextParams, { replace: 'q' in changes })
  }

  const handleVisibilityChange = async (
    { id, name }: AdminProductListItem,
    isVisible: boolean,
  ) => {
    setError(null)
    try {
      await updateProduct(id, { is_visible: isVisible })
      products.updateData((data) => ({
        ...data,
        items: data.items.map((item) =>
          item.id === id ? { ...item, is_visible: isVisible } : item,
        ),
      }))
      reloadSummary()
    } catch {
      setError(
        `Couldn't ${isVisible ? 'show' : 'hide'} ${name}. Check your connection and try again.`,
      )
    }
  }

  const handleBulkVisibilityChange = async (isVisible: boolean) => {
    setError(null)
    setIsSavingBulk(true)
    try {
      await updateProductVisibility(selectedIds, isVisible)
      clearSelection()
      products.reload()
      reloadSummary()
    } catch {
      setError(
        `Couldn't ${isVisible ? 'show' : 'hide'} the selected products. Check your connection and try again.`,
      )
    }
    setIsSavingBulk(false)
  }

  const clearSelection = () => {
    setSelectedIds([])
    // The pressed button disappears together with the selection.
    headingRef.current?.focus()
  }

  const handleDeleted = () => {
    // The dialog gives the focus back to a row that is about to disappear.
    flushSync(() => setProductToDelete(null))
    clearSelection()
    products.reload()
    reloadSummary()
  }

  const list = products.status === 'ready' ? products.data : null
  let subtitle: string | undefined
  if (summary) {
    subtitle =
      summary.products === 0
        ? 'Nothing here yet'
        : `${formatProductCount(summary.products)} · ${summary.hidden_products} hidden`
  }

  const isEmptyShop = list?.total === 0 && !hasFilters
  const isPastLastPage = list !== null && list.pages > 0 && page > list.pages

  return (
    <div className="space-y-6">
      <AdminPageHeader
        heading="Products"
        headingRef={headingRef}
        subtitle={subtitle}
      >
        <ButtonLink to="/admin/products/new">
          <PlusIcon />
          New product
        </ButtonLink>
      </AdminPageHeader>

      {!isEmptyShop && (
        <AdminProductFilters applied={filters} onChange={updateFilters} />
      )}

      {error && <Alert variant="danger">{error}</Alert>}

      {products.status === 'loading' && (
        <p role="status" className="text-small text-muted">
          Loading products…
        </p>
      )}

      {products.status === 'error' && (
        <Alert variant="danger">
          Couldn&apos;t load products. Check your connection and try again.
        </Alert>
      )}

      {list?.total === 0 && hasFilters && (
        <EmptyCard
          icon={<NoMatchesIcon />}
          heading="No products match these filters"
        >
          <Link to={{ search: '' }} className="text-button">
            Clear filters
          </Link>
        </EmptyCard>
      )}

      {isEmptyShop && (
        <EmptyCard
          icon={
            <>
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
              <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
            </>
          }
          heading="No products yet"
          message="Add your first product. It shows up in the store once it has a category and is switched to visible."
        >
          <ButtonLink to="/admin/products/new">Add a product</ButtonLink>
        </EmptyCard>
      )}

      {list && list.items.length > 0 && (
        <>
          {selectedIds.length > 0 && (
            <BulkActions
              count={selectedIds.length}
              isSaving={isSavingBulk}
              onVisibilityChange={handleBulkVisibilityChange}
              onClear={clearSelection}
            />
          )}
          <AdminProductTable
            products={list.items}
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            onVisibilityChange={handleVisibilityChange}
            onDelete={setProductToDelete}
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-small text-muted">
              Showing {(page - 1) * PAGE_SIZE + 1}–
              {(page - 1) * PAGE_SIZE + list.items.length} of {list.total}
            </p>
            <PreviousNext
              page={page}
              pages={list.pages}
              getSearch={getPageSearch}
              // The clicked link disappears while the next page loads.
              onNavigate={() => headingRef.current?.focus()}
            />
          </div>
        </>
      )}

      {productToDelete && (
        <DeleteProductDialog
          product={productToDelete}
          onDeleted={handleDeleted}
          onClose={() => setProductToDelete(null)}
        />
      )}

      {isPastLastPage && (
        <Navigate to={{ search: getPageSearch(list.pages) }} replace />
      )}
    </div>
  )
}
