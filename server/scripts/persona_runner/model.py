# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: OpenRouter 이미지 호출과 페르소나 프롬프트 구성
# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: 화면 응답 JSON 모드와 코드 펜스 허용, 사용량 보고
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 정직성 규칙 제거, 모드별 규칙과 화면 응답 형식 이동, 팀원 문구 제거,
#   페르소나 프롬프트 영어 번역

import base64
import json
import os
import re
from collections.abc import Callable
from http.client import HTTPException
from typing import Protocol
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .inputs import nonempty, object_json

DEFAULT_MODEL = "openai/gpt-4.1-mini"
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
PLACEHOLDER = re.compile(r"\{\{(task|scenario|current_screen)\}\}")
CODE_FENCE = re.compile(r"\s*```(?:json)?[ \t]*\n(.*)\n[ \t]*```\s*", re.DOTALL)


USAGE_FIELDS = (
    "model_used",
    "generation_id",
    "prompt_tokens",
    "completion_tokens",
    "total_tokens",
    "cost_usd",
)
UsageSink = Callable[[dict], None]


def ignore_usage(_report: dict) -> None:
    return None


class ModelCall(Protocol):
    def __call__(
        self,
        model: str,
        prompt: str,
        image: str | None,
        *,
        json_output: bool = False,
        on_usage: UsageSink = ignore_usage,
    ) -> str: ...


def render_persona(template: str, case: dict, screen: str) -> str:
    values = {"task": case["task"], "scenario": case["scenario"], "current_screen": screen}
    return PLACEHOLDER.sub(lambda match: values[match[1]], template)


def screen_prompt(template: str, case: dict, history: list[dict]) -> str:
    persona = render_persona(template, case, "See the attached screenshot of the current screen.")
    actions = json.dumps(history, ensure_ascii=False)
    return (
        f"{persona}\n\n[What I have done so far and what the screen showed]\n{actions}\n\n"
        "Based on the text and elements visible on the screen, suggest only one action for "
        "this step. Do not assume features you cannot see. "
        "If you have finished the task or are stuck, say so and why.\n"
        "Output only one JSON object in English with the fields understood, next_action, "
        "reason, unknown_or_burden and state, in this order.\n"
        "understood is what you understood from the screen. next_action is one step containing "
        "the text of a button or option on the screen and any input value needed; use null if "
        "there is no action to suggest. reason is why you chose that action. unknown_or_burden "
        "is information you do not know or anything that feels burdensome to enter; write "
        '"none" if there is nothing. The content fields other than next_action are strings.\n'
        "For state, use in_progress if you can proceed, blocked if you are stuck, and completed "
        "if you have confirmed that the task is done. For blocked or completed, next_action "
        "is null."
    )


def interview_prompt(template: str, case: dict, card: dict, questions: str) -> str:
    persona = render_persona(template, case, json.dumps(card, ensure_ascii=False))
    return (
        f"{persona}\n\n[Follow-up questions]\n{questions}\n\n"
        "Compare the suggestion card with your usual shopping, cooking and mealtime situation. "
        "Answer all three questions at once in English, numbering your answers."
    )


def unfence(raw: str) -> str:
    fenced = CODE_FENCE.fullmatch(raw)
    return fenced[1] if fenced else raw


def screen_response(raw: str) -> dict:
    result = object_json(unfence(raw), "화면 응답")
    text_fields = ("understood", "reason", "unknown_or_burden")
    if set(result) != {*text_fields, "next_action", "state"}:
        raise ValueError("화면 응답에 지정된 5개 필드가 필요합니다.")
    for key in text_fields:
        if not nonempty(result[key]):
            raise ValueError(f"화면 응답 {key}에 문자열이 필요합니다.")
    match result["state"]:
        case "in_progress" if nonempty(result["next_action"]):
            return result
        case "blocked" | "completed" if result["next_action"] is None:
            return result
        case _:
            raise ValueError("화면 응답의 state 또는 next_action이 진행 상태와 맞지 않습니다.")


def screenshot_type(raw: bytes) -> tuple[str, str]:
    if raw.startswith(b"\x89PNG\r\n\x1a\n") and raw[12:16] == b"IHDR":
        return "png", "image/png"
    if raw.startswith(b"\xff\xd8\xff") and raw.endswith(b"\xff\xd9"):
        return "jpg", "image/jpeg"
    if (
        raw.startswith(b"RIFF")
        and raw[8:12] == b"WEBP"
        and raw[12:16] in {b"VP8 ", b"VP8L", b"VP8X"}
    ):
        return "webp", "image/webp"
    raise ValueError("스크린샷은 PNG, JPEG 또는 WebP 이미지여야 합니다.")


def image_url(raw: bytes, mime: str) -> str:
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def generation_usage(result: object) -> dict:
    """OpenRouter 응답의 모델·생성 ID·토큰·비용을 꺼낸다. 없거나 형식이 다르면 None."""
    result = result if isinstance(result, dict) else {}
    usage = result.get("usage") if isinstance(result.get("usage"), dict) else {}

    def text(value: object) -> str | None:
        return value if isinstance(value, str) else None

    def number(value: object, kind: type | tuple[type, ...]) -> int | float | None:
        return value if isinstance(value, kind) and not isinstance(value, bool) else None

    return {
        "model_used": text(result.get("model")),
        "generation_id": text(result.get("id")),
        "prompt_tokens": number(usage.get("prompt_tokens"), int),
        "completion_tokens": number(usage.get("completion_tokens"), int),
        "total_tokens": number(usage.get("total_tokens"), int),
        "cost_usd": number(usage.get("cost"), (int, float)),
    }


def openrouter(
    model: str,
    prompt: str,
    image: str | None,
    *,
    json_output: bool = False,
    on_usage: UsageSink = ignore_usage,
) -> str:
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        raise ValueError("OPENROUTER_API_KEY 환경변수를 설정하세요.")
    content = [{"type": "text", "text": prompt}]
    if image is not None:
        content.append({"type": "image_url", "image_url": {"url": image}})
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": content}],
        "usage": {"include": True},
    }
    if json_output:
        payload["response_format"] = {"type": "json_object"}
    if key in json.dumps(payload, ensure_ascii=False):
        raise ValueError("모델 입력에서 API 키가 감지되었습니다.")
    request = Request(
        OPENROUTER_URL,
        data=json.dumps(payload).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=90) as response:
            result = json.load(response)
    except HTTPError as exc:
        on_usage({"outcome": "http_error"})
        raise ValueError(f"OpenRouter 호출 실패 (HTTP {exc.code}).") from None
    except (URLError, OSError, HTTPException):
        on_usage({"outcome": "connection_error"})
        raise ValueError("OpenRouter에 연결하지 못했거나 응답 시간이 초과되었습니다.") from None
    except ValueError:
        on_usage({"outcome": "unreadable"})
        raise ValueError("OpenRouter 응답에서 모델 메시지를 읽을 수 없습니다.") from None
    report = generation_usage(result)
    try:
        raw = result["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        on_usage({**report, "outcome": "unreadable"})
        raise ValueError("OpenRouter 응답에서 모델 메시지를 읽을 수 없습니다.") from None
    on_usage({**report, "outcome": "ok"})
    if not nonempty(raw) or key in raw:
        raise ValueError("모델이 저장할 수 있는 텍스트 응답을 반환하지 않았습니다.")
    return raw
