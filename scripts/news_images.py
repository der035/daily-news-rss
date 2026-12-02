"""Create site-hosted assets from the exact raster images approved for publication."""
from hashlib import sha256
from io import BytesIO

from PIL import Image, ImageOps


def store_image(data, docs):
    try:
        with Image.open(BytesIO(data), formats=("JPEG", "PNG", "WEBP")) as original:
            if original.width * original.height > 25_000_000:
                raise ValueError("Photo exceeds pixel limit")
            photo = ImageOps.exif_transpose(original)
            photo.thumbnail((1100, 1100), Image.Resampling.LANCZOS)
            photo = photo.convert("RGBA" if "A" in photo.getbands() or "transparency" in photo.info else "RGB")
            photo.info.clear()
            output = BytesIO()
            photo.save(output, format="WEBP", quality=81, method=4)
    except (OSError, SyntaxError, Image.DecompressionBombError) as error:
        raise ValueError("Invalid or unsupported photo") from error

    encoded = output.getvalue()
    filename = sha256(encoded).hexdigest() + ".webp"
    relative = f"news-images/{filename}"
    target = docs / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(encoded)
    return relative
