import { Button } from './Button'
import { EmptyCard } from './EmptyCard'
import { NoMatchesIcon } from './NoMatchesIcon'

interface EmptyResultsProps {
  heading: string
  message?: string
  onClearFilters?: () => void
}

export function EmptyResults({
  heading,
  message,
  onClearFilters,
}: EmptyResultsProps) {
  return (
    <EmptyCard
      icon={<NoMatchesIcon />}
      heading={heading}
      headingLevel={3}
      message={message}
    >
      {onClearFilters && (
        <Button onClick={onClearFilters}>Clear all filters</Button>
      )}
    </EmptyCard>
  )
}
