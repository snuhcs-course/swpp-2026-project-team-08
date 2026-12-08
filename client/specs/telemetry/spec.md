<!-- AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim -->
<!-- Changed: Telemetry 수집 조건과 이벤트 정의 -->
<!-- AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung -->
<!-- Changed: 추천 세 장 묶음에서의 요청·표시 이벤트 기준 -->

# Telemetry 명세

앱은 Firebase Analytics로 사용 이벤트를, Firebase Crashlytics로 크래시·ANR을 기록한다.
목적은 두 질문에 답하는 것이다. 식사 기록 입력이 부담스러운가, 추천을 실제로 사용하는가.

## 수집 조건

- 로그인한 보호자의 프로필에 필수 동의(`accountPrivacy`)가 있을 때만 수집한다.
- 로그아웃하거나 프로필이 없으면 수집을 끈다. 온보딩을 마치기 전 화면은 기록하지 않는다.
- `firebase.json`은 자동 수집을 끈 상태로 두고, 앱이 위 조건에서만 수집을 켠다.
- 사용자 식별자는 서버의 내부 계정 ID만 쓴다.
- 이름, 이메일, 아이 별명, 음식 이름, 사진, 검색어, 직접 입력한 문장은 보내지 않는다.
  분류값, 개수, 0·1 표시, 소요 시간만 보낸다.
- 웹과 테스트 환경에는 Firebase가 없으므로 아무것도 보내지 않는다.

## 이벤트

`0`·`1`로 표시한 값은 아니오·예다.

| 이벤트 | 기록 시점 | 매개변수 |
| --- | --- | --- |
| `screen_view` | 라우트 화면 또는 식사 기록·식후 리뷰의 단계가 표시될 때 | `screen_name`, 단계 화면은 `flow`, `step`, `step_index`, `step_count` |
| `flow_exit` | 이전 단계로 이동(`back`), 저장 전 흐름 종료(`closed`), 앱이 백그라운드로 이동(`left_app`) | `how`, `screen_name`, 단계 화면은 `flow`, `step`, `unsaved` |
| `checkin_start` | 새 식사 기록을 열거나 초안을 이어서 작성할 때 | `resumed` |
| `food_save` | 식사 기록에서 음식을 저장할 때 | `has_ingredients`, `has_cooking_method`, `has_serving_detail`, `has_acceptance`, `ingredient_count`, `is_edit` |
| `checkin_save` | 식사 기록 저장에 성공했을 때 | `duration_sec`, `food_count`, `has_photo`, `resumed` |
| `checkin_save_fail` | 식사 기록 저장에 실패했을 때 | `step` |
| `checkin_discard` | 저장하지 않은 식사 기록 초안을 삭제했을 때 | `step`(멈춰 있던 단계) |
| `review_start` | 식후 리뷰가 열렸을 때 | `resumed`, `is_edit`, `hours_since_checkin` |
| `reason_add` | 어려움 사유 태그를 추가했을 때 | `category` |
| `reason_skip` | 사유를 입력할 대상이 있는데 사유 없이 리뷰를 저장했을 때 | 없음 |
| `review_save` | 식후 리뷰 저장에 성공했을 때 | `duration_sec`, `eaten_count`, `tasted_count`, `untouched_count`, `unclear_count`, `not_eaten_count`, `not_eaten_with_reason`, `reason_count`, `has_photo`, `has_ingredient_results`, `resumed`, `is_edit` |
| `review_save_fail` | 식후 리뷰 저장에 실패했을 때 | 없음 |
| `suggestion_request` | 추천 화면이 추천 세 장 묶음을 요청하거나 카드 한 장을 다시 생성할 때 | `source`(`recommendation`·`regenerate`) |
| `suggestion_show` | 추천 카드가 스택 맨 위에 처음 올라올 때, 카드마다 한 번 | `suggestion_id`, `wait_ms`(그 카드를 만든 생성 요청에 걸린 시간) |
| `api_response` | 서버 요청이 응답을 받았거나 실패했을 때 (취소한 요청 제외) | `endpoint`, `method`, `duration_ms`, `ok`, `reason`, `status` |
| `suggestion_fail` | 추천 생성 또는 재생성에 실패했을 때 | `error_type`(`generation`·`regeneration`), `wait_ms`, `reason`, `status`, `error_code` |
| `suggestion_save` | 추천을 저장했을 때 | `suggestion_id`, `action`(`use_now`·`save`) |
| `suggestion_dismiss` | 거절 사유를 고르고 추천을 거절했을 때 | `suggestion_id`, `reasons`, `reason_count` |
| `suggestion_undo` | 저장·거절을 되돌렸을 때 | `suggestion_id` |
| `saved_suggestion_open` | 저장한 추천 목록에서 카드를 열었을 때 | `suggestion_id` |
| `saved_suggestion_remove` | 저장한 추천을 목록에서 제거했을 때 | `suggestion_id` |
| `try_start` | 저장한 추천에서 시도 기록을 눌렀을 때 | `suggestion_id` |
| `try_confirm` | 추천을 연결한 식사 기록 저장에 성공했을 때, 연결한 추천마다 | `suggestion_id`, `entry`(`try`·`linked`) |

- `reason`은 `network`(서버에 닿지 못함), `timeout`(대기 시간 초과), `server`(서버가 오류 응답),
  `bad_response`(응답을 쓸 수 없음), `unknown` 중 하나다. `status`와 `error_code`는 `server`일 때만 보내며
  오류 메시지 글은 보내지 않는다.
- 앱이 직접 연 카메라·갤러리·파일 선택 화면에 있는 동안은 `left_app`을 기록하지 않는다.
- `duration_sec`은 화면을 연 시점부터 저장까지의 시간이다. 초안을 이어서 작성하면 이어서 연 시점부터 잰다.
- `hours_since_checkin`은 식사 기록을 저장한 시점부터 리뷰를 연 시점까지의 시간이며 소수 첫째 자리까지다.
- `has_ingredient_results`는 음식 전체가 아니라 재료 단위로 결과를 고른 음식이 하나라도 있으면 1이다.
- `endpoint`는 요청 경로에서 쿼리 문자열을 빼고 ID 자리를 `:id`로 바꾼 이름이다. 예: `/api/v1/meals/:id`.
- `duration_ms`는 요청을 보낸 시점부터 응답을 다 받은 시점까지의 시간이며, 토큰 재발급 뒤 다시 보낸 시간도 포함한다.
  응답 시간 목표(500 ms)는 AI 생성을 기다리는 `POST /api/v1/suggestions`·`/api/v1/suggestions/batch`를 뺀 요청에 적용한다.
- `action`은 바로 사용으로 저장했으면 `use_now`, 나중을 위해 저장했으면 `save`다.
- 초안 삭제를 되돌려도 `checkin_discard`는 취소하지 않는다.
- `entry`는 바로 사용·시도 기록으로 연 식사 기록이면 `try`, 음식 편집에서 연결했으면 `linked`다.
- `not_eaten_count`는 결과가 `eaten`이 아닌 음식 수다. `not_eaten_with_reason`은 그중 음식이나
  그 재료에 `notSure`가 아닌 사유가 하나 이상 있는 음식 수다.

## 기록하지 않는 항목

시도 후 도움 여부 피드백은 화면이 없어 기록하지 않는다.
