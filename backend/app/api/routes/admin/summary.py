from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import func, select

from app.api.deps import DbSession
from app.models.category import Category
from app.models.product import Product

router = APIRouter(prefix="/summary")


class AdminSummary(BaseModel):
    products: int
    hidden_products: int
    categories: int


@router.get("", response_model=AdminSummary)
def get_admin_summary(db: DbSession) -> AdminSummary:
    products = select(func.count(Product.id))
    return AdminSummary(
        products=db.scalar(products),
        hidden_products=db.scalar(products.where(Product.is_visible.is_(False))),
        categories=db.scalar(select(func.count(Category.id))),
    )
