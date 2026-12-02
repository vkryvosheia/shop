import { useEffect, useState } from 'react'
import { NavLink } from 'react-router'
import { getCategories, type Category } from '../api/categories'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `block whitespace-nowrap border-b-[3px] py-3 text-small font-semibold no-underline transition-colors focus-visible:outline-offset-[-3px] ${
    isActive
      ? 'border-primary text-primary'
      : 'border-transparent text-ink hover:text-primary'
  }`

export function CategoryNav() {
  const [categories, setCategories] = useState<Category[]>([])

  useEffect(() => {
    const controller = new AbortController()

    getCategories(controller.signal)
      .then((data) => {
        setCategories(data)
      })
      .catch(() => {})

    return () => {
      controller.abort()
    }
  }, [])

  return (
    <nav
      aria-label="Categories"
      className="mx-auto w-full max-w-content overflow-x-auto"
    >
      <ul className="flex w-max items-center gap-6 px-6">
        <li>
          <NavLink to="/products" end className={navLinkClass}>
            All products
          </NavLink>
        </li>
        {categories.map((category) => (
          <li key={category.id}>
            <NavLink
              to={`/categories/${category.slug}`}
              end
              className={navLinkClass}
            >
              {category.name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
