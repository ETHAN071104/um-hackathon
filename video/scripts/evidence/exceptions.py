"""Collect safe runtime evidence from the existing HTTP regression suites."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(sys.argv[1]).resolve()
SUITES = {
    "accounts": "PhaseTwoHttpTests",
    "provider": "service.ai.PhaseThreeProviderTests",
    "matching": "PhaseFourHttpTests",
    "lifecycle": "PhaseFiveHttpTests",
}
CASES = [
    ("InvalidInputException", "accounts", 400, "body limits, safe validation errors"),
    ("AuthenticationException", "accounts", 401, "credential rejection"),
    ("DuplicateRecordException", "accounts", 409, "registration, and credential rejection"),
    ("RecordNotFoundException", "matching", 404, "ownership, privacy"),
    ("RepositoryFullException", "accounts", 503, "registration, and credential rejection"),
    ("DataPersistenceException", "accounts", 500, "HTTP write failure returns 500"),
    ("LifecycleException", "lifecycle", 410, "expired HTTP action"),
    ("ProfileProposalException", "provider", 404, "HTTP profile ownership"),
    ("AiException", "provider", 502, "HTTP profile ownership"),
    ("RequestBodyException", "accounts", 413, "body limits, safe validation errors"),
    ("ResponseTooLargeException", "provider", None, "structured wire contract"),
]

with tempfile.TemporaryDirectory(prefix="umate-exceptions-") as temp:
    folder = Path(temp)
    shutil.copytree(ROOT / "backend/src", folder / "src")
    shutil.copytree(ROOT / "backend/tests", folder / "tests")
    shutil.copy2(ROOT / "backend/dev.sh", folder)
    env = {key: value for key, value in os.environ.items() if not key.startswith("RETRIEVER_") and key != "OPENROUTER_API_KEY"}
    subprocess.run(["bash", "dev.sh", "test-compile"], cwd=folder, env=env, check=True)
    subprocess.run(["javac", "-d", str(folder / "build/tests"), str(Path(__file__).with_name("TraceExceptions.java"))],
                   cwd=folder, env=env, check=True)
    store = folder / "fixture.p12"
    subprocess.run(["keytool", "-genkeypair", "-alias", "retriever-fixture", "-keyalg", "RSA", "-keysize", "2048",
                    "-validity", "1", "-dname", "CN=localhost", "-ext", "SAN=dns:localhost,ip:127.0.0.1",
                    "-storetype", "PKCS12", "-keystore", str(store), "-storepass", "local-fixture",
                    "-keypass", "local-fixture"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    evidence = {}
    for label, cls in SUITES.items():
        result = subprocess.run(["java", "--add-modules", "jdk.httpserver,jdk.jfr", "-cp", "build/classes:build/tests",
                                 "TraceExceptions", str(folder / f"{label}.jfr"), cls,
                                 *([str(store)] if label == "provider" else [])],
                                cwd=folder, env=env, capture_output=True, text=True, check=True)
        transcript = result.stdout.splitlines()
        passed = [row for row in transcript if row.startswith("PASS ")]
        traces = [row.split("\t")[1:] for row in transcript if row.startswith("JFR\t")]
        assert passed, label
        evidence[label] = {"testClass": cls, "passes": passed, "traces": traces}

    cases = {}
    for name, suite, status, marker in CASES:
        match = [site for kind, site in evidence[suite]["traces"] if kind.rsplit(".", 1)[-1].split("$")[-1] == name]
        assert match, (name, suite)
        case = next(line for line in evidence[suite]["passes"] if marker in line)
        cases[name] = {"testClass": SUITES[suite], "observedSites": match, "assertedStatus": status, "output": case}
    OUT.write_text(json.dumps({"cases": cases, "suites": evidence}, indent=2) + "\n")
    print(f"Four existing HTTP suites passed; recorded Java exception events for {len(cases)} classes.")
