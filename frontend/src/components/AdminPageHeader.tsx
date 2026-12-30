import type { ReactNode, Ref } from 'react'

interface AdminPageHeaderProps {
  heading: string
  headingRef?: Ref<HTMLHeadingElement>
  subtitle?: string
  /** The main action of the page. */
  children?: ReactNode
}

export function AdminPageHeader({
  heading,
  headingRef,
  subtitle,
  children,
}: AdminPageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-h1 text-ink outline-none"
        >
          {heading}
        </h1>
        {subtitle && <p className="text-small text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}
