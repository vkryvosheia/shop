import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Alert } from './Alert'
import { Button } from './Button'

interface ConfirmDialogProps {
  heading: string
  /** What will happen, in a sentence or two. */
  children: ReactNode
  /** The text of the button that does it, e.g. "Delete product". */
  confirmLabel: string
  /** The text of the same button while it runs. */
  busyLabel: string
  /** Shown in the dialog when onConfirm rejects. */
  errorMessage: string
  onConfirm: () => Promise<void>
  onClose: () => void
}

/**
 * Asks before something that can't be undone. Render it to open it. The
 * browser keeps the focus inside and gives it back when the dialog closes.
 */
export function ConfirmDialog({
  heading,
  children,
  confirmLabel,
  busyLabel,
  errorMessage,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingId = useId()
  const textId = useId()
  const [isBusy, setIsBusy] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  // A layout effect, so the dialog closes while it's still on the page.
  // Otherwise the browser wouldn't give the focus back.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const handleConfirm = async () => {
    setHasFailed(false)
    setIsBusy(true)
    try {
      await onConfirm()
    } catch {
      setHasFailed(true)
      setIsBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      aria-describedby={textId}
      // Esc. While it runs, the dialog waits for the result.
      onCancel={(event) => {
        event.preventDefault()
        if (!isBusy) {
          onClose()
        }
      }}
      // Browsers let a second Esc close the dialog anyway.
      onClose={(event) => {
        if (!event.currentTarget.open) {
          onClose()
        }
      }}
      className="m-auto w-11/12 max-w-120 rounded-card bg-surface p-6 text-ink shadow-raised backdrop:bg-ink/48 sm:p-8"
    >
      <div className="space-y-4">
        <h2 id={headingId} className="text-h2">
          {heading}
        </h2>
        <p id={textId} className="text-body wrap-break-word text-muted">
          {children}
        </p>
        {hasFailed && <Alert variant="danger">{errorMessage}</Alert>}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" disabled={isBusy} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" disabled={isBusy} onClick={handleConfirm}>
            {isBusy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
