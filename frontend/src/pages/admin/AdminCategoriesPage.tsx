import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import {
  getAdminCategories,
  reorderCategories,
  updateCategory,
  type AdminCategory,
} from '../../api/admin'
import { AdminCategoryPanel } from '../../components/AdminCategoryPanel'
import { AdminCategoryTable } from '../../components/AdminCategoryTable'
import { AdminPageHeader } from '../../components/AdminPageHeader'
import { Alert } from '../../components/Alert'
import { Button } from '../../components/Button'
import { DeleteCategoryDialog } from '../../components/DeleteCategoryDialog'
import { PlusIcon } from '../../components/PlusIcon'
import { useAdminContext } from '../../hooks/useAdminContext'
import { useLoad } from '../../hooks/useLoad'
import { formatProductCount } from '../../utils/formatProductCount'

export function AdminCategoriesPage() {
  const { reloadSummary } = useAdminContext()
  const categories = useLoad('admin-categories', getAdminCategories)
  const [error, setError] = useState<string | null>(null)
  const [categoryToDelete, setCategoryToDelete] =
    useState<AdminCategory | null>(null)
  // The category that couldn't be deleted, because it has products.
  const [blocked, setBlocked] = useState<AdminCategory | null>(null)
  // Tells screen readers where a moved category is now.
  const [announcement, setAnnouncement] = useState('')
  // The category that is open in the panel.
  const [panel, setPanel] = useState<number | 'new' | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const panelOpener = useRef<HTMLButtonElement>(null)
  const lastOrder = useRef<number[]>([])
  const reordering = useRef(Promise.resolve())

  useEffect(() => {
    document.title = 'Categories · Admin · Shop'
  }, [])

  const clearMessages = () => {
    setError(null)
    setBlocked(null)
  }

  const replaceCategory = (saved: AdminCategory) =>
    categories.updateData((list) =>
      list.map((category) => (category.id === saved.id ? saved : category)),
    )

  const saveOrder = async (ids: number[]) => {
    // After several quick moves only the last order matters.
    if (ids !== lastOrder.current) {
      return
    }
    try {
      await reorderCategories(ids)
    } catch {
      setError(
        "Couldn't save the new order. Check your connection and try again.",
      )
      categories.reload()
    }
  }

  const handleMove = (
    category: AdminCategory,
    offset: -1 | 1,
    button: HTMLButtonElement,
  ) => {
    if (categories.status !== 'ready') {
      return
    }
    const list = categories.data.filter(({ id }) => id !== category.id)
    const index = categories.data.indexOf(category) + offset
    list.splice(index, 0, category)

    flushSync(() => {
      clearMessages()
      setAnnouncement(`${category.name} is now ${index + 1} of ${list.length}`)
      categories.updateData(() => list)
    })
    // The browser drops the focus when the row moves.
    button.focus()

    const ids = list.map(({ id }) => id)
    lastOrder.current = ids
    // One request at a time, so an older order can't overwrite a newer one.
    reordering.current = reordering.current.then(() => saveOrder(ids))
  }

  const handleVisibilityChange = async (
    { id, name }: AdminCategory,
    isVisible: boolean,
  ) => {
    clearMessages()
    try {
      const saved = await updateCategory(id, { is_visible: isVisible })
      replaceCategory(saved)
    } catch {
      setError(
        `Couldn't ${isVisible ? 'show' : 'hide'} ${name}. Check your connection and try again.`,
      )
    }
  }

  const openPanel = (id: number | 'new', opener: HTMLButtonElement) => {
    panelOpener.current = opener
    setPanel(id)
  }

  const closePanel = () => {
    setPanel(null)
    panelOpener.current?.focus()
  }

  const handleSaved = () => {
    closePanel()
    clearMessages()
    categories.reload()
    reloadSummary()
  }

  const handleDelete = (category: AdminCategory) => {
    clearMessages()
    if (category.product_count > 0) {
      setBlocked(category)
    } else {
      setCategoryToDelete(category)
    }
  }

  const handleDeleted = (id: number) => {
    // The dialog gives the focus back to a row that is about to disappear.
    flushSync(() => setCategoryToDelete(null))
    headingRef.current?.focus()
    if (panel === id) {
      setPanel(null)
    }
    categories.reload()
    reloadSummary()
  }

  const handleBlocked = (category: AdminCategory, productCount: number) => {
    setCategoryToDelete(null)
    setBlocked({ ...category, product_count: productCount })
    categories.reload()
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        heading="Categories"
        headingRef={headingRef}
        subtitle="The store menu and home page show visible categories in this order"
      >
        <Button onClick={(event) => openPanel('new', event.currentTarget)}>
          <PlusIcon />
          New category
        </Button>
      </AdminPageHeader>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      {error && <Alert variant="danger">{error}</Alert>}

      {blocked && (
        <Alert
          variant="danger"
          action={
            <Link
              to={`/admin/products?category=${blocked.id}`}
              className="font-bold text-danger underline"
            >
              Show products in {blocked.name}
            </Link>
          }
        >
          Can&apos;t delete {blocked.name}: it still has{' '}
          {formatProductCount(blocked.product_count)}.{' '}
          {blocked.product_count === 1
            ? 'Move it to another category or delete it first.'
            : 'Move them to another category or delete them first.'}
        </Alert>
      )}

      {categoryToDelete && (
        <DeleteCategoryDialog
          category={categoryToDelete}
          onDeleted={() => handleDeleted(categoryToDelete.id)}
          onBlocked={(count) => handleBlocked(categoryToDelete, count)}
          onClose={() => setCategoryToDelete(null)}
        />
      )}

      {categories.status === 'loading' && (
        <p role="status" className="text-small text-muted">
          Loading categories…
        </p>
      )}

      {categories.status === 'error' && (
        <Alert variant="danger">
          Couldn&apos;t load categories. Check your connection and try again.
        </Alert>
      )}

      {categories.status === 'ready' && (
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1">
            <AdminCategoryTable
              categories={categories.data}
              editedId={panel === 'new' ? null : panel}
              blockedId={blocked?.id ?? null}
              onEdit={({ id }, button) => openPanel(id, button)}
              onMove={handleMove}
              onVisibilityChange={handleVisibilityChange}
              onDelete={handleDelete}
            />
          </div>
          {panel !== null && (
            <div className="xl:w-80">
              <AdminCategoryPanel
                key={panel}
                category={
                  categories.data.find(({ id }) => id === panel) ?? null
                }
                onImageUploaded={replaceCategory}
                onSaved={handleSaved}
                onCancel={closePanel}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
