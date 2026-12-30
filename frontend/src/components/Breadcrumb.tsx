import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface BreadcrumbLink {
  to: string
  name: string
}

interface BreadcrumbProps {
  root?: BreadcrumbLink
  /** The page between the root and the current one. */
  parent?: BreadcrumbLink
  current: ReactNode
}

const HOME: BreadcrumbLink = { to: '/', name: 'Home' }

export function Breadcrumb({ root = HOME, parent, current }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-small text-muted">
        <li>
          <Link to={root.to}>{root.name}</Link>
        </li>
        <li aria-hidden="true">/</li>
        {parent && (
          <>
            <li>
              <Link to={parent.to}>{parent.name}</Link>
            </li>
            <li aria-hidden="true">/</li>
          </>
        )}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  )
}
