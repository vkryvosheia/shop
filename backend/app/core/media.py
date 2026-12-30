"""Uploaded files, stored in the MEDIA_DIR folder.

The database keeps paths relative to it, e.g. "products/42/abc.jpg".
"""

import logging
import secrets
from collections.abc import Iterable
from pathlib import Path

logger = logging.getLogger(__name__)

MEDIA_URL = "/api/media"


def media_url(path: str) -> str:
    """The address where the browser gets a file."""
    return f"{MEDIA_URL}/{path.lstrip('/')}"


def save_media_file(media_dir: Path, folder: str, content: bytes, extension: str) -> str:
    """Store a file under a random name and return its path for the database."""
    path = f"{folder}/{secrets.token_hex(16)}.{extension}"
    (media_dir / folder).mkdir(parents=True, exist_ok=True)
    (media_dir / path).write_bytes(content)
    return path


def delete_media_files(media_dir: Path, paths: Iterable[str]) -> None:
    """Delete files, and their folder once it's empty.

    Call it after the database has forgotten the files. A file that can't be
    deleted is only logged, because the change itself has succeeded.
    """
    for path in paths:
        file = media_dir / path.lstrip("/")
        try:
            file.unlink(missing_ok=True)
            if file.parent.is_dir() and not any(file.parent.iterdir()):
                file.parent.rmdir()
        except OSError:
            logger.warning("Couldn't delete %s", file, exc_info=True)
