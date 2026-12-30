import { useId, type FocusEventHandler, type ReactNode } from 'react'
import { FormField } from './FormField'
import { controlStyles, getDescribedBy } from './formStyles'

interface SelectFieldProps {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: FocusEventHandler
  error?: string
  /** The options. */
  children: ReactNode
}

export function SelectField({
  id: givenId,
  label,
  value,
  onChange,
  onBlur,
  error,
  children,
}: SelectFieldProps) {
  const generatedId = useId()
  const id = givenId ?? generatedId
  const hasError = error !== undefined

  return (
    <FormField id={id} label={label} error={error}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={hasError}
        aria-describedby={getDescribedBy(id, { error })}
        className={`h-11 cursor-pointer ${controlStyles({ hasError })}`}
      >
        {children}
      </select>
    </FormField>
  )
}
