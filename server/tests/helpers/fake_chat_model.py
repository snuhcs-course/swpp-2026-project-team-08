# AI-generated with Claude Sonnet 5.5, 2026-10-19, reviewed by Jaemin Kim
# Changed: add suggestion LLM workflow
# AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
# Changed: 도구 호출이 없어져 agent 응답과 bind_tools 를 제거

# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 특징 분류 입력 캡처와 구조화된 테스트 응답

"""워크플로 테스트용 가짜 채팅 모델. 네트워크를 쓰지 않고 미리 정한 응답을 순서대로 돌려준다."""

import json
from typing import Any

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import BaseMessage
from langchain_core.runnables import Runnable, RunnableLambda
from pydantic import Field

from app.features.suggestions.workflow.schemas import SuggestionsDraft


class ScriptedChatModel(BaseChatModel):
    """`compose`가 받을 초안(`drafts`)을 순서대로 돌려준다.

    `compose_inputs`에는 compose가 모델에 보낸 메시지들이 호출 순서대로 쌓인다.
    """

    drafts: list[SuggestionsDraft] = Field(default_factory=list)
    compose_inputs: list[list[BaseMessage]] = Field(default_factory=list)

    classification_inputs: dict[str, list[list[dict]]] = Field(default_factory=dict)
    classification_rows: dict[str, dict[int, dict]] = Field(default_factory=dict)

    @property
    def _llm_type(self) -> str:
        return "scripted"

    def _generate(self, messages: list[BaseMessage], stop=None, run_manager=None, **kwargs: Any):
        raise AssertionError("워크플로는 구조화 출력만 쓴다. 일반 호출은 없어야 한다")

    def with_structured_output(self, schema: Any, **kwargs: Any) -> Runnable:
        if schema is not SuggestionsDraft:

            def classify(messages: list[BaseMessage]):
                inputs = json.loads(messages[-1].content)
                name = schema.__name__
                self.classification_inputs.setdefault(name, []).append(inputs)
                empty = (
                    {"methods": [], "handling": [], "features": []}
                    if name == "ServingFormBatch"
                    else {"traits": []}
                )
                rows = self.classification_rows.get(name, {})
                return schema(
                    rows=[{"id": row["id"], **rows.get(row["id"], empty)} for row in inputs]
                )

            return RunnableLambda(classify)

        def next_draft(messages: list[BaseMessage]) -> SuggestionsDraft:
            self.compose_inputs.append(messages)
            return self.drafts.pop(0)

        return RunnableLambda(next_draft)
