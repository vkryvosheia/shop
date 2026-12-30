from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product

URL = "/api/admin/categories"


@pytest.fixture
def ids(db_session: Session) -> dict[str, int]:
    """Three categories, not in the order of their positions."""
    textiles = Category(name="Текстиль", slug="tekstyl", position=2, is_visible=True)
    ceramics = Category(
        name="Кераміка", slug="keramika", position=1, is_visible=True, image_path="categories/a.jpg"
    )
    jewellery = Category(name="Прикраси", slug="prykrasy", position=5, is_visible=False)
    db_session.add_all([textiles, ceramics, jewellery])
    for number, is_visible in enumerate([True, False]):
        db_session.add(
            Product(
                name="Test",
                slug=f"product-{number}",
                short_description="Test product",
                category=ceramics,
                price=Decimal("100.00"),
                sku=f"SKU-{number}",
                is_visible=is_visible,
            )
        )
    db_session.commit()
    return {category.slug: category.id for category in (textiles, ceramics, jewellery)}


def error_of(response) -> tuple[list[str], str]:
    assert response.status_code == 422
    [error] = response.json()["detail"]
    return error["loc"], error["msg"]


def test_lists_every_category_by_position(client: TestClient, ids: dict[str, int]):
    response = client.get(URL)

    assert response.status_code == 200
    assert [
        (item["slug"], item["position"], item["is_visible"], item["product_count"])
        for item in response.json()
    ] == [
        ("keramika", 1, True, 2),
        ("tekstyl", 2, True, 0),
        ("prykrasy", 5, False, 0),
    ]
    assert response.json()[0] == {
        "id": ids["keramika"],
        "name": "Кераміка",
        "slug": "keramika",
        "image_url": "/api/media/categories/a.jpg",
        "position": 1,
        "is_visible": True,
        "product_count": 2,
    }


@pytest.mark.parametrize("slug", [{}, {"slug": None}, {"slug": "  "}])
def test_create_makes_the_slug_and_goes_last(
    client: TestClient, ids: dict[str, int], slug: dict[str, str | None]
):
    response = client.post(URL, json={"name": "  Кухня  ", **slug})

    assert response.status_code == 201
    created = response.json()
    assert created == {
        "id": created["id"],
        "name": "Кухня",
        "slug": "kukhnia",
        "image_url": None,
        "position": 6,
        "is_visible": False,
        "product_count": 0,
    }
    assert client.get(URL).json()[-1] == created


def test_create_with_a_slug_in_an_empty_shop(client: TestClient):
    response = client.post(URL, json={"name": "Gifts", "slug": "gifts-2", "is_visible": True})

    assert response.status_code == 201
    created = response.json()
    assert (created["slug"], created["position"], created["is_visible"]) == ("gifts-2", 1, True)


def test_made_slug_is_unique(client: TestClient, ids: dict[str, int]):
    assert client.post(URL, json={"name": "Кераміка"}).json()["slug"] == "keramika-2"


@pytest.mark.parametrize("body", [{}, {"name": ""}, {"name": "   "}, {"name": "а" * 101}])
def test_create_checks_the_name(client: TestClient, body: dict[str, str]):
    loc, _ = error_of(client.post(URL, json=body))
    assert loc == ["body", "name"]


def test_longest_name_is_accepted(client: TestClient):
    assert client.post(URL, json={"name": "а" * 100}).status_code == 201


def test_name_without_a_slug_needs_one(client: TestClient):
    loc, message = error_of(client.post(URL, json={"name": "★★★"}))
    assert (loc, message) == (
        ["body", "slug"],
        "This name can't be turned into a URL, so enter one",
    )
    assert client.post(URL, json={"name": "★★★", "slug": "stars"}).status_code == 201


@pytest.mark.parametrize(
    "slug", ["Gifts", "подарунки", "a b", "a_b", "a--b", "-a", "a-", "a/b", "a\nb"]
)
def test_malformed_slug_is_rejected(client: TestClient, ids: dict[str, int], slug: str):
    expected = (["body", "slug"], "Use only lowercase Latin letters, digits and single hyphens")
    assert error_of(client.post(URL, json={"name": "Test", "slug": slug})) == expected
    assert error_of(client.patch(f"{URL}/{ids['tekstyl']}", json={"slug": slug})) == expected


def test_taken_slug_is_rejected(client: TestClient, ids: dict[str, int]):
    expected = {
        "detail": [
            {
                "loc": ["body", "slug"],
                "msg": "This URL is already used by another category",
                "type": "value_error",
            }
        ]
    }
    created = client.post(URL, json={"name": "Test", "slug": "keramika"})
    updated = client.patch(f"{URL}/{ids['tekstyl']}", json={"slug": "keramika"})

    assert (created.status_code, created.json()) == (422, expected)
    assert (updated.status_code, updated.json()) == (422, expected)


def test_rename_keeps_everything_else(client: TestClient, ids: dict[str, int]):
    before = client.get(URL).json()[0]
    response = client.patch(f"{URL}/{ids['keramika']}", json={"name": " Посуд "})

    assert response.status_code == 200
    assert response.json() == {**before, "name": "Посуд"}
    assert client.get(URL).json()[0] == response.json()


def test_update_slug_and_visibility(client: TestClient, ids: dict[str, int]):
    url = f"{URL}/{ids['prykrasy']}"
    updated = client.patch(url, json={"slug": "jewellery", "is_visible": True}).json()

    assert (updated["name"], updated["slug"], updated["is_visible"]) == (
        "Прикраси",
        "jewellery",
        True,
    )
    # Sending the category's own slug again is fine.
    assert client.patch(url, json={"slug": "jewellery"}).status_code == 200
    # So is changing nothing.
    assert client.patch(url, json={}).json() == updated


@pytest.mark.parametrize("field", ["name", "slug", "is_visible"])
def test_update_rejects_null(client: TestClient, ids: dict[str, int], field: str):
    loc, message = error_of(client.patch(f"{URL}/{ids['tekstyl']}", json={field: None}))
    assert (loc, message) == (["body", field], "This field can't be empty")


def test_unknown_category_is_404(client: TestClient):
    response = client.patch(f"{URL}/999999", json={"name": "Test"})

    assert response.status_code == 404
    assert response.json() == {"detail": "Category not found"}


def test_reorder_sets_positions_from_one(client: TestClient, ids: dict[str, int]):
    order = [ids["prykrasy"], ids["keramika"], ids["tekstyl"]]
    response = client.put(f"{URL}/order", json={"ids": order})

    assert response.status_code == 200
    assert [(item["id"], item["position"]) for item in response.json()] == [
        (ids["prykrasy"], 1),
        (ids["keramika"], 2),
        (ids["tekstyl"], 3),
    ]
    assert client.get(URL).json() == response.json()
    # The store menu follows the same order, without the hidden category.
    store_menu = client.get("/api/categories").json()
    assert [item["slug"] for item in store_menu] == ["keramika", "tekstyl"]


@pytest.mark.parametrize(
    "make_order",
    [
        pytest.param(lambda a, b, c: [c, a], id="missing"),
        pytest.param(lambda a, b, c: [c, b, a, a], id="duplicate"),
        pytest.param(lambda a, b, c: [c, b, b], id="duplicate-instead-of-another"),
        pytest.param(lambda a, b, c: [c, b, a, 999999], id="unknown"),
        pytest.param(lambda a, b, c: [], id="empty"),
    ],
)
def test_incomplete_order_changes_nothing(client: TestClient, ids: dict[str, int], make_order):
    before = client.get(URL).json()

    response = client.put(f"{URL}/order", json={"ids": make_order(*ids.values())})

    assert error_of(response) == (["body", "ids"], "Send the id of every category exactly once")
    assert client.get(URL).json() == before


def test_delete_removes_the_image_and_closes_the_gap(
    client: TestClient, db_session: Session, ids: dict[str, int], media_dir: Path
):
    image = media_dir / "categories" / "2" / "a.jpg"
    image.parent.mkdir(parents=True)
    image.write_bytes(b"image")
    db_session.get(Category, ids["tekstyl"]).image_path = "categories/2/a.jpg"
    db_session.commit()

    response = client.delete(f"{URL}/{ids['tekstyl']}")

    assert (response.status_code, response.content) == (204, b"")
    assert [(item["slug"], item["position"]) for item in client.get(URL).json()] == [
        ("keramika", 1),
        ("prykrasy", 2),
    ]
    assert not image.exists()


def test_category_with_products_is_not_deleted(client: TestClient, ids: dict[str, int]):
    before = client.get(URL).json()
    response = client.delete(f"{URL}/{ids['keramika']}")

    assert response.status_code == 409
    assert response.json() == {"detail": "Category still has products", "product_count": 2}
    assert client.get(URL).json() == before


def test_delete_unknown_category_is_404(client: TestClient):
    assert client.delete(f"{URL}/999999").status_code == 404
