from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import DbSession
from app.models.category import Category
from app.models.product import Product

NEW_PRODUCT_DAYS = 30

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


class ProductListResponse(BaseModel):
    items: list[ProductListItem]
    total: int


def _is_new(created_at: datetime, cutoff: datetime) -> bool:
    if created_at.tzinfo is not None:
        created_at = created_at.astimezone(UTC).replace(tzinfo=None)
    return created_at >= cutoff


def _media_url(file_path: str | None) -> str | None:
    if not file_path:
        return None
    return f"/api/media/{file_path.lstrip('/')}"


@router.get("", response_model=ProductListResponse)
def get_public_products(
    db: DbSession,
    category: str | None = None,
    price_min: Annotated[Decimal | None, Query(ge=0)] = None,
    price_max: Annotated[Decimal | None, Query(ge=0)] = None,
    in_stock: bool = False,
    new: bool = False,
) -> ProductListResponse:
    category_id: int | None = None
    if category is not None:
        cat = db.scalar(select(Category).where(Category.slug == category, Category.is_visible))
        if cat is None:
            raise HTTPException(status_code=404, detail="Category not found")
        category_id = cat.id

    cutoff = (datetime.now(UTC) - timedelta(days=NEW_PRODUCT_DAYS)).replace(tzinfo=None)

    query = (
        select(Product)
        .join(Product.category)
        .options(selectinload(Product.category), selectinload(Product.photos))
        .where(Product.is_visible, Category.is_visible)
    )
    if category_id is not None:
        query = query.where(Product.category_id == category_id)
    if price_min is not None:
        query = query.where(Product.price >= price_min)
    if price_max is not None:
        query = query.where(Product.price <= price_max)
    if in_stock:
        query = query.where(Product.stock > 0)
    if new:
        query = query.where(Product.created_at >= cutoff)

    query = query.order_by(Product.created_at.desc(), Product.id.desc())
    products = db.scalars(query).all()

    items = [
        ProductListItem(
            id=product.id,
            name=product.name,
            slug=product.slug,
            price=float(product.price),
            stock=product.stock,
            is_new=_is_new(product.created_at, cutoff),
            main_photo_url=_media_url(product.photos[0].file_path if product.photos else None),
            category=ProductCategorySummary.model_validate(product.category),
        )
        for product in products
    ]

    return ProductListResponse(items=items, total=len(items))
