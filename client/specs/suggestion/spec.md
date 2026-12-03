<!-- AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung -->
<!-- Changed: 추천 카드·저장된 추천 기능 추가 -->
<!-- AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung -->
<!-- Changed: 화면 디자인 및 식사 흐름 개선 -->

<!-- AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo -->
<!-- Changed: 음식 추천 대상 자동 선택 및 기존 카드가 있어도 대상 변경 지원 -->

<!-- AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung -->
<!-- Changed: 거절 후 추가 추천 선택·대상 재사용 및 Skip 제거 명세 -->
<!-- AI-generated with GPT-6, 2026-11-18, reviewed by Haechan Jung -->
<!-- Changed: 시도 기록을 보존하는 저장 목록 제거와 대기 상태 정의 -->
<!-- AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung -->
<!-- Changed: 홈 추천 한도, 오프라인 결정과 체크인 후 되돌리기 조건 -->
<!-- AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung -->
<!-- Changed: 추천 진입·재생성 횟수·서버와 앱 대기 시간을 구현과 일치시킴 -->
<!-- AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung -->
<!-- Changed: Use now 체크인의 추천 음식 자동 추가 -->
<!-- AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung -->
<!-- Changed: 추천 세 장 묶음과 가로로 넘기는 카드 스택, Use now 후 시도 없이 돌아오면 카드 복귀 -->

# D — 추천 및 저장된 추천

보호자는 홈에서 현재 아이를 위한 추천 하나를 요청한다. 앱은 아이의 프로필을 바탕으로 다음 식사에서 시도할 작은 변화와 그 이유를 설명하며, 저장된 식사 기록이 있으면 추천 개인화에 사용한다. 식사 기록이 0건이어도 추천을 요청할 수 있다. 보호자는 추천을 저장하거나, 추천으로 새 식사 체크인을 시작하거나, 추천을 제외할 수 있다.

기능 기준은 [노션 5.0 §5.6 · I2-US-15~19](https://www.notion.so/420582b3bbeb801e9a66c2e42f7f4c6f#4c1582b3bbeb83ac82390168f919eda1)과 [§7.4 추천과 시도 기록](https://www.notion.so/420582b3bbeb801e9a66c2e42f7f4c6f#4b8582b3bbeb821a8a3981694d99ea29)이다. 화면은 [Figma Iteration 5](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1206-15)를 따른다.

## 홈에서 추천 받기

### 진입과 생성

1. 보호자는 홈의 `Get a suggestion`으로 현재 아이의 추천을 요청한다. [홈 명세](../home/spec.md) · [홈 디자인](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1218-2)
2. 앱은 알레르기 질문에 명시적으로 응답했는지 확인한다. ‘알려진 알레르기 없음’도 유효한 응답이다. 알레르기 미응답이면 홈에서 응답이 필요함을 안내하고 생성 요청을 보내지 않는다. 알레르기 응답이 있으면 식사 기록이 0건이어도 추천을 요청할 수 있으며, 저장된 식사 기록은 있는 경우 개인화에 사용한다.
3. 조건을 충족하면 앱은 추천 화면을 열고 서로 다른 추천 세 장을 한 번에 요청한다. 추천에는 현재 아이의 알레르기·식사 방식(Dietary Pattern)·거부한 음식과 그 조리법 및 이유·감각 특성, 누적 식사 기록, 이전 추천을 사용한다. 안전성 확인과 근거 선택은 [추천 정책](../../../server/docs/recommendation-policy.md)을 따른다.
4. 홈 열기·새로고침, 체크인 저장, 식후 리뷰 저장·수정, 식사 상세 열기는 생성을 시작하지 않는다. 보호자가 다음에 홈에서 요청하면 최신 프로필과 저장 기록을 쓴다. 미처리 추천이 남아도 홈에 식사별 이어보기 카드를 만들지 않는다.
5. 서버의 추천 생성 제한은 LLM 호출과 가드레일 판정을 포함해 60초다. 앱의 요청 대기 한도는 요청 시작부터 70초다. 서버가 생성 제한 초과나 다른 실패를 먼저 반환하면 앱은 실패 응답을 받은 시점에 `Retry`를 표시한다. 응답이 없으면 앱은 70초 대기 한도에서 요청을 중단하고 `Retry`를 표시한다. 최초 생성과 재생성에 같은 기준을 적용한다.

### 추천 화면의 상태

| 상태 | 보호자에게 보이는 내용과 동작 |
| --- | --- |
| 생성 중 | 현재 아이를 위한 추천을 준비하고 있다는 안내를 표시한다. 추천에는 아이의 프로필을 사용하고, 저장된 식사 기록이 있으면 개인화에 사용한다. 요청이 진행 중이면 연속 탭으로 추가 요청을 보내지 않는다. 보호자가 `Back to Home`으로 나가거나 앱을 닫아도 추천의 저장·제외·시도 기록이 생기지 않는다. [생성 중 디자인](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1210-365) |
| 생성 실패 | 서버의 60초 생성 제한 초과를 포함한 실패 응답은 수신 즉시 실패로 표시한다. 응답이 없으면 앱의 70초 요청 대기 한도에서 실패로 표시한다. 네트워크 단절, 결과가 없거나 빠진 경우, 유효하지 않은 음식 ID, 필수 본문의 빈 값도 실패로 표시한다. 추천 화면에서 `Retry`로 다시 요청하거나 홈으로 돌아간다. 일부만 받은 카드나 예시 음식은 보여주지 않는다. 저장된 식사와 리뷰는 그대로 열 수 있다. |
| 저장·제외 완료 | 결정한 카드는 스택의 같은 자리에 완료 면으로 남는다. 그 카드의 `Regenerate`로 그 자리에만 새 추천 한 장을 받을 수 있다. 일일 재생성 횟수 제한은 없다. |
| 재생성 중 | 재생성 중인 카드는 진행 중인 요청이 끝날 때까지 연속 탭으로 추가 요청을 보내지 않는다. 그동안에도 다른 카드는 넘겨 보고 결정할 수 있다. 중복 요청 차단은 일일 횟수 제한과 별개다. |
| 재생성 실패 | 최초 생성과 같은 서버 60초·앱 70초 기준으로 실패를 표시한다. 서버가 먼저 실패를 반환하면 수신 즉시 `Retry`를 표시하며, 이미 확정된 저장·제외 결정은 유지한다. |
| 추천 준비 완료 | 검증된 카드 세 장을 가로로 겹친 스택으로 보여준다. 첫 장이 맨 위에 앞면으로 놓이고 양옆 카드는 가장자리만 보인다. 각 카드 앞면에 자리 표시(`1 of 3`), 음식명, `What to try`, `Why this may help`와 `Tap for food preparation tip`을 표시한다. 뒷면은 `Ingredient`·`Preparation method`를 표시한다. 카드를 다시 탭하면 앞면으로 돌아온다. 긴 본문은 세로로 스크롤한다. [앞면](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1210-286) · [뒷면](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1210-325) |

### 카드 스택 넘기기

- 카드를 왼쪽으로 밀면 오른쪽에 있던 카드가, 오른쪽으로 밀면 왼쪽에 있던 카드가 맨 위로 온다. 세 장은 원형으로 이어져 어느 방향으로든 계속 넘길 수 있다.
- 가로로 끄는 동작만 카드를 넘긴다. 세로로 끄는 동작은 맨 위 카드 안의 스크롤이다. 절반 넘게 끌거나 빠르게 튕기면 한 장 넘어가고, 그렇지 않으면 제자리로 돌아온다.
- 스택 아래의 자리 표시를 누르면 그 자리의 카드가 맨 위로 온다.
- 맨 위 카드만 누르거나 읽을 수 있다. 뒤에 있는 카드는 조작할 수 없고 보조 기술에 노출하지 않는다.
- 카드를 넘겨도 각 카드의 결정·제외 이유 선택·재생성 상태는 그대로 유지한다. 넘겨 보는 동작은 새 추천을 요청하지 않는다.

### 카드에서 할 수 있는 일

| 보호자의 선택 | 결과 |
| --- | --- |
| `Save` 또는 오른쪽 스와이프 | 저장 성공 후 카드가 `Saved Suggestions`에 추가되고 저장 완료 화면이 열린다. 이 동작으로 시도 기록은 생기지 않는다. [저장 완료](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1222-68) |
| `Dismiss` 또는 왼쪽 스와이프 | 카드 안에서 제외 이유를 고른다. 알레르기 등 제한과의 충돌, 아이가 음식이나 제공 형태를 싫어함, 가족의 선호, 준비 부담, 구하기 어려운 재료, 이미 시도함을 복수 선택할 수 있다. 한 개 이상 고르면 `Done`이 활성화된다. `Skip`은 이유 없이 제외한다. 제외가 성공하면 제외 완료 화면이 열린다. ‘이미 시도함’도 실제 시도 기록을 만들지 않는다. [이유 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1210-390) · [제외 완료](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1211-2) |
| `Use now` | 앱은 추천을 저장한 뒤 바로 새 식사 체크인을 연다. 체크인에서는 해당 추천의 `Trying this suggestion`이 선택되어 있고 음식 목록에 추천 음식이 자동으로 추가된다. 저장에 실패하면 보호자는 추천 카드에서 다시 시도할 수 있다. |
| `Save` | 저장 성공 후 카드가 `Saved Suggestions`에 추가되고 그 카드가 저장 완료 면으로 바뀐다. 이 동작으로 시도 기록은 생기지 않는다. [저장 완료](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1222-68) |
| `Dismiss` | 카드 안에서 제외 이유를 고른다. 알레르기 등 제한과의 충돌, 아이가 음식이나 제공 형태를 싫어함, 가족의 선호, 준비 부담, 구하기 어려운 재료, 이미 시도함을 복수 선택할 수 있다. 한 개 이상 고르면 `Done`이 활성화된다. `Skip`은 이유 없이 제외한다. 제외가 성공하면 그 카드가 제외 완료 면으로 바뀐다. ‘이미 시도함’도 실제 시도 기록을 만들지 않는다. [이유 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1210-390) · [제외 완료](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5/?node-id=1211-2) |
| `Use now` | 앱은 추천을 저장한 뒤 바로 새 식사 체크인을 연다. 체크인에서는 해당 추천의 `Trying this suggestion`이 선택되어 있다. 저장에 실패하면 보호자는 추천 카드에서 다시 시도할 수 있다. 이 추천을 시도한 식사를 저장하지 않고 추천 화면으로 돌아오면 앱은 저장을 되돌리고, 그 카드는 완료 면이 아닌 결정 전 면으로 스택의 같은 자리에 남는다. |
| 결정 전 뒤로가기·앱 종료 | 생성된 추천은 미저장·미처리 상태로 남고 시도는 기록되지 않는다. |

화면 하단에는 왼쪽부터 `Dismiss`, `Use now`, `Save`를 표시하고, 세 버튼은 맨 위 카드에 적용한다. 맨 위 카드가 이미 결정됐거나 제외 이유를 고르는 중이면 버튼을 숨기되 자리는 유지한다. 저장과 제외는 하단 버튼으로만 하며 카드를 미는 동작은 카드 넘기기에만 쓴다. 저장과 제외는 아이콘·동작 이름으로도 구분한다. 한 카드의 요청이 진행 중이면 그 카드의 같은 선택을 중복 처리하지 않으며, 다른 카드의 결정은 막지 않는다.

### 저장·제외 후 다시 받기와 되돌리기

- 저장 완료 면은 `Suggestion saved`, 음식 이름, 저장된 추천 목록 안내를 표시한다. 제외 완료 면은 `Suggestion dismissed`, 음식 이름, 보호자가 선택한 이유를 표시한다. `Skip`으로 제외했으면 이유를 채우지 않는다. 완료 면의 `Regenerate`는 그 카드의 자리에만 새 추천 한 장을 받으며 나머지 두 장은 바꾸지 않는다. 일일 횟수 제한 없이 사용할 수 있다. 홈으로는 상단의 뒤로가기로 돌아가며 이때 새 추천을 요청하지 않는다.
- 한 카드의 재생성·저장·제외·되돌리기 요청이 진행 중이면 그 카드에서는 연속 탭으로 추가 요청을 보내지 않는다. 진행 중 중복 요청을 막는 동작은 일일 재생성 횟수를 제한하는 동작이 아니다. 추천의 저장·제외가 완료되고 진행 중인 요청이 없으면 `Regenerate`를 다시 사용할 수 있다.
- 보호자가 완료 면에서 `Undo`를 누르면 그 카드의 저장·제외 결정만 되돌리고 해당 카드 앞면의 맨 위로 돌아간다. 재생성으로 바뀐 이전 카드의 결정은 되돌릴 수 없다. 제외를 되돌리면 해당 이유를 지운다. 저장을 되돌리면 그 동작에서 새로 만든 저장만 취소하고 기존 저장·독립적인 시도 기록은 보존한다.
- 저장·제외·되돌리기에 실패하면 앱은 오류를 표시하고 현재 카드의 직전 상태를 유지한다. 오프라인에서도 보호자는 홈으로 돌아갈 수 있고, 연결이 복구된 뒤에는 보호자가 다시 눌러야 결정을 전송한다. 추천 화면을 나가거나 앱을 종료하면 확정된 결과는 유지하고 임시 입력은 지운다.
- 되돌릴 선택이 있으면 `Undo`를 사용할 수 있어야 한다. 결과 화면에서의 버튼 배치는 Figma에서 숨겨져 있어 검토가 필요하다. [노션 I2-UI-13](https://www.notion.so/420582b3bbeb801e9a66c2e42f7f4c6f#e58582b3bbeb82e4873981ecda43528c)

### 인수 기준

1. 보호자가 리뷰를 저장하거나 수정한 다음 홈과 식사 상세를 오가도 생성 요청은 0건이다. 홈에서 `Get a suggestion`을 한 번 누르면 특정 Meal ID 없이 최신 기록으로 세 장 묶음을 한 번 요청한다.
2. 알레르기 미응답이면 홈에서 응답을 안내하고 생성 요청을 보내지 않는다. 알레르기를 선택하거나 ‘알려진 알레르기 없음’으로 응답했다면 식사 기록이 0건이어도 추천 세 장을 요청한다. 식사 기록이 있으면 추천 개인화에 사용한다.
3. 저장과 이유 없는 제외 모두 그 카드의 완료 면에 도달하고 나머지 카드는 결정 전 그대로 남는다. 완료 면의 `Regenerate`로 그 자리에 새 카드 한 장을 받을 수 있고, 뒤로가기로 나가면 추가 요청이 발생하지 않는다. 카드 A를 저장하고 카드 B를 제외한 뒤 B에서 `Undo`를 누르면 B의 앞면으로 돌아가고 A는 저장 목록에 남는다. 한 카드를 재생성하는 동안 다른 카드를 넘겨 보고 결정할 수 있다.
   같은 날 추천을 열 번 이상 재생성한 뒤에도 현재 추천을 저장하거나 제외하면 다시 재생성할 수 있다. 요청이 진행 중일 때 `Regenerate`나 `Retry`를 연속으로 눌러도 추가 요청은 발생하지 않는다.
4. 보호자가 `Use now`로 체크인을 열었다가 취소하거나 해당 추천을 연결하지 않고 식사를 저장한 뒤 돌아오면, 앱이 저장을 되돌려 그 카드의 앞면으로 돌아오고 저장 목록에 그 추천이 남지 않는다. 나머지 카드는 그대로다. 되돌리기에 실패하면 그 카드에 저장 완료 면과 오류를 표시하고 `Undo`로 다시 시도할 수 있다. 해당 추천을 연결한 식사를 저장하면 그 카드의 완료 면은 `Regenerate`만 제공하고 시도 기록을 보존한다.
5. 추천 생성 중 다른 아이로 전환하거나 실패 후 이전 요청이 늦게 도착해도 현재 아이의 카드를 바꾸지 않는다. 근거 식사가 삭제되거나 접근 불가해도 확인할 수 없는 반응을 추천 이유로 만들지 않는다.
6. 최초 생성과 재생성 모두 서버의 생성 제한은 60초이고 앱의 요청 대기 한도는 70초다. 서버가 먼저 실패를 반환하면 앱은 70초까지 기다리지 않고 수신 즉시 `Retry`를 표시한다. 서버 응답이 없으면 앱은 요청 시작 후 70초에 대기를 중단하고 `Retry`를 표시한다. 불완전한 결과도 수신 시 실패로 표시하며, 재시도로 유효한 카드가 오면 카드 앞면을 연다.

# Saved Suggestions

## Saved Suggestions 탭

<details>
<summary>Figma</summary>

[S.01 빈 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-62)

[S.02 저장 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-122)

[S.09 Tried 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-542)

</details>

<details>
<summary>image</summary>

[S.01 빈 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-62)

![](images/image-15.png)

[S.02 저장 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-122)

![](images/image-16.png)

[S.09 Tried 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-542)

![](images/image-17.png)

</details>

<details>
<summary>word description</summary>

### 상태

| 조건 | 상태 |
| --- | --- |
| 저장 0개 | 저장된 추천이 없다는 메시지를 보여준다. `View Meal History` 버튼을 보여준다. |
| 저장 1개 이상 | 저장 시각이 최신인 순서로 음식명과 추천 미리보기를 표시한다. 추천에 출처 날짜·식사 종류가 남아 있으면 해당 정보도 표시한다. 이미 시도한 추천에는 `Tried`를 표시한다. 추천 미리보기는 `What to Try` 를 한 문장으로 보여준다. 이를 넘으면 말줄임표로 처리한다. |
| 이전에 Suggestion을 `Remove`한 경우 | `Suggestion Removed from Saved` 를 보여준다. |

### 동작

| 조건 | 동작 |
| --- | --- |
| `View meal history` | `Meal History`로 이동한다.  |
| 다른 탭으로 이동·다시 진입 | 저장 상태를 다시 조회한다. 목록은 직전 스크롤을 복원한다.  |
| 목록 카드 클릭 | 해당 추천 상세 바텀시트를 연다. 바텀시트가 닫혀도 목록 스크롤을 유지한다. |

</details>

## 바텀시트

<details>
<summary>Figma</summary>

[S.03 미시도 상세](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-182)

[S.03b 시도 상세](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=653-2)

[S.11 제거 후 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-662)

[S.01 마지막 항목 제거 후](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-62)

[S.04 방법 메뉴](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-242)

[S.04b 시도 후에도 같은 메뉴](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=656-5)

[기존 Meal Check-in 연결 설명](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=633-53)

</details>

<details>
<summary>image</summary>

[S.03 미시도 상세](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-182)

![](images/image-18.png)

[S.03b 시도 상세](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=653-2)

![](images/image-19.png)

[S.11 제거 후 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-662)

![](images/image-20.png)

[S.01 마지막 항목 제거 후](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-62)

![](images/image-21.png)

[S.04 방법 메뉴](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-242)

![](images/image-22.png)

[S.04b 시도 후에도 같은 메뉴](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=656-5)

![](images/image-23.png)

[기존 Meal Check-in 연결 설명](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=633-53)

![](images/image-24.png)

</details>

<details>
<summary>word description</summary>

### default

| 항목 | 기본 표시 |
| --- | --- |
| 추천 정보 | 음식명, `What to try`, `Why this may help`와 제공 팁을 표시한다. 출처 식사 정보가 있으면 날짜·종류를 함께 표시한다. 특정 식사가 없는 홈 추천도 열람·제거·시도 기록이 가능하다. |
| 버튼 | Remove, 닫기(X)와 시도 기록 버튼을 보여준다. 저장된 Trial이 0개면 Record a Try, 1개 이상이면 Add a Try로 표시한다. |
| 배치 | 제목·날짜·닫기와 하단 버튼은 고정한다. 추천 본문만 세로로 스크롤된다. |

### 상태

| 조건 | 상태 |
| --- | --- |
| Suggestion에 Trial이 1개 이상 있는 경우 | 시도 기록 버튼을 Add a Try로 표시한다. Trial마다 Tried / 시도한 식사 날짜 칩을 하나씩 보여준다. 같은 날짜의 서로 다른 Trial이 있는 경우에만 식사 때를 보여줘 구분한다. 칩이 많을 때 가로로 스크롤된다. |
| 기록 방법 선택 메뉴가 열린 경우 | `Link an existing record`, Log a meal을 보여준다. 이미 `Tried`한 경우에도 같은 메뉴를 보여준다. |
| 저장 목록에서 제거 중인 경우 | `Remove`, 시도 기록, 연결 식사 이동, 닫기와 드래그 닫기를 비활성화하고 중복 요청을 막는다. 성공 전까지 바텀시트와 목록 항목을 유지한다. |

### 동작

| 조건 | 동작 |
| --- | --- |
| `Remove` 클릭 | 저장 목록에서 제거하고 바텀시트를 닫는다. 목록을 갱신하고 제거됐다는 안내를 보여준다. 마지막 추천이면 저장된 추천이 없는 화면을 보여준다. 식사·시도·도움 여부 기록은 삭제하지 않는다. |
| Record a Try / Add a Try 클릭 | 기록 방법 선택 메뉴를 연다. Add a Try는 기존 Trial을 유지한 채 추가 시도를 기록한다. |
| `Link an existing record` 클릭 | `Link record (select meal)`로 이동한다. 같은 아이의 식사 기록 중 추천 생성 이후 저장된 기록을 조회한다. |
| Log a meal 클릭 | `Meal Check-in`으로 이동한다. `Trying this suggestion`은 선택된 상태이다. 미완료 체크인 초안이 있으면 기존 기록을 먼저 이어간다. 새 식사에 연결한 추천은 보호자가 실제 사용을 별도로 확인할 때까지 대기 상태로 둔다. 보호자가 새 식사의 사용 여부를 확인하는 화면의 위치는 미정이다. [Meal Check-in 명세](../meal-checkin/spec.md) · [노션 I3-OD-06](https://www.notion.so/420582b3bbeb801e9a66c2e42f7f4c6f#a9d582b3bbeb8292a6cb01d5fe86f98e) |
| 각 Tried / 시도 날짜 칩 클릭 | 선택한 Trial에 연결된 식사 ID로 Meal History의 Meal Review 화면을 연다. |
| 닫기(`X`), 배경 흐린 부분, 아래로 닫기, Android 뒤로가기 | 바텀시트를 닫는다. 저장 목록의 스크롤 위치는 유지한다. 기록 방법 메뉴가 열려 있으면 메뉴만 먼저 닫는다. |

저장 목록 제거는 추천 결정 취소(Undo)와 별개다. `DELETE /api/v1/suggestions/{id}/saved`는
저장 여부와 무관하게 소유한 추천에 대해 204를 반환하며, 반복 요청해도 같은 결과를 유지한다.
`SAVED`·`TRIED` 상태와 원래 저장 시각, 시도·도움 여부 기록은 보존하고 저장 목록 조회에서만 제외한다.
마지막 시도 기록을 삭제해도 제거한 추천이 저장 목록에 다시 나타나지 않는다.
보호자가 명시적으로 다시 저장하면 추천을 목록에 다시 포함한다.

### 에러

| 조건 | 내용 |
| --- | --- |
| 추천이 보관 해제됨 | `This suggestion is no longer saved.`를 보여주고 바텀시트를 열지 않는다. 이미 열려 있으면 닫고 목록을 갱신한다. |
| 제거 실패 | `Changes couldn't be saved. Please try again.`을 보여준다. 바텀시트와 목록 항목을 유지한다. |
| 추천의 출처 식사가 삭제됨 | 저장된 추천 내용과 출처 날짜는 유지하고 출처 식사로 이동만 막는다. Remove와 시도 기록 버튼(Trial 0개: Record a Try / 1개 이상: Add a Try)은 사용할 수 있다. |
| `Meal Review` 이동 시 연결된 식사에 접근할 수 없음 | `The linked meal is no longer available.`을 보여주고 바텀시트를 유지한다. |

</details>

## Link record (select meal)

<details>
<summary>Figma</summary>

[S.05 기록 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-302)

[S.06 기록 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-362)

</details>

<details>
<summary>image</summary>

[S.05 기록 목록](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-302)

![](images/image-25.png)

[S.06 기록 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-362)

![](images/image-26.png)

</details>

<details>
<summary>word description</summary>

### default

| 항목 | 기본 표시 |
| --- | --- |
| 추천 정보 | 음식명과 추천 미리보기를 표시한다. 출처 식사 날짜·종류는 해당 정보가 있을 때만 표시한다. |
| 식사 기록 목록 | `When did you use this suggestion?`과 식사 날짜·종류·음식명·`Reviewed` / `Not reviewed`를 보여준다. 기록 중 추천 생성 시각 이후에 최초 저장된 기록만 식사 날짜 내림차순으로 보여준다. |
| 버튼과 선택 | 뒤로가기와 `Continue`를 보여준다. 처음에는 선택된 식사가 없고 `Continue`는 비활성화한다. |

### 상태

| 조건 | 상태 |
| --- | --- |
| 식사 한 개 선택 | 선택한 식사를 표시하고 `Continue`를 활성화한다. 다른 식사를 고르면 이전 선택을 해제한다. |
| 식사 검토가 작성되지 않은 기록 | `Not reviewed`로 표시한다. 해당 기록도 선택할 수 있다. |
| 조건을 만족하는 식사가 없음 | 식사 기록 대신 `No eligible meal records yet`을 보여준다. |
| 기록 목록 조회 중 | 로딩 표시를 보여주고 `Continue`를 비활성화한다. 조회가 끝나기 전에는 기록이 없다는 안내를 보여주지 않는다. |

### 동작

| 조건 | 동작 |
| --- | --- |
| 식사 기록 클릭 | 해당 식사 하나를 선택한다.  |
| `Continue` 클릭 | 선택한 식사로 `Link record (confirm and link)`를 연다. |
| 뒤로가기 / Android 뒤로가기 | 추천 상세 바텀시트로 돌아간다. 시도 기록은 저장하지 않는다. |
| 조회 실패 후 `Retry` 클릭 | 식사 기록을 다시 조회한다.  |

### 에러

| 조건 | 내용 |
| --- | --- |
| 기록 조회 실패 | `Meal records couldn't be loaded. Please try again.`과 `Retry`를 보여준다. 최신 목록을 받기 전에는 `Continue`를 비활성화한다. |

</details>

## Link record (confirm and link)

<details>
<summary>Figma</summary>

[S.07 음식 확인](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-422)

</details>

<details>
<summary>image</summary>

![[S.07 음식 확인](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-422)](images/image-27.png)

</details>

<details>
<summary>word description</summary>

### default

| 항목 | 기본 표시 |
| --- | --- |
| 추천과 선택한 식사 | 추천 요약, `Confirm this try` 섹션에서 `Selected record`— 선택한 식사의 날짜,식사 때, 음식 및 추적 재료—를 보여준다. |
| 적용 대상 목록 | `Which food did you use it for?` 아래에 선택한 식사의 음식 및 추적 재료들을 보여준다. 흰색 카드 안에 왼쪽 라디오와 음식 이름만 있는 간단한 목록을 사용한다. 선택한 이름만 굵게 표시하며 Meal Check-in의 펼침 음식 카드·조리법·추가 설명·Edit을 재사용하지 않는다. |
| 버튼과 선택 | `Change`, `Confirm & Link Record`, 뒤로가기를 보여준다. 처음에는 선택된 음식이 없고 `Confirm & Link Record`는 비활성화한다. |

### 상태

| 조건 | 상태 |
| --- | --- |
| 음식 또는 추적 재료 한 개 선택 | 선택한 대상을 표시하고 `Confirm & Link Record`를 활성화한다. 다른 대상을 고르면 이전 선택을 해제한다. 음식과 재료를 동시에 선택할 수 없다. |
| 추적 재료가 없음 | 음식만 보여준다. 음식 선택과 시도 기록은 가능하다. |
| 시도 기록 저장 중 | `Confirm & Link Record`를 비활성화하고 중복 요청을 막는다. 성공 전까지 현재 선택을 유지한다. |

### 동작

| 조건 | 동작 |
| --- | --- |
| 음식 / 추적 재료 클릭 | 추천을 실제로 적용한 대상 하나를 선택한다. |
| Confirm & Link Record 클릭 | 추천과 선택한 식사·적용 대상을 연결해 시도를 저장한다. 성공하면 Try record feedback으로 이동한다.  |
| `Change` 클릭 / 뒤로가기 / Android 뒤로가기 | `Link record (select meal)`로 돌아가 기존 식사 선택을 유지한다. 이전 음식 선택 상태는 지운다. |
| 음식이 없는 경우 Edit meal 클릭 | 선택한 식사의 음식 편집으로 이동한다. 편집을 저장하고 돌아오면 목록을 갱신하고 사라진 선택을 해제한다. |

### 에러

| 조건 | 내용 |
| --- | --- |
| 선택한 식사나 음식이 삭제·변경되거나 접근 불가 | `The selected record has changed. Select it again.`을 보여준다. 목록을 갱신하고 선택을 해제한다.  |
| 시도 기록 저장 실패 | `Your try couldn't be recorded. Please try again.`을 보여준다. 선택을 유지하고 다시 시도할 수 있다. 성공 화면이나 `Tried`를 보여주지 않는다. |

</details>

## Try record feedback

<details>
<summary>Figma</summary>

[S.08 도움 여부](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-482)

[Not helpful 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=632-2)

[Not sure 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=632-41)

</details>

<details>
<summary>image</summary>

[S.08 도움 여부](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=622-482)

![](images/image-28.png)

[Not helpful 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=632-2)

![](images/image-29.png)

[Not sure 선택](https://www.figma.com/design/mxsRk3PMmZGuNpJVeAiRi5?node-id=632-41)

![](images/image-30.png)

</details>

<details>
<summary>word description</summary>

### default

| 항목 | 기본 표시 |
| --- | --- |
| 시도 완료 정보 | 추천 요약, `Try recorded!`, `Tried on` 날짜를 보여준다. 이 화면에 진입할 때 시도 기록은 이미 저장된 상태다. |
| 피드백 | `Helpful`, `Not helpful`, `Not sure`를 보여준다. 처음에는 선택된 항목이 없다. |
| 버튼 | `Save`, `Skip for now`, 뒤로가기를 보여준다. `Save`는 비활성화한다. |

### 상태

| 조건 | 상태 |
| --- | --- |
| 피드백 한 개 선택 | 선택한 항목을 표시하고 `Save`를 활성화한다. 다른 항목을 누르면 선택을 바꾼다. |
| 피드백 저장 중 | `Save`를 비활성화한다.  |

### 동작

| 조건 | 동작 |
| --- | --- |
| `Helpful` / `Not helpful` / `Not sure` 클릭 | 피드백 하나를 선택한다. |
| `Save` 클릭 | 선택한 피드백를 해당 시도에 저장하고 `Saved Suggestions` 탭으로 이동한다. 해당 추천에 `Tried`를 보여준다. |
| `Skip for now` 클릭 | 선택했지만 저장하지 않은 피드백은 버리고 `Saved Suggestions` 탭으로 이동한다. 추천 시도 기록(trial)과 기존에 저장된 피드백은 유지한다. |
| 뒤로가기 / Android 뒤로가기 | 저장되지 않은 피드백은 버리고 `Saved Suggestions` 탭으로 이동한다. 추천 시도 기록(trial)은 유지한다. |

### 에러

| 조건 | 내용 |
| --- | --- |
| 피드백 저장 실패 | `Feedback couldn't be saved. Please try again.`을 보여준다. 선택과 이미 저장된 시도는 유지한다. `Save`로 다시 시도하거나 `Skip for now`로 나갈 수 있다. |

</details>

## 공통 규칙

- 앱을 다시 열면 저장·제외·시도 기록은 유지한다. 제외 이유의 임시 선택, 저장하지 않은 도움 여부, 되돌리기 이력은 복원하지 않는다. 계정이 바뀌면 이전 계정의 로컬 캐시를 정리한다.
- 화면 문구는 `util/strings.ts`에서 한국어·영어로 관리하고 색은 `util/colors.ts`를 사용한다. 작은 화면에서도 본문 스크롤과 카드의 모든 동작에 접근할 수 있어야 한다. [UI 컴포넌트 명세](../ui-components/spec.md)
- 화면 상태는 TypeScript 타입으로 정의하고 화면·데이터 조회·저장의 역할은 클라이언트 구조를 따른다. [클라이언트 아키텍처](../../docs/architecture.md)
