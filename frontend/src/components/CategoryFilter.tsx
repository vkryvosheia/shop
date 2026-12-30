import { NavLink } from 'react-router'
import type { Category } from '../api/categories'

interface CategoryFilterProps {
  categories: Category[]
}

const categoryLinkClass = ({ isActive }: { isActive: boolean }) =>
  `group flex items-center justify-between gap-2 rounded-control px-2 py-2 text-small font-semibold no-underline transition-colors ${
    isActive
      ? 'bg-primary-tint text-primary-hover'
      : 'text-ink hover:text-primary'
  }`

export function CategoryFilter({ categories }: CategoryFilterProps) {
  const totalCount = categories.reduce(
    (sum, category) => sum + category.product_count,
    0,
  )

  const links = [
    { to: '/products', name: 'All products', count: totalCount },
    ...categories.map((category) => ({
      to: `/categories/${category.slug}`,
      name: category.name,
      count: category.product_count,
    })),
  ]

  return (
    <nav aria-labelledby="filters-category-heading" className="space-y-2">
      <h3
        id="filters-category-heading"
        className="text-label text-muted uppercase"
      >
        Category
      </h3>
      <ul>
        {links.map(({ to, name, count }) => (
          <li key={to}>
            <NavLink to={to} end className={categoryLinkClass}>
              <span className="min-w-0 wrap-break-word">{name}</span>{' '}
              <span className="text-muted group-aria-[current=page]:text-primary-hover">
                {count}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
