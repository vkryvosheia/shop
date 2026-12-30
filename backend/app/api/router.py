from fastapi import APIRouter

from app.api.routes import admin, categories, health, product_filters, products

# Every API endpoint lives under /api. Feature routers are defined in
# app/api/routes/ and included here.
api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(categories.router)
api_router.include_router(products.router)
api_router.include_router(product_filters.router)
api_router.include_router(admin.router)
