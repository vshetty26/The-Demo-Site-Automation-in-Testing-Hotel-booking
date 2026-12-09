"""Read the small, bundled Case 44 reports for the QA dashboard."""
from collections import defaultdict
import csv
import math
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
SCENARIOS = {
    "S01": "Room catalogue, rates and guest limits",
    "S02": "Availability for valid future dates",
    "S03": "Reject departure on the arrival date",
    "S04": "Enforce room capacity",
    "S05": "Reject invalid email",
    "S06": "Booking reference and total",
}

REPORTS = {
    "selenium.html": ("evidence/selenium/extent.html", "text/html; charset=utf-8"),
    "selenium.xml": ("evidence/selenium/test-results.xml", "application/xml"),
    "jmeter.jtl": ("evidence/jmeter-results.jtl", "text/csv; charset=utf-8"),
    "traceability.csv": ("docs/traceability.csv", "text/csv; charset=utf-8"),
    "defect.md": ("docs/defect-report.md", "text/plain; charset=utf-8"),
    "overlap.png": ("evidence/playwright-overlap-rejected.png", "image/png"),
    "cypress.cy.js": ("cypress/e2e/overlap.cy.js", "text/plain; charset=utf-8"),
}

def load_evidence():
    suite = ET.parse(ROOT / REPORTS["selenium.xml"][0]).getroot()
    scenarios = []
    for case in suite.findall(".//testcase"):
        ident = case.get("name", "").split("_", maxsplit=1)[0]
        if ident not in SCENARIOS:
            continue
        if case.find("failure") is not None or case.find("error") is not None:
            status = "Failed"
        elif case.find("skipped") is not None:
            status = "Skipped"
        else:
            status = "Passed"
        scenarios.append({"id": ident, "scenario": SCENARIOS[ident], "tool": "Selenium", "status": status,
                          "seconds": float(case.get("time", 0))})
    latencies = defaultdict(list)
    with (ROOT / REPORTS["jmeter.jtl"][0]).open(newline="", encoding="utf-8") as report:
        for sample in csv.DictReader(report):
            latencies[sample["label"]].append((int(sample["elapsed"]), sample["success"] == "true"))
    load = []
    for label, samples in sorted(latencies.items()):
        ident, scenario = label.split(" ", maxsplit=1)
        elapsed = sorted(ms for ms, _ in samples)
        errors = sum(not success for _, success in samples)
        load.append({
            "id": ident, "scenario": scenario, "tool": "JMeter", "status": "Passed" if not errors else "Failed",
            "samples": len(samples), "errors": errors, "p95": elapsed[math.ceil(len(elapsed) * .95) - 1],
        })
    return {
        "scenarios": sorted(scenarios, key=lambda scenario: scenario["id"]),
        "load": load, "selenium_timestamp": suite.get("timestamp", ""),
    }
