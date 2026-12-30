import { useId, type ReactNode } from 'react'

interface FormSectionProps {
  heading: string
  help?: string
  children: ReactNode
}

/** One card of a long form. */
export function FormSection({ heading, help, children }: FormSectionProps) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-4 rounded-card border border-border bg-surface p-6"
    >
      <div>
        <h2 id={headingId} className="text-h3 text-ink">
          {heading}
        </h2>
        {help && <p className="text-small text-muted">{help}</p>}
      </div>
      {children}
    </section>
  )
}
