from datetime import datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category

URL = "/api/admin/products"


@pytest.fixture
def category_id(db_session: Session) -> int:
    category = Category(name="Кераміка", slug="keramika", position=1, is_visible=True)
    db_session.add(category)
    db_session.commit()
    return category.id


@pytest.fixture
def body(category_id: int) -> dict[str, Any]:
    """The least that a product needs."""
    return {
        "name": "Глечик ручної роботи, 1 л",
        "short_description": "Глечик з червоної глини.",
        "category_id": category_id,
        "price": 550.1,
        "stock": 3,
        "sku": "CER-0142",
    }


def errors_of(response) -> dict[str, str]:
    assert response.status_code == 422, response.text
    for error in response.json()["detail"]:
        assert error["loc"][0] == "body"
    return {error["loc"][1]: error["msg"] for error in response.json()["detail"]}


def test_create_with_the_least_data(client: TestClient, body: dict[str, Any]):
    response = client.post(URL, json=body)

    assert response.status_code == 201
    product = response.json()
    datetime.fromisoformat(product.pop("created_at"))
    datetime.fromisoformat(product.pop("updated_at"))
    assert product == {
        **body,
        "id": product["id"],
        "slug": "hlechyk-ruchnoi-roboty-1-l",
        "description": None,
        "is_visible": False,
        "photos": [],
    }
    assert client.get(URL).json()["items"][0]["id"] == product["id"]


def test_create_with_everything(client: TestClient, body: dict[str, Any]):
    body |= {
        "name": "  Глечик  ",
        "slug": "jug-1l",
        "short_description": "  Глина. ",
        "description": "Перший абзац.\n\nДругий абзац.",
        "price": "99999999.99",
        "stock": 0,
        "sku": " CER-1 ",
        "is_visible": True,
    }
    response = client.post(URL, json=body)

    assert response.status_code == 201
    product = response.json()
    assert (product["name"], product["short_description"], product["sku"]) == (
        "Глечик",
        "Глина.",
        "CER-1",
    )
    assert (product["slug"], product["price"], product["stock"]) == ("jug-1l", 99999999.99, 0)
    assert product["description"] == "Перший абзац.\n\nДругий абзац."
    assert client.get("/api/products/jug-1l").status_code == 200


def test_made_slug_is_unique(client: TestClient, body: dict[str, Any]):
    first = client.post(URL, json={**body, "slug": ""}).json()
    second = client.post(URL, json={**body, "slug": None, "sku": "CER-2"}).json()

    assert second["slug"] == f"{first['slug']}-2"


@pytest.mark.parametrize(
    ("field", "values"),
    [
        ("name", ["", "   ", "а" * 201, None]),
        ("slug", ["Jug", "глечик", "a b", "a--b", "-a", "a" * 221]),
        ("short_description", ["", "  ", "а" * 201, None]),
        ("category_id", [None, "x", 0]),
        ("price", [0, -1, 0.001, 10.555, 100_000_000, "abc", None]),
        ("stock", [-1, 1.5, "abc", None, 2_147_483_648]),
        ("sku", ["", "  ", "A" * 51, None]),
        ("is_visible", [None, "maybe"]),
    ],
)
def test_invalid_field_is_rejected(
    client: TestClient, body: dict[str, Any], field: str, values: list[Any]
):
    for value in values:
        errors = errors_of(client.post(URL, json={**body, field: value}))
        assert list(errors) == [field], value
    assert client.get(URL).json()["total"] == 0


def test_required_fields(client: TestClient):
    errors = errors_of(client.post(URL, json={}))

    assert set(errors) == {"name", "short_description", "category_id", "price", "stock", "sku"}


def test_longest_texts_are_accepted(client: TestClient, body: dict[str, Any]):
    body |= {"name": "а" * 200, "short_description": "а" * 200, "sku": "A" * 50}
    assert client.post(URL, json=body).status_code == 201


def test_taken_slug_and_sku(client: TestClient, body: dict[str, Any]):
    client.post(URL, json={**body, "slug": "jug"})
    response = client.post(URL, json={**body, "slug": "jug"})

    assert response.status_code == 422
    assert response.json() == {
        "detail": [
            {
                "loc": ["body", "slug"],
                "msg": "This URL is already used by another product",
                "type": "value_error",
            },
            {
                "loc": ["body", "sku"],
                "msg": "This SKU is already used by another product",
                "type": "value_error",
            },
        ]
    }


def test_name_without_a_slug_needs_one(client: TestClient, body: dict[str, Any]):
    errors = errors_of(client.post(URL, json={**body, "name": "★★★"}))

    assert errors == {"slug": "This name can't be turned into a URL, so enter one"}
    assert client.post(URL, json={**body, "name": "★★★", "slug": "stars"}).status_code == 201
