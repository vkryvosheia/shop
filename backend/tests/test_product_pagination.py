from datetime import datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product


@pytest.fixture
def product_ids(db_session: Session) -> list[int]:
    category = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    db_session.add(category)
    db_session.flush()

    products = [
        Product(
            name=f"Mug {number}",
            slug=f"mug-{number}",
            short_description="Ceramic mug",
            category_id=category.id,
            price=Decimal("300.00"),
            stock=1 if number <= 10 else 0,
            sku=f"PAG-{number}",
            is_visible=True,
            created_at=datetime(2026, 1, 1),
        )
        for number in range(1, 21)
    ]
    db_session.add_all(products)
    db_session.flush()
    ids = [product.id for product in products]
    db_session.commit()
    return sorted(ids, reverse=True)


def test_get_public_products_defaults_to_first_page(client: TestClient, product_ids: list[int]):
    response = client.get("/api/products")

    assert response.status_code == 200
    data = response.json()
    assert data["page"] == 1
    assert data["page_size"] == 9
    assert data["total"] == 20
    assert data["pages"] == 3
    assert [item["id"] for item in data["items"]] == product_ids[:9]


def test_get_public_products_returns_remaining_items_on_page_three(
    client: TestClient, product_ids: list[int]
):
    response = client.get("/api/products", params={"page": 3, "page_size": 9})

    assert response.status_code == 200
    data = response.json()
    assert data["page"] == 3
    assert data["page_size"] == 9
    assert data["total"] == 20
    assert data["pages"] == 3
    assert [item["id"] for item in data["items"]] == product_ids[18:]


def test_get_public_products_returns_empty_page_past_end(
    client: TestClient, product_ids: list[int]
):
    response = client.get("/api/products", params={"page": 4, "page_size": 9})

    assert response.status_code == 200
    assert response.json() == {
        "items": [],
        "total": len(product_ids),
        "page": 4,
        "page_size": 9,
        "pages": 3,
    }


def test_get_public_products_counts_filtered_items_before_pagination(
    client: TestClient, product_ids: list[int]
):
    response = client.get(
        "/api/products",
        params={"category": "ceramics", "in_stock": "true", "page": 2},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["page"] == 2
    assert data["page_size"] == 9
    assert data["total"] == 10
    assert data["pages"] == 2
    assert [item["id"] for item in data["items"]] == product_ids[-1:]


@pytest.mark.parametrize("page_size", [1, 48])
def test_get_public_products_accepts_page_size_bounds(
    client: TestClient, product_ids: list[int], page_size: int
):
    response = client.get("/api/products", params={"page_size": page_size})

    assert response.status_code == 200
    data = response.json()
    assert data["page_size"] == page_size
    assert data["total"] == len(product_ids)
    assert [item["id"] for item in data["items"]] == product_ids[:page_size]


@pytest.mark.parametrize(
    ("parameter", "value"),
    [
        ("page", "0"),
        ("page", "-1"),
        ("page", "abc"),
        ("page_size", "0"),
        ("page_size", "49"),
        ("page_size", "abc"),
    ],
)
def test_get_public_products_rejects_invalid_pagination(
    client: TestClient, parameter: str, value: str
):
    response = client.get("/api/products", params={parameter: value})

    assert response.status_code == 422
