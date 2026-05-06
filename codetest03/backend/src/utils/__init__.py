"""Upload file utilities."""

import uuid
from datetime import datetime
from pathlib import Path
from uuid import UUID

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}

# Map common MIME types to extensions
MIME_TO_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}


def save_uploaded_image(image_bytes: bytes, child_id: UUID, upload_dir: str, mime_type: str = "image/jpeg") -> str:
    """Save image bytes to /backups/uploads/{child_id}/{YYYY}/{MM}/{unique_filename}.

    Returns relative path string.
    """
    ext = MIME_TO_EXT.get(mime_type, ".jpg")
    now = datetime.now()
    dest_dir = Path(upload_dir) / str(child_id) / str(now.year) / f"{now.month:02d}"
    dest_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = dest_dir / filename

    dest_path.write_bytes(image_bytes)

    return str(dest_path)
