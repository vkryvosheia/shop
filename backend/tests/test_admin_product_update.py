from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product
from app.models.product_photo import ProductPhoto

URL = "/api/admin/products"


@pytest.fixture
def product(db_session: Session) -> dict[str, Any]:
    """A product to change, next to another one with the SKU CER-0002."""
    category = Category(name="Кераміка", slug="keramika", position=1, is_visible=True)
    jug, cup = (
        Product(
            name=name,
            slug=slug,
            short_description="Глина.",
            description="Опис.",
            category=category,
            price=Decimal("780.50"),
            stock=3,
            sku=sku,
            is_visible=False,
        )
        for name, slug, sku in [("Глечик", "jug", "CER-0001"), ("Чашка", "cup", "CER-0002")]
    )
    jug.photos = [
        ProductPhoto(file_path="products/1/b.jpg", position=2),
        ProductPhoto(file_path="products/1/a.jpg", position=1),
    ]
    db_session.add_all([jug, cup])
    db_session.commit()
    return {"id": jug.id, "category_id": category.id, "url": f"{URL}/{jug.id}"}


def errors_of(response) -> dict[str, str]:
    assert response.status_code == 422, response.text
    return {error["loc"][1]: error["msg"] for error in response.json()["detail"]}


def test_get_returns_the_full_product(client: TestClient, product: dict[str, Any]):
    response = client.get(product["url"])

    assert response.status_code == 200
    body = response.json()
    assert [(photo["url"], photo["position"]) for photo in body.pop("photos")] == [
        ("/api/media/products/1/a.jpg", 1),
        ("/api/media/products/1/b.jpg", 2),
    ]
    assert body == {
        "id": product["id"],
        "name": "Глечик",
        "slug": "jug",
        "short_description": "Глина.",
        "description": "Опис.",
        "category_id": product["category_id"],
        "price": 780.5,
        "stock": 3,
        "sku": "CER-0001",
        "is_visible": False,
        "created_at": body["created_at"],
        "updated_at": body["updated_at"],
    }


@pytest.mark.parametrize(
    "changes",
    [
        {"is_visible": True},
        {"name": "Великий глечик"},
        {"price": 10.05, "stock": 0},
        {"description": None},
        {"slug": "big-jug"},
        {"short_description": "Нове."},
        # The product's own SKU and URL aren't taken.
        {"sku": "CER-0001", "slug": "jug"},
    ],
)
def test_only_sent_fields_change(
    client: TestClient, product: dict[str, Any], changes: dict[str, Any]
):
    before = client.get(product["url"]).json()
    response = client.patch(product["url"], json=changes)

    assert response.status_code == 200
    after = response.json()
    assert after == {**before, **changes, "updated_at": after["updated_at"]}
    assert client.get(product["url"]).json() == after


def test_update_category(client: TestClient, db_session: Session, product: dict[str, Any]):
    gifts = Category(name="Подарунки", slug="gifts", position=2, is_visible=True)
    db_session.add(gifts)
    db_session.commit()

    changed = client.patch(product["url"], json={"category_id": gifts.id}).json()
    assert changed["category_id"] == gifts.id


def test_empty_slug_is_made_from_the_name(client: TestClient, product: dict[str, Any]):
    changed = client.patch(product["url"], json={"slug": ""}).json()
    assert changed["slug"] == "hlechyk"

    # Its own URL isn't taken, so it doesn't become hlechyk-2.
    changed = client.patch(product["url"], json={"slug": None}).json()
    assert changed["slug"] == "hlechyk"

    changed = client.patch(product["url"], json={"slug": "", "name": "Чашка"}).json()
    assert changed["slug"] == "chashka"


def test_taken_sku_and_slug(client: TestClient, product: dict[str, Any]):
    response = client.patch(product["url"], json={"sku": "CER-0002", "slug": "cup"})

    assert errors_of(response) == {
        "sku": "This SKU is already used by another product",
        "slug": "This URL is already used by another product",
    }
    assert client.get(product["url"]).json()["sku"] == "CER-0001"


@pytest.mark.parametrize(
    ("field", "values"),
    [
        ("name", ["  ", "а" * 201, None]),
        ("slug", ["Jug", "a--b"]),
        ("short_description", ["", "а" * 201, None]),
        ("category_id", [None, 0]),
        ("price", [0, 10.555, 100_000_000, None]),
        ("stock", [-1, 1.5, None]),
        ("sku", ["", "A" * 51, None]),
        ("is_visible", [None]),
    ],
)
def test_same_rules_as_create(
    client: TestClient, product: dict[str, Any], field: str, values: list[Any]
):
    before = client.get(product["url"]).json()
    for value in values:
        assert list(errors_of(client.patch(product["url"], json={field: value}))) == [field], value
    assert client.get(product["url"]).json() == before


def test_unknown_product_is_404(client: TestClient):
    for response in (
        client.get(f"{URL}/999999"),
        client.patch(f"{URL}/999999", json={"name": "Test"}),
    ):
        assert response.status_code == 404
        assert response.json() == {"detail": "Product not found"}
