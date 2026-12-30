from typing import Annotated, NoReturn

from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, StringConstraints, field_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import DbSession, MediaDir
from app.api.validation import Slug, blank_to_none, field_error, raise_field_errors, reject_null
from app.core.images import InvalidImageError, read_image
from app.core.media import delete_media_files, media_url, save_media_file
from app.core.slugs import make_unique_slug, slugify
from app.models.category import Category
from app.models.product import Product

router = APIRouter(prefix="/categories")

CategoryName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]
CategorySlug = Annotated[Slug, Field(max_length=120)]


class AdminCategory(BaseModel):
    id: int
    name: str
    slug: str
    image_url: str | None
    position: int
    is_visible: bool
    product_count: int


class CategoryCreate(BaseModel):
    name: CategoryName
    slug: CategorySlug | None = Field(
        default=None, description="Made from the name when it's empty."
    )
    is_visible: bool = False

    _blank_slug = field_validator("slug", mode="before")(blank_to_none)


class CategoryUpdate(BaseModel):
    """Only the fields that were sent are changed."""

    name: CategoryName | None = None
    slug: CategorySlug | None = None
    is_visible: bool | None = None

    # Defaults aren't validated, so this only sees a null that was sent.
    _no_nulls = field_validator("name", "slug", "is_visible", mode="before")(reject_null)


class CategoryOrder(BaseModel):
    ids: list[int] = Field(description="Every category id once, in the new order.")


def _get_category(db: Session, category_id: int) -> Category:
    category = db.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")
    return category


def _count_products(db: Session, category_id: int) -> int:
    query = select(func.count(Product.id)).where(Product.category_id == category_id)
    return db.scalar(query) or 0


def _is_slug_taken(db: Session, slug: str, except_id: int | None = None) -> bool:
    query = select(Category.id).where(Category.slug == slug)
    if except_id is not None:
        query = query.where(Category.id != except_id)
    return db.scalar(query) is not None


def _raise_slug_taken() -> NoReturn:
    raise_field_errors(field_error("slug", "This URL is already used by another category"))


def _save(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        # Another request took the slug after it was checked.
        db.rollback()
        _raise_slug_taken()


def _to_admin_category(category: Category, product_count: int) -> AdminCategory:
    return AdminCategory(
        id=category.id,
        name=category.name,
        slug=category.slug,
        image_url=media_url(category.image_path) if category.image_path else None,
        position=category.position,
        is_visible=category.is_visible,
        product_count=product_count,
    )


@router.get("", response_model=list[AdminCategory])
def get_admin_categories(db: DbSession) -> list[AdminCategory]:
    """List every category by position. `product_count` includes hidden products."""
    query = (
        select(Category, func.count(Product.id))
        .outerjoin(Product, Product.category_id == Category.id)
        .group_by(Category.id)
        .order_by(Category.position, Category.id)
    )
    return [_to_admin_category(category, count) for category, count in db.execute(query)]


@router.post("", response_model=AdminCategory, status_code=201)
def create_category(db: DbSession, data: CategoryCreate) -> AdminCategory:
    slug = data.slug
    if slug is None:
        base = slugify(data.name)
        if not base:
            raise_field_errors(
                field_error("slug", "This name can't be turned into a URL, so enter one")
            )
        slug = make_unique_slug(base, lambda candidate: _is_slug_taken(db, candidate))
    elif _is_slug_taken(db, slug):
        _raise_slug_taken()

    last_position = db.scalar(select(func.max(Category.position))) or 0
    category = Category(
        name=data.name, slug=slug, is_visible=data.is_visible, position=last_position + 1
    )
    db.add(category)
    _save(db)
    return _to_admin_category(category, product_count=0)


@router.put("/order", response_model=list[AdminCategory])
def reorder_categories(db: DbSession, data: CategoryOrder) -> list[AdminCategory]:
    """Set the positions to 1…n in the order of the ids."""
    categories = {category.id: category for category in db.scalars(select(Category))}
    if sorted(data.ids) != sorted(categories):
        raise_field_errors(field_error("ids", "Send the id of every category exactly once"))

    for position, category_id in enumerate(data.ids, start=1):
        categories[category_id].position = position
    db.commit()
    return get_admin_categories(db)


@router.patch("/{category_id}", response_model=AdminCategory)
def update_category(db: DbSession, category_id: int, data: CategoryUpdate) -> AdminCategory:
    category = _get_category(db, category_id)
    if data.slug is not None and _is_slug_taken(db, data.slug, except_id=category_id):
        _raise_slug_taken()

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(category, field, value)
    _save(db)

    return _to_admin_category(category, _count_products(db, category_id))


@router.put("/{category_id}/image", response_model=AdminCategory)
def set_category_image(
    db: DbSession, media_dir: MediaDir, category_id: int, file: UploadFile
) -> AdminCategory:
    """Set the image of the home page tile. The previous file is deleted.

    The tile crops the image to 4:3, so any proportions are accepted.
    """
    category = _get_category(db, category_id)
    try:
        image = read_image(file)
    except InvalidImageError as error:
        raise_field_errors(field_error("file", f"{file.filename}: {error}"))

    old_path = category.image_path
    new_path = save_media_file(
        media_dir, f"categories/{category_id}", image.content, image.extension
    )
    try:
        category.image_path = new_path
        db.commit()
    except Exception:
        db.rollback()
        delete_media_files(media_dir, [new_path])
        raise
    if old_path:
        delete_media_files(media_dir, [old_path])
    return _to_admin_category(category, _count_products(db, category_id))


class CategoryNotEmpty(BaseModel):
    detail: str = "Category still has products"
    product_count: int


@router.delete(
    "/{category_id}",
    status_code=204,
    response_model=None,
    responses={409: {"model": CategoryNotEmpty}},
)
def delete_category(db: DbSession, media_dir: MediaDir, category_id: int) -> JSONResponse | None:
    """Delete an empty category, with its image. The others close the gap."""
    category = _get_category(db, category_id)
    image_path = category.image_path

    if _count_products(db, category_id) == 0:
        others = db.scalars(
            select(Category)
            .where(Category.id != category_id)
            .order_by(Category.position, Category.id)
        )
        for position, other in enumerate(others, start=1):
            other.position = position
        try:
            db.delete(category)
            db.commit()
        except IntegrityError:
            # A product was added after they were counted.
            db.rollback()
        else:
            delete_media_files(media_dir, [image_path] if image_path else [])
            return None

    content = CategoryNotEmpty(product_count=_count_products(db, category_id))
    return JSONResponse(status_code=409, content=content.model_dump())
