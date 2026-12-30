import { useState, type FormEvent } from 'react'
import {
  createCategory,
  updateCategory,
  type AdminCategory,
  type CategoryChanges,
} from '../api/admin'
import { formatProductCount } from '../utils/formatProductCount'
import { getFieldErrors } from '../utils/getFieldErrors'
import { Alert } from './Alert'
import { Button } from './Button'
import { CategoryImageField } from './CategoryImageField'
import { Switch } from './Switch'
import { TextField } from './TextField'

interface AdminCategoryPanelProps {
  /** Null for a new category. */
  category: AdminCategory | null
  onImageUploaded: (category: AdminCategory) => void
  onSaved: () => void
  onCancel: () => void
}

export function AdminCategoryPanel({
  category,
  onImageUploaded,
  onSaved,
  onCancel,
}: AdminCategoryPanelProps) {
  // Only what the owner has changed here. The rest follows the table, where
  // the category can be shown or hidden while this panel is open.
  const [changes, setChanges] = useState<CategoryChanges>({})
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [hasFailed, setHasFailed] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const values = {
    name: changes.name ?? category?.name ?? '',
    slug: changes.slug ?? category?.slug ?? '',
    is_visible: changes.is_visible ?? category?.is_visible ?? false,
  }

  const change = (change: CategoryChanges) => {
    setChanges({ ...changes, ...change })
    const [field] = Object.keys(change)
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSaving) {
      return
    }
    setHasFailed(false)
    if (values.name.trim() === '') {
      setErrors({ name: 'Enter a category name' })
      return
    }

    setIsSaving(true)
    try {
      if (category) {
        await updateCategory(category.id, changes)
      } else {
        await createCategory({ ...values, slug: values.slug.trim() || null })
      }
      onSaved()
    } catch (error) {
      const fieldErrors = getFieldErrors(error)
      setErrors(fieldErrors)
      setHasFailed(!fieldErrors.name && !fieldErrors.slug)
      setIsSaving(false)
    }
  }

  return (
    <section
      aria-labelledby="category-panel-heading"
      className="rounded-card border border-border bg-surface p-6"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div>
          <h2 id="category-panel-heading" className="text-h3 text-ink">
            {category ? 'Edit category' : 'New category'}
          </h2>
          {category && (
            <p className="text-small wrap-break-word text-muted">
              {category.name} · {formatProductCount(category.product_count)}
            </p>
          )}
        </div>

        {hasFailed && (
          <Alert variant="danger">
            Couldn&apos;t save the category. Check your connection and try
            again.
          </Alert>
        )}

        <TextField
          id="category-name"
          label="Name"
          autoFocus
          maxLength={100}
          value={values.name}
          onChange={(name) => change({ name })}
          error={errors.name}
        />
        <TextField
          id="category-url"
          label="URL"
          prefix="/categories/"
          isMono
          maxLength={120}
          value={values.slug}
          onChange={(slug) => change({ slug })}
          error={errors.slug}
          help={
            category
              ? 'Changing it breaks old links to this category.'
              : 'Filled in from the name. Latin letters, numbers and hyphens only.'
          }
        />
        <CategoryImageField category={category} onUploaded={onImageUploaded} />
        <Switch
          label="Visible in the store"
          checked={values.is_visible}
          onChange={(is_visible) => change({ is_visible })}
        />

        <div className="flex gap-3">
          <Button type="submit" disabled={isSaving} className="flex-1">
            {isSaving
              ? 'Saving…'
              : category
                ? 'Save changes'
                : 'Create category'}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </section>
  )
}
