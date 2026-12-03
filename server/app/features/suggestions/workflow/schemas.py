# AI-generated with Claude Sonnet 5.5, 2026-10-19, reviewed by Jaemin Kim
# Changed: add suggestion LLM workflow
# AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
# Changed: used_ingredients 를 ingredients 로 바꾸고 cooking_method, causes 추가
# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 조리 방법 선택지 설명을 싣고 재료 설명의 낡은 도구 표현 정리
# AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
# Changed: 추천 생성 조리법 열 가지와 프롬프트 설명을 일치
# AI-generated with Claude Opus 5.5, 2026-11-25, reviewed by Jaemin Kim
# Changed: 음식 이름·이유·재료·제공 방법 네 필드의 음식 추천 출력으로 개편
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: LLM에 전달되는 스키마 설명을 영어로 번역

"""LLM 구조화 출력 스키마.

클래스 docstring과 필드 설명은 스키마에 실려 LLM에 전달되므로 영어로 쓴다.

LLM이 돌려주는 값은 외부에서 온 값이므로 Pydantic으로 파싱한다. 파싱한 뒤에는
`GeneratedSuggestion`(dataclass)으로 바꿔 워크플로 안에서는 이 스키마를 쓰지 않는다.
"""

from pydantic import BaseModel, Field

from app.features.suggestions.workflow.state import GeneratedSuggestion


class SuggestionDraft(BaseModel):
    """A draft of one food recommendation."""

    what_to_try: str = Field(description="The name of one food to try with the child.")
    why_this_may_help: str = Field(description="Why this food is expected to help the child.")
    ingredients: list[str] = Field(
        description=(
            "Every ingredient that goes into the recommended food, with none left out. "
            "Write each name exactly as it appears in the available ingredients list."
        )
    )
    preparation_method: str = Field(
        description=(
            "The cooking, handling, size and serving approach to consider when serving this food "
            "to ease picky eating."
        )
    )


class SuggestionsDraft(BaseModel):
    """A set of food recommendation drafts."""

    suggestions: list[SuggestionDraft]

    def to_generated(self) -> list[GeneratedSuggestion]:
        return [
            GeneratedSuggestion(
                what_to_try=draft.what_to_try,
                why_this_may_help=draft.why_this_may_help,
                ingredients=tuple(draft.ingredients),
                preparation_method=draft.preparation_method,
            )
            for draft in self.suggestions
        ]
