import { Icon } from './Icon'

export function PlusIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <Icon className={className}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  )
}
