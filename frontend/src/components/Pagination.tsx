import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface PaginationProps {
  page: number
  pages: number
  /** Returns the URL query of a page. */
  getSearch: (page: number) => string
  /** Router state that tells the page a pagination link was used. */
  linkState: unknown
}

const itemClass =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-control border px-3 text-button no-underline'

export function Pagination({
  page,
  pages,
  getSearch,
  linkState,
}: PaginationProps) {
  const renderLink = (target: number, children: ReactNode) => {
    const isCurrent = target === page
    return (
      <Link
        to={{ search: getSearch(target) }}
        state={linkState}
        aria-current={isCurrent ? 'page' : undefined}
        className={`${itemClass} ${
          isCurrent
            ? 'border-primary bg-primary text-primary-contrast hover:text-primary-contrast'
            : 'border-border bg-surface text-ink hover:border-primary hover:text-primary'
        }`}
      >
        {children}
      </Link>
    )
  }

  const renderStep = (target: number, label: string) =>
    target >= 1 && target <= pages ? (
      renderLink(target, label)
    ) : (
      <span
        role="link"
        aria-disabled="true"
        className={`${itemClass} border-border bg-ground text-disabled`}
      >
        {label}
      </span>
    )

  return (
    <nav aria-label="Pagination">
      <ul className="flex flex-wrap gap-2">
        <li>{renderStep(page - 1, 'Previous')}</li>
        {Array.from({ length: pages }, (_, index) => index + 1).map(
          (number) => (
            <li key={number}>{renderLink(number, number)}</li>
          ),
        )}
        <li>{renderStep(page + 1, 'Next')}</li>
      </ul>
    </nav>
  )
}
