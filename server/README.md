<!-- AI-generated with GPT-6, 2026-11-02, reviewed by Haechan Jung -->
<!-- Changed: 커버리지 안내 및 테스트 문서 경로 반영 -->
<!-- AI-generated with Claude Sonnet 5.5, 2026-10-15, reviewed by Jaemin Kim -->
<!-- Changed: server bootstraping -->
<!-- AI-generated with Claude Sonnet 5.5, 2026-10-17, reviewed by Jaemin Kim -->
<!-- Changed: deploy 관련 문서 추가 -->
<!-- AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo -->
<!-- Changed: 화면 디자인 및 식사 흐름 개선 -->
<!-- AI-generated with Claude Sonnet 5.5, 2026-10-19, reviewed by Jaemin Kim -->
<!-- Changed: suggestion 관련 문서 업데이트 -->
<!-- AI-generated with GPT-6, 2026-10-26, reviewed by Haechan Jung -->
<!-- Changed: 문서 역할 정리 -->
<!-- AI-generated with GPT-6, 2026-11-20, reviewed by Haechan Jung -->
<!-- Changed: 커밋된 재료 assets로 이미지 빌드와 서버 적용 안내 -->

<!-- AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung -->
<!-- Changed: 실제 모델로 합성 음식 추천을 확인하는 명령 안내 -->
<!-- AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo -->
<!-- Changed: 페르소나 테스트 러너 실행과 평가 절차 안내 -->
<!-- AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung -->
<!-- Changed: 페르소나 러너 사용량 기록 안내 -->
<!-- AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung -->
<!-- Changed: record-action --note 작성 기준 안내, 영어 --note 예시, -->
<!--   구조화된 행동·실패 응답·관찰 규칙, 그대로 실행 규칙과 실행 종료 조건, 단계 이력, -->
<!--   화면 실행 단계(phase)와 next-phase, 결과별 기억과 단계별 식사 케이스 안내, -->
<!--   기본 모델과 temperature·제공자 요청 설정 -->

# 서버

목차: [설치와 실행](#설치와-실행) · [페르소나 테스트](#페르소나-테스트) · [검증](#검증) · [의존성과 빌드](#의존성과-빌드) · [문서](#문서)

- FastAPI / PostgreSQL 백엔드 API다.
- 실행 환경은 `.env`로 설정하고, DB 스키마는 Alembic으로 관리한다.
- 작업 검증은 테스트·린트·포맷 검사로 수행한다.

## 설치와 실행

Python 3.12 이상, uv, Docker가 필요하다. 패키지 버전은 `pyproject.toml`과 `uv.lock`을 기준으로 한다.
저장소 루트에서 실행한다.

```bash
cd server
uv sync --frozen
```

최초 설치 시 환경변수 파일을 준비한다. 기존 `.env`가 있으면 복사하지 않고 필요한 설정만 확인한다.

```bash
cp .env.example .env
```

환경변수 목록은 [`.env.example`](.env.example)을 참고한다. 로컬 이외 환경에서는 `JWT_SECRET_KEY`를 교체한다.
로컬 PostgreSQL을 시작하고, DB가 준비되면 마이그레이션을 적용한 뒤 서버를 실행한다.

```bash
docker compose up -d
uv run alembic upgrade head
uv run uvicorn app.main:app --reload
```

API 명세는 [Swagger UI](http://localhost:8000/docs), 실행 상태는
[헬스 체크](http://localhost:8000/health)에서 확인한다.
기기에서 서버에 접속하려면 실행 명령에 `--host 0.0.0.0`을 추가하고 기기에서 접근할 수 있는 서버 주소를 사용한다.

DB 스키마 변경에 사용하는 명령은 다음과 같다. 모두 `server/`에서 실행한다.

| 작업 | 명령어 |
|---|---|
| 마이그레이션 생성 | `uv run alembic revision --autogenerate -m "설명"` |
| 마이그레이션 적용 | `uv run alembic upgrade head` |
| 마이그레이션 한 단계 되돌리기 | `uv run alembic downgrade -1` |

기존 DB에 적용하기 전에는 마이그레이션 내용을 확인한다. 컬럼 삭제로 사라진 데이터는 되돌리기로 복구되지 않는다.
서버 시작 시 마이그레이션은 자동 적용되지 않는다.

## 페르소나 테스트

팀원이 테스트 앱에서 5개 보호자 페르소나의 식사 기록과 홈 추천을 평가한다.
모든 명령은 `server/`에서 실행한다. 모델 호출에는 가상 계정의 식사·추천 화면만 사용한다.
로그인 화면, 운영 데이터, 비밀번호, 인증 토큰은 이미지·카드·메모에 포함하지 않는다.

```bash
uv run python -m scripts.persona_runner launch
uv run python -m scripts.persona_runner list
```

`launch`는 로컬 API를 새로 시작할 때 마이그레이션 적용을 묻는다. 이미 승인했다면 `--apply-migrations`를
전달한다. 기기에서 API 주소를 직접 지정하려면 `--api-host <로컬-IPv4>`를 사용한다. 실행 중인 서비스의
로그는 시작한 터미널에서 확인한다. 러너가 띄운 서비스의 로그 경로는 시작 시 표시된다.
`Ctrl+C`로 러너가 시작한 서비스만 종료하며 DB 볼륨을 보존한다.
개발 빌드와 Firebase 설정은 [클라이언트 README](../client/README.md#의존성과-빌드)를 따른다.
알레르기 제한이 있는 추천 케이스를 실행하기 전에 로컬 DB에
[재료 카탈로그를 적용하고 검증](../data/ingredient_db/README.md#서버-적용)한다.

러너의 화면 해석과 인터뷰 모델은 셸의 `OPENROUTER_API_KEY`를 사용한다. 앱 추천의 서버 설정은 위 설치
절차를 따른다. `start --model <provider/model>`로 이미지 입력을 지원하는 모델을 지정할 수 있다.
기본 모델은 `google/gemini-3.8-flash`다. `start`는 모델 ID와 temperature `0.7`을 `run.json`에 저장하고,
이후 명령은 저장된 설정을 사용한다. 화면 해석과 인터뷰 요청에는 temperature와 함께
`provider.require_parameters: true`를 보내 OpenRouter가 요청 설정을 모두 지원하는 제공자에만
라우팅하게 한다.
모든 모델 호출은 실패한 호출을 포함해 실행 폴더의 `usage.jsonl`에 토큰과 OpenRouter 비용을 남긴다.
`usage --run "$RUN_ID"`는 실행별 호출 횟수·토큰·비용을, `usage`는 전체 실행의 합계를 출력한다.
화면 단계(phase)가 있는 실행은 단계별 합계도 출력한다.

### 화면 사용성

가상 계정으로 과업 시작 화면을 연다. `--app-version`에는 테스트 기기에 설치된 앱 버전을 쓰고, 아래
`RUN_ID`는 `start`가 출력한 ID로 바꾼다.

```bash
uv run python -m scripts.persona_runner start --case minwoo-meal-phased --app-version 0.1.0
uv run python -m scripts.persona_runner step --run "$RUN_ID" --image /path/to/screen.png
uv run python -m scripts.persona_runner record-action --run "$RUN_ID" --status performed \
  --note 'I tapped Add food' --observation 'A food name input screen opened'
uv run python -m scripts.persona_runner finish --run "$RUN_ID"
# 케이스에 다음 단계(phase)가 있을 때만
uv run python -m scripts.persona_runner next-phase --run "$RUN_ID"
```

화면 모드에서는 `start`가 보여 주는 이번 한 끼를 사용한다. 제안을 읽고 앱을 직접 조작한 뒤 실제 행동과
화면 결과를 남긴다. 다른 행동을 했다면 `different`, 진행하지 못했다면 `blocked`를 선택한다.
`--note`는 `different`·`blocked`일 때 영어 화면 프롬프트에 그대로 전달되므로 실제로 한 행동(막혔다면
멈춘 지점)을 영어 1인칭으로 짧게 적고, 이유나 해석은 덧붙이지 않는다. 다음 화면마다 `step`과
`record-action`을 반복한다.
모델 호출이나 응답 검증이 실패하면 같은 단계를 다시 실행할 수 있다.

- `step`의 다음 행동은 모든 응답에 있는 `type`·`target`·`where`·`direction`·`input`·`expected`
  객체다. `type`은 `tap`·`type`·`scroll`·`back`·`wait`·`leave`이고, `leave`는 앱을 닫거나 기기를
  내려놓는 행동이다. `direction`은 `scroll`에서만 `up`·`down`·`left`·`right`로 화면 보기가 움직이는
  방향(`down`이면 아래 내용이 보임)이다. 글자 없는 아이콘의 `target`은 추정한 기능이 아니라 생김새를
  설명한다. `state`(`in_progress`·`blocked`·`completed`)는 페르소나의 판단이다.
- 검증에 실패한 응답은 단계 번호·시각·스크린샷·원문·오류와 함께 `failed_steps.jsonl`에 남는다. 원문에
  API 키가 있으면 원문은 비운다.
- `--observation`은 `performed`·`different`에서 필수다. 행동 뒤의 결과를 확인하고, 사용자가 알아챘을
  변화(눈에 띄는 변화가 없으면 그 사실)만 120자 이내 한 줄로 쓴다. 관찰은 사람이 검토할 때만 쓰고
  페르소나에게 보내지 않는다.
- 화면 케이스는 `phases`로 실행을 단계로 나눌 수 있다. 단계마다 `id`, 그 시점에 하려는 일
  `situation`, 상황 `scenario`, 팀원이 앱을 준비할 시작 위치 `start_hint`를 둔다. `start`와
  `next-phase`가 현재 단계의 상황과 시작 위치를 출력하고, 시작 위치는 페르소나에게 보내지 않는다.
  `phases`가 없는 화면 케이스는 `task`·`scenario`를 하나의 단계(`main`)로 실행하므로 `main`은
  `phases`의 단계 ID로 쓰지 않는다. 기본 화면 케이스(`*-meal-phased`)는 식사 전(`before_meal`)과
  식사 후(`after_meal`) 두 단계다.
- 두 번째 이후 단계는 `memory`의 `completed`·`not_completed` 두 문장을 가질 수 있다. `next-phase`는
  직전 단계에서 페르소나가 한 번이라도 `completed`라고 판단했으면 `completed`, 아니면 `not_completed`를
  골라 `run.json`의 `memories`에 키를 남기고 문장을 출력한다. 고른 문장은 그 단계의 화면 프롬프트에
  이력 앞 `[Earlier]` 블록으로 들어간다. 단계의 `scenario`에는 실제 상황만 두고 앱 사용은 `memory`에만
  쓴다.
- 다음 화면 프롬프트에는 현재 단계의 `situation`·`scenario`와 그 단계의 모든 행동이 페르소나의
  제안(`expected` 포함)·판단·결과로 들어간다.
  결과는 `performed`→`as_suggested`, `different`→`differently`, `blocked`와 `finish`가 만든
  `not_done`→`not_done`이며, `as_suggested`가 아니면 `--note`를 함께 보낸다.
- 제안이 틀려 보여도 그대로 실행하고 `performed`로 기록한다. `step`은 매번 이 규칙을 출력한다.
- 단계는 다음 중 하나로 끝나고, 종료 이유(`end_reason`)는 마지막 행동 기록과 `run.json`의
  `end_reasons`(단계 ID별 맵)에 남는다. 단계가 어떻게 끝났든 다음 단계가 있으면 `next-phase`로 연다.
  - `leave`: `leave` 단계의 `record-action`을 기록하면 수행 상태와 관계없이 끝난다.
  - `teammate`: 팀원이 한 단계 이상 진행한 뒤 `finish`(또는 `record-action --finish`)로 마친다.
    수행하지 않은 제안이 남아 있으면 `not_done`으로 기록한다.
  - `step_cap`: 단계의 화면 응답이 30개(`MAX_STEPS`)에 닿았다.
  - `after_completed_cap`: 단계에서 처음 `completed`라고 판단한 뒤 응답이 3개(`AFTER_COMPLETED_STEPS`)
    더 쌓였다.

  상한에 닿으면 `step`이 더 진행하지 않으므로 `finish`로 마친다.

스크린샷은 10 MiB 이하의 PNG·JPEG·WebP를 사용한다.

### 추천 품질

```bash
uv run python -m scripts.persona_runner start --case minwoo-suggestion --app-version 0.1.0
uv run python -m scripts.persona_runner record-card --run "$RUN_ID" --card /path/to/first-card.json
uv run python -m scripts.persona_runner interview --run "$RUN_ID"
```

1. `start`가 출력한 fixture를 열고 해당 케이스용 가상 계정을 새로 만든다. 아래 앱 선택지로 프로필을
   채우고 저장한다.
2. 모든 `meals` 항목을 날짜와 식사 정보에 맞춰 직접 입력한다. 음식별 이름·재료·조리 방법·제공 설명을
   입력하고, 식후 기록에서 음식 결과와 지정된 재료별 결과까지 저장한다. 사진은 건너뛸 수 있다.
   `tester_observation`은 팀원이 읽는 메모다. 식사 날짜가 미래라면 앱이 허용하는 날짜가 될 때 실행한다.
3. 홈에서 **추천받기**를 눌러 첫 카드 앞·뒷면의 내용이나 첫 실패 메시지를 캡처한다. 별도 파일을 만들어
   `record-card`로 가져온다. 첫 결과를 기록한 뒤 새 카드를 평가하려면 `start`로 별도 실행을 만든다.
4. `interview`로 후속 질문에 대한 보호자 답변을 받는다. 생성 실패가 저장되면 모델 호출을 생략한다.
   팀원은 실행 폴더의 `review.md`에 판단을 적는다. 앱에서 저장도 확인할 경우 실제 저장 결과를 적고,
   실제로 시도했다는 정보가 주어진 경우에만 활용 기록을 남긴다.

| fixture 값 | 앱 입력 |
| --- | --- |
| `caregiver_name`, `child_name`, `age_label_ko` | 보호자 이름, 아이의 별명, 연령대 |
| `ALLERGY.NONE`, `ALLERGY.MILK_DAIRY`, `ALLERGY.PEANUTS` | 알려진 식품 알레르기 없음, 우유 / 유제품, 땅콩 |
| `restrictions: []` | 기타 식이 제한 화면의 ‘해당 없음’ 선택. 현재 한국어 선택지 문구는 ‘기타 식이 제한 없음’ |
| `no_specific_pattern` | 특정 식생활 유형 없음 |
| `sensory_textures: []`, `sensory_note: null`, `refused_foods: []` | 감각 특성·메모·거부 음식 입력 없이 계속 |
| `account_privacy`, `meal_data_for_recommendations`, `ai_training` | ‘계정과 아이 정보’, ‘식사 기록을 활용한 맞춤 추천’, ‘AI 학습과 모델 연구’의 동의 상태를 fixture대로 선택 |
| `breakfast`, `dinner` / `home`, `restaurant`, `others` | 아침, 저녁 / 집, 식당, 기타 |
| `raw`, `boiled`, `steamed`, `pan_fried`, `stir_fried`, `baked`, `other` | 생식, 삶기, 찜, 팬에 굽기, 볶기, 오븐에 굽기, 기타 |
| `serving_note` | 음식의 조리·제공 설명. 비어 있으면 건너뛰기 |
| `eaten`, `tasted`, `untouched`, `unclear` | 먹음, 맛봄, 먹거나 맛보지 않음, 확인 어려움 |
| `notSure` / `other` + `note` | 어려움 항목에서 잘 모르겠음 / 기타를 선택하고 주어진 메모 입력 |

[카드 성공 예시](scripts/persona_runner/examples/card.example.json)와
[카드 실패 예시](scripts/persona_runner/examples/card-failure.example.json)는 입력 형식 설명용이다.
서버 생성 시각을 모르면 `created_at`을 `null`로 두고 시간대가 포함된 ISO 8601 `captured_at`을 적는다.
앱에서 받은 `POST /api/v1/suggestions` 응답 본문을 이미 확보했다면 그대로 가져올 수 있다.
`card-original.json`이 원문을 보존하고, `card.json`이 상태와 카드 필드를 제공한다.

실행은 Git에서 제외되는 `server/.persona-runs/<실행 ID>/`에 저장된다. `run.json`에는 입력 사본 경로와
버전 정보가 있고 `steps.jsonl`과 `screenshots/`에는 화면 단계가, `failed_steps.jsonl`에는 검증에 실패한
응답이, `usage.jsonl`에는 모델 호출 사용량이 기록된다. 같은 디렉터리와 실행 ID로 다른 터미널에서
이어갈 수 있다. 화면 실행은 `run.json`과 `steps.jsonl`에 단계(`phase`) 기록이 있어야 이어갈 수 있다.
단계 기록이 없는 이전 화면 실행은 파일을 바꾸지 않고 거부되므로 `start`로 새로 시작한다. `run.json`에
temperature 기록이 없는 이전 실행은 새 모델 호출(`step`, 아직 받지 않은 `interview`)만 파일을 바꾸지 않고
거부되고, 행동·카드 기록, `finish`, `next-phase`, 저장된 인터뷰 조회와 `usage` 집계는 그대로 쓸 수 있다.
저장 위치를 바꾸려면 각 명령의 하위 명령 이름 앞에 `--runs-dir <경로>`를 넘긴다.

## 검증

`server/`에서 실행한다. 테스트는 인메모리 SQLite를 사용하므로 PostgreSQL이 필요하지 않다.

| 작업 | 명령어 |
|---|---|
| 테스트 | `uv run pytest` |
| 전체 테스트 커버리지 | `uv run python scripts/coverage_report.py` ([범위·Layer 기준](tests/docs/test.md#커버리지-측정)) |
| 린트 | `uv run ruff check .` |
| 포맷 검사 | `uv run ruff format --check .` |

실제 모델 연결은 `OPENROUTER_API_KEY`가 설정된 환경에서 `uv run python -m scripts.check_recommendation`으로
확인한다. 합성 식사 기록으로 추천 한 장을 생성하고 [시도별 로그](docs/recommendation-policy.md#추천-요청-기록)에 남긴다.

포맷을 자동 수정하려면 `uv run ruff format .`을 실행한다.

## 의존성과 빌드

의존성은 uv로 관리한다. `server/`에서 실행한다.

```bash
uv add <package>
uv remove <package>
```

개발용 의존성은 `--dev`를 붙여 추가하거나 제거한다.
배포용 Docker 이미지는 `server/`를 빌드 컨텍스트로 사용하며, 커밋된 `server/assets/`의 재료 파일을 포함한다.
저장소 루트에서 실행한다.

```bash
docker build -t nurturebites-server server
```

재료 데이터 변경과 DB 적재는 [재료 데이터의 서버 적용](../data/ingredient_db/README.md#서버-적용)을 따른다.
실행 환경변수는 이미지에 포함하지 않고 컨테이너 실행 시 주입한다.
배포 절차와 운영 설정은 [배포 문서](docs/deploy.md)를 따른다.

## 문서

- [작업 규칙](AGENTS.md)
- [테스트 분류와 커버리지](tests/docs/test.md)
- [프로젝트 아키텍처](docs/architecture.md)
- [배포와 운영](docs/deploy.md)
- [추천 정책](docs/recommendation-policy.md)
- [환경변수 목록](.env.example)
