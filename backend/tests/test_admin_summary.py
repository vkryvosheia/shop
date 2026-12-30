from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product


def test_summary_counts_hidden_products_and_categories(client: TestClient, db_session: Session):
    ceramics = Category(name="Ceramics", slug="ceramics", position=1, is_visible=True)
    jewellery = Category(name="Jewellery", slug="jewellery", position=2, is_visible=False)
    db_session.add_all([ceramics, jewellery])
    for number, (category, is_visible) in enumerate(
        [(ceramics, True), (ceramics, True), (ceramics, False), (jewellery, True)]
    ):
        db_session.add(
            Product(
                name="Test",
                slug=f"product-{number}",
                short_description="Test product",
                category=category,
                price=Decimal("100.00"),
                sku=f"ADMIN-{number}",
                is_visible=is_visible,
            )
        )
    db_session.commit()

    response = client.get("/api/admin/summary")

    assert response.status_code == 200
    assert response.json() == {"products": 4, "hidden_products": 1, "categories": 2}


def test_summary_of_an_empty_shop(client: TestClient):
    response = client.get("/api/admin/summary")

    assert response.status_code == 200
    assert response.json() == {"products": 0, "hidden_products": 0, "categories": 0}
