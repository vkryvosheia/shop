from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.db.session import get_db

# Use as a parameter type in endpoints:
#     def list_things(db: DbSession): ...
DbSession = Annotated[Session, Depends(get_db)]


def get_media_dir(request: Request) -> Path:
    return request.app.state.settings.media_dir


# The folder of uploaded files.
MediaDir = Annotated[Path, Depends(get_media_dir)]
