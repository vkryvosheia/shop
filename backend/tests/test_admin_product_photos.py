import re
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product
from tests.images import make_image

MAX_BYTES = 5 * 1024 * 1024


@pytest.fixture
def product_id(db_session: Session) -> int:
    product = Product(
        name="Глечик",
        slug="jug",
        short_description="Глина.",
        category=Category(name="Кераміка", slug="keramika", position=1, is_visible=True),
        price=Decimal("780.00"),
        sku="CER-0001",
        is_visible=True,
    )
    db_session.add(product)
    db_session.commit()
    return product.id


@pytest.fixture
def url(product_id: int) -> str:
    return f"/api/admin/products/{product_id}/photos"


def upload(client: TestClient, url: str, *files: tuple[str, bytes]):
    return client.post(url, files=[("files", file) for file in files])


def messages(response) -> list[str]:
    assert response.status_code == 422, response.text
    for error in response.json()["detail"]:
        assert error["loc"] == ["body", "files"]
    return [error["msg"] for error in response.json()["detail"]]


def stored_files(media_dir: Path) -> list[Path]:
    return [path for path in media_dir.rglob("*") if path.is_file()]


class TestUpload:
    def test_photos_go_after_the_existing_ones(
        self, client: TestClient, url: str, product_id: int, media_dir: Path
    ):
        jpg, png = make_image("JPEG"), make_image("PNG")
        first = upload(client, url, ("a.jpg", jpg), ("b.png", png))
        assert first.status_code == 201
        second = upload(client, url, ("c.jpg", make_image("MPO")))
        photos = second.json()

        assert photos[:2] == first.json()
        assert [photo["position"] for photo in photos] == [1, 2, 3]
        pattern = rf"/api/media/products/{product_id}/[0-9a-f]{{32}}\."
        for photo, extension in zip(photos, ["jpg", "png", "jpg"], strict=True):
            assert re.fullmatch(pattern + extension, photo["url"])
        assert client.get(photos[0]["url"]).content == jpg
        assert client.get(photos[1]["url"]).headers["content-type"] == "image/png"
        assert len(stored_files(media_dir)) == 3

        assert client.get(f"/api/admin/products/{product_id}").json()["photos"] == photos
        assert client.get("/api/products/jug").json()["photos"] == photos

    def test_extension_comes_from_the_content(self, client: TestClient, url: str):
        [photo] = upload(client, url, ("../../photo.exe", make_image("PNG"))).json()
        assert re.search(r"/[0-9a-f]{32}\.png$", photo["url"])

    def test_wrong_files_are_named_and_nothing_is_saved(
        self, client: TestClient, url: str, product_id: int, media_dir: Path
    ):
        photo = make_image()
        response = upload(
            client,
            url,
            ("good.jpg", photo),
            ("notes.jpg", b"just text"),
            ("huge.jpg", photo.ljust(MAX_BYTES + 1, b"\0")),
            ("picture.gif", make_image("GIF")),
            ("empty.png", b""),
            ("cut.png", make_image("PNG")[:40]),
        )

        assert messages(response) == [
            "notes.jpg: not a JPG or PNG image",
            "huge.jpg: larger than 5 MB",
            "picture.gif: not a JPG or PNG image",
            "empty.png: not a JPG or PNG image",
            "cut.png: not a JPG or PNG image",
        ]
        assert client.get(f"/api/admin/products/{product_id}").json()["photos"] == []
        assert stored_files(media_dir) == []

    def test_exactly_5_mb_is_accepted(self, client: TestClient, url: str):
        content = make_image().ljust(MAX_BYTES, b"\0")
        assert upload(client, url, ("large.jpg", content)).status_code == 201

    def test_at_most_8_photos(self, client: TestClient, url: str, media_dir: Path):
        photo = make_image()
        assert upload(client, url, *[(f"{n}.jpg", photo) for n in range(7)]).status_code == 201

        response = upload(client, url, ("8.jpg", photo), ("9.jpg", photo))
        assert messages(response) == ["9.jpg: a product can have at most 8 photos"]
        assert len(stored_files(media_dir)) == 7

        assert upload(client, url, ("8.jpg", photo)).status_code == 201
        assert len(messages(upload(client, url, ("9.jpg", photo)))) == 1

    def test_no_files(self, client: TestClient, url: str):
        assert client.post(url).status_code == 422

    def test_unknown_product_is_404(self, client: TestClient, media_dir: Path):
        url = "/api/admin/products/999999/photos"
        assert upload(client, url, ("a.jpg", make_image())).status_code == 404
        assert stored_files(media_dir) == []


@pytest.fixture
def photos(client: TestClient, url: str) -> list[dict]:
    return upload(client, url, *[(f"{number}.jpg", make_image()) for number in range(3)]).json()


def saved_photos(client: TestClient, product_id: int) -> list[dict]:
    return client.get(f"/api/admin/products/{product_id}").json()["photos"]


class TestReorder:
    def test_sets_the_order(
        self, client: TestClient, url: str, product_id: int, photos: list[dict]
    ):
        a, b, c = (photo["id"] for photo in photos)
        response = client.put(f"{url}/order", json={"ids": [c, a, b]})

        assert response.status_code == 200
        assert [(photo["id"], photo["position"]) for photo in response.json()] == [
            (c, 1),
            (a, 2),
            (b, 3),
        ]
        assert saved_photos(client, product_id) == response.json()
        [item] = client.get("/api/admin/products").json()["items"]
        assert item["main_photo_url"] == photos[2]["url"]

    @pytest.mark.parametrize(
        "make_order",
        [
            pytest.param(lambda a, b, c: [c, a], id="missing"),
            pytest.param(lambda a, b, c: [c, b, b], id="duplicate"),
            pytest.param(lambda a, b, c: [c, b, a, 999999], id="unknown"),
        ],
    )
    def test_incomplete_order_changes_nothing(
        self, client: TestClient, url: str, product_id: int, photos: list[dict], make_order
    ):
        ids = [photo["id"] for photo in photos]
        response = client.put(f"{url}/order", json={"ids": make_order(*ids)})

        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"] == ["body", "ids"]
        assert saved_photos(client, product_id) == photos

    def test_unknown_product_is_404(self, client: TestClient):
        response = client.put("/api/admin/products/999999/photos/order", json={"ids": []})
        assert response.status_code == 404


class TestDelete:
    def test_removes_the_file_and_closes_the_gap(
        self,
        client: TestClient,
        url: str,
        product_id: int,
        photos: list[dict],
        media_dir: Path,
    ):
        first, second, third = photos
        response = client.delete(f"{url}/{second['id']}")

        assert (response.status_code, response.content) == (204, b"")
        assert saved_photos(client, product_id) == [first, {**third, "position": 2}]
        assert client.get(second["url"]).status_code == 404
        assert client.get(first["url"]).status_code == 200
        assert len(stored_files(media_dir)) == 2

    def test_missing_file_does_not_matter(
        self, client: TestClient, url: str, photos: list[dict], media_dir: Path
    ):
        for path in stored_files(media_dir):
            path.unlink()
        assert client.delete(f"{url}/{photos[0]['id']}").status_code == 204

    def test_unknown_product_or_photo_is_404(
        self, client: TestClient, db_session: Session, url: str, photos: list[dict]
    ):
        assert client.delete(f"{url}/999999").status_code == 404
        photo_id = photos[0]["id"]
        assert client.delete(f"/api/admin/products/999999/photos/{photo_id}").status_code == 404

        # A photo can only be deleted through its own product.
        other = Product(
            name="Чашка",
            slug="cup",
            short_description="Глина.",
            category=db_session.query(Category).one(),
            price=Decimal("100.00"),
            sku="CER-0002",
        )
        db_session.add(other)
        db_session.commit()
        assert client.delete(f"/api/admin/products/{other.id}/photos/{photo_id}").status_code == 404
