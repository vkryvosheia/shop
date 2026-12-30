from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product

URL = "/api/admin/products/visibility"


@pytest.fixture
def ids(db_session: Session) -> list[int]:
    """A visible product and two hidden ones."""
    category = Category(name="Кераміка", slug="keramika", position=1, is_visible=True)
    products = [
        Product(
            name=f"Product {number}",
            slug=f"product-{number}",
            short_description="Test product",
            category=category,
            price=Decimal("100.00"),
            sku=f"SKU-{number}",
            is_visible=number == 0,
        )
        for number in range(3)
    ]
    db_session.add_all(products)
    db_session.commit()
    return [product.id for product in products]


def visible_ids(client: TestClient) -> set[int]:
    body = client.get("/api/admin/products?visibility=visible").json()
    return {item["id"] for item in body["items"]}


def test_show_and_hide_several(client: TestClient, ids: list[int]):
    response = client.post(URL, json={"ids": ids[:2], "is_visible": True})
    assert (response.status_code, response.json()) == (200, {"updated": 2})
    assert visible_ids(client) == set(ids[:2])

    # A repeated id counts once.
    response = client.post(URL, json={"ids": [ids[1], ids[1]], "is_visible": False})
    assert response.json() == {"updated": 1}
    assert visible_ids(client) == {ids[0]}


def test_unknown_id_changes_nothing(client: TestClient, ids: list[int]):
    response = client.post(URL, json={"ids": [*ids, 999999], "is_visible": True})

    assert response.status_code == 404
    assert visible_ids(client) == {ids[0]}


@pytest.mark.parametrize(
    "body",
    [
        {"ids": [], "is_visible": True},
        {"is_visible": True},
        {"ids": ["x"], "is_visible": True},
        {"ids": [1]},
    ],
)
def test_invalid_request_is_rejected(client: TestClient, body: dict):
    assert client.post(URL, json=body).status_code == 422
