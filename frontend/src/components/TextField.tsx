import type { InputHTMLAttributes } from 'react'
import { FormField, type FormFieldProps } from './FormField'
import { controlStyles, getDescribedBy } from './formStyles'

interface TextFieldProps
  extends
    Omit<FormFieldProps, 'children'>,
    Pick<
      InputHTMLAttributes<HTMLInputElement>,
      | 'autoFocus'
      | 'enterKeyHint'
      | 'inputMode'
      | 'lang'
      | 'maxLength'
      | 'onBlur'
      | 'placeholder'
    > {
  value: string
  onChange: (value: string) => void
  /** Fixed text in front of the value, e.g. "/products/". */
  prefix?: string
  isMono?: boolean
}

export function TextField({
  id,
  label,
  isOptional,
  error,
  help,
  aside,
  value,
  onChange,
  prefix,
  isMono,
  ...inputProps
}: TextFieldProps) {
  const hasError = error !== undefined

  return (
    <FormField {...{ id, label, isOptional, error, help, aside }}>
      <div className="flex">
        {prefix && (
          <span
            aria-hidden="true"
            className="flex items-center rounded-l-control border border-r-0 border-border bg-ground px-3 text-small text-muted"
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="text"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={hasError}
          aria-describedby={getDescribedBy(id, { error, help })}
          className={`h-11 ${controlStyles({ hasError, hasPrefix: prefix !== undefined, isMono })}`}
          {...inputProps}
        />
      </div>
    </FormField>
  )
}
