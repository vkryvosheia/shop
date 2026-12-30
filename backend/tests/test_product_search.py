from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product


@pytest.fixture(autouse=True)
def store(db_session: Session) -> None:
    ceramics = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    gifts = Category(name="Gifts", slug="gifts", position=2, is_visible=True)
    products = [
        ("Глечик ручної роботи", ceramics, "780.00", 5, True),
        ("Малий глечик", ceramics, "300.00", 0, True),
        ("Набір: глечик і чашка", gifts, "900.00", 2, True),
        ("Прихований глечик", ceramics, "100.00", 5, False),
        ("Рушник, 100% льон", gifts, "450.00", 5, True),
        ("Рушник, 100 см", gifts, "350.00", 5, True),
        ("Код A_1", gifts, "10.00", 5, True),
        ("Код AB1", gifts, "20.00", 5, True),
        ("Код A\\1 і A/1", gifts, "30.00", 5, True),
    ]
    for number, (name, category, price, stock, is_visible) in enumerate(products):
        db_session.add(
            Product(
                name=name,
                slug=f"product-{number}",
                short_description="Test product",
                category=category,
                price=Decimal(price),
                stock=stock,
                sku=f"SEARCH-{number}",
                is_visible=is_visible,
            )
        )
    db_session.commit()


def search(client: TestClient, q: str, **params: str | int) -> list[str]:
    response = client.get("/api/products", params={"q": q, "sort": "price_asc", **params})
    assert response.status_code == 200
    return [item["name"] for item in response.json()["items"]]


@pytest.mark.parametrize("q", ["глечик", "ГЛЕЧИК", "  Глечик "])
def test_search_ignores_case_and_outer_spaces(client: TestClient, q: str):
    assert search(client, q) == [
        "Малий глечик",
        "Глечик ручної роботи",
        "Набір: глечик і чашка",
    ]


def test_search_works_with_filters_and_pagination(client: TestClient):
    assert search(client, "глечик", category="ceramics") == [
        "Малий глечик",
        "Глечик ручної роботи",
    ]
    assert search(client, "глечик", category="ceramics", in_stock="true") == [
        "Глечик ручної роботи"
    ]
    assert search(client, "глечик", page=2, page_size=2) == ["Набір: глечик і чашка"]


@pytest.mark.parametrize(
    ("q", "expected"),
    [
        ("100%", ["Рушник, 100% льон"]),
        ("%", ["Рушник, 100% льон"]),
        ("a_1", ["Код A_1"]),
        ("a\\1", ["Код A\\1 і A/1"]),
        ("a/1", ["Код A\\1 і A/1"]),
    ],
)
def test_special_characters_match_only_themselves(client: TestClient, q: str, expected: list[str]):
    assert search(client, q) == expected


def test_blank_search_returns_everything(client: TestClient):
    assert len(search(client, "   ")) == 8


def test_search_without_matches(client: TestClient):
    assert search(client, "килим") == []


def test_too_long_search_is_rejected(client: TestClient):
    assert client.get("/api/products", params={"q": "а" * 201}).status_code == 422


def test_filter_summary_covers_the_search_results(client: TestClient):
    response = client.get("/api/product-filters", params={"q": "глечик"})

    assert response.status_code == 200
    summary = response.json()
    assert (summary["total"], summary["in_stock_count"]) == (3, 2)
    assert (summary["price_min"], summary["price_max"]) == (300.0, 900.0)
