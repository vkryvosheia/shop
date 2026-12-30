"""Field rules and errors shared by the admin endpoints."""

import re
from typing import Annotated, Any, NoReturn

from fastapi import HTTPException
from pydantic import AfterValidator, StringConstraints
from pydantic_core import PydanticCustomError

SLUG_PATTERN = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")


def _check_slug(value: str) -> str:
    if not SLUG_PATTERN.fullmatch(value):
        raise PydanticCustomError(
            "value_error", "Use only lowercase Latin letters, digits and single hyphens"
        )
    return value


Slug = Annotated[str, StringConstraints(strip_whitespace=True), AfterValidator(_check_slug)]


def blank_to_none(value: object) -> object:
    """For optional texts, where an empty field means no value."""
    return None if isinstance(value, str) and not value.strip() else value


def reject_null(value: object) -> object:
    """For fields that may be left out of an update but can't be emptied."""
    if value is None:
        raise PydanticCustomError("value_error", "This field can't be empty")
    return value


def field_error(field: str, message: str) -> dict[str, Any]:
    """An error in the format of FastAPI's own validation errors."""
    return {"loc": ["body", field], "msg": message, "type": "value_error"}


def raise_field_errors(*errors: dict[str, Any]) -> NoReturn:
    raise HTTPException(status_code=422, detail=list(errors))
