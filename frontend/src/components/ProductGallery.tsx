import { useState, type ReactNode } from 'react'
import type { Product } from '../api/products'
import { Icon } from './Icon'
import { ImagePlaceholderIcon } from './ImagePlaceholderIcon'

interface ProductGalleryProps {
  name: string
  photos: Product['photos']
  /** For products that are out of stock. */
  isFaded: boolean
}

/** The photos of a product: a large one, and thumbnails to choose it. */
export function ProductGallery({ name, photos, isFaded }: ProductGalleryProps) {
  const [index, setIndex] = useState(0)
  const photo = photos.at(index)
  const hasSeveral = photos.length > 1

  // Goes round: after the last photo comes the first one.
  const step = (offset: -1 | 1) =>
    setIndex((index + offset + photos.length) % photos.length)

  return (
    <div className="space-y-3">
      <div className="relative">
        <div
          className={`aspect-square overflow-hidden rounded-card bg-skeleton ${isFaded ? 'opacity-50' : ''}`}
        >
          {photo ? (
            <img
              src={photo.url}
              alt={`${name}, photo ${index + 1} of ${photos.length}`}
              lang="uk"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted">
              <ImagePlaceholderIcon className="h-12 w-12" />
            </div>
          )}
        </div>

        {hasSeveral && (
          <>
            <ArrowButton
              label="Previous photo"
              onClick={() => step(-1)}
              className="left-4"
            >
              <path d="M14 7l-5 5 5 5" />
            </ArrowButton>
            <ArrowButton
              label="Next photo"
              onClick={() => step(1)}
              className="right-4"
            >
              <path d="M10 7l5 5-5 5" />
            </ArrowButton>
            <p
              role="status"
              className="absolute right-4 bottom-4 rounded-control bg-ink px-2 py-1 text-badge text-primary-contrast"
            >
              {index + 1} / {photos.length}
            </p>
          </>
        )}
      </div>

      {hasSeveral && (
        <ul className="grid grid-cols-4 gap-3">
          {photos.map(({ id, url }, position) => (
            <li key={id}>
              <button
                type="button"
                aria-label={`Show photo ${position + 1}`}
                aria-current={position === index || undefined}
                onClick={() => setIndex(position)}
                className={`block aspect-square w-full cursor-pointer overflow-hidden rounded-control bg-skeleton ${position === index ? 'border-2 border-primary' : 'border border-border'}`}
              >
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface ArrowButtonProps {
  label: string
  onClick: () => void
  /** Sets the side. */
  className: string
  /** The shapes of the icon. */
  children: ReactNode
}

function ArrowButton({
  label,
  onClick,
  className,
  children,
}: ArrowButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-ground ${className}`}
    >
      <Icon className="h-5 w-5">{children}</Icon>
    </button>
  )
}
