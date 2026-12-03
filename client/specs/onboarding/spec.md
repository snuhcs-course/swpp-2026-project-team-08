<!-- AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo -->
<!-- Changed: 온보딩 중 계정 전환 및 초안 보관 -->
<!-- AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo -->
<!-- Changed: 감각 프로필 검토 및 편집 -->
<!-- AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo -->
<!-- Changed: 거부 음식 온보딩과 단계 순서 -->
<!-- AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo -->
<!-- Changed: 식생활 유형 및 익숙한 음식 추가 폼·선택 조리 방법 -->
<!-- AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo -->
<!-- Changed: 화면 디자인 및 식사 흐름 개선 -->
<!-- AI-generated with Claude Sonnet 5.5, 2026-11-03, reviewed by Jaemin Kim -->
<!-- Changed: 식생활 유형 저장을 새 서버 계약(dietary_pattern, 채식 제한 보존)으로 수정 -->
<!-- AI-generated with GPT-6, 2026-11-16, reviewed by Haechan Jung -->
<!-- Changed: 익숙한 음식 입력·완료 대기·재시도 및 자동 저장 기준 -->
<!-- AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung -->
<!-- Changed: Sensory Traits 명칭 반영 -->

# Onboarding

## Goal

보호자가 계정을 만들고 아동 프로필을 설정한다. 프로필은 안전하지 않거나 적합하지 않은 음식을 추천에서 제외하고, 아이의 식사 패턴을 파악하며, 이후 식사 추천의 시작점으로 활용한다. 보호자는 설정 후에도 Profile Settings에서 프로필을 수정할 수 있다.

## Design Document

[최종 ABC 디자인 — A Onboarding](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/ABC?node-id=815-4315)

근거: 가족 식품군 `455:2525`, 알레르기 `455:1278`·`455:4672`, 제한 `455:5060`, 검토 `455:1748`, 완료 `455:1729`.
화면에는 실제 입력·검토 순서에 따라 총 8단계의 번호와 진행률을 표시한다.

## User Flow

1. 보호자 계정 정보를 입력한다.
2. 개인정보와 식사 기록 이용에 동의한다.
3. 아동의 닉네임과 연령대를 입력한다.
4. 식품 알레르기를 입력한다.
5. 가족 식생활 유형을 선택한다.
6. Sensory Traits을 입력한다.
7. Refused Foods를 입력하거나 건너뛴다.
8. 프로필을 검토하고 저장한다.
9. 메인 화면으로 진입한다.

## Requirements

### R1 - 화면 공통 제약사항
1. 입력·검토 화면 모두 하단에 Previous, Continue 버튼을 가져야 한다.
2. 화면에 따라 Continue 버튼은 화면의 조건을 만족시키기 전까지엔 비활성화될 수도 있다.
3. 화면 최상단에는 온보딩이 얼마나 완료되었는지를 나타내는 진행 바가 현재 진행도를 기준으로 표시되어야 한다.
4. 모든 화면에서 사용자의 입력이 자동으로 로컬 저장소에 저장되어야 하며, 저장이 성공한 경우에 progress bar의 우측 상단에 auto-saved 표시가 떠야 한다.
5. 입력 필드의 입력값은 밝은 배경 위에서 진한 글자색으로 보여야 한다. 키보드가 열리면 현재 입력 필드와 하단 버튼이 가려지지 않도록 화면을 이동·스크롤할 수 있어야 한다.
6. 화면 문구는 앱의 한글·영어 설정에 따라 일관되게 표시되어야 하며, 선택 데이터는 언어를 바꿔도 유지되어야 한다.

로그인된 보호자가 온보딩 초안을 이어갈 때 다른 계정으로 로그인할 수 있다.
전환 시 초안을 현재 계정에 보관하고 로그아웃한다. 해당 계정으로 다시 로그인하면 보관한 초안을 복원한다.
다른 계정에는 보관된 초안을 표시하거나 제출하지 않는다.

### R2 — Create caregiver account

1. 보호자는 이름, 이메일 주소, 비밀번호를 입력해 계정을 만들 수 있어야 한다.
2. 비밀번호는 입력될 때 가려져야 한다.
3. 비밀번호가 8글자 미만인 경우 입력 필드 테두리와 안내 문구가 붉은색으로 표시되며 최소 8글자라는 hint를 준다.
4. 비밀번호가 8글자 미만인 경우 Continue 버튼이 비활성화된다. 8글자부터 사용할 수 있다.

### R3 — Data and personalization consent

1. 보호자는 아동 정보를 입력하기 전에 개인정보 수집 및 이용 안내를 확인하고 동의할 수 있어야 한다.
2. `Account and core privacy`와 `Meal records and personalization`은 Required이다. 둘 중 하나라도 동의하지 않으면 Continue 버튼이 비활성화된다.
3. `AI training and model research`는 Optional이며, 동의하지 않아도 Continue가 가능하다.
4. View Detail을 눌러 해당 약관의 자세한 내용을 확인할 수 있다 ( TODO: 프로토타입 단계에서는 View Detail을 눌러도 아무 일도 일어나지 않는다. )
5. 약관을 클릭하면 약관들이 포함된 Consent to Collection and Use of Personal Information 카드의 색이 바뀌어 light up된다.

### R4 — Tell us about your child

1. 보호자는 아동의 닉네임과 연령대를 입력할 수 있어야 한다.
2. 닉네임과 연령대가 입력되기 전까지 Continue 버튼이 비활성화되어야 한다.
3. 정확한 생년월일이 다른 기능에 필요하지 않아 연령대만 수집한다고 안내되어야 한다.
4. 이후 온보딩 화면에서 아동을 지칭할 때는 보호자가 입력한 닉네임을 사용하고, 닉네임을 수정하면 관련 문구도 변경되어야 한다. 디자인 예시의 Leo·Max를 고정 텍스트로 사용하지 않는다.

### R5 — Food allergies

1. 보호자는 아동에게 해당하는 식품 알레르기를 입력할 수 있어야 한다.
2. 보호자는 Other allergy 항목을 클릭해 알레르기 catalog를 검색하고 검색 결과를 눌러 항목을 추가할 수 있어야 한다.
3. 추가된 알레르기는 보호자가 x를 눌러 제거 가능한 토큰 형태로 Other allergy 검색 필드 아래에 표시되어야 한다. 기본 체크박스 목록에는 추가하지 않는다.
4. 알레르기가 없으면 `None`을 선택할 수 있어야 하며, `None`과 다른 알레르기는 동시에 선택될 수 없다.
5. 알레르기 입력을 완료했거나 알레르기가 없음을 선택하면 Continue 버튼을 사용할 수 있어야 한다.

### R6 — Other dietary restrictions (프로필 편집)

1. 보호자는 아동에게 해당하는 알레르기 외 식이 제한을 입력할 수 있어야 한다.
2. 보호자는 Other restrictions 항목을 클릭해 제한 항목 catalog를 검색하고 검색 결과를 눌러 항목을 추가할 수 있어야 한다.
3. 추가된 제한 항목은 보호자가 x를 눌러 제거 가능한 토큰 형태로 Other restrictions 검색 필드 아래에 표시되어야 한다. 기본 체크박스 목록에는 추가하지 않는다.
4. 해당하는 제한이 없으면 `None`을 선택할 수 있어야 하며, `None`과 다른 제한 항목은 동시에 선택될 수 없다.
5. 식이 제한 입력을 완료했거나 식이 제한이 없음을 선택하면 Continue 버튼을 사용할 수 있어야 한다.

### R7 — Dietary Pattern

1. 가족 식생활 유형은 Vegan, Lacto-vegetarian, Ovo-vegetarian, Lacto-ovo vegetarian,
   Pescatarian, Flexitarian, No specific dietary pattern의 일곱 항목 중 하나를 선택한다.
2. 초기값은 미응답이다. 선택은 이전 선택을 대체하며 미응답과 특정 유형 없음은 구분한다.
   미응답 상태로 Continue를 사용할 수 있다. 별도 Other 입력은 제공하지 않는다.
3. 항목의 라벨과 설명 전체를 눌러 선택한다. 닉네임을 넣은 안내와 추천 반영 한계 안내를 표시한다.
4. 초안과 프로필 편집에서 선택을 복원하며 리뷰와 설정에는 선택한 라벨 또는 미응답을 표시한다.
5. 온보딩 API의 `profile.dietary_pattern`은 생략할 수 없는 필드이며 값은 `VEGAN`, `LACTO_VEGETARIAN`,
   `OVO_VEGETARIAN`, `LACTO_OVO_VEGETARIAN`, `PESCATARIAN`, `FLEXITARIAN`, `NO_SPECIFIC_PATTERN` 또는
   null(미응답)이다. 앱 안의 값은 소문자 snake_case이고 데이터 계층에서 서버 값으로 변환한다.
6. 서버의 nullable `user_profiles.dietary_pattern`에 선택을 저장한다. 채식 제한(`VEGETARIAN.*`)은
   입력 화면이 없고, 서버에 이미 저장된 값은 프로필을 저장할 때 그대로 다시 보내 보존한다.
7. 현재 추천 생성 인터페이스는 음식과 필수 제한만 받는다. 식생활 유형은 프로필에 전달·저장되지만
   추천에 적용되지는 않는다. 식이 선호를 필수 알레르기나 제한으로 변환하지 않는다.

### R8 — Safe foods (프로필 편집)

1. 음식 입력 폼은 처음부터 표시하며 여러 음식을 추가한 뒤에도 유지한다.
2. Food name은 필수다. Presentation(제공 형태)과 Additional details는 선택 자유 입력이다.
   기존 `preparation` 필드는 제공 형태를, `presentationNote`는 추가 설명을 담는다.
3. 빈 이름·공백 이름은 Add를 비활성화한다. Add는 음식과 설명을 태그로 추가하고 세 입력칸을
   비운 뒤 이름 입력칸에 포커스를 둔다. 키보드 Next는 다음 입력칸으로 이동하며 음식을 추가하지 않는다.
4. 태그에는 입력한 설명만 표시한다. ×는 해당 음식만 삭제하며 나머지 음식과 작성 중 입력은 유지한다.
5. No Safe Foods Yet은 처음에는 선택되지 않는다. 선택하면 입력과 Add를 비활성화하고 음식 태그를
   숨기지만 초안의 음식과 작성 중 입력을 보존한다. 해제하면 그대로 다시 표시한다.
6. 추가한 음식이 있거나 No Safe Foods Yet을 선택해야 Continue를 사용할 수 있다.
   작성 중인 입력은 Add 전까지 제출 목록에 포함하지 않는다.
7. API의 `safe_foods`는 null이면 명시적 없음, 빈 배열이면 미응답, 비어 있지 않은 배열이면 음식 목록이다.
   없음으로 제출할 때 보관 중인 음식은 서버에 보내지 않는다. 기존 빈 목록을 명시적 없음으로 추정하지 않는다.
8. 없음 선택·음식 목록·작성 중 입력은 초안에 자동 저장하며, Previous 이동 시에도 보존한다.

### Refused Foods

1. 거부 음식은 선택 입력이다. 음식 이름은 필수이고 조리 방법과 거부 이유는 선택한다.
2. 이유는 식후 검토의 Reasons for Difficulty와 같은 분류·값을 사용하며 여러 개 추가·삭제할 수 있다.
3. 추가한 음식은 개별 삭제할 수 있다. 추가하지 않은 폼은 음식 목록에 포함되지 않는다.
4. 음식이 없으면 Skip, 음식이 있으면 Continue를 표시한다. 입력 초안은 자동 저장하고 복원한다.
5. 완료 시 음식 목록을 프로필에 저장하며 추천 생성 시 기록된 음식·조리법·이유를 참고한다.

### R9 — Review profile

1. 보호자는 온보딩을 완료하기 전에 Child basics, Safety restrictions, Dietary Pattern, Sensory Traits, Refused foods의 카드를 검토한다.
2. Safety restrictions 카드에는 알레르기를 표시한다.
3. 각 카드의 수정 버튼을 누르면 해당 입력 화면으로 이동해야 한다. 수정 후 검토 화면으로 돌아왔을 때 다른 항목의 답변은 유지되어야 한다.
4. 검토 화면에는 입력하지 않은 항목도 미입력 상태로 구분되어야 하며, 보호자가 이를 수정할 수 있어야 한다.
5. 새로 입력한 제한 조건이 Safe Food 또는 Learning Food와 충돌하면 기존 음식 기록은 유지하고, 충돌 안내와 해당 프로필 항목을 검토하는 동작을 제공해야 한다.
6. 보호자가 `Looks good`을 누르면 프로필을 저장하고 온보딩을 완료해야 한다. 저장에 실패하면 검토 화면과 입력값을 유지하고 다시 시도할 수 있어야 한다.
7. 완료 버튼의 첫 클릭부터 저장 결과가 확정될 때까지 버튼 안에 회전 진행 표시를 보여주고 버튼을 비활성화한다. 그 사이의 추가 클릭은 무시하며 서버 제출은 한 번만 실행한다. 성공 전에는 완료 표시·프로필 반영·초안 삭제를 하지 않는다.
8. 실패하면 회전 표시를 없애고 완료 버튼을 다시 활성화한다. `Retry`는 같은 답변으로 서버 제출을 다시 시도하며, 재시도 중에도 같은 대기 표시와 중복 제출 차단을 적용한다. 단순 로컬 초안 저장 실패의 `Retry`는 로컬 저장만 재시도한다.

## Edge Cases

- 비밀번호가 8글자 미만이거나 필수 계정 입력값이 비어 있음
- 개인정보 수집 및 이용의 필수 동의를 하지 않았거나, 동의한 뒤 다시 해제함
- 아동의 닉네임 또는 연령대 중 하나만 입력함
- 알레르기 또는 기타 식이 제한을 선택하지 않은 채 화면을 벗어나려 함
- `None`을 다른 항목과 함께 선택하려 함
- catalog 검색 결과가 없거나 이미 추가한 항목을 다시 선택함
- `Other` 입력창에 내용을 입력했지만 Add를 누르지 않고 다음 화면으로 이동함
- 가족 식품군 필수 선택을 비운 상태로 다음 단계·완료를 시도함
- Safe Food의 Food name 또는 Preparation을 입력하지 않은 채 Add를 누름
- `No safe foods yet`을 선택한 상태에서 Safe Food를 추가하거나, Safe Food가 있는 상태에서 이를 선택함
- Safe Food를 추가한 뒤 제거하거나, 추가하지 않은 음식 입력이 자동 저장된 뒤 앱을 다시 시작함
- 자동 저장이 완료되기 전에 앱이 종료되거나 저장에 실패함
- 검토 화면에서 항목을 수정한 뒤 돌아옴
- 새 식이 제한이 기존 Safe Food 또는 Learning Food와 충돌함
- `Looks good`을 누른 뒤 프로필 저장에 실패함

## Acceptance Criteria

Given 보호자가 계정 생성 화면에 있고<br>
When 비밀번호를 8글자 미만으로 입력하면<br>
Then 비밀번호 오류 안내가 표시되고 Continue 버튼이 비활성화된다.

Given 보호자가 비밀번호를 정확히 8글자로 입력했고 이름과 이메일도 입력했으며<br>
When 계정 생성 화면을 확인하면<br>
Then 비밀번호 오류 안내가 사라지고 Continue 버튼이 활성화된다.

Given 보호자가 동의 화면에 있고<br>
When 필수 동의 항목을 선택하지 않으면<br>
Then Continue 버튼이 비활성화된다.

Given 보호자가 계정 정보와 식사 기록·개인화의 필수 동의 항목을 선택했고 AI 학습 선택 동의 항목은 선택하지 않았으며<br>
When Continue를 누르면<br>
Then 아동 정보 입력 화면으로 이동한다.

Given 보호자가 가족 식품군 화면에 있고<br>
When 아무 항목도 선택하지 않으면<br>
Then Continue가 비활성화되고 하나 이상 선택하면 활성화된다.

Given 보호자가 Other를 선택해 catalog 항목을 추가했고<br>
When 추가 결과를 확인하면<br>
Then 기본 체크박스 목록 아래의 검색 필드 아래에 제거 가능한 토큰으로 표시된다.

Given 보호자가 아동 닉네임을 입력했으며<br>
When 이후 Safe Foods 또는 검토 화면을 보면<br>
Then 디자인 예시 이름 대신 입력한 닉네임이 표시된다.

Given 보호자가 아동 정보 화면에 있고<br>
When 닉네임 또는 연령대를 입력하지 않으면<br>
Then Continue 버튼이 비활성화된다.

Given 보호자가 알레르기 또는 기타 식이 제한 화면에서 항목을 선택했고<br>
When `None`을 선택하면<br>
Then 기존 선택이 해제되어 `None`과 다른 항목이 동시에 선택되지 않는다.

Given 보호자가 알레르기 또는 기타 식이 제한 화면에서 `None`을 선택했고<br>
When 다른 항목을 선택하면<br>
Then `None`이 해제된다.

Given 보호자가 `Other allergy` 또는 `Other restrictions`에서 catalog 항목을 추가했고<br>
When 해당 항목의 x를 누르면<br>
Then 항목이 선택 목록에서 제거된다.

Given 보호자가 가족 식단에 포함하는 식품군을 선택하지 않았고<br>
When 화면을 확인하면<br>
Then Continue가 비활성화되어 선택을 기다린다.

Given 보호자가 Safe Foods 화면에서 Food name과 Preparation을 입력했고<br>
When Add를 누르면<br>
Then 해당 음식과 조리·제공 정보가 하나의 Safe Food로 추가된다.

Given 보호자가 `No safe foods yet`을 선택했고<br>
When Safe Food를 추가하면<br>
Then `No safe foods yet` 선택이 해제된다.

Given Safe Foods의 답변과 작성 중 입력이 자동 저장되었고<br>
When 온보딩을 다시 시작하면<br>
Then 저장된 답변과 진행 단계에서 이어서 입력할 수 있다.

Given 보호자가 검토 화면에서 항목의 수정 버튼을 눌렀고<br>
When 답변을 수정한 뒤 검토 화면으로 돌아오면<br>
Then 수정한 답변이 반영되고 다른 항목의 답변은 유지된다.

Given 보호자가 검토 화면에서 `Looks good`을 눌렀고<br>
When 프로필 저장에 성공하면<br>
Then 온보딩이 완료되고 메인 화면으로 이동한다.

Given 보호자가 검토 화면에서 `Looks good`을 눌렀고<br>
When 프로필 저장에 실패하면<br>
Then 검토 화면과 입력값이 유지되고 다시 시도할 수 있다.

## 2026-10-18 구현 범위

- 알레르기·제한·가족 식품군의 검색·직접 입력·제거 가능한 토큰, None 배타 선택을 유지한다.
- 가족 식품군은 필수 입력으로 바꾸고 검토 완료 조건에도 반영한다. 선택과 미선택은 테두리·체크·문구로 구분한다.
- 검토 뒤 `You’re ready to begin` 완료 화면에서 실제 아동 이름과 Go to home을 보여주고 홈으로 이동한다.
- 기존의 지원되지 않는 제한 안내와 실제 추천 안전성 검사는 유지한다. 임의 제한이 검증된 것처럼 안내하지 않는다.

## 2026-10-18 최신 A 변경 범위

- 완료 화면(455:1729)은 중앙에 40px Poppins Bold 제목, 실제 아동 이름이 포함된 안내, 너비 230px의 `Go to home` 버튼을 표시한다. 기존 Next step 버튼을 교체한다.
- 기타 식이 제한의 기본 목록(455:5060)은 No additional dietary restrictions, Gluten-free, Lactose-free, Casein-free, Other restrictions다. Low fructose는 기본 제한에서 빼되 기존 선택은 Other 토큰으로 보존한다.
- 검토 화면(455:1748)은 Child basics, Safety restrictions, Dietary Pattern, Safe foods 순서로 핵심 카드를 배치한다. 기타 제한 답변도 계속 확인·수정할 수 있다.
- 동의 화면(455:3095·455:3160)의 사진 분석 문구는 Figma에 아직 남은 이전 문구다. 사용자의 분석 기능 제거 결정이 우선한다. 필수 동의는 계정 개인정보와 식사 기록·프로필을 활용한 개인화이며 사진 분석 동의를 요구하지 않는다. 호환을 위해 기존 저장 키 photoAnalysis는 개인화 동의 값으로만 읽고 쓴다. 별도 AI 학습 동의는 선택 사항이며 이 버전은 사진을 분석·학습에 전송하지 않는다.
- 이미 작성된 프로필·초안·알레르기 및 추천 안전성 검사는 보존한다.

## 화면 대조 보완 — 2026-10-18

- 계정 `455:3229`·`455:1682`: 제목 20px Poppins Bold, 항목 이름 15px, 입력 40px, 안내·오류 12px. 정상 비밀번호 안내와 짧은 비밀번호 오류를 구분한다. 첫 계정 화면에는 Previous가 없다.
- 동의 `455:3095`·`455:3160`: 패널·카드·안전 안내의 원본 간격과 13px 본문을 따른다. 분석 제거에 따른 동의 내용은 사용자의 결정이 우선한다.
- 기타 입력 `455:1278`·`455:1382`: OTHER 14px, 입력 40px, 안내 12px. 검색 결과·선택 토큰을 별도 상태로 대조한다.
- Safe foods `455:1916`: 흰색 인라인 카드(화면 너비에 맞춤, 모서리 16px, 안쪽 16px)를 항상 표시한다.
  제목과 설명은 한 묶음이며 필드 사이 12px이다. Presentation·Additional details와 Optional은
  각각 같은 줄에 둔다. 추가된 음식은 카드 위에 이름·조리 방법·추가 설명이 있는 녹색 토큰으로 표시한다.
- 검토 `455:1748`: 네 카드에 27px 아이콘 영역·원본 수정 아이콘·13px 설명을 사용한다. 긴 내용은 잘라 숨기지 않는다.
- 화면 대조는 390px 너비에서 수행한다. 웹에 없는 iOS 시계·배터리·홈 표시줄은 앱 콘텐츠와 분리해서 비교한다. 예시 아동 이름·답변은 실제 사용자 값으로 표시한다.

- 기타 검색은 디자인에 나온 Lupin/Lupin flour/Lupin seed, Plant-based milk/yogurt/cheese 항목을 포함한다. `xxxxxxx` 같은 임시 데이터는 실제 선택지로 만들지 않는다. 기타를 열면 None을 해제하고, None을 고르면 기타 입력을 닫는다.
