from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import BACKEND_DIR, Settings
from app.core.media import media_url


def test_serves_a_file(client: TestClient, media_dir: Path):
    folder = media_dir / "products" / "42"
    folder.mkdir(parents=True)
    (folder / "abc.jpg").write_bytes(b"photo")

    response = client.get(media_url("products/42/abc.jpg"))

    assert media_url("products/42/abc.jpg") == "/api/media/products/42/abc.jpg"
    assert (response.status_code, response.content) == (200, b"photo")
    assert response.headers["content-type"] == "image/jpeg"


def test_missing_file_is_404(client: TestClient):
    assert client.get("/api/media/products/42/missing.jpg").status_code == 404


def test_files_outside_the_folder_are_not_served(client: TestClient, media_dir: Path):
    (media_dir.parent / "secret.txt").write_text("secret")

    assert client.get("/api/media/%2e%2e/secret.txt").status_code == 404
    assert client.get("/api/media/..%5csecret.txt").status_code == 404


def test_folder_is_created_on_startup(client: TestClient, media_dir: Path):
    assert media_dir.is_dir()


def test_default_folder(monkeypatch):
    monkeypatch.delenv("MEDIA_DIR", raising=False)
    settings = Settings(_env_file=None, database_url="mysql://")

    assert settings.media_dir == BACKEND_DIR / "media"
