from datetime import datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product
from app.models.product_photo import ProductPhoto

URL = "/api/admin/products"


@pytest.fixture
def store(db_session: Session) -> None:
    ceramics = Category(name="Кераміка", slug="ceramics", position=1, is_visible=True)
    jewellery = Category(name="Прикраси", slug="jewellery", position=2, is_visible=False)
    db_session.add_all([ceramics, jewellery])
    # (name, category, is_visible, day of creation), in the order they are inserted.
    for number, (name, category, is_visible, day) in enumerate(
        [
            ("Старий", ceramics, True, 1),
            ("Прихований", ceramics, False, 3),
            ("Каблучка", jewellery, True, 2),
            ("Новий", ceramics, True, 3),
            ("Чашка", ceramics, True, 2),
        ]
    ):
        db_session.add(
            Product(
                name=name,
                slug=f"product-{number}",
                short_description="Test product",
                category=category,
                price=Decimal("780.50"),
                stock=number,
                sku=f"SKU-{number}",
                is_visible=is_visible,
                created_at=datetime(2026, 1, day),
            )
        )
        # One by one, so the ids follow the order of the list.
        db_session.flush()
    db_session.commit()


def test_lists_every_product_newest_first(client: TestClient, store: None):
    response = client.get(URL)

    assert response.status_code == 200
    body = response.json()
    assert [(item["name"], item["is_visible"]) for item in body["items"]] == [
        ("Новий", True),
        ("Прихований", False),
        ("Чашка", True),
        ("Каблучка", True),
        ("Старий", True),
    ]
    assert {key: body[key] for key in ("total", "page", "page_size", "pages")} == {
        "total": 5,
        "page": 1,
        "page_size": 20,
        "pages": 1,
    }


def test_item_fields(client: TestClient, db_session: Session):
    category = Category(name="Кераміка", slug="ceramics", position=1, is_visible=True)
    product = Product(
        name="Глечик",
        slug="jug",
        short_description="Test product",
        category=category,
        price=Decimal("780.50"),
        stock=3,
        sku="CER-0142",
        is_visible=True,
        photos=[ProductPhoto(file_path="products/42/first.jpg", position=1)],
    )
    db_session.add(product)
    db_session.commit()

    assert client.get(URL).json()["items"] == [
        {
            "id": product.id,
            "name": "Глечик",
            "sku": "CER-0142",
            "price": 780.5,
            "stock": 3,
            "is_visible": True,
            "main_photo_url": "/api/media/products/42/first.jpg",
            "category": {"id": category.id, "name": "Кераміка"},
        }
    ]


def test_pagination(client: TestClient, store: None):
    pages = [client.get(URL, params={"page": page, "page_size": 2}).json() for page in range(1, 5)]

    assert [[item["name"] for item in page["items"]] for page in pages] == [
        ["Новий", "Прихований"],
        ["Чашка", "Каблучка"],
        ["Старий"],
        [],
    ]
    assert all((page["total"], page["pages"]) == (5, 3) for page in pages)


def test_empty_shop(client: TestClient):
    assert client.get(URL).json() == {
        "items": [],
        "total": 0,
        "page": 1,
        "page_size": 20,
        "pages": 0,
    }


@pytest.mark.parametrize("query", ["page=0", "page_size=0", "page_size=101", "page=abc"])
def test_invalid_pagination_is_rejected(client: TestClient, query: str):
    assert client.get(f"{URL}?{query}").status_code == 422


def test_largest_page_size_is_accepted(client: TestClient):
    assert client.get(f"{URL}?page_size=100").status_code == 200
