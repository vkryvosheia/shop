from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product


def make_product(
    category: Category,
    slug: str,
    price: str,
    *,
    stock: int = 5,
    is_visible: bool = True,
    age_days: int = 60,
) -> Product:
    created_at = datetime.now(UTC).replace(tzinfo=None) - timedelta(days=age_days)
    return Product(
        name=slug,
        slug=slug,
        short_description="Test product",
        category=category,
        price=Decimal(price),
        stock=stock,
        sku=slug.upper(),
        is_visible=is_visible,
        created_at=created_at,
    )


@pytest.fixture
def store(db_session: Session) -> None:
    ceramics = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    textiles = Category(name="Textiles", slug="textiles", position=2, is_visible=True)
    candles = Category(name="Candles", slug="candles", position=3, is_visible=True)
    jewellery = Category(name="Jewellery", slug="jewellery", position=4, is_visible=False)
    db_session.add_all(
        [
            candles,
            make_product(ceramics, "bowl", "550.10", age_days=29),
            make_product(ceramics, "plate", "290.00", stock=0, age_days=1),
            make_product(ceramics, "vase", "960.00", age_days=31),
            # Hidden products would change the range and every count if they were included.
            make_product(ceramics, "hidden-cup", "10.00", is_visible=False, age_days=1),
            make_product(ceramics, "hidden-jug", "5000.00", is_visible=False),
            make_product(textiles, "towel", "120.00"),
            make_product(jewellery, "ring", "9000.00", age_days=1),
        ]
    )
    db_session.commit()


CERAMICS_SUMMARY = {
    "total": 3,
    "price_min": 290.0,
    "price_max": 960.0,
    "in_stock_count": 2,
    "new_count": 2,
}


def test_summary_of_a_category(client: TestClient, store: None):
    response = client.get("/api/product-filters?category=ceramics")

    assert response.status_code == 200
    assert response.json() == CERAMICS_SUMMARY


def test_summary_of_all_products(client: TestClient, store: None):
    response = client.get("/api/product-filters")

    assert response.status_code == 200
    assert response.json() == {
        "total": 4,
        "price_min": 120.0,
        "price_max": 960.0,
        "in_stock_count": 3,
        "new_count": 2,
    }


def test_summary_ignores_other_filters(client: TestClient, store: None):
    response = client.get(
        "/api/product-filters?category=ceramics&price_min=500&in_stock=true&new=true"
    )

    assert response.status_code == 200
    assert response.json() == CERAMICS_SUMMARY


def test_summary_without_products(client: TestClient, store: None):
    response = client.get("/api/product-filters?category=candles")

    assert response.status_code == 200
    assert response.json() == {
        "total": 0,
        "price_min": None,
        "price_max": None,
        "in_stock_count": 0,
        "new_count": 0,
    }


@pytest.mark.parametrize("slug", ["nonexistent", "jewellery"])
def test_unknown_or_hidden_category_is_404(client: TestClient, store: None, slug: str):
    response = client.get(f"/api/product-filters?category={slug}")

    assert response.status_code == 404
    assert response.json() == {"detail": "Category not found"}
