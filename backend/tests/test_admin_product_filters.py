from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product

URL = "/api/admin/products"


@pytest.fixture
def categories(db_session: Session) -> dict[str, int]:
    ceramics = Category(name="Кераміка", slug="ceramics", position=1, is_visible=True)
    jewellery = Category(name="Прикраси", slug="jewellery", position=2, is_visible=False)
    db_session.add_all([ceramics, jewellery])
    # (name, SKU, category, stock, is_visible)
    for number, (name, sku, category, stock, is_visible) in enumerate(
        [
            ("Глечик", "CER-0001", ceramics, 0, True),
            ("Малий глечик", "CER-0002", ceramics, 1, False),
            ("Чашка", "CER-0003", ceramics, 3, True),
            ("Ваза 100%", "CER-0014", ceramics, 4, True),
            ("Каблучка", "JWL_0001", jewellery, 2, True),
        ]
    ):
        db_session.add(
            Product(
                name=name,
                slug=f"product-{number}",
                short_description="Test product",
                category=category,
                price=Decimal("100.00"),
                stock=stock,
                sku=sku,
                is_visible=is_visible,
            )
        )
    db_session.commit()
    return {"ceramics": ceramics.id, "jewellery": jewellery.id}


def find(client: TestClient, **params: str | int) -> set[str]:
    response = client.get(URL, params=params)
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == len(body["items"])
    return {item["name"] for item in body["items"]}


@pytest.mark.parametrize(
    ("q", "expected"),
    [
        ("  ГЛЕЧИК ", {"Глечик", "Малий глечик"}),
        ("cer-000", {"Глечик", "Малий глечик", "Чашка"}),
        ("0001", {"Глечик", "Каблучка"}),
        ("%", {"Ваза 100%"}),
        ("_", {"Каблучка"}),
        ("килим", set()),
    ],
)
def test_search_by_name_or_sku(
    client: TestClient, categories: dict[str, int], q: str, expected: set[str]
):
    assert find(client, q=q) == expected


def test_blank_search_returns_everything(client: TestClient, categories: dict[str, int]):
    assert len(find(client, q="  ")) == 5


def test_filter_by_category(client: TestClient, categories: dict[str, int]):
    assert find(client, category_id=categories["jewellery"]) == {"Каблучка"}
    assert find(client, category_id=categories["jewellery"] + 100) == set()


@pytest.mark.parametrize(
    ("stock", "expected"),
    [
        ("in_stock", {"Малий глечик", "Чашка", "Ваза 100%", "Каблучка"}),
        ("low", {"Малий глечик", "Чашка", "Каблучка"}),
        ("out", {"Глечик"}),
    ],
)
def test_filter_by_stock(
    client: TestClient, categories: dict[str, int], stock: str, expected: set[str]
):
    assert find(client, stock=stock) == expected


def test_filter_by_visibility(client: TestClient, categories: dict[str, int]):
    assert find(client, visibility="hidden") == {"Малий глечик"}
    assert find(client, visibility="visible") == {"Глечик", "Чашка", "Ваза 100%", "Каблучка"}


def test_filters_combine(client: TestClient, categories: dict[str, int]):
    params = {"q": "cer", "category_id": categories["ceramics"], "stock": "low"}

    assert find(client, **params) == {"Малий глечик", "Чашка"}
    assert find(client, **params, visibility="visible") == {"Чашка"}


@pytest.mark.parametrize(
    "query", ["category_id=abc", "stock=some", "visibility=all", "q=" + "a" * 201]
)
def test_invalid_values_are_rejected(client: TestClient, query: str):
    assert client.get(f"{URL}?{query}").status_code == 422
