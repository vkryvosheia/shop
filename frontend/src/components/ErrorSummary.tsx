import type { Ref } from 'react'
import { Icon } from './Icon'

interface ErrorSummaryProps {
  ref: Ref<HTMLDivElement>
  heading: string
  errors: { fieldId: string; text: string }[]
}

/** Lists what to fix above a form. Each error leads to its field. */
export function ErrorSummary({ ref, heading, errors }: ErrorSummaryProps) {
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="flex gap-2 rounded-control bg-danger-tint px-4 py-3 text-small text-danger outline-none"
    >
      <Icon>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5M12 16v.5" />
      </Icon>
      <div className="space-y-1">
        <p className="font-bold">{heading}</p>
        <ul className="list-disc space-y-1 pl-4">
          {errors.map(({ fieldId, text }) => (
            <li key={fieldId}>
              <a
                href={`#${fieldId}`}
                onClick={(event) => {
                  event.preventDefault()
                  document.getElementById(fieldId)?.focus()
                }}
                className="text-danger underline"
              >
                {text}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
