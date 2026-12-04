<!-- AI-generated with Grok 4.7, 2026-12-04, reviewed by Luna Kim -->
<!-- Changed: Iteration 5 demo setup, progress, and video -->
<!-- AI-generated with GPT-6, 2026-11-26, reviewed by Seoyeon Heo -->
<!-- Changed: Safe Food 제거 반영 -->
<!-- AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo -->
<!-- AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung -->
<!-- Changed: 삭제한 실제 서버 테스트 실행 안내 제거 -->
<!-- AI-generated with GPT-6, 2026-10-26, reviewed by Seoyeon Heo -->
<!-- AI-generated with Cursor Grok 4.6, 2026-10-23, reviewed by moonmoonboop -->
<!-- AI-generated with Claude Sonnet 5.5, 2026-10-19, reviewed by Jaemin Kim -->

# NurtureBites

NurtureBites is a meal tracker and planning app for caregivers of autistic children with sensory-selective eating. Caregivers record what was served and what happened after the meal, then get small, restriction-aware ideas for what to try next.

## Features

- **Caregiver accounts:** Sign up, log in, securely store access/refresh tokens, edit the caregiver name, log out, and delete the account.
- **Child profile onboarding:** Record consent, child basics, allergies, dietary restrictions, the family's dietary pattern, sensory preferences, and refused foods with a reason when one is known. Resume saved onboarding progress and edit the child profile later.
- **Meal check-in:** Record the date, meal type, and place; manually add foods, ingredients, and cooking methods; optionally attach a camera, gallery, or file photo. A previously saved suggestion can be linked to a food in the meal. Resume drafts that contain user input. If the save cannot reach the server, the draft stays on the device.
- **After-meal review:** Record food and selected ingredient outcomes, optional difficulty reasons, and an optional after-meal photo. The outcome screen can show the before and after photos together.
- **Home and Meal History:** Continue unfinished meals, find records by calendar or search, filter by food outcome, and open meal details with recorded outcomes and photos.
- **Personalized suggestions:** Generate a set of three suggestion cards through LangGraph/OpenRouter. Save, dismiss, or ask for another card. Suggestions use the child profile, refused foods, recorded difficulties, and the ingredient catalog filtered by the child's restrictions.
- **My Page:** View and edit the child profile and caregiver account, and open the privacy policy. The demo UI is English and Korean.

## Iteration 5 Progress

This branch is current `main` as of 4 December 2026 (`ccd6cc9`). Changes since `iteration-4-demo` are:

- **Refused foods instead of Safe Foods ([profile update on main](https://github.com/snuhcs-course/swpp-2026-project-team-08)):** Onboarding asks for sensory preferences and foods the child has refused, with an optional reason. Safe Foods are no longer part of the profile.
- **Suggestion cards ([#58](https://github.com/snuhcs-course/swpp-2026-project-team-08/pull/58), [#59](https://github.com/snuhcs-course/swpp-2026-project-team-08/pull/59)):** Home generates three cards in one request and the caregiver swipes across them. Each card can be saved, dismissed, or regenerated. Suggestion prompts are in English. A guardrail checks the card against the child's restrictions.
- **UAT fixes ([#41](https://github.com/snuhcs-course/swpp-2026-project-team-08/pull/41), [#42](https://github.com/snuhcs-course/swpp-2026-project-team-08/pull/42), [#43](https://github.com/snuhcs-course/swpp-2026-project-team-08/pull/43)):** Baked and roasted are separate cooking methods. A saved suggestion can be removed after it has been tried. Duplicate Safe Foods were blocked while that step still existed. The ingredient field is marked optional, acceptance is a discrete control, and Meal Log clears a selected date with an X. Suggestions can be opened from Home and from Meal Detail.
- **English ingredient catalog ([#32](https://github.com/snuhcs-course/swpp-2026-project-team-08/pull/32)):** Suggestions prefer English ingredient names. A fresh database needs the catalog load in the server steps below.
- **Offline drafts ([#54](https://github.com/snuhcs-course/swpp-2026-project-team-08/pull/54)):** If check-in or after-meal review cannot be submitted, the draft remains on the device and can be sent again. Home shows device-saved reviews that are not on the server yet.
- **Alpha feedback:** The after-meal outcome screen shows the before and after photos. Meal History can filter by food outcome, and the search field includes an example.

### Current demo limitations

- Suggestion generation needs `OPENROUTER_API_KEY` in `server/.env`. The server starts without it, and the suggestion screen then reports that the suggestion could not be loaded.
- Email-change codes are created, but they are not sent by email.
- My Page's tutorial entry is not a finished guide.
- Native photo files stay on the device. This demo does not sync photo files across devices.
- Expo Go does not include the Firebase native modules used for telemetry. If Expo Go refuses to open the project, remove `@react-native-firebase/app`, `@react-native-firebase/analytics`, and `@react-native-firebase/crashlytics` from `client/app.json`, and remove the `googleServicesFile` entries, then start Expo again. The app still runs. Telemetry is not collected in that Expo Go session. The recorded demo was opened this way.

## Demo Video

[Watch the Iteration 5 demo](iteration5_demo_recording.mp4)

## Setup and Execution

The repository has a FastAPI backend in `server/` and an Expo / React Native app in `client/`. Start the server first, then the app. Commands below are for a fresh local demo database and a bash/zsh terminal. They follow the iteration 4 demo setup.

### Prerequisites

- Git
- Node.js matching `client/package.json`: 22.13+ on 22.x, 24.3+ on 24.x, or 26+; npm
- Python 3.12 or later and `uv`
- Docker with Docker Compose for local PostgreSQL
- An Expo Go client compatible with Expo SDK 58, or a local native build with Android Studio/JDK/Android SDK (Android) or macOS/Xcode/CocoaPods (iOS)
- An OpenRouter API key for the personalized-suggestion portion of the demo

### 1. Clone the demo branch

```bash
git clone --branch iteration-5-demo --single-branch https://github.com/snuhcs-course/swpp-2026-project-team-08.git
cd swpp-2026-project-team-08
```

### 2. Run the server

```bash
cd server
uv sync --frozen
# First setup only: preserve an existing .env.
if [ ! -f .env ]; then cp .env.example .env; fi
```

Edit the local `.env` and set `OPENROUTER_API_KEY` before trying suggestions. Keep the file private. The supplied local database defaults work with the Compose configuration. Use a separate `JWT_SECRET_KEY` outside local development.

```bash
docker compose up -d --wait
uv run alembic upgrade head
uv run python -m scripts.ingredient_catalog.cli check
uv run python -m scripts.ingredient_catalog.cli apply
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000
```

`check` only validates the committed catalog files. `apply` loads them into the local database when they are not already loaded. Suggestions need that catalog.

- API docs: [http://localhost:8000/docs](http://localhost:8000/docs)
- Health check: [http://localhost:8000/health](http://localhost:8000/health)
- The server can start without an OpenRouter key, but recommendation generation will fail.

### 3. Run the mobile app

In a second terminal, start from the repository root:

```bash
cd client
npm ci
```

Set the API address for the device. Replace the example LAN address with the computer's address. The phone and computer must be on the same Wi-Fi.

| Runtime | Example `EXPO_PUBLIC_API_URL` |
|---|---|
| Physical phone on the same network | `http://192.168.0.10:8000` |
| Android Studio emulator | `http://10.0.2.2:8000` |
| iOS Simulator on the server's Mac | `http://localhost:8000` |

```bash
export EXPO_PUBLIC_API_URL=http://192.168.0.10:8000
npx expo start
```

Scan the QR code with an Expo SDK 58-compatible Expo Go client. If Expo Go cannot open the project because of Firebase, follow the note in Current demo limitations, then start Expo again. For a local native build:

```bash
# Choose one platform; retain the API address set above.
npx expo run:android
# Or, on macOS:
npx expo run:ios
```

For an Android emulator, change the exported API address to `http://10.0.2.2:8000` before starting or building the app. For a standalone release APK or iOS build, follow [client/docs/deploy.md](client/docs/deploy.md).

The demo uses npm and the committed `client/package-lock.json`.

## Development Environment

The development environment recorded for this demo on 4 December 2026:

| Item | Version / notes |
|---|---|
| OS | macOS, Apple silicon |
| Node.js | 26.0.0 |
| Expo SDK | 58 (`expo` `~58.0.19` in `client/package.json`) |
| React Native / React | 0.88.0 / 19.3.0 |
| Backend | FastAPI + Uvicorn, port 8000 |
| Database target | PostgreSQL 16; automated API tests use in-memory SQLite |
| Mobile runtime | Expo Go on iPhone, SDK 58 |

### Automated checks

Run these from the directory named in the table. Tests use a fake LLM and do not verify live model responses.

| Area | Commands (run inside that directory) |
|---|---|
| `client/` | `npm run lint`, `npx tsc --noEmit`, `npm test` |
| `server/` | `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .` |
| Ingredient data (`server/`) | `uv run python -m scripts.ingredient_catalog.cli check` |

## Docs

- [Food ingredient and restriction ids](docs/food-ingredient-restriction-ids.md): shared allergy, dietary-pattern, and restriction values, and how the ingredient catalog is judged
