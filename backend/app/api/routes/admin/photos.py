from fastapi import APIRouter, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.api.deps import DbSession, MediaDir
from app.api.routes.admin.products import AdminPhoto, get_product, to_admin_photos
from app.api.validation import field_error, raise_field_errors
from app.core.images import InvalidImageError, read_image
from app.core.media import delete_media_files, save_media_file
from app.models.product_photo import ProductPhoto

router = APIRouter(prefix="/products/{product_id}/photos")

MAX_PHOTOS = 8


class PhotoOrder(BaseModel):
    ids: list[int] = Field(description="Every photo id once. The first one is the main photo.")


@router.post("", response_model=list[AdminPhoto], status_code=201)
def upload_photos(
    db: DbSession, media_dir: MediaDir, product_id: int, files: list[UploadFile]
) -> list[AdminPhoto]:
    """Add photos after the existing ones. If any file is wrong, none is saved."""
    product = get_product(db, product_id, lock=True)

    images, errors = [], []
    free_places = MAX_PHOTOS - len(product.photos)
    for number, file in enumerate(files, start=1):
        try:
            if number > free_places:
                raise InvalidImageError(f"a product can have at most {MAX_PHOTOS} photos")
            images.append(read_image(file))
        except InvalidImageError as error:
            errors.append(field_error("files", f"{file.filename}: {error}"))
    if errors:
        raise_field_errors(*errors)

    last_position = max((photo.position for photo in product.photos), default=0)
    paths = []
    try:
        for image in images:
            paths.append(
                save_media_file(media_dir, f"products/{product_id}", image.content, image.extension)
            )
        product.photos.extend(
            ProductPhoto(file_path=path, position=position)
            for position, path in enumerate(paths, start=last_position + 1)
        )
        db.commit()
    except Exception:
        db.rollback()
        delete_media_files(media_dir, paths)
        raise
    return to_admin_photos(product)


@router.put("/order", response_model=list[AdminPhoto])
def reorder_photos(db: DbSession, product_id: int, data: PhotoOrder) -> list[AdminPhoto]:
    product = get_product(db, product_id, lock=True)
    photos = {photo.id: photo for photo in product.photos}
    if sorted(data.ids) != sorted(photos):
        raise_field_errors(field_error("ids", "Send the id of every photo exactly once"))

    for position, photo_id in enumerate(data.ids, start=1):
        photos[photo_id].position = position
    db.commit()
    # Load the photos again, in their new order.
    db.refresh(product, ["photos"])
    return to_admin_photos(product)


@router.delete("/{photo_id}", status_code=204)
def delete_photo(db: DbSession, media_dir: MediaDir, product_id: int, photo_id: int) -> None:
    product = get_product(db, product_id, lock=True)
    photo = next((photo for photo in product.photos if photo.id == photo_id), None)
    if photo is None:
        raise HTTPException(status_code=404, detail="Photo not found")

    path = photo.file_path
    product.photos.remove(photo)
    for position, other in enumerate(product.photos, start=1):
        other.position = position
    db.commit()
    delete_media_files(media_dir, [path])
