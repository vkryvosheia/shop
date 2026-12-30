import { ButtonLink } from './ButtonLink'
import { buttonStyles } from './buttonStyles'

interface PreviousNextProps {
  page: number
  pages: number
  /** Returns the URL query of a page. */
  getSearch: (page: number) => string
  onNavigate: () => void
}

/** Pagination for dense admin tables, without a link per page. */
export function PreviousNext({
  page,
  pages,
  getSearch,
  onNavigate,
}: PreviousNextProps) {
  const renderStep = (target: number, label: string) =>
    target >= 1 && target <= pages ? (
      <ButtonLink
        to={{ search: getSearch(target) }}
        variant="secondary"
        size="small"
        onClick={onNavigate}
      >
        {label}
      </ButtonLink>
    ) : (
      <span
        role="link"
        aria-disabled="true"
        className={buttonStyles('disabled', 'small')}
      >
        {label}
      </span>
    )

  return (
    <nav aria-label="Pagination" className="flex gap-2">
      {renderStep(page - 1, 'Previous')}
      {renderStep(page + 1, 'Next')}
    </nav>
  )
}
