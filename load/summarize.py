"""Summarize JMeter CSV evidence and fail CI on missing or failed samples."""
import argparse
from collections import defaultdict
import csv
import math
from pathlib import Path

EXPECTED = {"JM-01 Room browsing": 60, "JM-02 Date availability": 80, "JM-03 Booking validation": 50}

def summarize(source):
    groups = defaultdict(list)
    with open(source, newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            groups[row["label"]].append((int(row["elapsed"]), row["success"].lower() == "true"))
    failed = False
    lines = ["# JMeter local run", "", "| Scenario | Samples | Errors | Mean ms | p95 ms | Max ms |",
             "| --- | ---: | ---: | ---: | ---: | ---: |"]
    for label, expected_count in EXPECTED.items():
        values = groups[label]
        timings = sorted(elapsed for elapsed, _ in values)
        count = len(timings)
        errors = sum(not success for _, success in values)
        if count:
            p95 = timings[math.ceil(count * .95) - 1]
            lines.append(f"| {label} | {count} | {errors} | {sum(timings)/count:.1f} | {p95} | {timings[-1]} |")
        else:
            lines.append(f"| {label} | 0 | — | — | — | — |")
        failed |= errors > 0 or count != expected_count
    lines.extend(["", "Target: loopback fixture. Gate: exact sample counts, expected payload and HTTP status, and each sample at or below 2000 ms."])
    return "\n".join(lines) + "\n", failed

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("jtl")
    parser.add_argument("--output")
    args = parser.parse_args()
    report, failed = summarize(args.jtl)
    print(report, end="")
    if args.output:
        Path(args.output).write_text(report, encoding="utf-8")
    raise SystemExit(int(failed))
