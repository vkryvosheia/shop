"""Checks for uploaded images. The file name and its type are never trusted."""

from dataclasses import dataclass
from io import BytesIO

from fastapi import UploadFile
from PIL import Image

MAX_IMAGE_MB = 5
MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024

# Pillow's name of a format and the extension for its files. MPO is a JPG with
# extra pictures inside, which some phones save.
EXTENSIONS = {"JPEG": "jpg", "MPO": "jpg", "PNG": "png"}


class InvalidImageError(ValueError):
    """The message says what is wrong with the file."""


@dataclass(frozen=True)
class CheckedImage:
    content: bytes
    extension: str


def read_image(upload: UploadFile) -> CheckedImage:
    """Read an uploaded file, or raise InvalidImageError if it can't be used."""
    content = upload.file.read(MAX_IMAGE_BYTES + 1)
    if len(content) > MAX_IMAGE_BYTES:
        raise InvalidImageError(f"larger than {MAX_IMAGE_MB} MB")

    try:
        with Image.open(BytesIO(content), formats=["JPEG", "PNG"]) as image:
            extension = EXTENSIONS[image.format]
            image.verify()
    except Exception as error:  # Pillow raises many kinds for broken files.
        raise InvalidImageError("not a JPG or PNG image") from error

    return CheckedImage(content, extension)
