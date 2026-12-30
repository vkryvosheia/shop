import type { TextareaHTMLAttributes } from 'react'
import { FormField, type FormFieldProps } from './FormField'
import { controlStyles, getDescribedBy } from './formStyles'

interface TextAreaFieldProps
  extends
    Omit<FormFieldProps, 'children'>,
    Pick<
      TextareaHTMLAttributes<HTMLTextAreaElement>,
      'lang' | 'onBlur' | 'rows'
    > {
  value: string
  onChange: (value: string) => void
}

export function TextAreaField({
  id,
  label,
  isOptional,
  error,
  help,
  aside,
  value,
  onChange,
  ...textAreaProps
}: TextAreaFieldProps) {
  const hasError = error !== undefined

  return (
    <FormField {...{ id, label, isOptional, error, help, aside }}>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={hasError}
        aria-describedby={getDescribedBy(id, { error, help })}
        className={`block py-2 ${controlStyles({ hasError })}`}
        {...textAreaProps}
      />
    </FormField>
  )
}
