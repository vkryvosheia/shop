interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** The text next to the switch. */
  label?: string
  /** Names the switch when there is no visible text. */
  'aria-label'?: string
  disabled?: boolean
}

/** For on/off settings. Inside filters use a checkbox instead. */
export function Switch({
  checked,
  onChange,
  label,
  'aria-label': ariaLabel,
  disabled = false,
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      // A really disabled button would lose the focus while saving.
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) {
          onChange(!checked)
        }
      }}
      className="inline-flex h-11 min-w-11 cursor-pointer items-center gap-3 rounded-control text-body text-ink aria-disabled:cursor-default aria-disabled:opacity-50"
    >
      <span
        className={`flex h-6 w-10 shrink-0 items-center rounded-full px-0.5 transition-colors ${checked ? 'bg-primary' : 'bg-switch-off'}`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-surface transition-transform ${checked ? 'translate-x-4' : ''}`}
        />
      </span>
      {label}
    </button>
  )
}
