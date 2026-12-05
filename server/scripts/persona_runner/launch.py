# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: 로컬 DB와 API 및 Expo 시작과 종료
# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: Expo를 CI 모드 없이 시작해 Metro 감시 유지

import fcntl
import ipaddress
import json
import os
import signal
import socket
import subprocess
import tempfile
import time
from collections.abc import Callable, Iterator
from contextlib import ExitStack, contextmanager, suppress
from http.client import HTTPConnection, HTTPException
from pathlib import Path
from urllib.parse import unquote

from .runs import SERVER

COMPOSE = ("docker", "compose")
API_PORT = 8000
EXPO_PORT = 8081
CLIENT = SERVER.parent / "client"


def probe(port: int, path: str) -> tuple[bytes, str | None]:
    connection = HTTPConnection("127.0.0.1", port, timeout=1)
    try:
        connection.request("GET", path)
        response = connection.getresponse()
        if response.status == 200:
            return response.read(4096), response.getheader("X-React-Native-Project-Root")
        return b"", None
    except (OSError, HTTPException):
        return b"", None
    finally:
        connection.close()


def api_ready() -> bool:
    body, _ = probe(API_PORT, "/health")
    try:
        data = json.loads(body)
    except (ValueError, UnicodeError):
        return False
    return (
        isinstance(data, dict) and data.get("status") == "ok" and {"app", "version"} <= data.keys()
    )


def expo_ready() -> bool:
    body, root = probe(EXPO_PORT, "/status")
    return (
        body.strip() == b"packager-status:running"
        and root is not None
        and Path(unquote(root)).resolve() == CLIENT.resolve()
    )


def check_port(port: int) -> None:
    with socket.socket() as sock:
        if sock.connect_ex(("127.0.0.1", port)) == 0:
            raise ValueError(f"포트 {port}가 다른 서비스에 사용 중입니다.")


def local_settings():
    from pydantic import ValidationError

    from app.core.config import get_settings

    try:
        settings = get_settings()
    except ValidationError:
        raise ValueError("서버의 로컬 실행 설정을 확인하세요.") from None
    if settings.ENVIRONMENT != "local" or settings.POSTGRES_HOST not in {
        "localhost",
        "127.0.0.1",
        "::1",
    }:
        raise ValueError("launch에는 로컬 환경과 루프백 Postgres 주소가 필요합니다.")
    return settings


def run_command(command: tuple[str, ...], log: Path, *, capture: bool = False) -> str:
    with log.open("a", encoding="utf-8") as output:
        result = subprocess.run(
            command,
            cwd=SERVER,
            stdout=subprocess.PIPE if capture else output,
            stderr=output,
            text=True,
            check=False,
            timeout=180,
        )
    if result.returncode:
        label = "docker stop" if command[:2] == ("docker", "stop") else " ".join(command[:3])
        raise ValueError(f"{label} 실패 ({result.returncode}). 로그: {log}")
    return result.stdout.strip() if capture else ""


def running_db(log: Path) -> str:
    return run_command((*COMPOSE, "ps", "--status", "running", "-q", "db"), log, capture=True)


def stop_db(container: str, log: Path) -> None:
    try:
        run_command(("docker", "stop", container), log)
    except (OSError, ValueError, subprocess.TimeoutExpired) as exc:
        print(f"Postgres 종료 실패: {exc}", flush=True)


def start_database(stack: ExitStack, log: Path, expected_port: int) -> None:
    current = running_db(log)
    if current:
        print("실행 중인 Compose Postgres를 사용합니다.", flush=True)
    try:
        run_command(
            (*COMPOSE, "up", "-d", "--no-recreate", "--wait", "--wait-timeout", "60", "db"), log
        )
    finally:
        if not current:
            started = running_db(log)
            if started:
                stack.callback(stop_db, started, log)
    ports = run_command((*COMPOSE, "port", "db", "5432"), log, capture=True)
    if not ports or any(
        address.rsplit(":", 1)[-1] != str(expected_port) for address in ports.splitlines()
    ):
        raise ValueError("서버의 Postgres 포트가 Compose db의 포트와 일치해야 합니다.")


def stop_process(process: subprocess.Popen) -> None:
    with suppress(ProcessLookupError):
        os.killpg(process.pid, signal.SIGTERM)
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        pass
    with suppress(ProcessLookupError):
        os.killpg(process.pid, signal.SIGKILL)
    process.wait()


def background(
    stack: ExitStack,
    command: tuple[str, ...],
    cwd: Path,
    log: Path,
    env: dict[str, str] | None = None,
) -> subprocess.Popen:
    with log.open("a", encoding="utf-8") as output:
        process = subprocess.Popen(
            command,
            cwd=cwd,
            env=env,
            stdout=output,
            stderr=subprocess.STDOUT,
            stdin=subprocess.DEVNULL,
            start_new_session=True,
        )
    stack.callback(stop_process, process)
    return process


def expo_env(api_host: str | None) -> dict[str, str]:
    # CI가 켜지면 Metro가 파일 감시를 끈다. 로그 파일 출력과 DEVNULL 입력으로 비대화형을 유지한다.
    env = {**os.environ, "EXPO_NO_DOTENV": "1"}
    env.pop("CI", None)
    env.pop("EXPO_PUBLIC_API_URL", None)
    if api_host:
        env["EXPO_PUBLIC_API_URL"] = f"http://{api_host}:{API_PORT}"
    return env


def wait_ready(check: Callable[[], bool], process: subprocess.Popen, log: Path) -> None:
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline and process.poll() is None:
        if check():
            return
        time.sleep(0.5)
    raise ValueError(f"서비스 준비에 실패했습니다. 로그: {log}")


def interrupt(_signum, _frame) -> None:
    raise KeyboardInterrupt


@contextmanager
def launch_lock(root: Path) -> Iterator[None]:
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    with (root / ".launch.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError("다른 launch가 이미 진행 중입니다.") from None
        yield


def launch(root: Path, apply_migrations: bool, api_host: str | None) -> None:
    with launch_lock(root):
        launch_services(root, apply_migrations, api_host)


def launch_services(root: Path, apply_migrations: bool, api_host: str | None) -> None:
    expo_cli = CLIENT / "node_modules" / ".bin" / "expo"
    if api_host is not None:
        ip = ipaddress.ip_address(api_host)
        if ip.version != 4 or not (ip.is_loopback or ip.is_private):
            raise ValueError("--api-host에는 서버의 로컬 IPv4 주소를 사용하세요.")
    api_running = api_ready()
    metro_running = expo_ready()
    if not api_running:
        check_port(API_PORT)
        if not apply_migrations:
            try:
                confirmed = input("로컬 Compose DB에 Alembic 마이그레이션을 적용할까요? [y/N] ")
            except EOFError:
                confirmed = ""
            if confirmed.strip().lower() != "y":
                raise ValueError("DB 변경을 승인하려면 launch --apply-migrations를 실행하세요.")
    if not metro_running:
        check_port(EXPO_PORT)
        if not expo_cli.is_file():
            raise ValueError("client/에서 bun install --frozen-lockfile을 먼저 실행하세요.")
    with ExitStack() as stack:
        previous_handler = signal.signal(signal.SIGTERM, interrupt)
        stack.callback(signal.signal, signal.SIGTERM, previous_handler)
        logs = Path(tempfile.mkdtemp(prefix="launch-", dir=root))
        print(f"시작 로그: {logs}\n종료: 이 터미널에서 Ctrl+C", flush=True)
        if not api_running:
            start_database(stack, logs / "db.log", local_settings().POSTGRES_PORT)
            run_command(("uv", "run", "alembic", "upgrade", "head"), logs / "migrations.log")
            api = background(
                stack,
                ("uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--no-access-log"),
                SERVER,
                logs / "api.log",
            )
            wait_ready(api_ready, api, logs / "api.log")
        else:
            print("실행 중인 API를 사용합니다. 기존 터미널에서 로그를 확인하세요.", flush=True)
        if not metro_running:
            expo = background(
                stack,
                (str(expo_cli), "start", "--dev-client", "--port", str(EXPO_PORT)),
                CLIENT,
                logs / "expo.log",
                expo_env(api_host),
            )
            wait_ready(expo_ready, expo, logs / "expo.log")
        else:
            print(
                "실행 중인 Metro를 사용합니다. 프로젝트와 API 주소는 기존 터미널에서 확인하세요.",
                flush=True,
            )

        print(
            "API http://127.0.0.1:8000/health · Metro 포트 8081\n"
            "개발 빌드가 필요하면 client/에 google-services.json과 GoogleService-Info.plist를 "
            "준비하고 bunx expo run:ios, bunx expo run:android 또는 "
            "bunx eas-cli build --profile development를 사용하세요. client/README.md 참고.",
            flush=True,
        )
        if not api_running or not metro_running:
            while api_ready() and expo_ready():
                time.sleep(2)
            raise ValueError(f"API 또는 Metro 연결이 끊겼습니다. 로그: {logs}")
