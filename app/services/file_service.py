from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import UploadFile

from app.models import UploadedFile


class FileService:
    def __init__(self, upload_dir: Path) -> None:
        self.upload_dir = upload_dir

    async def save_upload(self, upload: UploadFile) -> UploadedFile:
        file_id = str(uuid.uuid4())
        extension = Path(upload.filename or "").suffix
        file_name = upload.filename or f"upload{extension}"
        target = self.upload_dir / f"{file_id}{extension}"

        content = await upload.read()
        target.write_bytes(content)

        return UploadedFile(file_id=file_id, file_name=file_name, file_path=str(target))
