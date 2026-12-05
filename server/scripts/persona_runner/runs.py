# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: 실행 입력 스냅샷과 상태 파일 저장
# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: 실행 폴더 확인 분리, JSON Lines 기록
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 화면 실행의 시작 단계 저장, 단계 기록 없는 이전 화면 실행 거부,
#   실행별 temperature 저장, temperature 기록 없는 이전 실행의 새 모델 호출 거부

import fcntl
import json
import os
import shutil
import subprocess
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID, uuid4

from .inputs import Case, object_json
from .model import DEFAULT_TEMPERATURE
from .phases import case_phases, require_phase_records

PACKAGE = Path(__file__).resolve().parent
SERVER = PACKAGE.parents[1]
DEFAULT_RUNS = SERVER / ".persona-runs"


def now() -> str:
    return datetime.now(UTC).isoformat()


def json_text(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n"


def write_bytes(path: Path, data: bytes) -> None:
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        temp = Path(stream.name)
        try:
            stream.write(data)
            stream.close()
            os.replace(temp, path)
        finally:
            temp.unlink(missing_ok=True)


def write_json(path: Path, value: object) -> None:
    write_bytes(path, json_text(value).encode())


def read_json(path: Path) -> dict:
    return object_json(path.read_bytes(), path.name)


def read_steps(run: Path) -> list[dict]:
    with (run / "steps.jsonl").open(encoding="utf-8") as stream:
        return [object_json(line, "steps.jsonl") for line in stream]


def write_steps(run: Path, steps: list[dict]) -> None:
    lines = "".join(json.dumps(step, ensure_ascii=False, allow_nan=False) + "\n" for step in steps)
    write_bytes(run / "steps.jsonl", lines.encode())


def append_line(path: Path, value: dict) -> None:
    with path.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(value, ensure_ascii=False, allow_nan=False) + "\n")


def review_template(case: Case, files: dict[str, str]) -> str:
    lines = [f"# 팀원 평가 · {case.id}", "", "과업, 관찰한 근거와 개선점을 기록합니다.", ""]
    if case.mode == "recommendation":
        lines.extend(
            [
                f"- [평가 기준]({files['rubric']})",
                f"- [페르소나별 확인 포인트]({files['review_notes']})",
                "",
                "## 추천 평가",
                "",
                "## 앱에서 저장한 결과",
                "",
                "## 실제 활용 기록",
                "",
                "실제 시도 정보가 있는 경우에만 작성합니다.",
            ]
        )
    else:
        lines.extend(["## 팀원 최종 판단", "", "## 사용성 평가", ""])
    return "\n".join(lines) + "\n"


def start_run(root: Path, case: Case, app_version: str, model: str) -> tuple[Path, dict]:
    git = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=SERVER,
        check=True,
        capture_output=True,
        text=True,
    )
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    run_id = str(uuid4())
    run = root / run_id
    with tempfile.TemporaryDirectory(prefix=".starting-", dir=root) as directory:
        staging = Path(directory)
        snapshots = staging / "inputs"
        snapshots.mkdir()
        files = {}
        for key, source in case.files.items():
            copied = snapshots / key / source.name
            copied.parent.mkdir()
            shutil.copyfile(source, copied)
            files[key] = copied.relative_to(staging).as_posix()
        metadata = {
            "run_id": run_id,
            "case": case.data,
            "inputs": files,
            "app_version": app_version,
            "git_sha": git.stdout.strip(),
            "started_at": now(),
            "model": {"provider": "openrouter", "id": model, "temperature": DEFAULT_TEMPERATURE},
        }
        if case.mode == "ui":
            metadata["phase"] = case_phases(case.data)[0]["id"]
        write_json(staging / "run.json", metadata)
        write_steps(staging, [])
        (staging / "review.md").write_text(review_template(case, files), encoding="utf-8")
        staging.rename(run)
    return run, metadata


def run_path(root: Path, run_id: str) -> Path:
    try:
        if str(UUID(run_id)) != run_id:
            raise ValueError
    except ValueError:
        raise ValueError("올바른 실행 ID를 입력하세요.") from None
    run = root / run_id
    if not (run / "run.json").is_file():
        raise ValueError(f"실행을 찾을 수 없습니다: {run_id}")
    return run


@contextmanager
def open_run(root: Path, run_id: str, mode: str) -> Iterator[tuple[Path, dict]]:
    run = run_path(root, run_id)
    with (run / ".lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError("같은 실행의 다른 명령이 진행 중입니다.") from None
        metadata = read_json(run / "run.json")
        if metadata["case"]["mode"] != mode:
            raise ValueError(f"이 명령은 {mode} 케이스에 사용합니다.")
        if mode == "ui":
            require_phase_records(metadata, read_steps(run))
        yield run, metadata


def run_temperature(metadata: dict) -> float:
    """새 모델 호출 전에 실행에 저장된 temperature를 꺼내고, 없는 이전 실행은 거부한다."""
    if "temperature" not in metadata["model"]:
        raise ValueError(
            "temperature 기록이 없는 이전 형식의 실행이라 모델을 호출할 수 없습니다. "
            "start로 새 실행을 시작하세요."
        )
    return metadata["model"]["temperature"]


def snapshot_text(run: Path, metadata: dict, name: str) -> str:
    return (run / metadata["inputs"][name]).read_text(encoding="utf-8")
