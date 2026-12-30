from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import case, func

from app.api.deps import DbSession
from app.api.routes.products import SearchText, new_product_cutoff, public_products_query
from app.models.product import Product

# Not under /products: "/products/summary" would clash with "/products/{slug}".
router = APIRouter(prefix="/product-filters", tags=["Products"])


class ProductFilterSummary(BaseModel):
    total: int
    price_min: float | None
    price_max: float | None
    in_stock_count: int
    new_count: int


@router.get("", response_model=ProductFilterSummary)
def get_product_filter_summary(
    db: DbSession, q: SearchText = None, category: str | None = None
) -> ProductFilterSummary:
    query = public_products_query(db, category, search=q).with_only_columns(
        func.count(Product.id).label("total"),
        func.min(Product.price).label("price_min"),
        func.max(Product.price).label("price_max"),
        # COUNT skips NULL, which is what CASE gives when the condition is false.
        func.count(case((Product.stock > 0, 1))).label("in_stock_count"),
        func.count(case((Product.created_at >= new_product_cutoff(), 1))).label("new_count"),
    )
    summary = db.execute(query).one()

    return ProductFilterSummary.model_validate(summary, from_attributes=True)
