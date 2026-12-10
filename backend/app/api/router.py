from fastapi import APIRouter

from app.api.routes import categories, health, products

# Every API endpoint lives under /api. Feature routers are defined in
# app/api/routes/ and included here.
api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(categories.router)
api_router.include_router(products.router)
