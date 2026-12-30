interface RowCheckboxProps {
  /** Names the checkbox for screen readers. */
  label: string
  checked: boolean
  /** Some of the rows it stands for are selected, but not all. */
  isPartlyChecked?: boolean
  onChange: (checked: boolean) => void
}

/** Selects one row of an admin table, or all of them. */
export function RowCheckbox({
  label,
  checked,
  isPartlyChecked = false,
  onChange,
}: RowCheckboxProps) {
  return (
    // The label makes the area to press larger than the box.
    <label className="flex h-11 w-11 cursor-pointer items-center justify-center">
      <input
        ref={(input) => {
          if (input) {
            input.indeterminate = isPartlyChecked
          }
        }}
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 cursor-pointer accent-primary"
      />
    </label>
  )
}
