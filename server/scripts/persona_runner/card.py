# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: 원본 카드와 수동 캡처 형식 검증

import os
import re
from datetime import datetime
from typing import Any

from .inputs import nonempty

CARD_CONTENT = ("what_to_try", "why_this_may_help", "ingredients", "preparation_method")
API_STATUSES = ("PENDING", "SAVED", "DISMISSED", "TRIED")
CREDENTIAL_FIELDS = {
    "authorization",
    "password",
    "accesstoken",
    "refreshtoken",
    "idtoken",
    "apikey",
    "jwt",
    "cookie",
    "setcookie",
    "secret",
    "credentials",
}
ISO_TIME = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})")


def reject_credentials(value: Any) -> None:
    if isinstance(value, dict):
        for key, item in value.items():
            if key.lower().replace("_", "").replace("-", "") in CREDENTIAL_FIELDS:
                raise ValueError("입력에 인증 정보 필드가 있습니다.")
            reject_credentials(item)
    elif isinstance(value, list):
        for item in value:
            reject_credentials(item)
    elif isinstance(value, str):
        key = os.environ.get("OPENROUTER_API_KEY", "").strip()
        if key and key in value:
            raise ValueError("입력에 API 키가 포함되어 있습니다.")


def require_timestamp(value: Any, field: str) -> None:
    if isinstance(value, str) and ISO_TIME.fullmatch(value):
        try:
            datetime.fromisoformat(value)
            return
        except ValueError:
            pass
    raise ValueError(f"카드의 {field}에는 시간대가 있는 ISO 8601 시각이 필요합니다.")


def normalize_card(data: dict) -> dict:
    reject_credentials(data)
    status = data.get("status")
    if status == "failure":
        require_timestamp(data.get("captured_at"), "captured_at")
        if not nonempty(data.get("error")):
            raise ValueError("생성 실패 카드에는 error 메시지가 필요합니다.")
        return data
    if status != "success" and status not in API_STATUSES:
        raise ValueError("카드 status는 success, failure 또는 앱의 추천 상태여야 합니다.")
    if "created_at" not in data:
        raise ValueError("카드에 created_at을 지정하세요. 모르면 null을 사용하세요.")
    if data["created_at"] is not None:
        require_timestamp(data["created_at"], "created_at")
    if data["created_at"] is None or "captured_at" in data:
        require_timestamp(data.get("captured_at"), "captured_at")
    for key in ("what_to_try", "why_this_may_help"):
        if not nonempty(data.get(key)):
            raise ValueError(f"성공 카드의 {key}에 문자열이 필요합니다.")
    ingredients = data.get("ingredients")
    if not isinstance(ingredients, list) or any(not nonempty(item) for item in ingredients):
        raise ValueError("성공 카드의 ingredients에 재료 문자열 배열이 필요합니다.")
    if "preparation_method" not in data or (
        data["preparation_method"] is not None and not nonempty(data["preparation_method"])
    ):
        raise ValueError("성공 카드의 preparation_method에 문자열 또는 null이 필요합니다.")
    if status == "success":
        return data
    return {**data, "status": "success", "api_status": status}
