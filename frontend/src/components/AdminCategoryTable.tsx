import type { MouseEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import type { AdminCategory } from '../api/admin'
import { formatProductCount } from '../utils/formatProductCount'
import { AdminTable, AdminTableHead, AdminTableRow } from './AdminTable'
import { Button } from './Button'
import { DeleteIconButton } from './DeleteIconButton'
import { Icon } from './Icon'
import { Thumbnail } from './Thumbnail'
import { VisibilitySwitch } from './VisibilitySwitch'

interface AdminCategoryTableProps {
  categories: AdminCategory[]
  /** The category that is open in the panel. */
  editedId: number | null
  /** The category that couldn't be deleted. */
  blockedId: number | null
  onEdit: (category: AdminCategory, button: HTMLButtonElement) => void
  /** Moves a category one row up (-1) or down (1). */
  onMove: (
    category: AdminCategory,
    offset: -1 | 1,
    button: HTMLButtonElement,
  ) => void
  onVisibilityChange: (
    category: AdminCategory,
    isVisible: boolean,
  ) => Promise<void>
  onDelete: (category: AdminCategory) => void
}

export function AdminCategoryTable({
  categories,
  editedId,
  blockedId,
  onEdit,
  onMove,
  onVisibilityChange,
  onDelete,
}: AdminCategoryTableProps) {
  return (
    <AdminTable
      caption="Categories"
      header={
        <>
          <AdminTableHead>Order</AdminTableHead>
          <AdminTableHead>Category</AdminTableHead>
          <AdminTableHead className="text-right">Products</AdminTableHead>
          <AdminTableHead>Visible</AdminTableHead>
          <AdminTableHead>
            <span className="sr-only">Actions</span>
          </AdminTableHead>
        </>
      }
    >
      {categories.map((category, index) => (
        <AdminTableRow
          key={category.id}
          variant={
            category.id === blockedId
              ? 'danger'
              : category.id === editedId
                ? 'current'
                : 'default'
          }
        >
          <td className="px-4 py-2">
            <div className="flex gap-2">
              <MoveButton
                label={`Move ${category.name} up`}
                disabled={index === 0}
                onClick={(event) => onMove(category, -1, event.currentTarget)}
              >
                <path d="M7 14l5-5 5 5" />
              </MoveButton>
              <MoveButton
                label={`Move ${category.name} down`}
                disabled={index === categories.length - 1}
                onClick={(event) => onMove(category, 1, event.currentTarget)}
              >
                <path d="M7 10l5 5 5-5" />
              </MoveButton>
            </div>
          </td>
          <td className="px-4 py-2">
            <div className="flex items-center gap-3">
              <Thumbnail src={category.image_url} className="h-10 w-13" />
              <div className="min-w-0">
                <p className="font-bold wrap-break-word text-ink">
                  {category.name}
                </p>
                <p className="font-mono text-mono wrap-break-word text-muted">
                  /categories/{category.slug}
                </p>
              </div>
            </div>
          </td>
          <td className="px-4 py-2 text-right whitespace-nowrap">
            <Link
              to={`/admin/products?category=${category.id}`}
              className="font-bold no-underline"
            >
              {formatProductCount(category.product_count)}
            </Link>
          </td>
          <td className="px-4 py-2">
            <VisibilitySwitch
              name={category.name}
              isVisible={category.is_visible}
              onSave={(isVisible) => onVisibilityChange(category, isVisible)}
            />
          </td>
          <td className="px-4 py-2">
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="small"
                aria-label={`Edit ${category.name}`}
                onClick={(event) => onEdit(category, event.currentTarget)}
              >
                Edit
              </Button>
              <DeleteIconButton
                name={category.name}
                onClick={() => onDelete(category)}
              />
            </div>
          </td>
        </AdminTableRow>
      ))}
    </AdminTable>
  )
}

interface MoveButtonProps {
  label: string
  disabled: boolean
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  /** The shapes of the icon. */
  children: ReactNode
}

function MoveButton({ label, disabled, onClick, children }: MoveButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      // A really disabled button would lose the focus when a category
      // reaches the first or the last row.
      aria-disabled={disabled}
      onClick={(event) => {
        if (!disabled) {
          onClick(event)
        }
      }}
      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-ink hover:bg-ground aria-disabled:cursor-default aria-disabled:bg-surface aria-disabled:opacity-50"
    >
      <Icon className="h-4 w-4">{children}</Icon>
    </button>
  )
}
