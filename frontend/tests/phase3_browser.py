"""Exercise the real Java and Vite application against an isolated, test-only HTTPS AI fixture."""

import os
import signal
import socket
import subprocess
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from phase2_browser import (
    APP, JAVA, ROOT, BACKEND_PORT, FRONTEND_PORT, DEMO_PASSWORD, ENTRY_PASSWORD, STUDENT, fixture_environment,
    identity, login, no_overflow, open_profile, register, signed_out, stop_on_exit,
)

MATRIC = "BROWSER-301"
DESCRIPTION = "I built a Java study planner, debugged it with classmates, and volunteered at two campus hackathons."
FIXTURE_KEY = "fixture-only-token"
CLASSPATH = "backend/build/classes:backend/build/tests"


@contextmanager
def provider_fixture(directory):
    store = directory / "fixture.p12"
    port_marker = directory / "provider-url"
    subprocess.run(
        ["keytool", "-genkeypair", "-alias", "retriever-fixture", "-keyalg", "RSA",
         "-keysize", "2048", "-validity", "1", "-dname", "CN=localhost",
         "-ext", "SAN=dns:localhost,ip:127.0.0.1", "-storetype", "PKCS12",
         "-keystore", str(store), "-storepass", "local-fixture", "-keypass", "local-fixture"],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True,
    )
    log = directory / "provider.log"
    with log.open("w", encoding="utf-8") as output:
        process = subprocess.Popen(
            ["java", "--add-modules", "jdk.httpserver", "-cp", CLASSPATH,
             "service.ai.PhaseThreeProviderTests", "--serve", str(store), str(port_marker)],
            cwd=ROOT, stdout=output, stderr=output, start_new_session=True,
        )
        try:
            for _ in range(100):
                if process.poll() is not None:
                    raise AssertionError(log.read_text(encoding="utf-8"))
                if port_marker.is_file():
                    url = port_marker.read_text(encoding="utf-8").strip()
                    if url:
                        yield store, url
                        return
                time.sleep(0.05)
            raise AssertionError("The local test provider did not start.")
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait(timeout=5)


def proposal(page):
    review = page.get_by_role("region", name="Review your proposed profile", exact=True)
    expect(review).to_be_visible()
    expect(review.locator("svg")).to_be_visible()
    return review


def score(region, values):
    expect(region.locator(".capability-scores dd strong")).to_have_text([str(value) for value in values])


def saved_profile(page, label, values):
    expect(page.get_by_role("heading", name="Your profile", exact=True)).to_be_visible()
    profile = page.get_by_role("region", name="Capability profile", exact=True)
    expect(profile.get_by_text(label, exact=True)).to_be_visible()
    score(profile, values)
    return profile


def open_onboarding(page, from_pending=False):
    name = "Set up your capability profile" if from_pending else "Start a new analysis"
    page.get_by_role("link", name=name, exact=True).click()
    expect(page.get_by_role("heading", name="Let’s get to know you", exact=True)).to_be_visible()


def verify(browser, directory, env, store, provider_url):
    java = ["java", f"-Djavax.net.ssl.trustStore={store}", "-Djavax.net.ssl.trustStoreType=PKCS12",
            "-Djavax.net.ssl.trustStorePassword=local-fixture", "--add-modules", "jdk.httpserver",
            "-cp", "backend/build/classes", "Main"]
    configured_env = {**env, "RETRIEVER_AI_API_KEY": FIXTURE_KEY,
                      "RETRIEVER_AI_BASE_URL": provider_url, "RETRIEVER_AI_MODEL": "fixture-model"}
    context = browser.new_context(viewport={"width": 375, "height": 812})
    requests = []
    page_errors = []
    context.on("request", lambda request: requests.append(request.url))
    context.on("page", lambda page: page.on("pageerror", lambda error: page_errors.append(str(error))))
    try:
        with stop_on_exit(["npm", "--prefix", "frontend", "run", "dev"], APP, env, directory / "vite.log"):
            with stop_on_exit(java, JAVA, configured_env, directory / "java.log"):
                primary = context.new_page()
                primary.goto(APP)
                register(primary, MATRIC)
                expect(primary.get_by_role("status")).to_have_text("Account created. Sign in to continue.")
                login(primary, MATRIC, ENTRY_PASSWORD)
                identity(primary, STUDENT, MATRIC)
                open_onboarding(primary, from_pending=True)
                expect(primary.get_by_text("an external AI provider processes this text", exact=False)).to_be_visible()
                expect(primary.get_by_role("button", name="Analyze profile", exact=True)).to_be_enabled()
                limits = primary.request.get(APP + "api/ai/status").json()
                assert limits == {"configured": True, "minMeaningfulCharacters": 50, "maxCharacters": 12000}

                description = primary.get_by_role("textbox", name="Your experience", exact=True)
                description.fill(DESCRIPTION)
                expect(primary.get_by_text(f"{len(DESCRIPTION)} / 12,000 characters", exact=True)).to_be_visible()
                primary.get_by_role("button", name="Analyze profile", exact=True).click()
                review = proposal(primary)
                score(review, [72, 58, 66])
                expect(review.get_by_text("AI-estimated profile", exact=True)).to_be_visible()
                expect(review.get_by_text("Described a Java project.", exact=True)).to_be_visible()
                expect(review.get_by_text("Experience summary for the test fixture.", exact=True)).to_be_visible()
                no_overflow(primary)

                other = context.new_page()
                other.goto(APP)
                login(other, "DEMO-102", DEMO_PASSWORD)
                identity(other, "Demo Helper A", "DEMO-102")
                open_profile(other)
                expect(other.get_by_text("These scores and skill tags are synthetic demonstration data.")).to_be_visible()

                review.get_by_role("button", name="Refine description").click()
                expect(description).to_be_focused()
                description.fill(DESCRIPTION + " I also completed a Python data project with a teammate.")
                # The running Java service uses its normal per-student cooldown.
                time.sleep(8.1)
                review.get_by_role("button", name="Regenerate profile").click()
                review = proposal(primary)
                score(review, [86, 58, 66])
                expect(review.get_by_text("Python", exact=True)).to_be_visible()
                review.get_by_role("button", name="Confirm profile").click()
                saved = saved_profile(primary, "AI-estimated profile", [86, 58, 66])
                expect(saved.get_by_text("Described an additional Python project.", exact=True)).to_be_visible()
                assert primary.evaluate("localStorage.length === 0 && Object.keys(sessionStorage).join() === 'retriever.session'")
                primary.reload()
                saved_profile(primary, "AI-estimated profile", [86, 58, 66])
                other.reload()
                expect(other.get_by_text("These scores and skill tags are synthetic demonstration data.")).to_be_visible()
                expect(other.get_by_text("DEMO-102", exact=True)).to_be_visible()
                print("PASS GUI registration, HTTPS fixture analysis, refinement, explicit confirmation, refresh, and tab isolation", flush=True)

            with stop_on_exit(java, JAVA, configured_env, directory / "java-restart.log"):
                primary.reload()
                signed_out(primary, expired=True)
                other.reload()
                signed_out(other, expired=True)
                login(primary, MATRIC, ENTRY_PASSWORD)
                identity(primary, STUDENT, MATRIC)
                open_profile(primary)
                saved_profile(primary, "AI-estimated profile", [86, 58, 66])
                login(other, "DEMO-102", DEMO_PASSWORD)
                identity(other, "Demo Helper A", "DEMO-102")
                other.get_by_role("button", name="Log out", exact=True).click()
                signed_out(other)
                primary.reload()
                saved_profile(primary, "AI-estimated profile", [86, 58, 66])
                print("PASS restart rejects old sessions, reloads AI profile, and keeps logout independent", flush=True)

                open_onboarding(primary)
                primary.get_by_role("textbox", name="Your experience", exact=True).fill(DESCRIPTION + " provider outage")
                primary.get_by_role("button", name="Analyze profile", exact=True).click()
                expect(primary.get_by_role("alert")).to_contain_text("The AI provider is unavailable")
                expect(primary.get_by_role("button", name="Retry AI analysis", exact=True)).to_be_visible()
                expect(primary.get_by_role("button", name="Use manual assessment", exact=True)).to_be_visible()
                expect(primary.get_by_role("heading", name="Review your proposed profile")).to_have_count(0)
                open_profile(primary)
                saved_profile(primary, "AI-estimated profile", [86, 58, 66])
                print("PASS provider failure is recoverable and preserves the saved AI profile", flush=True)

            with stop_on_exit(java, JAVA, env, directory / "java-manual.log"):
                primary.reload()
                signed_out(primary, expired=True)
                login(primary, MATRIC, ENTRY_PASSWORD)
                identity(primary, STUDENT, MATRIC)
                open_onboarding(primary)
                expect(primary.get_by_text("AI analysis is unavailable. You can still complete a manual assessment.",
                                           exact=True)).to_be_visible()
                primary.get_by_role("button", name="Use manual assessment", exact=True).click()
                primary.get_by_label("Technical experience", exact=True).select_option("1")
                primary.get_by_label("Academic experience", exact=True).select_option("2")
                primary.get_by_label("Collaboration experience", exact=True).select_option("4")
                primary.get_by_label("Your skills (one per line, optional)", exact=True).fill("Git\nStudy groups")
                primary.get_by_role("button", name="Review manual profile", exact=True).click()
                review = proposal(primary)
                expect(review.get_by_text("Manual self-assessment", exact=True)).to_be_visible()
                score(review, [30, 50, 90])
                review.get_by_role("button", name="Confirm profile").click()
                saved_profile(primary, "Manual self-assessment", [30, 50, 90])
                primary.reload()
                saved = saved_profile(primary, "Manual self-assessment", [30, 50, 90])
                expect(saved.get_by_text("Study groups", exact=True)).to_be_visible()
                primary.set_viewport_size({"width": 1280, "height": 800})
                no_overflow(primary)
                print("PASS no-key manual fallback, Java-level scoring, confirmation, and refresh", flush=True)

        assert not page_errors, page_errors
        assert all(not url.startswith(provider_url.rsplit("/v1", 1)[0]) and FIXTURE_KEY not in url for url in requests)
        contents = Path(env["RETRIEVER_STUDENT_FILE"]).read_text(encoding="utf-8")
        assert FIXTURE_KEY not in contents and DESCRIPTION not in contents
        print("PASS browser sent requests only to local Retriever and TXT excluded test credentials and raw description", flush=True)
    finally:
        context.close()


def main():
    for port in (BACKEND_PORT, FRONTEND_PORT):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Stop the existing service on port {port} before running browser tests.")

    with tempfile.TemporaryDirectory(prefix="retriever-onboarding-browser-") as folder:
        directory = Path(folder)
        env = fixture_environment()
        env.update(RETRIEVER_STUDENT_FILE=str(directory / "data" / "students.txt"),
                   RETRIEVER_REQUEST_FILE=str(directory / "data" / "requests.txt"),
                   RETRIEVER_SESSION_SECONDS="28800", RETRIEVER_MATRIC_PATTERN="[A-Z0-9][A-Z0-9-]{3,23}")
        result = subprocess.run(["bash", "backend/dev.sh", "seed-demo"], cwd=ROOT, env=env,
                                check=True, capture_output=True, text=True)
        assert "Demo accounts created: 12." in result.stdout, result.stdout
        subprocess.run(["bash", "backend/dev.sh", "test-compile"], cwd=ROOT, env=env, check=True)

        with provider_fixture(directory) as (store, url), sync_playwright() as playwright:
            options = {"executable_path": os.environ["RETRIEVER_CHROME_PATH"]} if "RETRIEVER_CHROME_PATH" in os.environ else {}
            browser = playwright.chromium.launch(headless=True, **options)
            try:
                verify(browser, directory, env, store, url)
            finally:
                browser.close()


if __name__ == "__main__":
    main()
