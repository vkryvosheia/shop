from decimal import Decimal
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product
from app.models.product_photo import ProductPhoto
from tests.images import make_image

URL = "/api/admin/products"


def test_delete_removes_the_product_and_its_files(
    client: TestClient, db_session: Session, media_dir: Path
):
    category = Category(name="Кераміка", slug="keramika", position=1, is_visible=True)
    products = [
        Product(
            name=name,
            slug=slug,
            short_description="Глина.",
            category=category,
            price=Decimal("100.00"),
            sku=slug,
            is_visible=True,
        )
        for name, slug in [("Глечик", "jug"), ("Чашка", "cup")]
    ]
    db_session.add_all(products)
    db_session.commit()
    jug_id, cup_id = (product.id for product in products)
    for product_id in (jug_id, cup_id):
        files = [("files", (f"{number}.jpg", make_image())) for number in range(2)]
        assert client.post(f"{URL}/{product_id}/photos", files=files).status_code == 201

    response = client.delete(f"{URL}/{jug_id}")

    assert (response.status_code, response.content) == (204, b"")
    assert client.get(f"{URL}/{jug_id}").status_code == 404
    assert client.get("/api/products/jug").status_code == 404
    assert not (media_dir / "products" / str(jug_id)).exists()
    # The other product keeps its photos.
    assert db_session.query(ProductPhoto).count() == 2
    assert len(list((media_dir / "products" / str(cup_id)).iterdir())) == 2


def test_unknown_product_is_404(client: TestClient):
    assert client.delete(f"{URL}/999999").status_code == 404
