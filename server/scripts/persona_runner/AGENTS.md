<!-- AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung -->
<!-- Changed: 페르소나 프롬프트 구성 규칙, 구조화된 행동 검증, 실패 응답 보존, 관찰 비노출, -->
<!--   그대로 실행과 실행 종료, 페르소나 관점 단계 이력, 화면 실행 단계(phase), 결과별 기억, -->
<!--   실행별 모델·temperature 기록과 모든 호출에 전달 -->

# Beta LLM Persona Test Runner

이 파일은 `server/scripts/persona_runner/`와 그 하위 경로에 적용한다. 저장소 루트 및 `server/`의 AGENTS.md 규칙도 적용한다. 그 외 경로를 수정할 때에는 해당 경로의 지침을 따른다.

- 팀원이 테스트 앱을 조작하고 최종 평가한다. 모델은 다음 행동을 한 단계씩 제안하고 앱이 생성한 추천에 보호자 역할로 응답한다.
- `inputs/cases.json`을 케이스 목록으로 사용한다. 케이스 상대 경로는 `inputs/`를 기준으로 해석한다. `inputs/fixtures/`는 팀원이 앱으로 입력하는 가상 이력이다. `inputs/review/`는 팀원이 읽는 기준이다.
- 모델이 제안한 행동, 팀원이 실제 수행한 행동, 앱이 보여 준 결과를 각각 보존한다. 다음 화면 프롬프트에는 현재 단계(phase)의 모든 행동을 페르소나 관점(`your_suggestion`, `your_state`, `result`, `as_suggested`가 아닐 때만 `what_you_did`)으로 전달한다. 팀원의 관찰과 종료 정보는 넣지 않는다. 팀원의 관찰은 120자 이내 한 줄로 받고 사람의 검토에만 쓴다.
- 모델의 다음 행동은 모든 상태에서 `type`·`target`·`where`·`direction`·`input`·`expected` 객체로 받고 엄격하게 검증한다. `state`는 페르소나의 판단만 나타낸다. 검증에 실패한 응답도 `failed_steps.jsonl`에 보존한다.
- 화면 케이스는 `phases`로 실행을 단계로 나눌 수 있다. 단계마다 하려는 일(`situation`), 상황(`scenario`), 팀원 시작 위치(`start_hint`)를 두고, 현재 단계의 정보와 이력만 프롬프트에 넣는다. `start_hint`는 팀원에게만 보인다. `phases`가 없는 화면 케이스는 하나의 단계(`main`)로 실행한다. 단계 정의와 상한은 `phases.py`에 둔다.
- 두 번째 이후 단계의 `scenario`에는 실제 상황만 두고, 앞 단계의 앱 사용은 `memory`의 `completed`·`not_completed` 두 문장으로 쓴다. 두 문장 모두 저장이 확인됐다거나 특정 조작이 실패했다고 단정하지 않는다. 러너는 직전 단계에서 페르소나가 한 번이라도 `completed`라고 판단했는지로 문장을 고르고 키를 `run.json`의 `memories`에 남긴다. 기억에 어떻게 반응하라는 지시는 두지 않는다.
- 팀원은 제안이 틀려 보여도 그대로 실행한다. 단계는 `leave` 행동 기록, 팀원의 `finish`, 상한(단계당 응답 `MAX_STEPS`, 단계의 첫 `completed` 뒤 응답 `AFTER_COMPLETED_STEPS`) 중 하나로 끝나고, 종료 이유(`end_reason`)를 `steps.jsonl`의 행동과 `run.json`의 단계별 `end_reasons` 맵에 남긴다. 다음 단계는 앞 단계가 어떻게 끝났든 `next-phase`로 연다. 막히거나 끝났을 때 어떻게 하라는 지시는 프롬프트에 두지 않는다.
- 페르소나 파일에는 배경과 공통 응답 규칙만 둔다. 화면 단계 규칙과 응답 형식은 `screen_prompt`, 추천 인터뷰 규칙은 `interview_prompt`에 둔다. 모델에 보내는 프롬프트에는 팀원 등 테스트 장치를 드러내지 않는다.
- 실행의 모델 ID와 temperature는 `start`에서 `run.json`에 기록하고, 화면 해석과 인터뷰의 모든 호출에 같은 설정과 `provider.require_parameters`를 보낸다.
- 카드 원문과 생성 실패를 입력 스냅샷에 연결한다. 보호자 모델의 인터뷰와 팀원의 평가를 각각 저장한다.
- 실제 추천은 앱 홈에서 생성한다. 테스트 runner는 운영 데이터, 비밀번호, 인증 토큰을 입력과 결과에 저장하지 않는다. 모델 호출에는 합성 스크린샷과 가상 데이터만 사용한다.
- CLI 실행 상태는 파일에 기록하고 재실행 시 기존 결과를 보존한다. 검증 실패 시 단계와 오류를 알려준다. 테스트에서는 서버·Expo·실제 모델이 없어도 입력 파싱과 상태 전이를 확인할 수 있게 한다.
