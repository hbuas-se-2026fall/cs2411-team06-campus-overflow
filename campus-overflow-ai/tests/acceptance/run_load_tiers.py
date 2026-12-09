"""Sequential mixed-load tiers with one structured evidence file per tier."""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOAD_SCRIPT = ROOT / "run_load_100_mixed.py"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--tiers", default="1,5,10,25,50,75")
    parser.add_argument("--seconds", type=int, default=600)
    parser.add_argument("--date", default="20261209")
    args = parser.parse_args()
    tiers = [int(item) for item in args.tiers.split(",") if item.strip()]
    if not tiers or min(tiers) < 1 or args.seconds < 1:
        parser.error("tiers 与 seconds 必须为正整数")

    results = []
    for concurrency in tiers:
        output = ROOT / (
            f"evidence-load-tier-{concurrency}vu-{args.date}.json"
        )
        env = {
            **os.environ,
            "ACCEPTANCE_OUTPUT": str(output),
        }
        subprocess.run(
            [
                sys.executable,
                str(LOAD_SCRIPT),
                "--phase", "steady",
                "--seconds", str(args.seconds),
                "--concurrency", str(concurrency),
            ],
            cwd=ROOT,
            env=env,
            check=True,
        )
        result = json.loads(output.read_text(encoding="utf-8"))
        results.append({
            "head": result["head"],
            "concurrency": concurrency,
            "requests": result["requests"],
            "success_rate_percent": result["success_rate_percent"],
            "p95_ms": result["p95_ms"],
            "p99_ms": result["p99_ms"],
            "rps": result["rps"],
            "resource_summary": result["resource_summary"],
            "evidence": output.name,
        })

    summary_path = ROOT / f"evidence-load-tiers-summary-{args.date}.json"
    summary_path.write_text(
        json.dumps({
            "head": results[0]["head"] if results else None,
            "duration_seconds_per_tier": args.seconds,
            "tiers": results,
        }, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(json.dumps({"tiers": tiers, "summary": summary_path.name},
                     ensure_ascii=False))


if __name__ == "__main__":
    main()
