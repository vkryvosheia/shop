import { deleteCategory, type AdminCategory } from '../api/admin'
import { ApiError } from '../api/client'
import { ConfirmDialog } from './ConfirmDialog'

interface DeleteCategoryDialogProps {
  category: AdminCategory
  onDeleted: () => void
  /** The category has got products in the meantime, so it has to stay. */
  onBlocked: (productCount: number) => void
  onClose: () => void
}

export function DeleteCategoryDialog({
  category,
  onDeleted,
  onBlocked,
  onClose,
}: DeleteCategoryDialogProps) {
  const handleConfirm = async () => {
    try {
      await deleteCategory(category.id)
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error
      }
      if (error.status === 409) {
        const { product_count } = error.body as { product_count: number }
        onBlocked(product_count)
        return
      }
      // Someone has already deleted it, which is just as good.
      if (error.status !== 404) {
        throw error
      }
    }
    onDeleted()
  }

  return (
    <ConfirmDialog
      heading="Delete this category?"
      confirmLabel="Delete category"
      busyLabel="Deleting…"
      errorMessage="Couldn't delete the category. Check your connection and try again."
      onConfirm={handleConfirm}
      onClose={onClose}
    >
      <strong className="text-ink">{category.name}</strong> and its image will
      be deleted for good. It has no products.
    </ConfirmDialog>
  )
}
