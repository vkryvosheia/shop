import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  getAdminCategories,
  type AdminProduct,
  type ProductData,
} from '../api/admin'
import { useLoad } from '../hooks/useLoad'
import { getFieldErrors } from '../utils/getFieldErrors'
import {
  checkProduct,
  checkProductField,
  MAX_SHORT_DESCRIPTION,
  NEW_PRODUCT,
  PRODUCT_FIELDS,
  toFormValues,
  toProductData,
  toProductErrors,
  type ProductErrors,
  type ProductField,
  type ProductFormValues,
} from '../utils/productForm'
import { Alert } from './Alert'
import { Button } from './Button'
import { ButtonLink } from './ButtonLink'
import { ErrorSummary } from './ErrorSummary'
import { FormSection } from './FormSection'
import { SelectField } from './SelectField'
import { Switch } from './Switch'
import { TextAreaField } from './TextAreaField'
import { TextField } from './TextField'

interface ProductFormProps {
  /** The product to edit. Leave it out for a new one. */
  product?: AdminProduct
  /** The photos of the product. A new one has to be saved first. */
  photos?: ReactNode
  /** Called on every change. */
  onEdit?: () => void
  /** Saves the product. If it rejects, the form shows an error. */
  onSave: (data: ProductData) => Promise<void>
  /** Adds a delete button. */
  onDelete?: () => void
}

// Product texts are Ukrainian, hence the lang attributes.
export function ProductForm({
  product,
  photos,
  onEdit,
  onSave,
  onDelete,
}: ProductFormProps) {
  const categories = useLoad('admin-categories', getAdminCategories)
  const [values, setValues] = useState(
    product ? toFormValues(product) : NEW_PRODUCT,
  )
  const [isSaving, setIsSaving] = useState(false)
  const [errors, setErrors] = useState<ProductErrors>({})
  // The errors of the last attempt to save. The list stays as it is until
  // everything is fixed, so it doesn't jump around while the owner types.
  const [summary, setSummary] = useState<ProductErrors | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  const messageRef = useRef<HTMLDivElement>(null)
  const isPressing = useRef(false)

  useEffect(() => {
    if (summary || hasFailed) {
      messageRef.current?.focus()
    }
  }, [summary, hasFailed])

  /** Sets a field, and updates its error if it has one. */
  const change = (changes: Partial<ProductFormValues>) => {
    const next = { ...values, ...changes }
    setValues(next)
    const nextErrors = { ...errors }
    for (const field of PRODUCT_FIELDS) {
      if (field in changes && errors[field]) {
        nextErrors[field] = checkProductField(field, next)
      }
    }
    setErrors(nextErrors)
    onEdit?.()
  }

  const handleBlur = (field: ProductField) => () => {
    const check = () =>
      setErrors((current) => ({
        ...current,
        [field]: checkProductField(field, values),
      }))

    // An error that appears between pressing and releasing a button moves the
    // button away, and the click is lost. So wait until the click is over.
    if (isPressing.current) {
      window.addEventListener('mouseup', () => setTimeout(check), {
        once: true,
      })
    } else {
      check()
    }
  }

  const showErrors = (found: ProductErrors) => {
    setErrors(found)
    setSummary(found)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSaving) {
      return
    }
    setHasFailed(false)
    setSummary(null)
    const found = checkProduct(values)
    if (hasErrors(found)) {
      showErrors(found)
      return
    }

    setIsSaving(true)
    try {
      await onSave(toProductData(values))
    } catch (error) {
      const found = toProductErrors(getFieldErrors(error))
      if (hasErrors(found)) {
        showErrors(found)
      } else {
        setHasFailed(true)
      }
      setIsSaving(false)
    }
  }

  const isSummaryFixed = PRODUCT_FIELDS.every(
    (field) => !summary?.[field] || !errors[field],
  )
  const summaryErrors = summary && !isSummaryFixed ? listErrors(summary) : []

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      onMouseDown={() => {
        isPressing.current = true
        window.addEventListener(
          'mouseup',
          () => {
            isPressing.current = false
          },
          { once: true },
        )
      }}
      className="space-y-6"
    >
      {summaryErrors.length > 0 && (
        <ErrorSummary
          ref={messageRef}
          heading={`Fix ${summaryErrors.length === 1 ? '1 field' : `${summaryErrors.length} fields`} to ${product ? 'save' : 'create'} the product`}
          errors={summaryErrors}
        />
      )}
      {hasFailed && (
        <div ref={messageRef} tabIndex={-1} className="outline-none">
          <Alert variant="danger">
            Couldn&apos;t save the product. Check your connection and try again.
          </Alert>
        </div>
      )}
      {categories.status === 'error' && (
        <Alert variant="danger">
          Couldn&apos;t load categories. Check your connection and reload the
          page.
        </Alert>
      )}

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 space-y-6">
          <FormSection heading="Details">
            <TextField
              id="product-name"
              error={errors.name?.message}
              onBlur={handleBlur('name')}
              label="Name"
              lang="uk"
              maxLength={200}
              value={values.name}
              onChange={(name) => change({ name })}
            />
            <TextField
              id="product-slug"
              error={errors.slug?.message}
              onBlur={handleBlur('slug')}
              label="URL"
              prefix="/products/"
              isMono
              maxLength={220}
              help="Filled in from the name. Latin letters, numbers and hyphens only."
              value={values.slug}
              onChange={(slug) => change({ slug })}
            />
            <TextAreaField
              id="product-short_description"
              error={errors.short_description?.message}
              onBlur={handleBlur('short_description')}
              label="Short description"
              lang="uk"
              rows={2}
              help="Shown next to the price. One or two sentences."
              aside={
                <span className="whitespace-nowrap">
                  {values.short_description.length} / {MAX_SHORT_DESCRIPTION}
                </span>
              }
              value={values.short_description}
              onChange={(short_description) => change({ short_description })}
            />
            <TextAreaField
              id="product-description"
              label="Full description"
              isOptional
              lang="uk"
              rows={6}
              value={values.description}
              onChange={(description) => change({ description })}
            />
          </FormSection>

          <FormSection
            heading="Photos"
            help={
              photos
                ? 'JPG or PNG, up to 5 MB each, up to 8 photos. The first photo is the main one in the catalogue.'
                : 'Save the product first, then add photos.'
            }
          >
            {photos}
          </FormSection>
        </div>

        <div className="space-y-6 xl:w-80">
          <FormSection heading="Visibility">
            <Switch
              label={
                values.is_visible
                  ? 'Visible in the store'
                  : 'Hidden from the store'
              }
              checked={values.is_visible}
              onChange={(is_visible) => change({ is_visible })}
            />
            <p className="text-small text-muted">
              {values.is_visible
                ? 'Customers can find it in the catalogue and search.'
                : product
                  ? 'Switch on when the product is ready.'
                  : 'New products start hidden. Switch on when the product is ready.'}
            </p>
          </FormSection>

          <FormSection heading="Category, price and stock">
            <SelectField
              id="product-category_id"
              error={errors.category_id?.message}
              onBlur={handleBlur('category_id')}
              label="Category"
              value={values.category_id}
              onChange={(category_id) => change({ category_id })}
            >
              <option value="">Choose a category</option>
              {categories.status === 'ready' &&
                categories.data.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </SelectField>
            <div className="grid grid-cols-2 gap-4">
              <TextField
                id="product-price"
                error={errors.price?.message}
                onBlur={handleBlur('price')}
                label="Price, ₴"
                inputMode="decimal"
                value={values.price}
                onChange={(price) => change({ price })}
              />
              <TextField
                id="product-stock"
                error={errors.stock?.message}
                onBlur={handleBlur('stock')}
                label="In stock"
                inputMode="numeric"
                value={values.stock}
                onChange={(stock) => change({ stock })}
              />
            </div>
            <TextField
              id="product-sku"
              error={errors.sku?.message}
              onBlur={handleBlur('sku')}
              label="SKU"
              isMono
              maxLength={50}
              help="Your own code for this product. Must be unique."
              value={values.sku}
              onChange={(sku) => change({ sku })}
            />
          </FormSection>

          <div className="flex flex-col gap-3">
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? 'Saving…'
                : product
                  ? 'Save changes'
                  : 'Create product'}
            </Button>
            <ButtonLink to="/admin/products" variant="secondary">
              Cancel
            </ButtonLink>
            {onDelete && (
              <Button type="button" variant="dangerText" onClick={onDelete}>
                Delete product
              </Button>
            )}
          </div>
        </div>
      </div>
    </form>
  )
}

function listErrors(errors: ProductErrors) {
  return PRODUCT_FIELDS.flatMap((field) => {
    const error = errors[field]
    return error ? [{ fieldId: `product-${field}`, text: error.summary }] : []
  })
}

function hasErrors(errors: ProductErrors): boolean {
  return listErrors(errors).length > 0
}
