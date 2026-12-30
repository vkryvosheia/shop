const baseStyles =
  'inline-flex items-center justify-center gap-2 rounded-control text-button font-bold transition-colors disabled:bg-border disabled:text-muted'

const variantStyles = {
  primary: 'bg-primary text-primary-contrast hover:bg-primary-hover',
  secondary: 'border border-border bg-surface text-ink hover:bg-ground',
  danger: 'bg-danger text-primary-contrast hover:bg-danger/90',
  // For actions that shouldn't stand out.
  text: 'text-primary hover:text-primary-hover',
  dangerText: 'text-danger hover:bg-danger-tint',
  disabled: 'border border-border bg-ground text-disabled',
}

const sizeStyles = {
  default: 'h-11 px-6',
  // Only for dense admin tables.
  small: 'h-9 px-3',
}

export type ButtonVariant = Exclude<keyof typeof variantStyles, 'disabled'>
export type ButtonSize = keyof typeof sizeStyles

export function buttonStyles(
  variant: keyof typeof variantStyles,
  size: ButtonSize = 'default',
): string {
  return `${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]}`
}
