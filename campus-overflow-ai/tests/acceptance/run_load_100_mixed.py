"""Run only 100-VU mixed acceptance load against the isolated sandbox."""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import subprocess
import time
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

import httpx

try:
    import psutil
except ImportError:  # 轻量环境可显式传 BACKEND_PID，并跳过资源采样
    psutil = None
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parent
BASE = os.environ.get("ACCEPTANCE_BACKEND", "http://127.0.0.1:8002").rstrip("/")
PASSWORD = os.environ["ACCEPTANCE_TEST_PASSWORD"]
ACCOUNTS = [f"acceptance_student_{letter}" for letter in "abcdefgh"]
STOP = asyncio.Event()


def percentile(values: list[float], percent: int) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int((percent / 100) * len(ordered)))]


def check_isolation() -> tuple[int, str]:
    expected = make_url(os.environ["TEST_DATABASE_URL"])
    explicit_pid = os.environ.get("BACKEND_PID", "").strip()
    if explicit_pid:
        return int(explicit_pid), f"{expected.database}@{expected.host}:{expected.port}"
    if psutil is None:
        raise RuntimeError("缺少 psutil 时必须显式设置 BACKEND_PID")
    backend_port = urlparse(BASE).port
    if backend_port is None:
        raise RuntimeError("ACCEPTANCE_BACKEND 必须包含显式端口")
    candidates = []
    for process in psutil.process_iter(["pid", "cmdline"]):
        try:
            command = " ".join(process.info["cmdline"] or [])
            if "uvicorn" in command and str(backend_port) in command:
                env = process.environ()
                raw = env.get("BACKEND_DATABASE_URL", "")
                if raw:
                    db = make_url(raw)
                    if (db.host, db.port, db.database) != (
                        expected.host, expected.port, expected.database
                    ):
                        continue
                    candidates.append(process.pid)
        except (psutil.AccessDenied, psutil.NoSuchProcess, ValueError):
            continue
    if not candidates:
        raise RuntimeError(
            f"未能确认端口 {backend_port} 的后端连接到 "
            f"{expected.host}:{expected.port}/{expected.database}"
        )
    return candidates[0], f"{expected.database}@{expected.host}:{expected.port}"


async def sample_resources(pid: int, samples: list[dict]) -> None:
    if psutil is None:
        samples.append({"monitor_unavailable": "psutil-not-installed"})
        return
    root = psutil.Process(pid)
    processes = {pid: root, **{
        child.pid: child for child in root.children(recursive=True)
    }}
    for process in processes.values():
        process.cpu_percent(None)
    while not STOP.is_set():
        try:
            live = {}
            for process in processes.values():
                try:
                    if process.is_running():
                        live[process.pid] = process
                except psutil.Error:
                    pass
            for child in root.children(recursive=True):
                if child.pid not in processes:
                    processes[child.pid] = child
                    child.cpu_percent(None)
                    live[child.pid] = child
            cpu = sum(process.cpu_percent(None) for process in live.values())
            memory = sum(process.memory_info().rss for process in live.values())
            threads = sum(process.num_threads() for process in live.values())
            container = os.environ.get("MYSQL_CONTAINER_NAME", "").strip()
            if container:
                docker = (await asyncio.to_thread(
                    subprocess.run,
                    ["docker", "stats", "--no-stream", "--format",
                     "{{.CPUPerc}}|{{.MemUsage}}", container],
                    check=True, capture_output=True, text=True, timeout=10,
                )).stdout.strip()
            else:
                docker = "not-applicable: direct-mysql"
            samples.append({
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "backend_cpu_percent": cpu,
                "backend_rss_bytes": memory,
                "backend_threads": threads,
                "backend_process_count": len(live),
                "mysql_docker_stats": docker,
            })
        except (psutil.Error, subprocess.SubprocessError, OSError) as exc:
            samples.append({"monitor_error": type(exc).__name__})
        try:
            await asyncio.wait_for(STOP.wait(), timeout=15)
        except TimeoutError:
            pass


def summarize_resources(samples: list[dict]) -> dict:
    valid = [sample for sample in samples if "backend_cpu_percent" in sample]
    if not valid:
        return {"samples": 0, "monitor_available": False}
    cpu = [sample["backend_cpu_percent"] for sample in valid]
    rss = [sample["backend_rss_bytes"] for sample in valid]
    return {
        "samples": len(valid),
        "monitor_available": True,
        "process_count_max": max(sample["backend_process_count"] for sample in valid),
        "cpu_percent_avg": round(sum(cpu) / len(cpu), 2),
        "cpu_percent_max": round(max(cpu), 2),
        "rss_bytes_start": rss[0],
        "rss_bytes_end": rss[-1],
        "rss_bytes_max": max(rss),
        "rss_bytes_growth": rss[-1] - rss[0],
    }


async def run_phase(
    phase: str, seconds: int, pid: int, question_ids: list[int], concurrency: int,
) -> dict:
    counts: Counter[str] = Counter()
    latencies: list[float] = []
    endpoint_latencies: dict[str, list[float]] = {}
    endpoint_counts: dict[str, Counter[str]] = {}
    errors: list[str] = []
    writes: list[dict] = []
    resources: list[dict] = []
    clients: list[httpx.AsyncClient] = []
    tokens: list[str] = []
    stopped_by_threshold = False
    async with httpx.AsyncClient(timeout=20, trust_env=False, limits=httpx.Limits(
        max_connections=max(100, concurrency),
        max_keepalive_connections=max(100, concurrency),
    )) as login_client:
        for account in ACCOUNTS:
            response = await login_client.post(
                f"{BASE}/api/auth/login",
                json={"account": account, "password": PASSWORD},
            )
            if response.status_code != 200:
                raise RuntimeError(f"synthetic login failed ({response.status_code})")
            tokens.append(response.json()["data"]["access_token"])
    clients = [httpx.AsyncClient(
        base_url=BASE,
        headers={"Authorization": f"Bearer {tokens[i % len(tokens)]}"},
        timeout=20,
        trust_env=False,
        limits=httpx.Limits(max_connections=1, max_keepalive_connections=1),
    ) for i in range(concurrency)]
    deadline = time.monotonic() + seconds
    started_at = time.monotonic()

    async def worker(index: int, client: httpx.AsyncClient) -> None:
        nonlocal stopped_by_threshold
        cycle = 0
        while time.monotonic() < deadline and not STOP.is_set():
            question_id = question_ids[(index + cycle) % len(question_ids)]
            requests = [
                ("GET", "/api/courses?page=1&page_size=20", None),
                ("GET", "/api/questions?page=1&page_size=20", None),
                ("GET", "/api/search?q=acceptance&page=1&page_size=10", None),
                ("GET", f"/api/questions/{question_id}", None),
                ("GET", "/api/users/me", None),
            ]
            method, path, body = requests[cycle % len(requests)]
            if cycle > 0 and cycle % 250 == 0:
                marker = (
                    f"[ACCEPTANCE-SEED] LOAD-100-{phase}-{index}-{cycle}-"
                    f"{uuid.uuid4().hex[:8]}"
                )
                method, path, body = "POST", "/api/questions", {
                    "title": marker[:100],
                    "body": f"{marker} synthetic mixed-load write",
                    "course_id": 2,
                }
            started = time.perf_counter()
            endpoint_key = (
                f"{method} /api/questions/{{id}}"
                if method == "GET" and path.startswith("/api/questions/")
                else f"{method} {path.split('?', 1)[0]}"
            )
            try:
                response = await client.request(method, path, json=body)
                elapsed = (time.perf_counter() - started) * 1000
                latencies.append(elapsed)
                endpoint_latencies.setdefault(endpoint_key, []).append(elapsed)
                endpoint_counts.setdefault(endpoint_key, Counter())[
                    str(response.status_code)
                ] += 1
                counts[str(response.status_code)] += 1
                if not response.is_success:
                    errors.append(f"{method} {path}: {response.status_code}")
                elif method == "POST":
                    data = response.json().get("data", {})
                    writes.append({"id": data.get("id"), "title": body["title"]})
            except (httpx.HTTPError, ValueError) as exc:
                errors.append(type(exc).__name__)
                counts["network_error"] += 1
                endpoint_counts.setdefault(endpoint_key, Counter())[
                    "network_error"
                ] += 1
            cycle += 1
            if sum(counts.values()) >= 1000 and len(errors) / sum(counts.values()) > 0.05:
                stopped_by_threshold = True
                STOP.set()
                break
            await asyncio.sleep(0.25)

    monitor = asyncio.create_task(sample_resources(pid, resources))
    try:
        await asyncio.gather(*(worker(i, client) for i, client in enumerate(clients)))
    finally:
        elapsed_seconds = time.monotonic() - started_at
        STOP.set()
        await monitor
        await asyncio.gather(*(client.aclose() for client in clients))
        STOP.clear()
    total = sum(counts.values())
    successful = sum(int(count) for status, count in counts.items()
                     if status.isdigit() and 200 <= int(status) < 300)
    return {
        "phase": phase,
        "concurrency": concurrency,
        "planned_seconds": seconds,
        "actual_seconds": round(elapsed_seconds, 2),
        "requests": total,
        "successful": successful,
        "error_count": total - successful,
        "success_rate_percent": round(successful * 100 / total, 4) if total else 0,
        "statuses": dict(counts),
        "p50_ms": round(percentile(latencies, 50), 2),
        "p95_ms": round(percentile(latencies, 95), 2),
        "p99_ms": round(percentile(latencies, 99), 2),
        "max_ms": round(max(latencies, default=0), 2),
        "rps": round(total / seconds, 2) if seconds else 0,
        "write_count": len(writes),
        "write_ids": writes,
        "endpoint_metrics": {
            endpoint: {
                "count": len(values),
                "p50_ms": round(percentile(values, 50), 2),
                "p95_ms": round(percentile(values, 95), 2),
                "p99_ms": round(percentile(values, 99), 2),
                "statuses": dict(endpoint_counts.get(endpoint, {})),
            }
            for endpoint, values in endpoint_latencies.items()
        },
        "resource_samples": resources,
        "resource_summary": summarize_resources(resources),
        "stop_threshold_triggered": stopped_by_threshold,
    }


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--phase", choices=["steady", "burst"], required=True)
    parser.add_argument("--round", type=int, default=0)
    parser.add_argument("--seconds", type=int, required=True)
    parser.add_argument("--concurrency", type=int, default=100)
    args = parser.parse_args()
    if args.concurrency < 1:
        parser.error("--concurrency 必须大于 0")
    pid, database = check_isolation()
    raw_url = os.environ["TEST_DATABASE_URL"]
    engine = create_engine(raw_url)
    with engine.connect() as connection:
        question_ids = [
            int(row[0])
            for row in connection.execute(text(
                "SELECT id FROM questions "
                "WHERE title LIKE '[ACCEPTANCE-SEED] Q-%' "
                "ORDER BY id LIMIT 20"
            ))
        ]
    engine.dispose()
    if not question_ids:
        raise RuntimeError("acceptance seed questions not found")
    result = await run_phase(
        args.phase if not args.round else f"{args.phase}-{args.round}",
        args.seconds,
        pid,
        question_ids,
        args.concurrency,
    )
    result["head"] = (await asyncio.to_thread(
        subprocess.run,
        ["git", "rev-parse", "HEAD"], check=True, capture_output=True, text=True,
    )).stdout.strip()
    result["database"] = database
    result["backend_pid"] = pid
    result["http_client"] = {"trust_env": False}
    result["endpoint_mix"] = [
        "GET /api/courses", "GET /api/questions", "GET /api/search",
        "GET /api/questions/{id}", "GET /api/users/me",
        "POST /api/questions (one in every 250 requests per VU)",
    ]
    out_path = ROOT / os.getenv(
        "ACCEPTANCE_OUTPUT",
        f"evidence-load-{args.concurrency}-mixed-{args.phase}"
        f"{'-' + str(args.round) if args.round else ''}-20261202.json",
    )
    out_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in result.items()
        if key not in ("write_ids", "resource_samples", "endpoint_metrics")},
        ensure_ascii=False,
    ))
    if result["stop_threshold_triggered"]:
        raise SystemExit("已触发 >5% 错误率停止门槛")


if __name__ == "__main__":
    asyncio.run(main())
