import { ImagePlaceholderIcon } from './ImagePlaceholderIcon'

interface ThumbnailProps {
  src: string | null
  /** Sets the size. */
  className: string
}

/** A small decorative picture in an admin table, or its placeholder. */
export function Thumbnail({ src, className }: ThumbnailProps) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-control bg-skeleton text-muted ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <ImagePlaceholderIcon className="h-5 w-5" />
      )}
    </div>
  )
}
