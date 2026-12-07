# UMate

UMate is a campus peer-support and student-matching app for the Faculty of Computer Science and Information Technology at Universiti Malaya. It covers technical help, academic guidance, and campus companionship. The project supports UN SDG 4 (Quality Education) and SDG 10 (Reduced Inequalities).

The UMate interface uses the Retriever Java backend for validation, matching, authorization, AI, and persistence. The original Retriever interface remains available to run the Phase 2–5 demonstrations. [Phase 6 integration report](docs/phase-6-integration-report.md)

For submission evidence, see the [Phase 7 delivery report](docs/phase-7-delivery.md), [Java source audit](docs/fop-audit.md), and [recording storyboard](docs/demo-storyboard.md).

## Prerequisites

- JDK 17 or 21 with `java`, `javac`, and `keytool` on `PATH`. The build targets Java 17.
- Node.js 22.12 or newer with npm.
- Bash on macOS, Linux, or WSL. Python 3 and Playwright are needed only for browser tests.

## Start the application

From the repository root, use separate terminals.

**Java**

```sh
bash backend/dev.sh start
```

**React**

```sh
cd frontend
npm ci
npm run dev
```

Open [UMate](http://localhost:5173/umate.html#/home) or the [original Retriever frontend](http://localhost:5173/). Vite proxies API requests to [Java](http://localhost:8080). Both servers bind to loopback. After npm dependencies are installed, local matching, invitations, responses, and resolution can run offline. UMate uses the original Google Fonts links with local font fallbacks.

To run alongside an existing instance, use `RETRIEVER_HTTP_PORT=18080` in both terminals, `RETRIEVER_DEV_PORT=15173` in the Vite terminal, and a separate student and request dataset. Open [UMate on the alternate port](http://localhost:15173/umate.html#/home). To avoid recompiling a live instance's build directory, run the second instance from a separate working copy.

## Record the four-account lifecycle demo

From the repository root, copy the demo TXT files to a fresh directory. They contain 12 fictional accounts and one resolved Academic example, **[Demo] Plan a peer tutoring session**, under **Your requests** for `DEMO-101`. Keep this Java terminal for the restart scene.

```sh
umate_demo_dir="$(mktemp -d "${TMPDIR:-/tmp}/umate-demo.XXXXXX")"
cp demo-data/students.txt demo-data/requests.txt "$umate_demo_dir/"
export RETRIEVER_STUDENT_FILE="$umate_demo_dir/students.txt"
export RETRIEVER_REQUEST_FILE="$umate_demo_dir/requests.txt"
printf 'Demo TXT folder %s\n' "$umate_demo_dir"
bash backend/dev.sh start
```

For the live recording, set the TXT paths first, load the key in the same Java terminal as described below, and then start Java. Confirm that `curl -fsS http://127.0.0.1:8080/api/ai/status` reports `"configured":true`. Substitute the alternate Java port if needed. For recovery, stop that recording JVM with Ctrl+C and rerun `bash backend/dev.sh start` in the same terminal. The saved TXT paths stay exported.

To rehearse independently or demonstrate tie-breaking with a separate history, copy the demo files into a new directory. The Java seeder can also generate the 12 accounts in an empty student file and skips occupied matric numbers.

| Tab | Account | Matric number |
| --- | --- | --- |
| Requester | Demo Requester | `DEMO-101` |
| Helper | Demo Helper A | `DEMO-102` |
| Helper | Demo Aira Lin | `DEMO-105` |
| Helper | Demo Iman Lee | `DEMO-112` |

The synthetic password for all four is `RetrieverDemo!25`.

1. Open four independent fresh tabs in the same browser and sign in. If a duplicated tab inherited a session, choose **Switch account in this tab** before signing in as another student.
2. In the requester tab on **Home**, choose **Tech** for manual entry, enter the CSV debugging question from the storyboard, and select **Find people**. Review the request, set the title to **Debug a Java CSV report crash**, and set **Java** as the sole essential skill. Select **Confirm and find matches**. The three helper accounts above qualify, with one fallback. [Question and recording steps](docs/demo-storyboard.md#fictional-accounts-and-script-text)
3. Open **For you** in each helper tab. The badges come from persisted invitations. Mark an invitation as read to show the unread count changing, then **Accept** in each helper tab.
4. Submit one of the following answers from each helper tab. Enter each response manually so that the resulting summary has three actual sources.
5. On **Home** under **Your requests**, open the CSV debugging request, inspect the three original responses, then select **Generate AI summary**. With AI unavailable, the requester can still read the answers and resolve the request.
6. Select **Mark as resolved**. Restart Java with the same data files, sign in again, and reopen the request, summary, inbox, and My contributions.

### Sample fictional answers

- Read the stack trace and put a breakpoint at the first line in printReport that dereferences an object. Inspect which reference is null.
- Check whether the CSV parser returns null for a blank field or a missing row. Add a test with one incomplete row and validate it before building the report.
- Once you identify a required value, reject invalid rows with a clear validation message. If a field is genuinely optional, handle it explicitly and add a regression test.

| Additional demo | Fresh synthetic inputs |
| --- | --- |
| Replacement and fairness | Technical with essential skill **Code review**. Four available students qualify across both tiers. Have one invited helper decline, then choose **Need more help**. The remaining eligible student can receive a real replacement invitation. |
| Academic | Topic **FYP preparation**, essential skill **FYP guidance**. `DEMO-103` is an eligible helper. |
| Hackathon Team | Event **Campus Hack Day**, `2030-05-20`, required role **Developer**, in person. On `DEMO-104`, choose **Interested**. The requester can confirm in Request activity and close recruitment. |
| Ride Sharing | `2030-05-20`, `09:00`–`09:30`, **UM Main Gate** to **Universiti LRT**. Have `DEMO-104` choose **Interested**, then confirm from the requester tab. Both participants can see the public route and agreed window in **Connections**. |

## Configure OpenRouter and verify live AI

Use a model that supports strict JSON Schema output. If you already saved `OPENROUTER_API_KEY` in the ignored `backend/.env` file, start Java from the repository root with that file loaded.

```bash
unset RETRIEVER_AI_API_KEY RETRIEVER_AI_BASE_URL RETRIEVER_AI_MODEL
set -a
source backend/.env
set +a
bash backend/dev.sh start
```

Alternatively, enter the key at the hidden Bash prompt. Start Vite in a separate terminal. [OpenRouter structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)

```bash
unset RETRIEVER_AI_API_KEY
export RETRIEVER_AI_BASE_URL=https://openrouter.ai/api/v1
export RETRIEVER_AI_MODEL=openai/gpt-4o-mini
read -r -s -p "OpenRouter API key " OPENROUTER_API_KEY
printf '\n'
export OPENROUTER_API_KEY
bash backend/dev.sh start
```

With the OpenRouter alias, Java defaults to that base URL and model, and asks the router to require structured-output support. The alias is accepted only for the canonical OpenRouter URL. For another compatible provider, use `RETRIEVER_AI_API_KEY`, `RETRIEVER_AI_BASE_URL`, and `RETRIEVER_AI_MODEL` instead.

Verify the three live operations with fictional input:

1. **Capability profile.** Describe fictional coursework and projects, generate the proposal, and confirm the profile.
2. **Request classification.** Paste a fictional Java inheritance question, check the category and skills, and submit.
3. **Collective wisdom.** Submit distinct answers from eligible helper tabs, generate the summary, and check its anonymous references against the originals. Reopen it after restarting Java.

Keep the key in the Java environment. Submitted text and redacted response content may be processed by the chosen provider. Avoid sensitive details. The local HTTPS fixture verifies the transport and validation behavior independently of a live provider credential.

## Test and build

```sh
bash backend/dev.sh test
bash backend/dev.sh test-api
bash backend/dev.sh test-ai-api
bash backend/dev.sh test-matching-api
bash backend/dev.sh test-lifecycle-api
npm --prefix frontend run build
```

The Java suites use temporary data. `test-ai-api` uses a local HTTPS fixture for capability extraction, request classification, and summary transport. It also checks OpenRouter request configuration with a synthetic key. `test-lifecycle-api` checks authorization, unread counts, response isolation, summaries, and expiry at the HTTP boundary.

For Chrome integration, install Playwright and Chromium once. Use free loopback ports for the suites. Each suite seeds temporary snapshots and manages its own services.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 frontend/tests/phase2_browser.py
python3 frontend/tests/phase3_browser.py
python3 frontend/tests/phase4_browser.py
python3 frontend/tests/phase5_browser.py
python3 frontend/tests/phase6_browser.py
```

Set `RETRIEVER_CHROME_PATH` to use an installed Chrome executable. The port variables above let tests coexist with existing services. The Phase 5 browser suite exercises four tabs, real persisted invitations and responses, deterministic HTTPS summaries, replacements, Companion consent, and restart.

Phase 6 exercises the UMate entry with the same Java APIs and test-only HTTPS provider. Use `--screenshots docs/phase-6-visual-after` to capture the desktop and mobile views. To run the three live AI operations, launch the suite with `--live-openrouter` and `OPENROUTER_API_KEY` set for the test launcher. The suite passes the key to Java and starts Vite with the fixture-safe environment.

## Configuration and limits

| Environment variable | Default |
| --- | --- |
| `RETRIEVER_STUDENT_FILE` | `backend/data/students.txt` for startup and `backend/data/demo/students.txt` for seeding. |
| `RETRIEVER_REQUEST_FILE` | `requests.txt` next to the selected student file. |
| `RETRIEVER_HTTP_PORT`, `RETRIEVER_DEV_PORT` | Java `8080`, Vite `5173`. |
| `RETRIEVER_MATRIC_PATTERN` | `[A-Z0-9][A-Z0-9-]{3,23}`, applied after uppercasing and trimming. |
| `RETRIEVER_SESSION_SECONDS` | `28800` (eight hours). |
| `RETRIEVER_INVITATION_SECONDS` | `86400` (24 hours) for pending invitations, configurable from 1 to 604800. |
| `RETRIEVER_MAX_ACTIVE_INVITATIONS` | 3 pending or accepted invitations per helper, configurable from 1 to 30. |
| `RETRIEVER_MAX_INVITATION_ATTEMPTS` | 9 per request, configurable from 3 to 30. |

Technical and Academic requests have three response slots. A response must contain at least 20 letters or digits and at most 8,000 characters. Hackathon requests allow up to three confirmed collaborators. One ride connection is sufficient and closes the other outstanding invitations. The inbox polls every five seconds while the signed-in tab is visible, refreshes on focus, and has a manual refresh.

Existing Phase 4 records keep their match results. Their owner can select **Activate invitations** to invite the original selected candidates who still qualify. The request snapshot upgrades on the first lifecycle write. Student v4 data stays in its existing file. Both snapshots require a local filesystem that supports atomic replacement. Sessions and unfinished AI requests clear on restart.

This is a local loopback hackathon prototype. It uses matric-number sign-in, self-reported skill profiles, and one writer per TXT snapshot. The public design demo is separate from the local Java application. Capabilities such as email verification, real-time chat, and a public admin dashboard are outside the delivered scope.

See the [architecture](docs/architecture.md) for the state machines, API, lock ordering, file formats, and matching rules.
