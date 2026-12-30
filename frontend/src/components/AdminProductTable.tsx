import { Link } from 'react-router'
import type { AdminProductListItem } from '../api/admin'
import { formatPrice } from '../utils/formatPrice'
import { getStockLevel } from '../utils/getStockLevel'
import { AdminTable, AdminTableHead, AdminTableRow } from './AdminTable'
import { Badge } from './Badge'
import { ButtonLink } from './ButtonLink'
import { DeleteIconButton } from './DeleteIconButton'
import { RowCheckbox } from './RowCheckbox'
import { Thumbnail } from './Thumbnail'
import { VisibilitySwitch } from './VisibilitySwitch'

interface AdminProductTableProps {
  products: AdminProductListItem[]
  selectedIds: number[]
  onSelectionChange: (ids: number[]) => void
  onVisibilityChange: (
    product: AdminProductListItem,
    isVisible: boolean,
  ) => Promise<void>
  onDelete: (product: AdminProductListItem) => void
}

export function AdminProductTable({
  products,
  selectedIds,
  onSelectionChange,
  onVisibilityChange,
  onDelete,
}: AdminProductTableProps) {
  return (
    <AdminTable
      caption="Products"
      header={
        <>
          <th scope="col" className="w-11">
            <RowCheckbox
              label="Select all on this page"
              checked={selectedIds.length === products.length}
              isPartlyChecked={
                selectedIds.length > 0 && selectedIds.length < products.length
              }
              onChange={(checked) =>
                onSelectionChange(checked ? products.map(({ id }) => id) : [])
              }
            />
          </th>
          <AdminTableHead>Product</AdminTableHead>
          <AdminTableHead>Category</AdminTableHead>
          <AdminTableHead className="text-right">Price</AdminTableHead>
          <AdminTableHead>Stock</AdminTableHead>
          <AdminTableHead>Visible</AdminTableHead>
          <AdminTableHead>
            <span className="sr-only">Actions</span>
          </AdminTableHead>
        </>
      }
    >
      {products.map((product) => (
        <ProductRow
          key={product.id}
          product={product}
          isSelected={selectedIds.includes(product.id)}
          onSelect={(checked) =>
            onSelectionChange(
              products
                .map(({ id }) => id)
                .filter((id) =>
                  id === product.id ? checked : selectedIds.includes(id),
                ),
            )
          }
          onVisibilityChange={onVisibilityChange}
          onDelete={onDelete}
        />
      ))}
    </AdminTable>
  )
}

interface ProductRowProps extends Pick<
  AdminProductTableProps,
  'onVisibilityChange' | 'onDelete'
> {
  product: AdminProductListItem
  isSelected: boolean
  onSelect: (checked: boolean) => void
}

function ProductRow({
  product,
  isSelected,
  onSelect,
  onVisibilityChange,
  onDelete,
}: ProductRowProps) {
  const editPath = `/admin/products/${product.id}`

  return (
    <AdminTableRow isSelected={isSelected}>
      <td>
        <RowCheckbox
          label={`Select ${product.name}`}
          checked={isSelected}
          onChange={onSelect}
        />
      </td>
      <td className="px-4 py-2">
        <div className="flex items-center gap-3">
          <Thumbnail src={product.main_photo_url} className="h-11 w-11" />
          <div className="min-w-0">
            <Link
              to={editPath}
              lang="uk"
              className="font-bold wrap-break-word text-ink no-underline hover:text-primary"
            >
              {product.name}
            </Link>
            <p className="font-mono text-mono text-muted">{product.sku}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-2 text-ink">{product.category.name}</td>
      <td className="px-4 py-2 text-right font-bold whitespace-nowrap text-ink">
        {formatPrice(product.price)}
      </td>
      <td className="px-4 py-2 whitespace-nowrap">
        <StockBadge stock={product.stock} />
      </td>
      <td className="px-4 py-2">
        <VisibilitySwitch
          name={product.name}
          isVisible={product.is_visible}
          onSave={(isVisible) => onVisibilityChange(product, isVisible)}
        />
      </td>
      <td className="px-4 py-2">
        <div className="flex items-center justify-end gap-2">
          <ButtonLink
            to={editPath}
            variant="secondary"
            size="small"
            aria-label={`Edit ${product.name}`}
          >
            Edit
          </ButtonLink>
          <DeleteIconButton
            name={product.name}
            onClick={() => onDelete(product)}
          />
        </div>
      </td>
    </AdminTableRow>
  )
}

function StockBadge({ stock }: { stock: number }) {
  switch (getStockLevel(stock)) {
    case 'out':
      return <Badge variant="danger">Out of stock</Badge>
    case 'low':
      return <Badge variant="warning">{stock} left</Badge>
    default:
      return <Badge variant="neutral">{stock} in stock</Badge>
  }
}
