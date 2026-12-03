# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: OpenRouter 이미지 호출과 페르소나 프롬프트 구성
# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: 화면 응답 JSON 모드와 코드 펜스 허용, 사용량 보고
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 정직성 규칙 제거, 모드별 규칙과 화면 응답 형식 이동, 팀원 문구 제거,
#   페르소나 프롬프트 영어 번역, 모든 상태에서 필수인 구조화된 next_action(스크롤 방향,
#   아이콘 target), 관찰 비노출, 실행 전체 단계를 페르소나 관점으로 정리한 이력,
#   앞 단계에서 한 일의 기억 블록, 기본 모델 변경, temperature 고정과 이를 지원하는
#   제공자만 쓰도록 요청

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

DEFAULT_MODEL = "google/gemini-3.8-flash"
DEFAULT_TEMPERATURE = 0.7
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
        temperature: float | None = None,
        on_usage: UsageSink = ignore_usage,
    ) -> str: ...


def render_persona(template: str, case: dict, screen: str) -> str:
    values = {"task": case["task"], "scenario": case["scenario"], "current_screen": screen}
    return PLACEHOLDER.sub(lambda match: values[match[1]], template)


ACTION_TYPES = ("tap", "type", "scroll", "back", "wait", "leave")
ACTION_FIELDS = {"type", "target", "where", "direction", "input", "expected"}
DIRECTIONS = ("up", "down", "left", "right")
STATES = ("in_progress", "blocked", "completed")
# 기록된 수행 상태를 페르소나가 보는 결과로 바꾼다. finish가 만든 not_done도 not_done이다.
RESULTS = {
    "performed": "as_suggested",
    "different": "differently",
    "blocked": "not_done",
    "not_done": "not_done",
}


def step_history(steps: list[dict]) -> list[dict]:
    """기록된 단계를 페르소나 관점의 이력으로 만든다. 관찰과 종료 정보는 넣지 않는다."""
    history = []
    for entry in steps:
        result = RESULTS[entry["action"]["status"]]
        item = {
            "step": entry["step"],
            "your_suggestion": entry["response"]["next_action"],
            "your_state": entry["response"]["state"],
            "result": result,
        }
        if result != "as_suggested":
            item["what_you_did"] = entry["action"]["note"]
        history.append(item)
    return history


HISTORY_GUIDE = (
    "Each entry is one of your earlier steps in this app. your_suggestion is the action you "
    "chose then, including what you expected, and your_state is your judgement at that time. "
    "result as_suggested means the action was carried out as you described it; differently "
    "means something else was done instead, described in what_you_did; not_done means the "
    "action was not carried out, and what_you_did says where it stopped. The attached "
    "screenshot shows the screen now. Compare it with what you expected from your last step.\n"
)


def screen_prompt(template: str, case: dict, steps: list[dict], memory: str | None = None) -> str:
    persona = render_persona(template, case, "See the attached screenshot of the current screen.")
    if memory is not None:
        persona = f"{persona}\n\n[Earlier]\n{memory}"
    history = json.dumps(step_history(steps), ensure_ascii=False)
    return (
        f"{persona}\n\n[What I have done so far]\n{history}\n\n"
        f"{HISTORY_GUIDE if steps else ''}"
        "Based on the text and elements visible on the screen, suggest only one action for "
        "this step. Do not assume features you cannot see. "
        "If you have finished the task or are stuck, say so and why.\n"
        "Output only one JSON object in English with the fields understood, next_action, "
        "reason, unknown_or_burden and state, in this order. All fields except next_action "
        "are strings.\n"
        "understood is what you understood from the screen. reason is why you chose that "
        "action. unknown_or_burden is information you do not know or anything that feels "
        'burdensome to enter; write "none" if there is nothing.\n'
        "next_action is required in every state: it is the one thing you do now. It is an "
        "object with exactly the keys type, target, where, direction, input and expected. "
        "type is one of tap, type, scroll, back, wait or leave; leave means closing the app or "
        "putting the phone down. target is the text of the element exactly as it appears on "
        "the screen; for an icon without text, describe how the icon looks, not what you think "
        "it does. target is required for tap and type, null for leave, and otherwise a string "
        "or null. where is a rough position on the screen in words, or null; it is null for "
        "leave. direction is required for scroll and is one of up, down, left or right, meaning "
        "the way the view moves (down shows what is further down); it is null for every other "
        "type. input is the text to enter for type and null otherwise. expected is required: "
        "what you expect to happen after the action.\n"
        "state is your own judgement right now: in_progress if you are still working on it, "
        "blocked if you are stuck or do not know what to do, and completed if you think the "
        "task is done."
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


def optional_text(value: object) -> bool:
    return value is None or nonempty(value)


def check_next_action(action: object) -> None:
    if not isinstance(action, dict) or set(action) != ACTION_FIELDS:
        raise ValueError(
            "next_action은 type, target, where, direction, input, expected 키를 가진 객체입니다."
        )
    kind = action["type"]
    if kind not in ACTION_TYPES:
        raise ValueError(f"next_action type은 {', '.join(ACTION_TYPES)} 중 하나입니다.")
    if not nonempty(action["expected"]):
        raise ValueError("next_action expected에 기대하는 결과가 필요합니다.")
    if not optional_text(action["where"]) or not optional_text(action["target"]):
        raise ValueError("next_action target과 where는 문자열 또는 null입니다.")
    if kind == "leave" and any(action[key] is not None for key in ("target", "where", "input")):
        raise ValueError("next_action leave의 target, where, input은 null입니다.")
    if kind in {"tap", "type"} and not nonempty(action["target"]):
        raise ValueError(f"next_action {kind}에는 target이 필요합니다.")
    if kind == "type" and not nonempty(action["input"]):
        raise ValueError("next_action type에는 input이 필요합니다.")
    if kind != "type" and action["input"] is not None:
        raise ValueError("next_action input은 type에서만 사용합니다.")
    if kind == "scroll" and action["direction"] not in DIRECTIONS:
        raise ValueError(f"next_action scroll의 direction은 {', '.join(DIRECTIONS)} 중 하나입니다.")
    if kind != "scroll" and action["direction"] is not None:
        raise ValueError("next_action direction은 scroll에서만 사용합니다.")


def screen_response(raw: str) -> dict:
    result = object_json(unfence(raw), "화면 응답")
    text_fields = ("understood", "reason", "unknown_or_burden")
    if set(result) != {*text_fields, "next_action", "state"}:
        raise ValueError("화면 응답에 지정된 5개 필드가 필요합니다.")
    for key in text_fields:
        if not nonempty(result[key]):
            raise ValueError(f"화면 응답 {key}에 문자열이 필요합니다.")
    if result["state"] not in STATES:
        raise ValueError(f"화면 응답 state는 {', '.join(STATES)} 중 하나입니다.")
    check_next_action(result["next_action"])
    return result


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
    temperature: float | None = None,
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
    if temperature is not None:
        payload["temperature"] = temperature
        payload["provider"] = {"require_parameters": True}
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
