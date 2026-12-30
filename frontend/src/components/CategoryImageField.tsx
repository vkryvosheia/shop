import { useId, useRef, useState, type ChangeEvent } from 'react'
import { uploadCategoryImage, type AdminCategory } from '../api/admin'
import { checkImages, IMAGE_TYPES } from '../utils/checkImages'
import { getErrorMessages } from '../utils/getFieldErrors'
import { Button } from './Button'
import { Thumbnail } from './Thumbnail'

interface CategoryImageFieldProps {
  /** Null for a new category, which has to be saved first. */
  category: AdminCategory | null
  onUploaded: (category: AdminCategory) => void
}

/** The image of the home page tile. A chosen file is saved right away. */
export function CategoryImageField({
  category,
  onUploaded,
}: CategoryImageFieldProps) {
  const labelId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!category || !file) {
      return
    }
    const [problem] = checkImages([file])
    // Lets the owner choose the same file again after an error.
    event.target.value = ''
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setIsUploading(true)
    try {
      onUploaded(await uploadCategoryImage(category.id, file))
    } catch (failure) {
      setError(
        getErrorMessages(failure).at(0) ??
          "Couldn't upload the image. Check your connection and try again.",
      )
    }
    setIsUploading(false)
  }

  return (
    <div role="group" aria-labelledby={labelId} className="space-y-2">
      <p id={labelId} className="text-small font-bold text-ink">
        Image on the home page
      </p>
      {category ? (
        <div className="flex items-center gap-3">
          <Thumbnail src={category.image_url} className="aspect-4/3 w-24" />
          <div className="space-y-1">
            <Button
              type="button"
              variant="secondary"
              size="small"
              // A really disabled button would lose the focus.
              aria-disabled={isUploading}
              onClick={() => {
                if (!isUploading) {
                  inputRef.current?.click()
                }
              }}
            >
              {isUploading
                ? 'Uploading…'
                : category.image_url
                  ? 'Replace image'
                  : 'Add image'}
            </Button>
            <p className="text-small text-muted">4:3, JPG or PNG</p>
          </div>
          <input
            ref={inputRef}
            type="file"
            aria-label="Image file"
            accept={IMAGE_TYPES.join(',')}
            onChange={handleFile}
            className="hidden"
          />
        </div>
      ) : (
        <p className="text-small text-muted">
          Save the category first, then add an image.
        </p>
      )}
      {error && (
        <p role="alert" className="text-small wrap-break-word text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
