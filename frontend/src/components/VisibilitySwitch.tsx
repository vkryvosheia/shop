import { useState } from 'react'
import { Switch } from './Switch'

interface VisibilitySwitchProps {
  name: string
  isVisible: boolean
  /** Saves the new value. It must handle errors itself. */
  onSave: (isVisible: boolean) => Promise<void>
}

/** Saves right away. If that fails, it shows the old value again. */
export function VisibilitySwitch({
  name,
  isVisible,
  onSave,
}: VisibilitySwitchProps) {
  const [saving, setSaving] = useState<boolean | null>(null)

  const handleChange = async (next: boolean) => {
    setSaving(next)
    await onSave(next)
    setSaving(null)
  }

  return (
    <Switch
      checked={saving ?? isVisible}
      onChange={handleChange}
      disabled={saving !== null}
      aria-label={`Visible in store: ${name}`}
    />
  )
}
