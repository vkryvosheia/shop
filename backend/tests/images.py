"""Small images for the upload tests."""

from io import BytesIO

from PIL import Image


def make_image(image_format: str = "JPEG", color: str = "red") -> bytes:
    buffer = BytesIO()
    image = Image.new("RGB", (8, 6), color)
    if image_format == "MPO":
        image.save(buffer, image_format, save_all=True, append_images=[image.copy()])
    else:
        image.save(buffer, image_format)
    return buffer.getvalue()
