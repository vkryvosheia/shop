import type { ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { getAdminSummary } from '../api/admin'
import type { AdminContext } from '../hooks/useAdminContext'
import { useLoad } from '../hooks/useLoad'
import { useScrollRestoration } from '../hooks/useScrollRestoration'
import { Icon } from './Icon'
import { SkipLink } from './SkipLink'

export function AdminLayout() {
  useScrollRestoration()
  const summary = useLoad('admin-summary', getAdminSummary)
  // The menu works without the counts, so a failed request shows no error.
  const counts = summary.status === 'ready' ? summary.data : null

  return (
    <div className="flex min-h-screen flex-col bg-ground text-ink md:flex-row">
      <SkipLink />

      <header className="flex flex-col gap-6 bg-ink px-3 py-6 md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:overflow-y-auto">
        <div className="px-3">
          <p className="text-h2 text-surface">Shop</p>
          <p className="text-label text-sidebar-muted uppercase">Admin</p>
        </div>

        <nav aria-label="Admin">
          <ul className="space-y-1">
            <li>
              <SidebarNavLink
                to="/admin/products"
                label="Products"
                count={counts?.products}
              >
                <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
                <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
              </SidebarNavLink>
            </li>
            <li>
              <SidebarNavLink
                to="/admin/categories"
                label="Categories"
                count={counts?.categories}
              >
                <rect x="4" y="4" width="6" height="6" rx="1" />
                <rect x="14" y="4" width="6" height="6" rx="1" />
                <rect x="4" y="14" width="6" height="6" rx="1" />
                <rect x="14" y="14" width="6" height="6" rx="1" />
              </SidebarNavLink>
            </li>
          </ul>
        </nav>

        <Link
          to="/"
          className="flex h-11 items-center gap-3 rounded-control px-3 text-button text-sidebar-text no-underline hover:text-surface md:mt-auto"
        >
          <Icon>
            <path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
            <path d="M14 4h6v6M20 4l-9 9" />
          </Icon>
          View store
        </Link>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="min-w-0 flex-1 p-8 outline-none"
      >
        <Outlet
          context={
            {
              summary: counts,
              reloadSummary: summary.reload,
            } satisfies AdminContext
          }
        />
      </main>
    </div>
  )
}

interface SidebarNavLinkProps {
  to: string
  label: string
  count?: number
  /** The shapes of the icon. */
  children: ReactNode
}

function SidebarNavLink({ to, label, count, children }: SidebarNavLinkProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `group flex h-11 items-center gap-3 rounded-control px-3 text-button no-underline transition-colors hover:text-surface ${
          isActive ? 'bg-primary text-primary-contrast' : 'text-sidebar-text'
        }`
      }
    >
      <Icon>{children}</Icon>
      {label}{' '}
      {count !== undefined && (
        <span className="ml-auto text-badge text-sidebar-muted group-aria-[current=page]:text-sidebar-count">
          {count}
        </span>
      )}
    </NavLink>
  )
}
