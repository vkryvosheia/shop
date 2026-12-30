interface ControlStylesOptions {
  hasError?: boolean
  /** The field has a fixed text in front, e.g. "/products/". */
  hasPrefix?: boolean
  /** For codes and URLs. */
  isMono?: boolean
}

/** The look of inputs, selects and text areas. The height is up to the field. */
export function controlStyles({
  hasError = false,
  hasPrefix = false,
  isMono = false,
}: ControlStylesOptions = {}): string {
  return [
    'w-full min-w-0 bg-surface px-3 text-ink placeholder:text-muted',
    hasError ? 'border-2 border-danger' : 'border border-border',
    hasPrefix ? 'rounded-r-control' : 'rounded-control',
    isMono ? 'font-mono text-mono' : 'text-body',
  ].join(' ')
}

/** Connects a field to its error and help text for screen readers. */
export function getDescribedBy(
  id: string,
  texts: { error?: string; help?: string },
): string | undefined {
  const ids = [texts.error && `${id}-error`, texts.help && `${id}-help`]
  return ids.filter(Boolean).join(' ') || undefined
}
