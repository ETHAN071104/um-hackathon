"""Run against isolated student data and real loopback Java and Vite servers."""

import os
import signal
import socket
import subprocess
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FRONTEND_PORT = int(os.environ.get("RETRIEVER_DEV_PORT", "5173"))
BACKEND_PORT = int(os.environ.get("RETRIEVER_HTTP_PORT", "8080"))
APP = f"http://localhost:{FRONTEND_PORT}/"
JAVA = f"http://127.0.0.1:{BACKEND_PORT}/api/health"
ENTRY_PASSWORD = "Synthetic-Browser-42"
DEMO_PASSWORD = "RetrieverDemo!25"
STUDENT = "Browser Test Student"
MATRIC = "BROWSER-101"


def fixture_environment():
    return {key: value for key, value in os.environ.items() if not key.startswith("RETRIEVER_AI_")
            and key not in {"OPENROUTER_API_KEY", "OPENAI_API_KEY"}}


@contextmanager
def stop_on_exit(command, check_url, env, log):
    with log.open("w", encoding="utf-8") as output:
        process = subprocess.Popen(command, cwd=ROOT, env=env, stdout=output, stderr=output,
                                   start_new_session=True)
        try:
            for _ in range(160):
                if process.poll() is not None:
                    raise AssertionError(f"Server exited.\n{log.read_text(encoding='utf-8')}")
                try:
                    with urlopen(check_url, timeout=0.5) as response:
                        if response.status == 200:
                            break
                except (URLError, TimeoutError):
                    time.sleep(0.1)
            else:
                raise AssertionError(f"Server failed to become ready.\n{log.read_text(encoding='utf-8')}")
            yield
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)
                try:
                    process.wait(timeout=6)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait(timeout=5)


def register(page, matric):
    page.goto(APP + "#register")
    expect(page.get_by_role("heading", name="Create an account", exact=True)).to_be_visible()
    page.get_by_label("Full name", exact=True).fill(STUDENT)
    page.get_by_label("Matric number", exact=True).fill(matric)
    page.get_by_label("Programme", exact=True).fill("Computer Science")
    page.get_by_label("Year of study", exact=True).fill("1")
    page.get_by_label("Password", exact=True).fill(ENTRY_PASSWORD)
    page.get_by_label("Confirm password", exact=True).fill(ENTRY_PASSWORD)
    page.get_by_role("button", name="Create account", exact=True).click()


def login(page, matric, password):
    form_region = page.get_by_role("region", name="Sign in", exact=True)
    expect(form_region).to_be_visible()
    form_region.get_by_label("Matric number", exact=True).fill(matric)
    form_region.get_by_label("Password", exact=True).fill(password)
    form_region.get_by_role("button", name="Sign in", exact=True).click()


def identity(page, name, matric):
    expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
    expect(page.get_by_text(matric, exact=True)).to_be_visible()


def open_copy(page):
    with page.expect_popup() as popup:
        page.evaluate("window.open('/#home')")
    return popup.value


def open_profile(page):
    page.get_by_role("link", name="Profile", exact=True).click()
    expect(page.get_by_role("heading", name="Your profile", exact=True)).to_be_visible()


def signed_out(page, expired=False):
    expect(page.get_by_role("heading", name="Sign in", exact=True)).to_be_visible()
    if expired:
        expect(page.get_by_role("status")).to_have_text("Your session ended. Sign in again.")


def no_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Horizontal overflow"


def verify(vite_command, java_command, env, directory, chromium):
    with stop_on_exit(vite_command, APP, env, directory / "vite.log"):
        context = chromium.new_context(viewport={"width": 375, "height": 812})
        browser_errors = []
        context.on("page", lambda page: page.on("pageerror", lambda error: browser_errors.append(str(error))))
        try:
            with stop_on_exit(java_command, JAVA, env, directory / "java.log"):
                primary = context.new_page()
                primary.goto(APP + "#profile")
                signed_out(primary)
                expect(primary.get_by_role("heading", name="Your profile")).to_have_count(0)
                register(primary, MATRIC)
                expect(primary.get_by_role("status")).to_have_text("Account created. Sign in to continue.")
                register(primary, MATRIC.lower())
                expect(primary.get_by_role("alert")).to_contain_text("already exists")
                no_overflow(primary)
                primary.get_by_role("link", name="Sign in", exact=True).click()
                login(primary, MATRIC, "incorrect-password")
                expect(primary.get_by_role("alert")).to_have_text("Invalid matric number or password.")
                primary.get_by_role("button", name="Show password").click()
                expect(primary.get_by_label("Password", exact=True)).to_have_attribute("type", "text")
                primary.get_by_role("button", name="Hide password").click()
                expect(primary.get_by_label("Password", exact=True)).to_have_attribute("type", "password")
                login(primary, MATRIC, ENTRY_PASSWORD)
                identity(primary, STUDENT, MATRIC)
                print("PASS GUI registration, duplicate rejection, invalid login, and successful login", flush=True)

                helper_logins = [
                    ("DEMO-102", "Demo Helper A"),
                    ("DEMO-103", "Demo Helper B"),
                    ("DEMO-104", "Demo Helper C"),
                ]
                helpers = []
                for matric, name in helper_logins[:2]:
                    tab = context.new_page()
                    tab.goto(APP)
                    login(tab, matric, DEMO_PASSWORD)
                    identity(tab, name, matric)
                    helpers.append(tab)
                copied = open_copy(primary)
                identity(copied, STUDENT, MATRIC)
                copied.get_by_role("button", name="Switch account in this tab").click()
                signed_out(copied)
                matric, name = helper_logins[2]
                login(copied, matric, DEMO_PASSWORD)
                identity(copied, name, matric)
                helpers.append(copied)

                primary.reload()
                identity(primary, STUDENT, MATRIC)
                for tab, (matric, name) in zip(helpers, helper_logins):
                    tab.reload()
                    identity(tab, name, matric)
                    assert tab.evaluate("localStorage.length === 0"), "Authentication used localStorage"
                assert len(context.pages) == 4
                print("PASS four tabs in one context keep independent identities across refresh", flush=True)

                open_profile(helpers[1])
                helper_availability = helpers[1].get_by_role("checkbox", name="Available to help")
                helper_availability.click()
                expect(helpers[1].get_by_role("status")).to_have_text("Availability saved.")
                expect(helper_availability).not_to_be_checked()

                open_profile(primary)
                expect(primary.get_by_text("Onboarding pending", exact=True)).to_be_visible()
                no_overflow(primary)
                primary.get_by_label("Full name", exact=True).fill("Browser Student Updated")
                primary.get_by_label("Programme", exact=True).fill("Data Science")
                primary.get_by_label("Year of study", exact=True).fill("2")
                primary.get_by_role("button", name="Save profile", exact=True).click()
                expect(primary.get_by_role("status")).to_have_text("Profile saved.")
                availability = primary.get_by_role("checkbox", name="Available to help")
                availability.click()
                expect(primary.get_by_role("status")).to_have_text("Availability saved.")
                expect(availability).to_be_checked()
                for tab, (matric, name) in zip(helpers, helper_logins):
                    tab.reload()
                    open_profile(tab)
                    expect(tab.get_by_label("Full name", exact=True)).to_have_value(name)
                    expect(tab.get_by_text(matric, exact=True)).to_be_visible()
                    expect(tab.get_by_role("checkbox", name="Available to help")).to_be_checked(
                        checked=(matric != "DEMO-103"))
                    expect(tab.get_by_text("These scores and skill tags are synthetic demonstration data.")).to_be_visible()

                shared_session = open_copy(primary)
                identity(shared_session, "Browser Student Updated", MATRIC)
                primary.get_by_role("button", name="Log out", exact=True).click()
                signed_out(primary)
                shared_session.get_by_role("link", name="Profile", exact=True).click()
                signed_out(shared_session, expired=True)
                shared_session.close()
                for tab, (matric, name) in zip(helpers, helper_logins):
                    tab.get_by_role("link", name="Home", exact=True).click()
                    tab.reload()
                    identity(tab, name, matric)
                print("PASS profile and availability isolation, revoked token handling, and independent logout", flush=True)

                diagnostic = context.new_page()
                diagnostic.goto(APP + "#diagnostics")
                expect(diagnostic.get_by_role("status")).to_have_text("Connected to Retriever Backend")
                expect(diagnostic.get_by_role("heading", name="Campus Companion", exact=True)).to_be_visible()

            diagnostic.reload()
            expect(diagnostic.get_by_role("status")).to_contain_text("Could not reach the Java backend")
            helpers[0].reload()
            expect(helpers[0].get_by_role("alert")).to_contain_text("Could not reach the Java backend")
            expect(helpers[0].get_by_text("DEMO-102", exact=True)).to_have_count(0)
            print("PASS backend outage hides protected account data and offers retry", flush=True)

            with stop_on_exit(java_command, JAVA, env, directory / "java-restart.log"):
                diagnostic.get_by_role("button", name="Retry connection").click()
                expect(diagnostic.get_by_role("status")).to_have_text("Connected to Retriever Backend")
                helpers[0].get_by_role("button", name="Retry connection").click()
                signed_out(helpers[0], expired=True)
                for tab in helpers[1:]:
                    tab.reload()
                    signed_out(tab, expired=True)

                login(primary, MATRIC, ENTRY_PASSWORD)
                identity(primary, "Browser Student Updated", MATRIC)
                open_profile(primary)
                expect(primary.get_by_label("Programme", exact=True)).to_have_value("Data Science")
                expect(primary.get_by_label("Year of study", exact=True)).to_have_value("2")
                expect(primary.get_by_role("checkbox", name="Available to help")).to_be_checked()
                login(helpers[0], "DEMO-102", DEMO_PASSWORD)
                identity(helpers[0], "Demo Helper A", "DEMO-102")
                primary.set_viewport_size({"width": 1280, "height": 800})
                no_overflow(primary)
                print("PASS restart rejects old sessions and restores registered and demo accounts", flush=True)

            short_lifetime = {**env, "RETRIEVER_SESSION_SECONDS": "3"}
            with stop_on_exit(java_command, JAVA, short_lifetime, directory / "java-expiration.log"):
                expired = context.new_page()
                expired.goto(APP)
                login(expired, "DEMO-104", DEMO_PASSWORD)
                identity(expired, "Demo Helper C", "DEMO-104")
                time.sleep(3.1)
                expired.get_by_role("link", name="Profile", exact=True).click()
                signed_out(expired, expired=True)
                print("PASS automatic expiration of a live session", flush=True)
        finally:
            context.close()
        assert not browser_errors, browser_errors


def main():
    for port in (BACKEND_PORT, FRONTEND_PORT):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Stop the existing service on port {port} before running browser tests.")

    with tempfile.TemporaryDirectory(prefix="retriever-browser-") as folder:
        directory = Path(folder)
        env = {**fixture_environment(), "RETRIEVER_STUDENT_FILE": str(directory / "data" / "students.txt"),
               "RETRIEVER_REQUEST_FILE": str(directory / "data" / "requests.txt"),
               "RETRIEVER_SESSION_SECONDS": "28800", "RETRIEVER_MATRIC_PATTERN": "[A-Z0-9][A-Z0-9-]{3,23}"}
        result = subprocess.run(["bash", "backend/dev.sh", "seed-demo"], check=True,
                                cwd=ROOT, env=env, capture_output=True, text=True)
        assert "Demo accounts created: 12." in result.stdout, result.stdout
        java = ["java", "--add-modules", "jdk.httpserver", "-cp", "backend/build/classes", "Main"]
        vite = ["npm", "--prefix", "frontend", "run", "dev"]
        with sync_playwright() as playwright:
            options = {"executable_path": os.environ["RETRIEVER_CHROME_PATH"]} if "RETRIEVER_CHROME_PATH" in os.environ else {}
            browser = playwright.chromium.launch(headless=True, **options)
            try:
                verify(vite, java, env, directory, browser)
            finally:
                browser.close()


if __name__ == "__main__":
    main()
