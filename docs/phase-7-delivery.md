# UMate Phase 7 final delivery

## A. Executive summary

The UMate application passed its final Java, HTTP, build, and browser gates. Through the integrated interface, four independently signed-in students completed a live OpenRouter-assisted Technical request, accepted invitations, submitted three relevant answers, generated a summary, and resolved the request. Java restored that state after restart. The source ZIP, editable report, and recording storyboard are prepared for the group to finalize.

## B. Final application status

UMate continues to use the supplied design and the Retriever Java backend. The Phase 7 changes are documentation, diagrams, evidence, starter TXT snapshots, and submission packaging. The project’s normal interface is [UMate](http://localhost:5173/umate.html#/home). The legacy frontend still supports existing Phase 2–5 regressions. [Phase 6 integration report](phase-6-integration-report.md)

## C. FOP compliance audit

The source audit traces Java authority over authentication, validation, profiles, matching, invitation state, consent, summaries, and writes. It names each storage array and counter, the three HelpRequest overrides, the runtime call through the parent reference, and the custom exception-to-HTTP mapping. It also distinguishes the linear Fisher–Yates swap loop from history and workload scans. File formats are UTF-8 student TSV and request JSON Lines in versioned TXT snapshots with atomic replacement. [FOP source audit](fop-audit.md)

## D. Security and privacy audit

Java calls the provider over HTTPS. The frontend uses a local REST proxy and a tab-scoped Bearer session. Credential verification uses salted PBKDF2-HMAC-SHA256. The prepared archive and production bundles were checked against the saved key without printing it, and the archive allowlist excluded environment files, user data, runtime tokens, build caches, and Git metadata. The repository currently has no commits or tracked files, so historical scanning had no committed versions to inspect. The figures use fictional records, and the TXT excerpt omits credential columns. [Privacy and submission boundary](fop-audit.md#privacy-and-submission-boundary)

## E. Java test results

| Command | Result |
| --- | --- |
| `bash backend/dev.sh test` | PASS. 53 groups across Phases 1–5. |
| `npm --prefix frontend run build` | PASS. TypeScript checked, legacy Retriever and integrated UMate entries bundled. |

## F. HTTP and browser results

| Command | Result |
| --- | --- |
| `bash backend/dev.sh test-api` | PASS. Accounts, duplicate and invalid data, authorization, logout, failed writes. |
| `bash backend/dev.sh test-ai-api` | PASS. Local HTTPS fixture for profiles, classification, and summaries. |
| `bash backend/dev.sh test-matching-api` | PASS. Owned drafts, idempotency, privacy, manual fallback, and collaboration settings. |
| `bash backend/dev.sh test-lifecycle-api` | PASS. Inbox, replies, summaries, expiration, closure, privacy. |
| `python3 frontend/tests/phase2_browser.py` | PASS. Registration, invalid login, four tabs, refresh, expiry, and persistence. |
| `python3 frontend/tests/phase3_browser.py` | PASS. Profile analysis and confirmation, manual fallback, and provider failure recovery. |
| `python3 frontend/tests/phase4_browser.py` | PASS. Classification, all categories, zero and partial outcomes, unauthorized access, restart. |
| `python3 frontend/tests/phase5_browser.py` | PASS. Four tabs, three replies, partial and outdated summaries, replacements, consent, expiry, recovery. |
| `python3 frontend/tests/phase6_browser.py` | PASS. Integrated UMate onboarding, available/unavailable account state, invite handling, both Companion flows, replacement, logout, fallback, and recovery. |

| Requested edge cases | Executed coverage |
| --- | --- |
| Duplicate matric, invalid credentials, missing and expired sessions | Phase 2 Java, HTTP, and browser. |
| Invalid capability profile, invalid AI output, AI unavailable | Phase 3 Java and HTTPS fixture, Phase 5 summary tests, Phase 6 manual fallback. |
| Self-match, unavailable helpers, no match and partial match | Phase 4 Java and browser. |
| Decline, withdrawal, replacement, duplicate submission, unauthorized request | Phases 4–6 Java, HTTP, and browser. |
| Partial and outdated summaries, both mutual consent flows | Phases 5–6 fixture-backed browser and Java. |
| File failure and persistence | Phases 1–5 Java and Phase 2 HTTP failure, Phase 6 browser restart. |

The browser checks used isolated loopback ports and synthetic files. Desktop and mobile captures cover Home, Login, For you, and Me. Final visual review also checked the registration page, profile and request review, matching, response editor, summary, and connections. API error and empty states were exercised without touching the active user dataset.

## G. Live OpenRouter verification

| Operation through integrated UMate | Result |
| --- | --- |
| Profile analysis | PASS. A fictional student generated and confirmed a three-score profile. |
| Request classification | PASS. The CSV debugging question returned a Technical draft that the requester reviewed and confirmed. |
| Collective Wisdom | PASS. Live summary used the three committed debugging responses, retained R1–R3, and survived restart. |

The live evidence used Java’s configured OpenRouter alias and fictional data. The standard automated regression suites used a local HTTPS fixture. The no-key manual path was verified separately. The isolated recording instance on Java port 18083 passed its public AI status check and was left running with a fresh synthetic seed. The previously running Java process on port 8080 reports AI unconfigured. Follow section N to reproduce the setup on another machine. [Local recording instance](http://localhost:15176/umate.html#/home)

## H. Four-account demonstration

Use a fresh 12-student seed. DEMO-101 asks the Java question and reviews the interpretation. With Java as the sole essential skill, DEMO-102 and DEMO-112 meet the primary threshold and DEMO-105 meets fallback. DEMO-106 is unavailable. Each invited helper accepts and submits one original answer. DEMO-101 generates Collective Wisdom, resolves the request, then restarts Java and signs in again. For a separate tie and replacement exercise, use `Code review` in a fresh roster. Four students qualify for three slots. [Exact storyboard, inputs, accounts, and answers](demo-storyboard.md)

## I. Technical documentation and UML

The [architecture and API contract](architecture.md), [source audit](fop-audit.md), and [six Mermaid diagrams](fop-diagrams.md) are in the source archive. The diagrams cover the system, Java classes and inheritance, selection, invitation lifecycle, summary workflow, and TXT recovery. PNG versions accompany the report evidence.

## J. Screenshot locations

[Phase 7 evidence index](fop-project-report.md#4-screenshots-of-output) links to 16 main figures and their captions. Additional mobile images and rendered diagrams are under `docs/phase-7-evidence/`. Phase 6 originals and after-integration comparisons remain in `docs/phase-6-visual-baseline/` and `docs/phase-6-visual-after/`.

## K. FOP report evidence

The university report template supplied the cover fields, section order, required evidence, and APA reference convention. The editable report follows its sections 1–9 and includes the UML figure, business rules, actual output, checklist, and contribution placeholders. The Markdown source is included in the ZIP. The Word version is delivered separately with the same provisional naming stem. [Editable report source](fop-project-report.md)

## L. Video storyboard

The 6:45 plan allocates more than two minutes to Java OOP, arrays, matching, exceptions, and persistence. It includes the exact practice inputs, expected states, live AI steps, restart, and member contribution prompts. Record and time the final video using the official track and real member assignments. [Recording plan](demo-storyboard.md)

## M. Source ZIP

The provisional archive is `GXX_TX_UMate.zip`. It contains Java, both frontend entries, package manifests, the lockfile, tests, source assets, relevant technical evidence, and credential-free TXT starter files. It excludes generated builds, dependency folders, the private environment file, and active datasets. A clean extraction was used to install the locked dependencies, compile and seed Java, start both services, and sign into UMate with the documented demo account. Replace the X placeholders when the official group and track are known.

## N. Exact startup commands

Use a clean extraction and two terminals at the project root. For a fresh demo, keep the exported paths in the Java terminal so a restart uses the same files.

```bash
umate_demo_dir="$(mktemp -d "${TMPDIR:-/tmp}/umate-demo.XXXXXX")"
cp demo-data/students.txt demo-data/requests.txt "$umate_demo_dir/"
export RETRIEVER_STUDENT_FILE="$umate_demo_dir/students.txt"
export RETRIEVER_REQUEST_FILE="$umate_demo_dir/requests.txt"
bash backend/dev.sh seed-demo
bash backend/dev.sh start
```

For live AI, run the seed, load the key in the recording Java terminal, then start Java. With a saved local credential file, use the steps below. A fresh ZIP uses the README’s hidden prompt until you create your own credential file. Restart only the recording JVM when switching from the no-key configuration to live AI.

```bash
unset RETRIEVER_AI_API_KEY RETRIEVER_AI_BASE_URL RETRIEVER_AI_MODEL
set -a
source backend/.env
set +a
bash backend/dev.sh start
```

From the second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open [UMate](http://localhost:5173/umate.html#/home). Check Java’s public configuration flag with `curl -fsS http://127.0.0.1:8080/api/ai/status`. For a parallel recording instance, export the same `RETRIEVER_HTTP_PORT` in both terminals, set `RETRIEVER_DEV_PORT` in the frontend terminal, and use separate TXT paths. [README](../README.md)

## O. Limitations

The local app uses browser-accessible tab tokens, fictional sign-in, self-reported skill signals, and single-writer TXT snapshots. Short AI requests depend on the provider being reachable. The project includes manual entry when AI is unavailable. Production hosting, email verification, messaging, and an admin dashboard are outside this scope.

## P. Final acceptance checklist

| # | Criterion | Result |
| --- | --- | --- |
| 1 | All previous Java tests | PASS |
| 2 | All HTTP test suites | PASS |
| 3 | Integrated UMate frontend build | PASS |
| 4 | Browser regressions | PASS |
| 5 | Java-only authority audited | PASS |
| 6 | Plain arrays and counters verified | PASS |
| 7 | Inheritance and runtime polymorphism | PASS |
| 8 | Fisher–Yates verified | PASS |
| 9 | Fairness and fallback verified | PASS |
| 10 | Custom exceptions demonstrated | PASS |
| 11 | TXT persistence verified | PASS |
| 12 | Four independent UMate accounts | PASS |
| 13 | Live AI capability analysis | PASS |
| 14 | Live AI request classification | PASS |
| 15 | Live AI summarization | PASS |
| 16 | Restart recovery | PASS |
| 17 | Secret-free submission artifacts | PASS |
| 18 | Reproducible demo setup | PASS |
| 19 | Six source-based diagrams | PASS |
| 20 | Technical report evidence | PASS |
| 21 | Genuine application screenshots | PASS |
| 22 | Video plan within 5–7 minutes | PASS, planned 6:45. |
| 23 | Final README | PASS |
| 24 | Source ZIP prepared | PASS |
| 25 | Fresh extracted source ZIP tested | PASS |
| 26 | Missing official submission details identified | PASS |
| 27 | Feature freeze maintained | PASS |

## Q. Outstanding information

- Official group number or name and approved track number and name.
- Actual member names, matric numbers, and verified contributions.
- Lecturer name and official submission date.
- The recorded group video and its approved URL or upload location.

## R. Final submission readiness

Technical delivery is verified. Official submission still requires the group to fill the cover and contribution fields, rename the files with the group and track numbers, and record and attach the group video.
