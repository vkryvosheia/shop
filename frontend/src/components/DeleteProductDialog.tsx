import { deleteProduct } from '../api/admin'
import { ApiError } from '../api/client'
import { ConfirmDialog } from './ConfirmDialog'

interface DeleteProductDialogProps {
  product: { id: number; name: string }
  onDeleted: () => void
  onClose: () => void
}

export function DeleteProductDialog({
  product,
  onDeleted,
  onClose,
}: DeleteProductDialogProps) {
  const handleConfirm = async () => {
    try {
      await deleteProduct(product.id)
    } catch (error) {
      // Someone has already deleted it, which is just as good.
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error
      }
    }
    onDeleted()
  }

  return (
    <ConfirmDialog
      heading="Delete this product?"
      confirmLabel="Delete product"
      busyLabel="Deleting…"
      errorMessage="Couldn't delete the product. Check your connection and try again."
      onConfirm={handleConfirm}
      onClose={onClose}
    >
      <strong lang="uk" className="text-ink">
        {product.name}
      </strong>{' '}
      and its photos will be deleted for good. To take it out of the store but
      keep it, switch it to hidden instead.
    </ConfirmDialog>
  )
}
