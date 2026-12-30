from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import ColumnElement, Select, func, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import DbSession
from app.core.media import media_url
from app.models.category import Category
from app.models.product import Product

NEW_PRODUCT_DAYS = 30

ProductSort = Literal["newest", "price_asc", "price_desc", "name_asc"]

# Every order ends with the id, so equal products keep the same order on every page.
SORT_ORDERS: dict[ProductSort, tuple[ColumnElement, ...]] = {
    "newest": (Product.created_at.desc(), Product.id.desc()),
    "price_asc": (Product.price.asc(), Product.id.asc()),
    "price_desc": (Product.price.desc(), Product.id.asc()),
    "name_asc": (Product.name.asc(), Product.id.asc()),
}

router = APIRouter(prefix="/products", tags=["Products"])


class ProductCategorySummary(BaseModel):
    id: int
    name: str
    slug: str

    model_config = ConfigDict(from_attributes=True)


class ProductListItem(BaseModel):
    id: int
    name: str
    slug: str
    price: float
    stock: int
    is_new: bool
    main_photo_url: str | None
    category: ProductCategorySummary


class ProductPhotoItem(BaseModel):
    id: int
    url: str
    position: int


class ProductDetail(BaseModel):
    id: int
    name: str
    slug: str
    short_description: str
    description: str | None
    price: float
    stock: int
    sku: str
    is_new: bool
    created_at: datetime
    category: ProductCategorySummary
    photos: list[ProductPhotoItem]


class ProductListResponse(BaseModel):
    items: list[ProductListItem]
    total: int
    page: int
    page_size: int
    pages: int


def new_product_cutoff() -> datetime:
    """Products created at this moment or later count as new. In UTC, like the database."""
    return (datetime.now(UTC) - timedelta(days=NEW_PRODUCT_DAYS)).replace(tzinfo=None)


def _is_new(created_at: datetime, cutoff: datetime) -> bool:
    if created_at.tzinfo is not None:
        created_at = created_at.astimezone(UTC).replace(tzinfo=None)
    return created_at >= cutoff


# The longest a product name can be.
SearchText = Annotated[str | None, Query(max_length=200)]


def public_products_query(
    db: Session, category_slug: str | None, search: str | None = None
) -> Select[tuple[Product]]:
    """Select the products shoppers can see, in one category or in the whole store.

    `search` keeps the products whose name contains the text, ignoring case.

    Raises a 404 if the category doesn't exist or is hidden.
    """
    query = select(Product).join(Product.category).where(Product.is_visible, Category.is_visible)
    if search is not None and (text := search.strip()):
        # autoescape makes % and _ match only themselves.
        query = query.where(Product.name.contains(text, autoescape=True))
    if category_slug is None:
        return query

    category = db.scalar(
        select(Category).where(Category.slug == category_slug, Category.is_visible)
    )
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")
    return query.where(Product.category_id == category.id)


@router.get("", response_model=ProductListResponse)
def get_public_products(
    db: DbSession,
    q: SearchText = None,
    category: str | None = None,
    price_min: Annotated[Decimal | None, Query(ge=0)] = None,
    price_max: Annotated[Decimal | None, Query(ge=0)] = None,
    in_stock: bool = False,
    new: bool = False,
    sort: ProductSort = "newest",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=48)] = 9,
) -> ProductListResponse:
    query = public_products_query(db, category, search=q)
    cutoff = new_product_cutoff()

    # Shoppers sometimes mix up "From" and "To": use the range they meant.
    if price_min is not None and price_max is not None and price_min > price_max:
        price_min, price_max = price_max, price_min

    if price_min is not None:
        query = query.where(Product.price >= price_min)
    if price_max is not None:
        query = query.where(Product.price <= price_max)
    if in_stock:
        query = query.where(Product.stock > 0)
    if new:
        query = query.where(Product.created_at >= cutoff)

    total = db.execute(query.with_only_columns(func.count(Product.id))).scalar_one()
    pages = (total + page_size - 1) // page_size
    offset = (page - 1) * page_size
    if offset >= total:
        return ProductListResponse(
            items=[], total=total, page=page, page_size=page_size, pages=pages
        )

    page_query = (
        query.options(selectinload(Product.category), selectinload(Product.photos))
        .order_by(*SORT_ORDERS[sort])
        .offset(offset)
        .limit(page_size)
    )
    products = db.scalars(page_query).all()

    items = [
        ProductListItem(
            id=product.id,
            name=product.name,
            slug=product.slug,
            price=float(product.price),
            stock=product.stock,
            is_new=_is_new(product.created_at, cutoff),
            main_photo_url=media_url(product.photos[0].file_path) if product.photos else None,
            category=ProductCategorySummary.model_validate(product.category),
        )
        for product in products
    ]

    return ProductListResponse(
        items=items, total=total, page=page, page_size=page_size, pages=pages
    )


@router.get("/{slug}", response_model=ProductDetail)
def get_public_product(db: DbSession, slug: str) -> ProductDetail:
    query = (
        public_products_query(db, category_slug=None)
        .where(Product.slug == slug)
        .options(selectinload(Product.category), selectinload(Product.photos))
    )
    product = db.scalar(query)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    return ProductDetail(
        id=product.id,
        name=product.name,
        slug=product.slug,
        short_description=product.short_description,
        description=product.description,
        price=float(product.price),
        stock=product.stock,
        sku=product.sku,
        is_new=_is_new(product.created_at, new_product_cutoff()),
        # The database stores UTC without saying so.
        created_at=product.created_at.replace(tzinfo=UTC),
        category=ProductCategorySummary.model_validate(product.category),
        photos=[
            ProductPhotoItem(id=photo.id, url=media_url(photo.file_path), position=photo.position)
            for photo in product.photos
        ],
    )
