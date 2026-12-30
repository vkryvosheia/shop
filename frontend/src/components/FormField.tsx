import type { ReactNode } from 'react'

export interface FormFieldProps {
  id: string
  label: string
  isOptional?: boolean
  error?: string
  help?: string
  /** Shown at the end of the help line, e.g. a counter. */
  aside?: ReactNode
  /** The control. It must have the same id and use getDescribedBy(). */
  children: ReactNode
}

/** The label, error and help text around a form control. */
export function FormField({
  id,
  label,
  isOptional = false,
  error,
  help,
  aside,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-small font-semibold text-ink">
        {label}
        {isOptional && (
          <>
            {' '}
            <span className="font-medium text-muted">(optional)</span>
          </>
        )}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-badge text-danger">
          {error}
        </p>
      )}
      {(help || aside) && (
        <div className="flex justify-between gap-4 text-badge leading-snug font-medium text-muted">
          <p id={`${id}-help`}>{help}</p>
          {aside}
        </div>
      )}
    </div>
  )
}
