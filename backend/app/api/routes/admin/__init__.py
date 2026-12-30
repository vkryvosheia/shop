from fastapi import APIRouter

from app.api.routes.admin import categories, photos, products, summary

# The admin area's endpoints. They are open to anyone for now: signing in is a
# separate, later decision.
router = APIRouter(prefix="/admin", tags=["Admin"])
router.include_router(summary.router)
router.include_router(products.router)
router.include_router(photos.router)
router.include_router(categories.router)
