import {
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { flushSync } from 'react-dom'
import {
  deleteProductPhoto,
  reorderProductPhotos,
  uploadProductPhotos,
  type ProductPhoto,
} from '../api/admin'
import { checkImages, IMAGE_TYPES } from '../utils/checkImages'
import { getErrorMessages } from '../utils/getFieldErrors'
import { Alert } from './Alert'
import { Badge } from './Badge'
import { Icon } from './Icon'
import { PlusIcon } from './PlusIcon'

const MAX_PHOTOS = 8

interface ProductPhotosProps {
  productId: number
  photos: ProductPhoto[]
  onChange: (photos: ProductPhoto[]) => void
}

/** Adds, orders and removes photos. Every change is saved right away. */
export function ProductPhotos({
  productId,
  photos,
  onChange,
}: ProductPhotosProps) {
  // One change at a time, so the order always fits the photos.
  const [busyWith, setBusyWith] = useState<'upload' | 'change' | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const removeButtons = useRef(new Map<number, HTMLButtonElement>())
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isBusy = busyWith !== null

  const run = async (
    kind: 'upload' | 'change',
    save: () => Promise<void>,
    failure: string,
  ) => {
    setErrors([])
    setBusyWith(kind)
    try {
      await save()
    } catch (error) {
      const messages = getErrorMessages(error)
      setErrors(messages.length > 0 ? messages : [failure])
    }
    setBusyWith(null)
  }

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])]
    // Lets the owner choose the same file again after an error.
    event.target.value = ''
    if (files.length === 0) {
      return
    }

    const problems = checkImages(files)
    const freePlaces = MAX_PHOTOS - photos.length
    if (files.length > freePlaces) {
      problems.push(
        `A product can have at most ${MAX_PHOTOS} photos. You can add ${freePlaces} more.`,
      )
    }
    if (problems.length > 0) {
      setErrors(problems)
      return
    }

    void run(
      'upload',
      async () => onChange(await uploadProductPhotos(productId, files)),
      "Couldn't upload the photos. Check your connection and try again.",
    )
  }

  const handleMove = (
    index: number,
    offset: -1 | 1,
    button: HTMLButtonElement,
  ) => {
    const next = photos.filter((_, other) => other !== index)
    next.splice(index + offset, 0, photos[index])

    flushSync(() => onChange(next))
    // The browser drops the focus when the photo moves.
    button.focus()

    void run(
      'change',
      async () => {
        try {
          onChange(
            await reorderProductPhotos(
              productId,
              next.map(({ id }) => id),
            ),
          )
        } catch (error) {
          onChange(photos)
          throw error
        }
      },
      "Couldn't save the new order. Check your connection and try again.",
    )
  }

  const handleRemove = (index: number) => {
    void run(
      'change',
      async () => {
        await deleteProductPhoto(productId, photos[index].id)
        const rest = photos.filter((_, other) => other !== index)
        flushSync(() => onChange(rest))
        // The pressed button is gone, so go on with the nearest one.
        const nearest = rest[Math.min(index, rest.length - 1)]
        const target = nearest && removeButtons.current.get(nearest.id)
        ;(target ?? fileInputRef.current)?.focus()
      },
      "Couldn't remove the photo. Check your connection and try again.",
    )
  }

  return (
    <div className="space-y-4">
      {errors.length > 0 && (
        <Alert variant="danger">
          {errors.map((error) => (
            <span key={error} className="block wrap-break-word">
              {error}
            </span>
          ))}
        </Alert>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((photo, index) => (
          <li
            key={photo.id}
            className={`relative aspect-square overflow-hidden rounded-card bg-skeleton ${index === 0 ? 'border-2 border-primary' : 'border border-border'}`}
          >
            <img
              src={photo.url}
              alt={`Photo ${index + 1}`}
              className="h-full w-full object-cover"
            />
            {index === 0 && (
              <span className="absolute top-2 left-2 flex">
                <Badge variant="primary">Main</Badge>
              </span>
            )}
            <div className="absolute inset-x-2 bottom-2 flex gap-1">
              <PhotoButton
                label={`Move photo ${index + 1} left`}
                disabled={isBusy || index === 0}
                onClick={(event) => handleMove(index, -1, event.currentTarget)}
              >
                <path d="M14 7l-5 5 5 5" />
              </PhotoButton>
              <PhotoButton
                label={`Move photo ${index + 1} right`}
                disabled={isBusy || index === photos.length - 1}
                onClick={(event) => handleMove(index, 1, event.currentTarget)}
              >
                <path d="M10 7l5 5-5 5" />
              </PhotoButton>
              <PhotoButton
                ref={(button) => {
                  if (button) {
                    removeButtons.current.set(photo.id, button)
                  } else {
                    removeButtons.current.delete(photo.id)
                  }
                }}
                label={`Remove photo ${index + 1}`}
                disabled={isBusy}
                onClick={() => handleRemove(index)}
                className="ml-auto text-danger"
              >
                <path d="M7 7l10 10M17 7L7 17" />
              </PhotoButton>
            </div>
          </li>
        ))}

        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-upload-border text-button text-primary hover:bg-primary-tint has-focus-visible:outline-3 has-focus-visible:outline-focus-ring has-disabled:cursor-default has-disabled:text-muted">
              <PlusIcon className="h-6 w-6" />
              <span role="status">
                {busyWith === 'upload' ? 'Uploading…' : 'Add photos'}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Add photos"
                accept={IMAGE_TYPES.join(',')}
                multiple
                disabled={isBusy}
                onChange={handleFiles}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
    </div>
  )
}

interface PhotoButtonProps {
  ref?: Ref<HTMLButtonElement>
  label: string
  disabled: boolean
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  className?: string
  /** The shapes of the icon. */
  children: ReactNode
}

function PhotoButton({
  ref,
  label,
  disabled,
  onClick,
  className = 'text-ink',
  children,
}: PhotoButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      // A really disabled button would lose the focus.
      aria-disabled={disabled}
      onClick={(event) => {
        if (!disabled) {
          onClick(event)
        }
      }}
      className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control bg-surface hover:bg-ground aria-disabled:cursor-default aria-disabled:text-disabled ${className}`}
    >
      <Icon className="h-4 w-4">{children}</Icon>
    </button>
  )
}
