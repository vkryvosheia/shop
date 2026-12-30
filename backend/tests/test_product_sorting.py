from datetime import datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product

# (name, price, day of creation), in the order they are inserted.
PRODUCTS = [
    ("Ялинка", "300.00", 2),
    ("Іграшка", "100.00", 4),
    ("Ваза", "300.00", 1),
    ("Кухоль", "500.00", 4),
    ("Зошит", "100.00", 3),
]


@pytest.fixture(autouse=True)
def store(db_session: Session) -> None:
    category = Category(name="Gifts", slug="gifts", position=1, is_visible=True)
    db_session.add(category)
    for number, (name, price, day) in enumerate(PRODUCTS):
        db_session.add(
            Product(
                name=name,
                slug=f"product-{number}",
                short_description="Test product",
                category=category,
                price=Decimal(price),
                stock=1,
                sku=f"SORT-{number}",
                is_visible=True,
                created_at=datetime(2026, 1, day),
            )
        )
        # One by one, so the ids follow the order of the list.
        db_session.flush()
    db_session.commit()


def get_names(client: TestClient, **params: str | int) -> list[str]:
    response = client.get("/api/products", params=params)
    assert response.status_code == 200
    return [item["name"] for item in response.json()["items"]]


@pytest.mark.parametrize(
    ("sort", "expected"),
    [
        ("newest", ["Кухоль", "Іграшка", "Зошит", "Ялинка", "Ваза"]),
        ("price_asc", ["Іграшка", "Зошит", "Ялинка", "Ваза", "Кухоль"]),
        ("price_desc", ["Кухоль", "Ялинка", "Ваза", "Іграшка", "Зошит"]),
        # "І" comes before "А" in Unicode, so this fails without the database's text rules.
        ("name_asc", ["Ваза", "Зошит", "Іграшка", "Кухоль", "Ялинка"]),
    ],
)
def test_sort_orders_products_and_breaks_ties_by_id(
    client: TestClient, sort: str, expected: list[str]
):
    assert get_names(client, sort=sort) == expected


def test_newest_is_the_default(client: TestClient):
    assert get_names(client) == get_names(client, sort="newest")


def test_sort_applies_across_pages(client: TestClient):
    pages = [get_names(client, sort="price_asc", page=page, page_size=2) for page in (1, 2, 3)]

    assert pages == [["Іграшка", "Зошит"], ["Ялинка", "Ваза"], ["Кухоль"]]


def test_unknown_sort_is_rejected(client: TestClient):
    response = client.get("/api/products", params={"sort": "cheapest"})

    assert response.status_code == 422
