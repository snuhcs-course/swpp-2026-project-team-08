# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: 페르소나 러너 CLI 명령 제공
# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: usage 명령
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: --note 도움말을 1인칭 행동 기술 기준에 맞춤, --observation 안내, finish 명령,
#   그대로 실행·leave·실행 종료 안내, next-phase 명령과 단계 안내, 단계별 사용량, 고른 기억 표시

import argparse
import subprocess
import sys
from pathlib import Path

from .card import reject_credentials
from .inputs import load_cases, nonempty
from .launch import launch
from .model import DEFAULT_MODEL
from .phases import MAIN_PHASE
from .runs import DEFAULT_RUNS, PACKAGE, json_text, run_path, start_run
from .session import finish, interview, next_phase, record_action, record_card, step
from .usage import read_usage, summarize, summarize_phases, usage_text

STEP_REMINDER = (
    "제안이 틀려 보여도 그대로 실행하고, --observation에는 사용자가 알아챈 결과를 120자 이내 "
    "한 줄로 쓰세요."
)
LEAVE_REMINDER = (
    "페르소나가 앱을 떠납니다(leave). 앱을 닫거나 기기를 내려놓고 record-action으로 기록하면 "
    "이 단계가 끝납니다."
)
END_REASON_TEXT = {
    "leave": "페르소나가 앱을 떠나",
    "teammate": "팀원이",
    "step_cap": "단계 응답 수 상한에 닿아",
    "after_completed_cap": "completed 뒤 응답 수 상한에 닿아",
}


def parser() -> argparse.ArgumentParser:
    cli = argparse.ArgumentParser(description="NurtureBites 페르소나 테스트 러너")
    cli.add_argument("--runs-dir", type=Path, default=DEFAULT_RUNS, help="실행 기록 디렉터리")
    command = cli.add_subparsers(dest="command", required=True)

    local = command.add_parser("launch", help="로컬 Postgres, API, Expo 실행")
    local.add_argument("--apply-migrations", action="store_true", help="로컬 DB 마이그레이션 승인")
    local.add_argument("--api-host", help="기기에서 접근할 수 있는 개발 머신의 로컬 IPv4 주소")
    command.add_parser("list", help="케이스 ID와 모드 출력")
    start = command.add_parser("start", help="입력을 복사하고 새 실행 시작")
    start.add_argument("--case", required=True)
    start.add_argument("--app-version", required=True)
    start.add_argument("--model", default=DEFAULT_MODEL, help="OpenRouter vision 모델 ID")

    screen = command.add_parser("step", help="화면을 저장하고 다음 행동 한 단계 제안")
    screen.add_argument("--run", required=True)
    screen.add_argument("--image", type=Path, required=True)

    action = command.add_parser("record-action", help="팀원이 수행한 행동과 앱 결과 기록")
    action.add_argument("--run", required=True)
    action.add_argument("--status", choices=("performed", "different", "blocked"), required=True)
    action.add_argument(
        "--note",
        required=True,
        help="실제로 한 행동 또는 멈춘 지점 (1인칭으로 짧게, 이유·해석 없이)",
    )
    action.add_argument(
        "--observation",
        help="사용자가 알아챈 결과 한 줄, 120자 이내 (performed와 different에 필수, 검토용)",
    )
    action.add_argument("--finish", action="store_true", help="이 기록으로 현재 단계를 마침")

    done = command.add_parser(
        "finish", help="팀원이 현재 단계를 마침 (남은 제안은 not_done으로 기록)"
    )
    done.add_argument("--run", required=True)

    phase = command.add_parser("next-phase", help="끝난 단계 다음의 상황을 공개하고 새 단계 시작")
    phase.add_argument("--run", required=True)

    card = command.add_parser("record-card", help="홈에서 생성한 첫 카드 또는 실패 기록")
    card.add_argument("--run", required=True)
    card.add_argument("--card", required=True, type=Path)

    questions = command.add_parser("interview", help="저장된 카드를 바탕으로 보호자에게 질문")
    questions.add_argument("--run", required=True)

    spent = command.add_parser("usage", help="모델 호출 횟수, 토큰, 비용 합계 출력")
    spent.add_argument("--run", help="생략하면 --runs-dir의 모든 실행을 합산")
    return cli


def announce_start(root: Path, args: argparse.Namespace) -> None:
    cases = load_cases(PACKAGE / "inputs")
    if args.case not in cases:
        raise ValueError("케이스 ID를 찾을 수 없습니다. list로 확인하세요.")
    if not nonempty(args.app_version) or not nonempty(args.model):
        raise ValueError("앱 버전과 모델 ID를 입력하세요.")
    reject_credentials([args.app_version, args.model])
    run, metadata = start_run(root, cases[args.case], args.app_version, args.model)
    print(f"실행 ID: {metadata['run_id']}\n실행 폴더: {run}\n팀원 평가: {run / 'review.md'}")
    if metadata["case"]["mode"] == "ui" and "phases" in metadata["case"]:
        phases = metadata["case"]["phases"]
        print(f"단계: {' → '.join(phase['id'] for phase in phases)}")
        print_phase(phases[0])
    elif metadata["case"]["mode"] == "ui":
        print(f"과업: {metadata['case']['task']}\n시나리오: {metadata['case']['scenario']}")
    else:
        print(f"가상 계정 입력: {run / metadata['inputs']['fixture']}")
        print("가상 계정으로 프로필, 모든 식사와 식후 결과를 앱에 저장하세요.")
        print("입력 선택지와 절차는 server/README.md의 페르소나 테스트 절을 확인하세요.")
        print("홈에서 ‘추천받기’를 누르고 첫 카드 또는 첫 실패를 record-card로 남기세요.")


def print_phase(phase: dict) -> None:
    print(f"현재 단계: {phase['id']}\n상황: {phase['situation']}\n시나리오: {phase['scenario']}")
    if phase.get("chosen_memory"):
        print(f"페르소나의 기억: {phase['chosen_memory']}")
    print(f"팀원 시작 위치: {phase['start_hint']}")


def action_message(result: dict) -> str:
    if not result["finished"]:
        return "실제 수행 결과를 저장했습니다."
    reason = END_REASON_TEXT[result["end_reason"]]
    if result["phase"] == MAIN_PHASE:
        return f"{reason} 실행을 종료했습니다."
    ended = f"{reason} {result['phase']} 단계를 마쳤습니다."
    if result["next_phase"]:
        return f"{ended} 다음 단계 {result['next_phase']}는 next-phase로 시작하세요."
    return f"{ended} 실행을 종료했습니다."


def show_usage(root: Path, run_id: str | None) -> None:
    if run_id is not None:
        runs = [run_path(root, run_id)]
    else:
        runs = sorted(path.parent for path in root.glob("*/run.json"))
    entries = [entry for run in runs for entry in read_usage(run)]
    if run_id is None:
        print(f"실행 {len(runs)}개")
    print(usage_text(summarize(entries)), end="")
    for phase, summary in summarize_phases(entries).items():
        if phase != MAIN_PHASE:
            print(f"[{phase}] " + usage_text(summary).replace("\n", " · ").rstrip(" ·"))


def main(argv: list[str] | None = None) -> int:
    args = parser().parse_args(argv)
    root = args.runs_dir.expanduser().resolve()
    try:
        match args.command:
            case "launch":
                launch(root, args.apply_migrations, args.api_host)
            case "list":
                for case in load_cases(PACKAGE / "inputs").values():
                    print(f"{case.id}\t{case.mode}")
            case "start":
                announce_start(root, args)
            case "step":
                response = step(root, args.run, args.image)["response"]
                print(json_text(response), end="")
                print(STEP_REMINDER)
                if response["next_action"]["type"] == "leave":
                    print(LEAVE_REMINDER)
            case "record-action":
                result = record_action(
                    root, args.run, args.status, args.note, args.observation, args.finish
                )
                print(action_message(result))
            case "finish":
                print(action_message(finish(root, args.run)))
            case "next-phase":
                print_phase(next_phase(root, args.run))
            case "record-card":
                result = record_card(root, args.run, args.card)
                print(f"첫 카드 결과를 저장했습니다 ({result['status']}).")
            case "interview":
                result = interview(root, args.run)
                print(result.get("raw_response") or "카드 생성 실패로 인터뷰를 생략했습니다.")
            case "usage":
                show_usage(root, args.run)
    except KeyboardInterrupt:
        return 130
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        print(f"{args.command}: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
