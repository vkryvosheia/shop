import { Icon } from './Icon'

interface DeleteIconButtonProps {
  /** What it deletes. */
  name: string
  onClick: () => void
}

/** The delete button of a row in an admin table. */
export function DeleteIconButton({ name, onClick }: DeleteIconButtonProps) {
  return (
    <button
      type="button"
      aria-label={`Delete ${name}`}
      onClick={onClick}
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-danger hover:bg-danger-tint"
    >
      <Icon className="h-5 w-5">
        <path d="M5 7h14M10 7V4.5h4V7M7 7l.75 12.5h8.5L17 7M10.5 10.5v6M13.5 10.5v6" />
      </Icon>
    </button>
  )
}
