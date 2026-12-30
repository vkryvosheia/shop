from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError, OperationalError

from app.models.category import Category
from app.models.product import Product
from app.models.product_photo import ProductPhoto


def test_create_product_and_price_decimal(db_session):
    category = Category(name="Electronics", slug="electronics", position=1)
    db_session.add(category)
    db_session.commit()

    product = Product(
        name="Smartphone",
        slug="smartphone",
        short_description="Great phone",
        category_id=category.id,
        price=Decimal("550.10"),
        stock=10,
        sku="PHONE-001",
        is_visible=True,
    )
    db_session.add(product)
    db_session.commit()

    saved_product = db_session.get(Product, product.id)
    assert saved_product.price == Decimal("550.10")
    assert isinstance(saved_product.price, Decimal)


def test_duplicate_sku_raises_error(db_session):
    category = Category(name="Books", slug="books", position=2)
    db_session.add(category)
    db_session.commit()

    p1 = Product(
        name="Book 1",
        slug="book-1",
        short_description="Desc",
        category_id=category.id,
        price=Decimal("10.00"),
        sku="DUP-SKU",
    )
    p2 = Product(
        name="Book 2",
        slug="book-2",
        short_description="Desc",
        category_id=category.id,
        price=Decimal("15.00"),
        sku="DUP-SKU",
    )

    db_session.add(p1)
    db_session.commit()

    db_session.add(p2)
    with pytest.raises(IntegrityError, match="uq_products_sku"):
        db_session.commit()
    db_session.rollback()


def test_delete_category_with_products_fails(db_session):
    category = Category(name="Clothes", slug="clothes", position=3)
    db_session.add(category)
    db_session.commit()

    product = Product(
        name="T-Shirt",
        slug="t-shirt",
        short_description="Cotton",
        category_id=category.id,
        price=Decimal("20.00"),
        sku="TSHIRT-1",
    )
    db_session.add(product)
    db_session.commit()

    db_session.delete(category)
    with pytest.raises(IntegrityError, match="fk_products_category_id_categories"):
        db_session.commit()
    db_session.rollback()


def test_negative_stock_rejected(db_session):
    category = Category(name="Sports", slug="sports", position=4)
    db_session.add(category)
    db_session.commit()

    product = Product(
        name="Ball",
        slug="ball",
        short_description="Football",
        category_id=category.id,
        price=Decimal("30.00"),
        stock=-5,
        sku="BALL-1",
    )
    db_session.add(product)
    with pytest.raises((IntegrityError, OperationalError), match="stock_non_negative"):
        db_session.commit()
    db_session.rollback()


def test_get_public_products_empty(client: TestClient):
    response = client.get("/api/products")
    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0, "page": 1, "page_size": 9, "pages": 0}


def test_get_public_products_visibility_order_and_price_type(client: TestClient, db_session):
    visible_cat = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    hidden_cat = Category(name="Jewelry", slug="jewelry", position=2, is_visible=False)
    db_session.add_all([visible_cat, hidden_cat])
    db_session.commit()

    now = datetime.now(UTC).replace(tzinfo=None)
    middle_visible = Product(
        name="Ceramic Bowl",
        slug="ceramic-bowl",
        short_description="Soup bowl",
        category_id=visible_cat.id,
        price=Decimal("420.00"),
        stock=6,
        sku="CER-000",
        is_visible=True,
        created_at=now - timedelta(days=3),
    )
    newer_visible = Product(
        name="Handmade Jug",
        slug="handmade-jug",
        short_description="Clay jug",
        category_id=visible_cat.id,
        price=Decimal("780.00"),
        stock=3,
        sku="CER-002",
        is_visible=True,
        created_at=now - timedelta(days=1),
    )
    older_visible = Product(
        name="Ceramic Mug",
        slug="ceramic-mug",
        short_description="Handmade mug",
        category_id=visible_cat.id,
        price=Decimal("350.50"),
        stock=4,
        sku="CER-001",
        is_visible=True,
        created_at=now - timedelta(days=5),
    )
    hidden_product = Product(
        name="Hidden Vase",
        slug="hidden-vase",
        short_description="Not public",
        category_id=visible_cat.id,
        price=Decimal("900.00"),
        stock=2,
        sku="CER-003",
        is_visible=False,
        created_at=now,
    )
    in_hidden_cat = Product(
        name="Silver Ring",
        slug="silver-ring",
        short_description="In hidden category",
        category_id=hidden_cat.id,
        price=Decimal("1200.00"),
        stock=1,
        sku="JWL-001",
        is_visible=True,
        created_at=now,
    )
    # Insert middle (-3d), newest (-1d), oldest (-5d) so neither insertion/id order nor
    # reverse id order matches created_at DESC.
    db_session.add(middle_visible)
    db_session.flush()
    db_session.add(newer_visible)
    db_session.flush()
    db_session.add_all([older_visible, hidden_product, in_hidden_cat])
    db_session.commit()
    assert middle_visible.id < newer_visible.id < older_visible.id

    response = client.get("/api/products")
    assert response.status_code == 200
    data = response.json()

    assert data["total"] == 3
    assert [item["slug"] for item in data["items"]] == [
        "handmade-jug",
        "ceramic-bowl",
        "ceramic-mug",
    ]

    first = data["items"][0]
    assert first == {
        "id": newer_visible.id,
        "name": "Handmade Jug",
        "slug": "handmade-jug",
        "price": 780.0,
        "stock": 3,
        "is_new": True,
        "main_photo_url": None,
        "category": {
            "id": visible_cat.id,
            "name": "Ceramics",
            "slug": "ceramics",
        },
    }
    assert isinstance(first["price"], float)
    assert isinstance(data["items"][2]["price"], float)
    assert data["items"][2]["price"] == 350.5


def test_get_public_products_category_filter_and_404(client: TestClient, db_session):
    ceramics = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    textiles = Category(name="Textiles", slug="textiles", position=2, is_visible=True)
    candles = Category(name="Candles", slug="candles", position=3, is_visible=True)
    jewelry = Category(name="Jewelry", slug="jewelry", position=4, is_visible=False)
    db_session.add_all([ceramics, textiles, candles, jewelry])
    db_session.commit()

    db_session.add_all(
        [
            Product(
                name="Clay Jug",
                slug="clay-jug",
                short_description="Jug",
                category_id=ceramics.id,
                price=Decimal("780.00"),
                stock=3,
                sku="CER-101",
                is_visible=True,
            ),
            Product(
                name="Linen Towel",
                slug="linen-towel",
                short_description="Towel",
                category_id=textiles.id,
                price=Decimal("320.00"),
                stock=6,
                sku="TXT-101",
                is_visible=True,
            ),
            Product(
                name="Hidden Ring",
                slug="hidden-ring",
                short_description="Ring",
                category_id=jewelry.id,
                price=Decimal("500.00"),
                stock=2,
                sku="JWL-101",
                is_visible=True,
            ),
        ]
    )
    db_session.commit()

    ceramics_resp = client.get("/api/products?category=ceramics")
    assert ceramics_resp.status_code == 200
    ceramics_data = ceramics_resp.json()
    assert ceramics_data["total"] == 1
    assert [item["slug"] for item in ceramics_data["items"]] == ["clay-jug"]

    empty_visible_resp = client.get("/api/products?category=candles")
    assert empty_visible_resp.status_code == 200
    assert empty_visible_resp.json() == {
        "items": [],
        "total": 0,
        "page": 1,
        "page_size": 9,
        "pages": 0,
    }

    unknown_resp = client.get("/api/products?category=nonexistent")
    assert unknown_resp.status_code == 404
    assert unknown_resp.json() == {"detail": "Category not found"}

    hidden_resp = client.get("/api/products?category=jewelry")
    assert hidden_resp.status_code == 404
    assert hidden_resp.json() == {"detail": "Category not found"}


def test_get_public_products_is_new_boundary(client: TestClient, db_session):
    cat = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    db_session.add(cat)
    db_session.commit()

    now = datetime.now(UTC).replace(tzinfo=None)
    new_product = Product(
        name="Recent Mug",
        slug="recent-mug",
        short_description="29 days old",
        category_id=cat.id,
        price=Decimal("300.00"),
        stock=5,
        sku="NEW-29",
        is_visible=True,
        created_at=now - timedelta(days=29),
    )
    old_product = Product(
        name="Older Mug",
        slug="older-mug",
        short_description="31 days old",
        category_id=cat.id,
        price=Decimal("300.00"),
        stock=5,
        sku="OLD-31",
        is_visible=True,
        created_at=now - timedelta(days=31),
    )
    db_session.add_all([new_product, old_product])
    db_session.commit()

    response = client.get("/api/products")
    assert response.status_code == 200
    items_by_slug = {item["slug"]: item for item in response.json()["items"]}

    assert items_by_slug["recent-mug"]["is_new"] is True
    assert items_by_slug["older-mug"]["is_new"] is False


def test_get_public_products_main_photo_is_position_one(client: TestClient, db_session):
    cat = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    db_session.add(cat)
    db_session.commit()

    with_photos = Product(
        name="Photo Jug",
        slug="photo-jug",
        short_description="Has two photos",
        category_id=cat.id,
        price=Decimal("780.00"),
        stock=3,
        sku="PHOTO-1",
        is_visible=True,
    )
    without_photos = Product(
        name="Plain Jug",
        slug="plain-jug",
        short_description="No photos",
        category_id=cat.id,
        price=Decimal("650.00"),
        stock=2,
        sku="PHOTO-2",
        is_visible=True,
    )
    db_session.add_all([with_photos, without_photos])
    db_session.commit()

    photo_second = ProductPhoto(
        product_id=with_photos.id,
        file_path="products/jug-2.jpg",
        position=2,
    )
    photo_first = ProductPhoto(
        product_id=with_photos.id,
        file_path="products/jug-1.jpg",
        position=1,
    )
    db_session.add_all([photo_second, photo_first])
    db_session.commit()

    response = client.get("/api/products")
    assert response.status_code == 200
    items_by_slug = {item["slug"]: item for item in response.json()["items"]}

    assert items_by_slug["photo-jug"]["main_photo_url"] == "/api/media/products/jug-1.jpg"
    assert items_by_slug["plain-jug"]["main_photo_url"] is None


def test_get_public_products_price_filters_and_inclusive_bounds(client: TestClient, db_session):
    cat = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    db_session.add(cat)
    db_session.commit()

    db_session.add_all(
        [
            Product(
                name="Small Cup",
                slug="small-cup",
                short_description="300 UAH",
                category_id=cat.id,
                price=Decimal("300.00"),
                stock=5,
                sku="PRC-1",
                is_visible=True,
            ),
            Product(
                name="Lavender Candle",
                slug="lavender-candle",
                short_description="550.10 UAH",
                category_id=cat.id,
                price=Decimal("550.10"),
                stock=5,
                sku="PRC-2",
                is_visible=True,
            ),
            Product(
                name="Clay Jug",
                slug="clay-jug",
                short_description="780.00 UAH",
                category_id=cat.id,
                price=Decimal("780.00"),
                stock=5,
                sku="PRC-3",
                is_visible=True,
            ),
            Product(
                name="Floor Vase",
                slug="floor-vase",
                short_description="1200 UAH",
                category_id=cat.id,
                price=Decimal("1200.00"),
                stock=5,
                sku="PRC-4",
                is_visible=True,
            ),
        ]
    )
    db_session.commit()

    min_resp = client.get("/api/products?price_min=550.10")
    assert min_resp.status_code == 200
    min_data = min_resp.json()
    assert min_data["total"] == 3
    assert {item["slug"] for item in min_data["items"]} == {
        "lavender-candle",
        "clay-jug",
        "floor-vase",
    }

    max_resp = client.get("/api/products?price_max=780")
    assert max_resp.status_code == 200
    max_data = max_resp.json()
    assert max_data["total"] == 3
    assert {item["slug"] for item in max_data["items"]} == {
        "small-cup",
        "lavender-candle",
        "clay-jug",
    }

    range_resp = client.get("/api/products?price_min=550.10&price_max=780")
    assert range_resp.status_code == 200
    range_data = range_resp.json()
    assert range_data["total"] == 2
    assert {item["slug"] for item in range_data["items"]} == {"lavender-candle", "clay-jug"}

    swapped_resp = client.get("/api/products?price_min=780&price_max=550.10")
    assert swapped_resp.status_code == 200
    assert swapped_resp.json() == range_resp.json()

    below_decimal_resp = client.get("/api/products?price_max=550.09")
    assert below_decimal_resp.status_code == 200
    below_decimal_data = below_decimal_resp.json()
    assert below_decimal_data["total"] == 1
    assert [item["slug"] for item in below_decimal_data["items"]] == ["small-cup"]

    zero_max_resp = client.get("/api/products?price_max=0")
    assert zero_max_resp.status_code == 200
    assert zero_max_resp.json() == {"items": [], "total": 0, "page": 1, "page_size": 9, "pages": 0}


def test_get_public_products_in_stock_and_new_filters(client: TestClient, db_session):
    cat = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    db_session.add(cat)
    db_session.commit()

    now = datetime.now(UTC).replace(tzinfo=None)
    db_session.add_all(
        [
            Product(
                name="New In Stock",
                slug="new-in-stock",
                short_description="29 days old and available",
                category_id=cat.id,
                price=Decimal("400.00"),
                stock=3,
                sku="FLT-1",
                is_visible=True,
                created_at=now - timedelta(days=29),
            ),
            Product(
                name="New Out Of Stock",
                slug="new-out-of-stock",
                short_description="29 days old and sold out",
                category_id=cat.id,
                price=Decimal("400.00"),
                stock=0,
                sku="FLT-2",
                is_visible=True,
                created_at=now - timedelta(days=29),
            ),
            Product(
                name="Old In Stock",
                slug="old-in-stock",
                short_description="31 days old and available",
                category_id=cat.id,
                price=Decimal("400.00"),
                stock=5,
                sku="FLT-3",
                is_visible=True,
                created_at=now - timedelta(days=31),
            ),
            Product(
                name="Old Out Of Stock",
                slug="old-out-of-stock",
                short_description="31 days old and sold out",
                category_id=cat.id,
                price=Decimal("400.00"),
                stock=0,
                sku="FLT-4",
                is_visible=True,
                created_at=now - timedelta(days=31),
            ),
        ]
    )
    db_session.commit()

    stock_resp = client.get("/api/products?in_stock=true")
    assert stock_resp.status_code == 200
    stock_data = stock_resp.json()
    assert stock_data["total"] == 2
    assert {item["slug"] for item in stock_data["items"]} == {"new-in-stock", "old-in-stock"}

    new_resp = client.get("/api/products?new=true")
    assert new_resp.status_code == 200
    new_data = new_resp.json()
    assert new_data["total"] == 2
    assert {item["slug"] for item in new_data["items"]} == {"new-in-stock", "new-out-of-stock"}
    assert all(item["is_new"] is True for item in new_data["items"])

    both_resp = client.get("/api/products?in_stock=true&new=true")
    assert both_resp.status_code == 200
    both_data = both_resp.json()
    assert both_data["total"] == 1
    assert [item["slug"] for item in both_data["items"]] == ["new-in-stock"]

    false_flags_resp = client.get("/api/products?in_stock=false&new=false")
    assert false_flags_resp.status_code == 200
    assert false_flags_resp.json()["total"] == 4


def test_get_public_products_combined_filters_with_category(client: TestClient, db_session):
    ceramics = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    textiles = Category(name="Textiles", slug="textiles", position=2, is_visible=True)
    db_session.add_all([ceramics, textiles])
    db_session.commit()

    now = datetime.now(UTC).replace(tzinfo=None)
    db_session.add_all(
        [
            Product(
                name="Exact Match",
                slug="exact-match",
                short_description="Matches all filters",
                category_id=ceramics.id,
                price=Decimal("650.00"),
                stock=2,
                sku="CMB-1",
                is_visible=True,
                created_at=now - timedelta(days=10),
            ),
            Product(
                name="Wrong Category",
                slug="wrong-category",
                short_description="Other category",
                category_id=textiles.id,
                price=Decimal("650.00"),
                stock=2,
                sku="CMB-2",
                is_visible=True,
                created_at=now - timedelta(days=10),
            ),
            Product(
                name="Too Cheap",
                slug="too-cheap",
                short_description="Below price_min",
                category_id=ceramics.id,
                price=Decimal("399.99"),
                stock=2,
                sku="CMB-3",
                is_visible=True,
                created_at=now - timedelta(days=10),
            ),
            Product(
                name="Too Expensive",
                slug="too-expensive",
                short_description="Above price_max",
                category_id=ceramics.id,
                price=Decimal("900.01"),
                stock=2,
                sku="CMB-4",
                is_visible=True,
                created_at=now - timedelta(days=10),
            ),
            Product(
                name="Sold Out",
                slug="sold-out",
                short_description="Out of stock",
                category_id=ceramics.id,
                price=Decimal("650.00"),
                stock=0,
                sku="CMB-5",
                is_visible=True,
                created_at=now - timedelta(days=10),
            ),
            Product(
                name="Too Old",
                slug="too-old",
                short_description="Older than 30 days",
                category_id=ceramics.id,
                price=Decimal("650.00"),
                stock=2,
                sku="CMB-6",
                is_visible=True,
                created_at=now - timedelta(days=45),
            ),
            Product(
                name="Hidden Match",
                slug="hidden-match",
                short_description="Not visible",
                category_id=ceramics.id,
                price=Decimal("650.00"),
                stock=2,
                sku="CMB-7",
                is_visible=False,
                created_at=now - timedelta(days=10),
            ),
        ]
    )
    db_session.commit()

    response = client.get(
        "/api/products?category=ceramics&price_min=400&price_max=900&in_stock=true&new=true"
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert [item["slug"] for item in data["items"]] == ["exact-match"]


@pytest.mark.parametrize(
    "query",
    [
        "price_min=-1",
        "price_max=-0.01",
        "price_min=abc",
        "price_max=abc",
        "in_stock=abc",
        "new=abc",
    ],
)
def test_get_public_products_invalid_filter_params_return_422(client: TestClient, query: str):
    response = client.get(f"/api/products?{query}")
    assert response.status_code == 422
