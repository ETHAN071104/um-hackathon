"""Capture synthetic UMate UI and persistence evidence on private loopback services."""
import base64
import json
import shlex
import os
import shutil
import socket
import subprocess
import sys
import tempfile
from contextlib import contextmanager, nullcontext
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / "frontend/tests"))
import phase6_browser as umate
import phase3_browser as ai

FFMPEG = os.environ.get("FFMPEG_BIN") or subprocess.check_output(
    ["node", "-p", "require('@ffmpeg-installer/ffmpeg').path"], cwd=ROOT / "video", text=True
).strip()
OUT = Path(sys.argv[1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
LIVE = "--live" in sys.argv[2:]
CHROME = os.environ.get("REMOTION_BROWSER", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")


def free_port():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


@contextmanager
def capture(page, name, trim_to=None):
    session = page.context.new_cdp_session(page)
    frames = []

    def receive(event):
        frames.append((event["metadata"]["timestamp"], base64.b64decode(event["data"])))
        session.send("Page.screencastFrameAck", {"sessionId": event["sessionId"]})

    session.on("Page.screencastFrame", receive)
    session.send("Page.startScreencast", {"format": "jpeg", "quality": 94, "maxWidth": 1280, "maxHeight": 820})
    try:
        page.wait_for_timeout(260)
        yield
        page.wait_for_timeout(700)
    finally:
        session.send("Page.stopScreencast")
        session.detach()
    assert len(frames) >= 2, f"Missing browser frames for {name}"
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        concat = []
        for index, (_, data) in enumerate(frames):
            frame = folder / f"{index}.jpg"
            frame.write_bytes(data)
            span = frames[index + 1][0] - frames[index][0] if index + 1 < len(frames) else 0.8
            concat.extend([f"file '{frame}'", f"duration {max(1/30, min(span, 0.55)):.5f}"])
        concat.append(f"file '{frame}'")
        (folder / "frames.txt").write_text("\n".join(concat))
        command = [FFMPEG, "-v", "error", "-n", "-f", "concat", "-safe", "0", "-i", str(folder / "frames.txt")]
        if trim_to:
            command += ["-t", str(trim_to)]
        subprocess.run(command + ["-vf", "fps=30,crop=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", "19",
                                  "-movflags", "+faststart", str(OUT / f"{name}.mp4")], check=True)


def open_terminal(page):
    page.set_content("""<meta charset="utf-8"><style>
      body{margin:0;padding:24px 35px;background:#fffdf9;color:#2b2622;font:600 30px/1.32 monospace}
      h1{font:800 22px system-ui;letter-spacing:2px;margin:0 0 22px;color:#146b52}
      pre{white-space:pre-wrap;margin:0;overflow-wrap:anywhere}
      </style><h1>ISOLATED JAVA DEMONSTRATION</h1><pre id="screen"></pre>""")


def terminal_text(page, text):
    page.locator("#screen").evaluate("(screen, text) => {screen.textContent = text}", text)
    page.wait_for_timeout(300)


def file_commands(folder):
    commands = [["ls", "-1", "students.txt", "requests.txt"],
                ["head", "-n", "1", "students.txt", "requests.txt"],
                ["wc", "-c", "students.txt", "requests.txt"]]
    output = []
    for args in commands:
        text = subprocess.check_output(args, cwd=folder, text=True)
        output.append("$ " + shlex.join(args) + "\n" + text.rstrip())
    return "\n\n".join(output)


def register(page, name, matric):
    page.goto(umate.UMATE)
    page.get_by_role("link", name="Create an account", exact=True).click()
    for label, value in (("Full name", name), ("Matric number", matric), ("Programme", "Computer Science"),
                         ("Year of study", "2"), ("Password", umate.ENTRY_PASSWORD),
                         ("Confirm password", umate.ENTRY_PASSWORD)):
        page.get_by_label(label, exact=True).fill(value)
    return page.get_by_role("button", name="Create account", exact=True)


def submit_alert(page, button, name, status, expected=None):
    with capture(page, name):
        with page.expect_response(lambda response: response.status == status and "/api/" in response.url) as result:
            button.click()
        body = result.value.json()["error"]
        expect(page.get_by_role("alert").filter(has_text=body)).to_be_visible()
        if expected:
            assert body == expected, body
    return {"status": status, "message": body}


def check_resolved(page):
    expect(page.get_by_role("heading", name="Resolved", exact=True)).to_be_visible()
    expect(page.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name=umate.CLINIC, exact=True)).to_be_visible()
    originals = page.get_by_role("region", name="Original student responses", exact=True)
    for answer in umate.ANSWERS:
        expect(originals.get_by_text(answer, exact=True)).to_be_visible()
    return page.locator("main").inner_text()


def safe_files(folder):
    result = {}
    for name in ("students.txt", "requests.txt"):
        path = folder / name
        if path.is_file():
            with path.open() as source:
                header = source.readline().strip()
                count = sum(bool(line.strip()) for line in source)
            result[name] = {"bytes": path.stat().st_size, "header": header, "records": count}
    return result


@contextmanager
def java_server(java, env, health, log, cwd):
    import time
    with log.open("w", encoding="utf-8") as transcript:
        proc = subprocess.Popen(java, cwd=cwd, env=env, stdout=transcript, stderr=transcript, start_new_session=True)
        try:
            for _ in range(150):
                if proc.poll() is not None:
                    raise RuntimeError("Recording JVM exited during startup.")
                try:
                    with urlopen(health, timeout=0.4):
                        break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("Recording JVM did not start.")
            yield proc
        finally:
            if proc.poll() is None:
                subprocess.run(["kill", "-INT", str(proc.pid)], check=True)
                proc.wait(timeout=10)


def run():
    with tempfile.TemporaryDirectory(prefix="umate-tail-capture-") as temp:
        folder = Path(temp)
        isolated = folder / "backend"
        shutil.copytree(ROOT / "backend/src", isolated / "src")
        shutil.copytree(ROOT / "backend/tests", isolated / "tests")
        shutil.copy2(ROOT / "backend/dev.sh", isolated)
        backend_port, frontend_port = free_port(), free_port()
        app = f"http://127.0.0.1:{frontend_port}/"
        java_url = f"http://127.0.0.1:{backend_port}/api/health"
        umate.UMATE = app + "umate.html"
        clean = umate.fixture_environment()
        env = {**clean, "RETRIEVER_STUDENT_FILE": str(folder / "students.txt"),
               "RETRIEVER_REQUEST_FILE": str(folder / "requests.txt"),
               "RETRIEVER_HTTP_PORT": str(backend_port), "RETRIEVER_DEV_PORT": str(frontend_port)}
        assert safe_files(folder) == {}
        subprocess.run(["bash", str(isolated / "dev.sh"), "seed-demo"], cwd=ROOT, env=env, check=True,
                       stdout=subprocess.DEVNULL)
        subprocess.run(["bash", str(isolated / "dev.sh"), "test-compile"], cwd=ROOT, env=env, check=True)
        seeded = safe_files(folder)
        assert set(seeded) == {"students.txt"}
        classes = isolated / "build/classes"
        tests = isolated / "build/tests"
        ai.CLASSPATH = f"{classes}:{tests}"
        java_base = ["java", "--add-modules", "jdk.httpserver", "-cp", "build/classes", "Main"]
        provider = nullcontext((None, None)) if LIVE else ai.provider_fixture(folder)
        with provider as (store, url), sync_playwright() as playwright:
            if LIVE:
                key = os.environ.get("OPENROUTER_API_KEY")
                if not key:
                    for line in (ROOT / "backend/.env").read_text().splitlines():
                        name, sep, value = line.removeprefix("export ").partition("=")
                        if sep and name.strip() == "OPENROUTER_API_KEY":
                            tokens = shlex.split(value, comments=True)
                            key = tokens[0] if len(tokens) == 1 else None
                if not key:
                    raise RuntimeError("The live provider is not available to an isolated recording JVM.")
                configured = {**env, "OPENROUTER_API_KEY": key}
                java = java_base
            else:
                configured = {**env, "RETRIEVER_AI_API_KEY": ai.FIXTURE_KEY,
                              "RETRIEVER_AI_BASE_URL": url, "RETRIEVER_AI_MODEL": "fixture-model"}
                java = [*java_base[:1], f"-Djavax.net.ssl.trustStore={store}", "-Djavax.net.ssl.trustStoreType=PKCS12",
                        "-Djavax.net.ssl.trustStorePassword=local-fixture", *java_base[1:]]
            launch = {"executable_path": CHROME} if Path(CHROME).is_file() else {}
            browser = playwright.chromium.launch(headless=True, **launch)
            context = browser.new_context(viewport={"width": 1280, "height": 820}, device_scale_factor=1)
            exc = {}
            try:
                with umate.stop_on_exit(["node", "frontend/node_modules/vite/bin/vite.js", "frontend"],
                                        umate.UMATE, env, folder / "vite.log"):
                    with java_server(java, configured, java_url, folder / "java.log", isolated) as first:
                        with urlopen(app + "api/ai/status") as response:
                            assert json.load(response)["configured"] is True
                        entry = context.new_page()
                        submit = register(entry, "Demo Recording Student", "UMATE-CAPTURE")
                        with capture(entry, "register"):
                            submit.click()
                            expect(entry.get_by_role("status")).to_have_text("Account created. Sign in to continue.")
                        registered = safe_files(folder)
                        assert registered["students.txt"]["records"] == seeded["students.txt"]["records"] + 1
                        submit = register(entry, "Demo Duplicate", "UMATE-CAPTURE")
                        exc["DuplicateRecordException"] = submit_alert(entry, submit, "duplicate", 409)
                        submit = register(entry, "Demo Invalid", "UMATE-INVALID")
                        entry.get_by_label("Confirm password", exact=True).fill("Different-demo-pass")
                        exc["InvalidInputException"] = submit_alert(entry, submit, "invalid", 400)
                        entry.goto(umate.UMATE)
                        entry.get_by_label("Matric number", exact=True).fill("DEMO-101")
                        entry.get_by_label("Password", exact=True).fill("intentionally-invalid")
                        exc["AuthenticationException"] = submit_alert(entry, entry.get_by_role("button", name="Log in", exact=True), "login-error", 401)
                        entry.close()

                        owner = context.new_page()
                        umate.login(owner, "DEMO-101")
                        umate.manual(owner, "Tech", umate.CLINIC, "I need a classmate to review Java polymorphism examples for a fictional campus workshop.")
                        owner.get_by_label("Essential skills (one per line)").fill("Java")
                        owner.get_by_label("Preferred skills (one per line)").fill("")
                        assert not (folder / "requests.txt").exists()
                        with capture(owner, "request"):
                            activity = umate.submit(owner, umate.CLINIC)
                            umate.count(activity, "Invitations created", 3)
                        created = safe_files(folder)
                        assert created["requests.txt"]["records"] == 1
                        detail_url = owner.url
                        for index, ((matric, _), answer) in enumerate(zip(umate.ACCOUNTS[1:], umate.ANSWERS)):
                            helper = context.new_page()
                            umate.login(helper, matric)
                            if index == 0:
                                with capture(helper, "missing"):
                                    with helper.expect_response(lambda response: response.status == 404 and "/api/requests/" in response.url):
                                        helper.goto(detail_url)
                                    expect(helper.get_by_role("alert")).to_have_text("Request not found.")
                                exc["RecordNotFoundException"] = {"status": 404, "message": "Request not found."}
                            card = umate.select_invitation(helper, umate.CLINIC)
                            card.get_by_role("button", name="Accept", exact=True).click()
                            card.get_by_label("Your answer", exact=True).fill(answer)
                            if index == 2:
                                with capture(helper, "respond"):
                                    card.get_by_role("button", name="Send answer", exact=True).click()
                                    expect(card.get_by_text(answer, exact=True)).to_be_visible()
                            else:
                                card.get_by_role("button", name="Send answer", exact=True).click()
                                expect(card.get_by_text(answer, exact=True)).to_be_visible()
                            helper.close()
                        owner.bring_to_front()
                        activity.get_by_role("button", name="Refresh activity").click()
                        umate.count(activity, "Responses received", 3)
                        owner.get_by_role("button", name="Generate AI summary", exact=True).click()
                        expect(owner.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible(timeout=26000)
                        owner.get_by_role("button", name="Mark as resolved", exact=True).click()
                        before = check_resolved(owner)
                        with capture(owner, "before"):
                            owner.mouse.wheel(0, 490)
                            owner.wait_for_timeout(460)
                            owner.mouse.wheel(0, -490)
                        owner.screenshot(path=OUT / "before.png")
                        complete = safe_files(folder)
                        terminal = context.new_page()
                        terminal.bring_to_front()
                        open_terminal(terminal)
                        with capture(terminal, "terminal-files"):
                            terminal_text(terminal, file_commands(folder))
                        terminal.close()

                    assert first.poll() is not None
                    with java_server(java_base, env, java_url, folder / "restart.log", isolated) as second:
                        assert first.pid != second.pid
                        terminal = context.new_page()
                        terminal.bring_to_front()
                        open_terminal(terminal)
                        trace = f"$ kill -INT {first.pid}\nJVM exit status: {first.returncode}"
                        with capture(terminal, "terminal-restart"):
                            terminal_text(terminal, trace)
                            trace += "\n\n$ " + shlex.join(java_base)
                            terminal_text(terminal, trace)
                            trace += f"\nJVM PID: {second.pid}\n" + (folder / "restart.log").read_text().strip()
                            terminal_text(terminal, trace)
                        terminal.close()
                        owner.bring_to_front()
                        with capture(owner, "after"):
                            owner.reload()
                            expect(owner.get_by_role("button", name="Log in", exact=True)).to_be_visible()
                            umate.login(owner, "DEMO-101", visit=False)
                            owner.get_by_role("link", name=umate.CLINIC, exact=False).click()
                            after = check_resolved(owner)
                        owner.screenshot(path=OUT / "after.png")
                        assert owner.url == detail_url
                        import re
                        unread = re.compile(r"^\d+ new responses?$")  # unread badge: disappears once the request is opened
                        before = "\n".join(line for line in before.splitlines() if not unread.match(line.strip()))
                        after = "\n".join(line for line in after.splitlines() if not unread.match(line.strip()))
                        if before != after:
                            import difflib
                            print("\n".join(difflib.unified_diff(before.splitlines(), after.splitlines(), "before restart", "after restart", lineterm="", n=1)))
                        assert before == after, "Rendered request, replies and summary differ"
                        assert safe_files(folder) == complete
                        line = next(row for row in (folder / "restart.log").read_text().splitlines()
                                    if row.startswith("Retriever Backend listening"))
                        result = {
                            "provider": "Live OpenRouter" if LIVE else "Local HTTPS fixture", "configured": True,
                            "files": {"fresh": {}, "seeded": seeded, "registered": registered, "requestCreated": created,
                                      "resolved": complete, "afterRestart": safe_files(folder)},
                            "restart": {"stoppedPid": first.pid, "exitStatus": first.returncode, "startedPid": second.pid,
                                        "startupOutput": line, "restoredSameRequest": True, "originalResponses": 3,
                                        "savedSummaryMatches": True},
                            "exceptions": exc,
                        }
                        (OUT / "persistence.json").write_text(json.dumps(result, indent=2) + "\n")
                        print("Captured GUI, real TXT creation, new JVM, same resolved request, three replies and identical saved summary.")
            finally:
                context.close()
                browser.close()


run()
