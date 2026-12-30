from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import InstrumentedAttribute, Session, selectinload

from app.api.deps import DbSession, MediaDir
from app.api.routes.products import SearchText
from app.api.validation import Slug, blank_to_none, field_error, raise_field_errors, reject_null
from app.core.media import delete_media_files, media_url
from app.core.slugs import make_unique_slug, slugify
from app.models.category import Category
from app.models.product import Product

router = APIRouter(prefix="/products")

StockFilter = Literal["in_stock", "low", "out"]

STOCK_CONDITIONS: dict[StockFilter, ColumnElement[bool]] = {
    "in_stock": Product.stock > 0,
    "low": Product.stock.between(1, 3),
    "out": Product.stock == 0,
}


class AdminProductCategory(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


class AdminProductListItem(BaseModel):
    id: int
    name: str
    sku: str
    price: float
    stock: int
    is_visible: bool
    main_photo_url: str | None
    category: AdminProductCategory


class AdminProductListResponse(BaseModel):
    items: list[AdminProductListItem]
    total: int
    page: int
    page_size: int
    pages: int


class AdminPhoto(BaseModel):
    id: int
    url: str
    position: int


class AdminProduct(BaseModel):
    id: int
    name: str
    slug: str
    short_description: str
    description: str | None
    category_id: int
    price: float
    stock: int
    sku: str
    is_visible: bool
    photos: list[AdminPhoto]
    created_at: datetime
    updated_at: datetime


ProductName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
ProductSlug = Annotated[Slug, Field(max_length=220)]
ShortDescription = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
Price = Annotated[Decimal, Field(gt=0, max_digits=10, decimal_places=2)]
# The upper limit is the largest number the database column holds.
Stock = Annotated[int, Field(ge=0, le=2_147_483_647)]
Sku = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]


class ProductCreate(BaseModel):
    name: ProductName
    slug: ProductSlug | None = Field(
        default=None, description="Made from the name when it's empty."
    )
    short_description: ShortDescription
    description: str | None = None
    category_id: int
    price: Price
    stock: Stock
    sku: Sku
    is_visible: bool = False

    _blank_texts = field_validator("slug", "description", mode="before")(blank_to_none)


class ProductUpdate(BaseModel):
    """Only the fields that were sent are changed."""

    name: ProductName | None = None
    slug: ProductSlug | None = Field(
        default=None, description="Made from the name when it's sent empty."
    )
    short_description: ShortDescription | None = None
    description: str | None = None
    category_id: int | None = None
    price: Price | None = None
    stock: Stock | None = None
    sku: Sku | None = None
    is_visible: bool | None = None

    _blank_texts = field_validator("slug", "description", mode="before")(blank_to_none)
    # Defaults aren't validated, so this only sees a null that was sent.
    _no_nulls = field_validator(
        "name",
        "short_description",
        "category_id",
        "price",
        "stock",
        "sku",
        "is_visible",
        mode="before",
    )(reject_null)


class VisibilityUpdate(BaseModel):
    ids: Annotated[list[int], Field(min_length=1)]
    is_visible: bool


class VisibilityUpdateResult(BaseModel):
    updated: int


def get_product(db: Session, product_id: int, lock: bool = False) -> Product:
    """Find a product or answer 404. With `lock`, others wait to change it."""
    product = db.get(Product, product_id, with_for_update=lock)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


def _is_taken(
    db: Session, column: InstrumentedAttribute[str], value: str, except_id: int | None
) -> bool:
    query = select(Product.id).where(column == value)
    if except_id is not None:
        query = query.where(Product.id != except_id)
    return db.scalar(query) is not None


def _check_with_database(
    db: Session, values: dict[str, Any], name: str, product_id: int | None = None
) -> None:
    """Check the rules that need the database, and fill in an empty slug.

    `values` are the fields to save. `product_id` is the product they belong
    to, unless it's a new one.
    """
    errors = []

    if "slug" in values:
        slug = values["slug"]
        if slug is None:
            if base := slugify(name):
                values["slug"] = make_unique_slug(
                    base, lambda candidate: _is_taken(db, Product.slug, candidate, product_id)
                )
            else:
                message = "This name can't be turned into a URL, so enter one"
                errors.append(field_error("slug", message))
        elif _is_taken(db, Product.slug, slug, product_id):
            errors.append(field_error("slug", "This URL is already used by another product"))

    if "category_id" in values and db.get(Category, values["category_id"]) is None:
        errors.append(field_error("category_id", "This category doesn't exist"))

    if "sku" in values and _is_taken(db, Product.sku, values["sku"], product_id):
        errors.append(field_error("sku", "This SKU is already used by another product"))

    if errors:
        raise_field_errors(*errors)


def to_admin_photos(product: Product) -> list[AdminPhoto]:
    return [
        AdminPhoto(id=photo.id, url=media_url(photo.file_path), position=photo.position)
        for photo in product.photos
    ]


def _to_admin_product(product: Product) -> AdminProduct:
    return AdminProduct(
        id=product.id,
        name=product.name,
        slug=product.slug,
        short_description=product.short_description,
        description=product.description,
        category_id=product.category_id,
        price=float(product.price),
        stock=product.stock,
        sku=product.sku,
        is_visible=product.is_visible,
        photos=to_admin_photos(product),
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


@router.get("", response_model=AdminProductListResponse)
def get_admin_products(
    db: DbSession,
    q: SearchText = None,
    category_id: int | None = None,
    stock: StockFilter | None = None,
    visibility: Literal["visible", "hidden"] | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> AdminProductListResponse:
    """List products, including hidden ones and those in hidden categories."""
    query = select(Product)
    if q is not None and (text := q.strip()):
        query = query.where(
            or_(
                Product.name.contains(text, autoescape=True),
                Product.sku.contains(text, autoescape=True),
            )
        )
    if category_id is not None:
        query = query.where(Product.category_id == category_id)
    if stock is not None:
        query = query.where(STOCK_CONDITIONS[stock])
    if visibility is not None:
        query = query.where(Product.is_visible.is_(visibility == "visible"))

    total = db.scalar(query.with_only_columns(func.count(Product.id)))
    products = db.scalars(
        query.options(selectinload(Product.category), selectinload(Product.photos))
        .order_by(Product.created_at.desc(), Product.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return AdminProductListResponse(
        items=[
            AdminProductListItem(
                id=product.id,
                name=product.name,
                sku=product.sku,
                price=float(product.price),
                stock=product.stock,
                is_visible=product.is_visible,
                main_photo_url=media_url(product.photos[0].file_path) if product.photos else None,
                category=AdminProductCategory.model_validate(product.category),
            )
            for product in products
        ],
        total=total,
        page=page,
        page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )


@router.post("", response_model=AdminProduct, status_code=201)
def create_product(db: DbSession, data: ProductCreate) -> AdminProduct:
    values = data.model_dump()
    _check_with_database(db, values, name=data.name)

    product = Product(**values)
    db.add(product)
    try:
        db.commit()
    except IntegrityError:
        # Another request took the slug or the SKU after they were checked.
        db.rollback()
        _check_with_database(db, data.model_dump(), name=data.name)
        raise
    return _to_admin_product(product)


@router.post("/visibility", response_model=VisibilityUpdateResult)
def update_visibility(db: DbSession, data: VisibilityUpdate) -> VisibilityUpdateResult:
    """Show or hide several products. If any id is unknown, nothing changes."""
    ids = set(data.ids)
    products = db.scalars(select(Product).where(Product.id.in_(ids))).all()
    if len(products) != len(ids):
        raise HTTPException(status_code=404, detail="Some of the products don't exist")

    for product in products:
        product.is_visible = data.is_visible
    db.commit()
    return VisibilityUpdateResult(updated=len(products))


@router.get("/{product_id}", response_model=AdminProduct)
def get_admin_product(db: DbSession, product_id: int) -> AdminProduct:
    return _to_admin_product(get_product(db, product_id))


@router.patch("/{product_id}", response_model=AdminProduct)
def update_product(db: DbSession, product_id: int, data: ProductUpdate) -> AdminProduct:
    product = get_product(db, product_id)
    name = data.name or product.name
    values = data.model_dump(exclude_unset=True)
    _check_with_database(db, values, name, product_id)

    for field, value in values.items():
        setattr(product, field, value)
    try:
        db.commit()
    except IntegrityError:
        # Another request took the slug or the SKU after they were checked.
        db.rollback()
        _check_with_database(db, data.model_dump(exclude_unset=True), name, product_id)
        raise
    return _to_admin_product(product)


@router.delete("/{product_id}", status_code=204)
def delete_product(db: DbSession, media_dir: MediaDir, product_id: int) -> None:
    """Delete a product for good, together with its photos and their files."""
    product = get_product(db, product_id, lock=True)
    paths = [photo.file_path for photo in product.photos]
    db.delete(product)
    db.commit()
    delete_media_files(media_dir, paths)
