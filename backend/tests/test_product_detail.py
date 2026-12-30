from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product
from app.models.product_photo import ProductPhoto


def make_product(category: Category, slug: str, **values) -> Product:
    defaults = {
        "name": slug,
        "short_description": "Test product",
        "price": Decimal("100.00"),
        "stock": 1,
        "sku": slug.upper(),
        "is_visible": True,
    }
    return Product(slug=slug, category=category, **(defaults | values))


@pytest.fixture
def ceramics(db_session: Session) -> Category:
    category = Category(name="Кераміка", slug="ceramics", position=1, is_visible=True)
    db_session.add(category)
    db_session.flush()
    return category


def test_product_with_all_details(client: TestClient, db_session: Session, ceramics: Category):
    created_at = (datetime.now(UTC) - timedelta(days=5)).replace(tzinfo=None, microsecond=0)
    second = ProductPhoto(file_path="products/42/second.jpg", position=2)
    first = ProductPhoto(file_path="products/42/first.jpg", position=1)
    product = make_product(
        ceramics,
        "jug",
        name="Глечик ручної роботи, 1 л",
        short_description="Глечик з червоної глини",
        description="Перший абзац.\n\nДругий абзац.",
        price=Decimal("780.50"),
        stock=3,
        sku="CER-0142",
        created_at=created_at,
        photos=[second, first],
    )
    db_session.add(product)
    db_session.commit()
    # Otherwise the photos would come from memory, in the order given above.
    db_session.expire_all()

    response = client.get("/api/products/jug")

    assert response.status_code == 200
    assert response.json() == {
        "id": product.id,
        "name": "Глечик ручної роботи, 1 л",
        "slug": "jug",
        "short_description": "Глечик з червоної глини",
        "description": "Перший абзац.\n\nДругий абзац.",
        "price": 780.5,
        "stock": 3,
        "sku": "CER-0142",
        "is_new": True,
        "created_at": f"{created_at.isoformat()}Z",
        "category": {"id": ceramics.id, "name": "Кераміка", "slug": "ceramics"},
        "photos": [
            {"id": first.id, "url": "/api/media/products/42/first.jpg", "position": 1},
            {"id": second.id, "url": "/api/media/products/42/second.jpg", "position": 2},
        ],
    }


def test_older_product_without_description_or_photos(
    client: TestClient, db_session: Session, ceramics: Category
):
    db_session.add(make_product(ceramics, "bowl", created_at=datetime(2026, 1, 1)))
    db_session.commit()

    product = client.get("/api/products/bowl").json()

    assert product["description"] is None
    assert product["photos"] == []
    assert product["is_new"] is False


@pytest.mark.parametrize("slug", ["nonexistent", "hidden-cup", "ring"])
def test_missing_or_hidden_product_is_404(
    client: TestClient, db_session: Session, ceramics: Category, slug: str
):
    jewellery = Category(name="Jewellery", slug="jewellery", position=2, is_visible=False)
    db_session.add_all(
        [make_product(ceramics, "hidden-cup", is_visible=False), make_product(jewellery, "ring")]
    )
    db_session.commit()

    response = client.get(f"/api/products/{slug}")

    assert response.status_code == 404
    assert response.json() == {"detail": "Product not found"}
