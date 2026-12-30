import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from tests.images import make_image

URL = "/api/admin/categories"


@pytest.fixture
def category_id(db_session: Session) -> int:
    category = Category(name="Кераміка", slug="keramika", position=1, is_visible=True)
    db_session.add(category)
    db_session.commit()
    return category.id


def upload(client: TestClient, category_id: int, name: str, content: bytes):
    return client.put(f"{URL}/{category_id}/image", files={"file": (name, content)})


def test_upload_and_replace(client: TestClient, category_id: int, media_dir: Path):
    before = client.get(URL).json()[0]
    first, second = make_image("JPEG"), make_image("PNG")

    response = upload(client, category_id, "a.jpg", first)
    assert response.status_code == 200
    old_url = response.json()["image_url"]
    pattern = rf"/api/media/categories/{category_id}/[0-9a-f]{{32}}\."
    assert re.fullmatch(pattern + "jpg", old_url)
    assert response.json() == {**before, "image_url": old_url}
    assert client.get(old_url).content == first
    assert client.get("/api/categories").json()[0]["image_url"] == old_url

    new_url = upload(client, category_id, "b.png", second).json()["image_url"]
    assert re.fullmatch(pattern + "png", new_url)
    assert client.get(new_url).content == second
    assert client.get(old_url).status_code == 404
    assert len(list((media_dir / "categories" / str(category_id)).iterdir())) == 1


def test_wrong_file_keeps_the_old_image(client: TestClient, category_id: int):
    url = upload(client, category_id, "a.jpg", make_image()).json()["image_url"]

    for name, content, reason in [
        ("notes.jpg", b"just text", "not a JPG or PNG image"),
        ("huge.jpg", make_image().ljust(5 * 1024 * 1024 + 1, b"\0"), "larger than 5 MB"),
    ]:
        response = upload(client, category_id, name, content)
        assert response.status_code == 422
        assert response.json()["detail"] == [
            {"loc": ["body", "file"], "msg": f"{name}: {reason}", "type": "value_error"}
        ]
    assert client.get(URL).json()[0]["image_url"] == url
    assert client.get(url).status_code == 200


def test_unknown_category_is_404(client: TestClient, media_dir: Path):
    assert upload(client, 999999, "a.jpg", make_image()).status_code == 404
    assert list(media_dir.iterdir()) == []
