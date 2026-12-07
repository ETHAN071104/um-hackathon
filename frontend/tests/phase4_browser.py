"""Exercise Phase 4 on loopback Java and Vite with a test-only HTTPS AI fixture."""

import os
import socket
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from phase2_browser import (
    APP, JAVA, ROOT, BACKEND_PORT, FRONTEND_PORT, DEMO_PASSWORD,
    fixture_environment, identity, login, no_overflow, signed_out, stop_on_exit,
)
from phase3_browser import FIXTURE_KEY, provider_fixture

DAY = "2030-05-20"
DESCRIPTION = "Can someone help me understand Java inheritance and polymorphism for my fictional FOP assignment?"
TECHNICAL_TITLE = "Java inheritance and polymorphism"


def find_help(page):
    page.get_by_role("link", name="Find help", exact=True).click()
    expect(page.get_by_role("heading", name="Who can Retriever find for you today?", exact=True)).to_be_visible()


def manual(page, category, title, description):
    find_help(page)
    page.get_by_role("textbox", name="What do you need help with?", exact=True).fill(description)
    page.get_by_role("button", name=category, exact=True).click()
    expect(page.get_by_role("heading", name="Review your request", exact=True)).to_be_visible()
    page.get_by_role("textbox", name="Title", exact=True).fill(title)


def show_match(page, count, outcome):
    page.wait_for_url("**/#request/*")
    region = page.get_by_role("region", name="Matching result", exact=True)
    expect(region.get_by_text(outcome, exact=True)).to_be_visible()
    text = ("No suitable students found." if count == 0 else "1 suitable student found."
            if count == 1 else f"{count} suitable students found.")
    expect(region.get_by_text(text, exact=True)).to_be_visible()
    return region


def submit(page, count, outcome):
    page.get_by_role("button", name="Confirm and find matches", exact=True).click()
    return show_match(page, count, outcome)


def fill_ride(page, starting, ending):
    page.get_by_label("Companion type", exact=True).select_option("RIDE_SHARING")
    page.get_by_label("Ride date", exact=True).fill(DAY)
    page.get_by_label("Window start", exact=True).fill(starting)
    page.get_by_label("Window end", exact=True).fill(ending)
    page.get_by_label("Public pickup area", exact=True).select_option("UM_MAIN_GATE")
    page.get_by_label("Public destination", exact=True).select_option("UNIVERSITY_LRT")


def saved_titles(page, *titles):
    page.get_by_role("link", name="My requests", exact=True).click()
    expect(page.get_by_role("heading", name="My requests", exact=True)).to_be_visible()
    for title in titles:
        expect(page.get_by_role("link", name=title, exact=True)).to_be_visible()


def verify(browser, folder, env, trust_store, provider_url):
    java = ["java", f"-Djavax.net.ssl.trustStore={trust_store}", "-Djavax.net.ssl.trustStoreType=PKCS12",
            "-Djavax.net.ssl.trustStorePassword=local-fixture", "--add-modules", "jdk.httpserver",
            "-cp", "backend/build/classes", "Main"]
    configured_env = {**env, "RETRIEVER_AI_API_KEY": FIXTURE_KEY,
                      "RETRIEVER_AI_BASE_URL": provider_url, "RETRIEVER_AI_MODEL": "fixture-model"}
    request_file = Path(env["RETRIEVER_REQUEST_FILE"])
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page_errors = []
    request_urls = []
    context.on("page", lambda page: page.on("pageerror", lambda error: page_errors.append(str(error))))
    context.on("request", lambda request: request_urls.append(request.url))
    try:
        with stop_on_exit(["npm", "--prefix", "frontend", "run", "dev"], APP, env, folder / "vite.log"):
            with stop_on_exit(java, JAVA, configured_env, folder / "java.log"):
                requester = context.new_page()
                requester.goto(APP)
                login(requester, "DEMO-101", DEMO_PASSWORD)
                identity(requester, "Demo Requester", "DEMO-101")
                find_help(requester)
                requester.get_by_role("textbox", name="What do you need help with?", exact=True).fill(DESCRIPTION)
                requester.get_by_role("button", name="Analyze request", exact=True).click()
                expect(requester.get_by_role("heading", name="Review your request")).to_be_visible()
                expect(requester.get_by_label("Category", exact=True)).to_have_value("TECHNICAL")
                expect(requester.get_by_label("Essential skills (one per line)", exact=True)).to_have_value("Java")
                expect(requester.get_by_label("Preferred skills (one per line)", exact=True)).to_have_value("OOP")
                assert not request_file.exists(), "Review ran matching before explicit confirmation"
                result = submit(requester, 3, "Full match")
                expect(result.get_by_text("Fallback thresholds contributed to this result.")).to_be_visible()
                expect(requester.get_by_text("AI-assisted interpretation", exact=False)).to_be_visible()
                expect(requester.get_by_text("Demo Helper A", exact=True)).to_have_count(0)
                no_overflow(requester)
                first_url = requester.url
                snapshot = request_file.read_bytes()
                requester.reload()
                show_match(requester, 3, "Full match")
                assert request_file.read_bytes() == snapshot, "Refresh changed the committed result"
                saved_titles(requester, TECHNICAL_TITLE)
                print("PASS fixture-backed Technical request, editable interpretation, explicit matching, and stable refresh", flush=True)

                other = context.new_page()
                other.goto(APP)
                login(other, "DEMO-104", DEMO_PASSWORD)
                identity(other, "Demo Helper C", "DEMO-104")
                other.goto(first_url)
                expect(other.get_by_role("alert")).to_have_text("Request not found.")
                other.get_by_role("link", name="My requests", exact=True).first.click()
                expect(other.get_by_text("Your saved requests will appear here.")).to_be_visible()

                manual(requester, "Academic", "Fictional FYP guidance", "I would like feedback on my final-year project planning.")
                requester.get_by_label("Academic topic", exact=True).fill("FYP preparation")
                requester.get_by_label("Essential skills (one per line)", exact=True).fill("FYP guidance")
                submit(requester, 3, "Full match")

                manual(requester, "Campus Companion", "Fictional hackathon", "I'm looking for a Developer to join an in-person campus hackathon.")
                requester.get_by_label("Companion type", exact=True).select_option("HACKATHON_TEAM")
                requester.get_by_label("Event name", exact=True).fill("Campus Hack Day")
                requester.get_by_label("Event date", exact=True).fill(DAY)
                requester.get_by_label("Collaboration mode", exact=True).select_option("IN_PERSON")
                requester.get_by_label("Required role (optional)", exact=True).fill("Developer")
                submit(requester, 2, "Partial match")

                manual(requester, "Campus Companion", "Morning ride", "I need a ride from the public university gate to the LRT station.")
                fill_ride(requester, "09:00", "09:30")
                submit(requester, 2, "Partial match")
                expect(requester.get_by_text("UM Main Gate to Universiti LRT", exact=True)).to_be_visible()

                other.get_by_role("link", name="Collaboration", exact=True).click()
                consent = other.get_by_role("checkbox", name="Opt in to ride sharing", exact=True)
                expect(consent).to_be_checked()
                consent.click()
                other.get_by_role("button", name="Save preferences", exact=True).click()
                expect(other.get_by_role("status")).to_have_text("Collaboration preferences saved.")

                manual(requester, "Campus Companion", "Ride after opt-out", "I would still like a ride from the public university gate to the LRT.")
                fill_ride(requester, "09:00", "09:30")
                submit(requester, 1, "Partial match")

                manual(requester, "Campus Companion", "Incompatible ride window", "I need the same public route after the candidates' windows end.")
                fill_ride(requester, "10:00", "11:00")
                zero = submit(requester, 0, "No match")
                expect(zero.get_by_text("Fallback thresholds contributed to this result.")).to_have_count(0)
                print("PASS Academic, Hackathon, Ride Sharing, opt-out, ownership, partial results, and zero matches", flush=True)

                find_help(other)
                other.get_by_role("textbox", name="What do you need help with?", exact=True).fill(DESCRIPTION + " provider outage")
                other.get_by_role("button", name="Analyze request", exact=True).click()
                expect(other.get_by_role("alert")).to_contain_text("AI request analysis is unavailable")
                manual(other, "Technical", "Manual after provider failure", "I am looking for a fictional specialist on a rare skill.")
                other.get_by_label("Essential skills (one per line)", exact=True).fill("Quantum quilting")
                submit(other, 0, "No match")
                saved_titles(other, "Manual after provider failure")
                expect(other.get_by_role("link", name=TECHNICAL_TITLE, exact=True)).to_have_count(0)
                saved_titles(requester, TECHNICAL_TITLE, "Fictional FYP guidance", "Fictional hackathon",
                             "Morning ride", "Ride after opt-out", "Incompatible ride window")
                snapshot_after = request_file.read_bytes()
                print("PASS provider failure falls back to a manual request in the other tab", flush=True)

            with stop_on_exit(java, JAVA, env, folder / "java-restart.log"):
                for page in (requester, other):
                    page.reload()
                    signed_out(page, expired=True)
                login(requester, "DEMO-101", DEMO_PASSWORD)
                identity(requester, "Demo Requester", "DEMO-101")
                saved_titles(requester, TECHNICAL_TITLE, "Fictional FYP guidance", "Fictional hackathon",
                             "Morning ride", "Ride after opt-out", "Incompatible ride window")
                requester.get_by_role("link", name=TECHNICAL_TITLE, exact=True).click()
                show_match(requester, 3, "Full match")
                assert requester.url == first_url and request_file.read_bytes() == snapshot_after
                login(other, "DEMO-104", DEMO_PASSWORD)
                identity(other, "Demo Helper C", "DEMO-104")
                saved_titles(other, "Manual after provider failure")
                other.get_by_role("link", name="Collaboration", exact=True).click()
                consent = other.get_by_role("checkbox", name="Opt in to ride sharing", exact=True)
                expect(consent).to_be_visible()
                expect(consent).not_to_be_checked()
                requester.set_viewport_size({"width": 1280, "height": 800})
                no_overflow(requester)
                print("PASS Java restart restores committed requests, match results, consent preferences, and account isolation", flush=True)
        assert not page_errors, page_errors
        assert all(not url.startswith(provider_url.rsplit("/v1", 1)[0]) and FIXTURE_KEY not in url for url in request_urls)
    finally:
        context.close()


def main():
    for port in (BACKEND_PORT, FRONTEND_PORT):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Use free test ports or stop the existing service on port {port}.")

    with tempfile.TemporaryDirectory(prefix="retriever-matching-browser-") as temporary:
        folder = Path(temporary)
        env = fixture_environment()
        env.update(RETRIEVER_STUDENT_FILE=str(folder / "data" / "students.txt"),
                   RETRIEVER_REQUEST_FILE=str(folder / "data" / "requests.txt"),
                   RETRIEVER_SESSION_SECONDS="28800", RETRIEVER_MATRIC_PATTERN="[A-Z0-9][A-Z0-9-]{3,23}")
        seed = subprocess.run(["bash", "backend/dev.sh", "seed-demo"], cwd=ROOT, env=env,
                              check=True, capture_output=True, text=True)
        assert "Demo accounts created: 12." in seed.stdout, seed.stdout
        subprocess.run(["bash", "backend/dev.sh", "test-compile"], cwd=ROOT, env=env, check=True)
        with provider_fixture(folder) as (store, url), sync_playwright() as playwright:
            options = {"executable_path": os.environ["RETRIEVER_CHROME_PATH"]} if "RETRIEVER_CHROME_PATH" in os.environ else {}
            browser = playwright.chromium.launch(headless=True, **options)
            try:
                verify(browser, folder, env, store, url)
            finally:
                browser.close()


if __name__ == "__main__":
    main()
