"""Verify UMate on isolated Java and Vite servers with a fixture or opt-in OpenRouter."""

import argparse
import os
import socket
import subprocess
import tempfile
import time
from contextlib import nullcontext
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from phase2_browser import (
    APP, JAVA, ROOT, BACKEND_PORT, FRONTEND_PORT, DEMO_PASSWORD, ENTRY_PASSWORD,
    fixture_environment, no_overflow, stop_on_exit,
)
from phase3_browser import DESCRIPTION as EXPERIENCE, FIXTURE_KEY, provider_fixture
from phase4_browser import DAY, DESCRIPTION as FIXTURE_QUESTION, fill_ride
from phase5_browser import ANSWERS, api

UMATE = APP + "umate.html"
CLINIC = "Java polymorphism clinic"
ACADEMIC = "Fictional FYP review"
MORE = "Code review replacement"
HACK = "UM Hackathon team"
RIDE = "Library route"
LIVE_QUESTION = (
    "My Java command-line app crashes with a NullPointerException when I call printReport() after parsing "
    "a CSV file. I need someone experienced with Java debugging to help trace the null value and suggest "
    "a fix. Java is the only essential skill."
)
ACCOUNTS = [
    ("DEMO-101", "Demo Requester"), ("DEMO-102", "Demo Helper A"),
    ("DEMO-105", "Demo Aira Lin"), ("DEMO-112", "Demo Iman Lee"),
]


def nav(page, label):
    page.get_by_role("navigation", name="UMate").get_by_role("link", name=label, exact=True).click()


def login(page, matric, password=DEMO_PASSWORD, visit=True):
    if visit:
        page.goto(UMATE)
    page.get_by_label("Matric number", exact=True).fill(matric)
    page.get_by_label("Password", exact=True).fill(password)
    page.get_by_role("button", name="Log in", exact=True).click()
    expect(page.get_by_role("heading", name="Find someone who's been there.", exact=True)).to_be_visible()
    expect(page.get_by_role("button", name="Find people", exact=True)).to_be_visible()


def identity(page, matric, name):
    nav(page, "Me")
    expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
    expect(page.get_by_text(matric, exact=True)).to_be_visible()
    assert page.evaluate("localStorage.length === 0")
    assert page.evaluate("sessionStorage.getItem('retriever.session') !== null")
    no_overflow(page)


def shot(page, folder, screen, device):
    if not folder:
        return
    size = {"width": 1440, "height": 900} if device == "desktop" else {"width": 390, "height": 844}
    page.set_viewport_size(size)
    page.evaluate("document.fonts.ready")
    page.wait_for_function("document.querySelectorAll('img').length === Array.from(document.images).filter(i => i.complete && i.naturalWidth).length")
    page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    no_overflow(page)
    page.screenshot(path=folder / f"umate-{screen}-after-{device}.png", full_page=device == "desktop", animations="disabled")


def onboard(context, pictures, live):
    student = context.new_page()
    try:
        student.goto(UMATE)
        expect(student.get_by_role("button", name="Log in", exact=True)).to_be_visible()
        shot(student, pictures, "login", "desktop")
        shot(student, pictures, "login", "mobile")
        student.get_by_role("link", name="Create an account", exact=True).click()
        student.get_by_label("Full name", exact=True).fill("UMate Browser Student")
        student.get_by_label("Matric number", exact=True).fill("UMATE-TEST")
        student.get_by_label("Programme", exact=True).fill("Computer Science")
        student.get_by_label("Year of study", exact=True).fill("2")
        student.get_by_label("Password", exact=True).fill(ENTRY_PASSWORD)
        student.get_by_label("Confirm password", exact=True).fill(ENTRY_PASSWORD)
        student.get_by_role("button", name="Create account", exact=True).click()
        expect(student.get_by_role("status")).to_have_text("Account created. Sign in to continue.")
        login(student, "UMATE-TEST", ENTRY_PASSWORD, visit=False)
        identity(student, "UMATE-TEST", "UMate Browser Student")
        student.get_by_role("link", name="Set up your capability profile", exact=True).click()
        student.get_by_label("Your experience", exact=True).fill(EXPERIENCE)
        student.get_by_role("button", name="Analyze profile", exact=True).click()
        proposal = student.get_by_role("region", name="Review your proposed profile", exact=True)
        expect(proposal.get_by_text("AI-estimated profile", exact=True)).to_be_visible(timeout=26000)
        expect(proposal.locator(".capability-scores dd strong")).to_have_count(3)
        if not live:
            expect(proposal.locator(".capability-scores dd strong")).to_have_text(["72", "58", "66"])
        proposal.get_by_role("button", name="Confirm profile", exact=True).click()
        expect(student.get_by_role("heading", name="UMate Browser Student", exact=True)).to_be_visible()
        student.get_by_text("Capability profile", exact=True).click()
        expect(student.get_by_text("AI-estimated profile", exact=True)).to_be_visible()
        pause = student.get_by_role("switch", name="Do not disturb")
        expect(pause).to_be_checked()
        pause.click()
        expect(pause).not_to_be_checked()
        student.reload()
        expect(pause).not_to_be_checked()
        pause.click()
        expect(pause).to_be_checked()
        print("PASS UMate registration, AI profile proposal, explicit confirmation, and persisted availability", flush=True)
    finally:
        student.close()


def select_invitation(page, title):
    page.bring_to_front()
    nav(page, "For you")
    selector = page.get_by_role("button", name=title, exact=False)
    expect(selector).to_be_visible(timeout=8000)
    if selector.get_attribute("aria-expanded") != "true":
        selector.click()
    card = page.get_by_role("region", name=title, exact=True)
    expect(card).to_be_visible()
    return card


def activity(page):
    region = page.get_by_role("region", name="Request activity", exact=True)
    expect(region).to_be_visible()
    return region


def count(region, label, number):
    expect(region.get_by_text(label, exact=True).locator("xpath=..").locator("dd")).to_have_text(str(number))


def submit(page, name):
    page.get_by_role("button", name="Confirm and find matches", exact=True).click()
    expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
    return activity(page)


def manual(page, button, name, description):
    nav(page, "Home")
    page.get_by_role("button", name=button, exact=True).click()
    page.get_by_label("Your question", exact=True).fill(description)
    page.get_by_role("button", name="Find teammates" if button == "Team" else "Find people", exact=True).click()
    page.get_by_label("Title", exact=True).fill(name)


def exercise_technical(context, env, pictures, live):
    tabs = [context.new_page() for _ in ACCOUNTS]
    for tab, (matric, name) in zip(tabs, ACCOUNTS):
        login(tab, matric)
        identity(tab, matric, name)
        tab.reload()
        expect(tab.get_by_role("heading", name=name, exact=True)).to_be_visible()
    assert len(context.pages) == 4
    tokens = [tab.evaluate("sessionStorage.getItem('retriever.session')") for tab in tabs]
    assert len(set(tokens)) == 4
    owner, *helpers = tabs

    owner.bring_to_front()
    nav(owner, "Home")
    expect(owner.get_by_text("AI interprets your text.", exact=False)).to_be_visible()
    owner.get_by_label("Your question", exact=True).fill(LIVE_QUESTION if live else FIXTURE_QUESTION)
    owner.get_by_role("button", name="Find people", exact=True).click()
    review = owner.get_by_role("region", name="Review your request", exact=True)
    expect(review.get_by_text("AI-assisted interpretation.", exact=False)).to_be_visible(timeout=26000)
    expect(review.get_by_label("Category", exact=True)).to_have_value("TECHNICAL")
    assert "java" in review.get_by_label("Essential skills (one per line)").input_value().casefold()
    expect(owner.get_by_text("Your saved requests will appear here.", exact=True)).to_be_visible()
    assert not Path(env["RETRIEVER_REQUEST_FILE"]).exists(), "Matching ran before confirmation"
    review.get_by_label("Title", exact=True).fill(CLINIC)
    review.get_by_label("Essential skills (one per line)").fill("Java")
    review.get_by_label("Preferred skills (one per line)").fill("")
    region = submit(owner, CLINIC)
    count(region, "Invitations created", 3)
    expect(owner.get_by_role("region", name="Matching result").get_by_text("Full match", exact=True)).to_be_visible()
    detail_url = owner.url

    helpers[0].goto(detail_url)
    expect(helpers[0].get_by_role("alert")).to_have_text("Request not found.")
    expect(helpers[0].get_by_role("heading", name=CLINIC, exact=True)).to_have_count(0)
    for index, (helper, answer) in enumerate(zip(helpers, ANSWERS)):
        helper.bring_to_front()
        expect(helper.get_by_role("navigation", name="UMate").get_by_label("1 unread invitations", exact=True)).to_be_visible()
        card = select_invitation(helper, CLINIC)
        expect(helper.get_by_text("1 unread", exact=True)).to_be_visible()
        expect(card.get_by_text("Demo Requester", exact=True)).to_have_count(0)
        if index == 0:
            card.get_by_role("button", name="Mark as read").click()
            expect(helper.get_by_text("0 unread", exact=True)).to_be_visible()
        card.get_by_role("button", name="Accept", exact=True).click()
        expect(card.get_by_label("Your answer", exact=True)).to_be_visible()
        if index == 0 and pictures:
            shot(helper, pictures, "foryou", "mobile")
            shot(helper, pictures, "foryou", "desktop")
        card.get_by_label("Your answer", exact=True).fill(answer)
        card.get_by_role("button", name="Send answer", exact=True).click()
        expect(card.get_by_text(answer, exact=True)).to_be_visible()
        if index == 0 and not live:
            owner.bring_to_front()
            region.get_by_role("button", name="Refresh activity").click()
            count(region, "Responses received", 1)
            owner.get_by_role("button", name="Generate AI summary").click()
            expect(owner.get_by_text("Based on 1 of 3 responses", exact=False)).to_be_visible()

    owner.bring_to_front()
    region.get_by_role("button", name="Refresh activity").click()
    count(region, "Responses received", 3)
    if not live:
        expect(owner.get_by_text("This summary is out of date.", exact=False)).to_be_visible()
        time.sleep(3.1)
    owner.get_by_role("button", name="Generate AI summary" if live else "Regenerate summary", exact=True).click()
    expect(owner.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible(timeout=26000)
    originals = owner.get_by_role("region", name="Original student responses", exact=True)
    for answer in ANSWERS:
        expect(originals.get_by_text(answer, exact=True)).to_be_visible()
    shot(owner, pictures, "request-open", "desktop")
    owner.get_by_role("button", name="Mark as resolved", exact=True).click()
    expect(owner.get_by_role("heading", name="Resolved", exact=True)).to_be_visible()
    shot(owner, pictures, "request-resolved", "desktop")
    owner.reload()
    expect(owner.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible()
    nav(helpers[2], "Me")
    helpers[2].get_by_role("button", name="Log out", exact=True).click()
    expect(helpers[2].get_by_role("button", name="Log in", exact=True)).to_be_visible()
    identity(owner, *ACCOUNTS[0])
    identity(helpers[0], *ACCOUNTS[1])
    login(helpers[2], ACCOUNTS[3][0], visit=False)
    helpers[2].get_by_role("button", name="Switch account in this tab").click()
    expect(helpers[2].get_by_role("button", name="Log in", exact=True)).to_be_visible()
    expect(helpers[2].get_by_text(ACCOUNTS[3][1], exact=True)).to_have_count(0)
    login(helpers[2], ACCOUNTS[2][0], visit=False)
    identity(helpers[2], *ACCOUNTS[2])
    identity(helpers[1], *ACCOUNTS[2])
    helpers[2].get_by_role("button", name="Switch account in this tab").click()
    login(helpers[2], ACCOUNTS[3][0], visit=False)
    print("PASS four independent UMate tabs, confirmed AI draft, real invitations, three answers, summary, and resolution", flush=True)
    return tabs


def exercise_companion(context, tabs, pictures):
    owner = tabs[0]
    helper = context.new_page()
    try:
        login(helper, "DEMO-104")
        identity(helper, "DEMO-104", "Demo Helper C")
        helper.get_by_role("link", name="Edit hackathon preferences", exact=True).click()
        expect(helper.get_by_label("Opt in to hackathon matching")).to_be_checked()
        expect(helper.get_by_label("Opt in to ride sharing")).to_be_checked()
        helper.get_by_role("button", name="Save preferences").click()
        expect(helper.get_by_text("Collaboration preferences saved.", exact=True)).to_be_visible()
        manual(owner, "Team", HACK, "I am seeking a developer for a fictional in-person campus hackathon.")
        owner.get_by_label("Event name", exact=True).fill("Campus Hack Day")
        owner.get_by_label("Event date", exact=True).fill(DAY)
        owner.get_by_label("Collaboration mode", exact=True).select_option("IN_PERSON")
        owner.get_by_label("Required role (optional)", exact=True).fill("Developer")
        region = submit(owner, HACK)
        card = select_invitation(helper, HACK)
        expect(card.get_by_text("Demo Requester", exact=True)).to_have_count(0)
        card.get_by_role("button", name="Interested", exact=True).click()
        expect(card.get_by_role("status")).to_have_text("Interest sent.")
        owner.bring_to_front()
        region.get_by_role("button", name="Refresh activity").click()
        interest = owner.get_by_role("region", name="Interested", exact=True)
        confirm = interest.get_by_role("button", name="Confirm collaboration", exact=True)
        expect(confirm).to_be_visible()
        expect(interest.get_by_text("Demo Helper C", exact=True)).to_have_count(0)
        shot(owner, pictures, "team", "desktop")
        confirm.click()
        expect(owner.get_by_text("Demo Helper C", exact=True)).to_be_visible()
        owner.get_by_role("button", name="Close recruitment", exact=True).click()
        expect(owner.get_by_text("Resolved", exact=True)).to_be_visible()

        manual(owner, "Team", RIDE, "I would like to share a ride from the UM Main Gate to Universiti LRT.")
        fill_ride(owner, "09:00", "09:30")
        region = submit(owner, RIDE)
        card = select_invitation(helper, RIDE)
        card.get_by_role("button", name="Interested", exact=True).click()
        expect(card.get_by_role("status")).to_have_text("Interest sent.")
        owner.bring_to_front()
        region.get_by_role("button", name="Refresh activity").click()
        owner.get_by_role("button", name="Confirm collaboration", exact=True).click()
        count(region, "Confirmed connections", 1)
        owner.get_by_role("link", name="View confirmed collaborations").click()
        ride = owner.get_by_role("region", name=RIDE, exact=True)
        expect(ride.get_by_text("Demo Helper C", exact=True)).to_be_visible()
        expect(ride.get_by_text("09:00–09:30", exact=True)).to_be_visible()
        nav(helper, "Me")
        helper.get_by_role("link", name="View connections", exact=True).click()
        expect(helper.get_by_role("region", name=RIDE, exact=True).get_by_text("Demo Requester", exact=True)).to_be_visible()
        stranger = tabs[1]
        nav(stranger, "Me")
        stranger.get_by_role("link", name="View connections", exact=True).click()
        expect(stranger.get_by_text("No confirmed collaborations yet.", exact=True)).to_be_visible()
        print("PASS UMate Hackathon Team and Ride Sharing, consent, request-scoped team roster, and partner privacy", flush=True)
    finally:
        helper.close()


def exercise_replacement(context, tabs):
    owner, *helpers = tabs
    manual(owner, "Academic", ACADEMIC, "How should I narrow my fictional final-year project?")
    owner.get_by_label("Academic topic", exact=True).fill("Project scope")
    owner.get_by_label("Essential skills (one per line)", exact=True).fill("FYP guidance")
    region = submit(owner, ACADEMIC)
    count(region, "Invitations created", 3)
    owner.get_by_role("button", name="Close without resolution", exact=True).click()
    expect(owner.get_by_text("Closed without resolution", exact=True)).to_be_visible()

    manual(owner, "Tech", MORE, "I need a code review to test edge cases in a fictional project.")
    owner.get_by_label("Essential skills (one per line)", exact=True).fill("Code review")
    region = submit(owner, MORE)
    count(region, "Invitations created", 3)
    extra = context.new_page()
    try:
        login(extra, "DEMO-110")
        candidates = helpers + [extra]
        invited = []
        for helper in candidates:
            inbox = api(helper, "GET", "invitations")
            assert inbox.ok
            if any(item["title"] == MORE for item in inbox.json()["invitations"]):
                invited.append(helper)
        assert len(invited) == 3
        replacement = next(helper for helper in candidates if helper not in invited)
        select_invitation(invited[0], MORE).get_by_role("button", name="Pass", exact=True).click()
        expect(invited[0].get_by_text("Invitation declined.", exact=True)).to_be_visible()
        owner.bring_to_front()
        region.get_by_role("button", name="Refresh activity").click()
        count(region, "Declined", 1)
        region.get_by_role("button", name="Need more help").click()
        count(region, "Invitations created", 4)
        card = select_invitation(replacement, MORE)
        card.get_by_role("button", name="Accept", exact=True).click()
        card.get_by_role("button", name="Withdraw", exact=True).click()
        expect(card.get_by_text("Invitation withdrawn.", exact=True)).to_be_visible()
        print("PASS UMate Academic matching, unresolved closure, decline, replacement, and withdrawal", flush=True)
    finally:
        extra.close()


def verify(browser, folder, environment, configured, java, pictures, live):
    context = browser.new_context(viewport={"width": 390, "height": 844})
    errors, request_urls = [], []
    context.on("page", lambda page: page.on("pageerror", lambda error: errors.append(str(error))))
    context.on("request", lambda request: request_urls.append(request.url))
    try:
        with stop_on_exit(["npm", "--prefix", "frontend", "run", "dev"], UMATE, environment, folder / "vite.log"):
            with stop_on_exit(java, JAVA, configured, folder / "java.log"):
                onboard(context, pictures, live)
                tabs = exercise_technical(context, environment, pictures, live)
                owner = tabs[0]
                if not live:
                    exercise_companion(context, tabs, pictures)
                    exercise_replacement(context, tabs)
                owner.bring_to_front()
                identity(owner, *ACCOUNTS[0])
                shot(owner, pictures, "me", "mobile")
                shot(owner, pictures, "me", "desktop")
                nav(owner, "Home")
                expect(owner.get_by_role("link", name=CLINIC, exact=False)).to_be_visible()
                shot(owner, pictures, "home", "desktop")
                shot(owner, pictures, "home", "mobile")
            with stop_on_exit(java, JAVA, environment, folder / "java-restarted.log"):
                owner.reload()
                expect(owner.get_by_role("button", name="Log in", exact=True)).to_be_visible()
                login(owner, ACCOUNTS[0][0], visit=False)
                owner.get_by_role("link", name=CLINIC, exact=False).click()
                expect(owner.get_by_role("heading", name="Resolved", exact=True)).to_be_visible()
                expect(owner.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible()
                originals = owner.get_by_role("region", name="Original student responses", exact=True)
                for answer in ANSWERS:
                    expect(originals.get_by_text(answer, exact=True)).to_be_visible()
                nav(owner, "Home")
                expect(owner.get_by_text("AI is unavailable.", exact=False)).to_be_visible()
                owner.get_by_label("Your question", exact=True).fill("I need manual help reviewing my fictional Java project.")
                owner.get_by_role("button", name="Find people", exact=True).click()
                expect(owner.get_by_text("Manual request details", exact=True)).to_be_visible()
            assert not errors, errors
            assert all(url.startswith(APP) for url in request_urls if "/api/" in url)
            assert not any("openrouter.ai" in url or "openai.com" in url for url in request_urls)
            print("PASS UMate restart restores originals and summary, and offers the no-key manual fallback", flush=True)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--live-openrouter", action="store_true")
    args = parser.parse_args()
    if args.live_openrouter and not os.environ.get("OPENROUTER_API_KEY"):
        parser.error("--live-openrouter requires OPENROUTER_API_KEY in the test launcher environment")
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    for port in (BACKEND_PORT, FRONTEND_PORT):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Use a free test port instead of {port}.")

    with tempfile.TemporaryDirectory(prefix="umate-browser-") as temporary:
        folder = Path(temporary)
        environment = fixture_environment()
        environment.update(RETRIEVER_STUDENT_FILE=str(folder / "students.txt"),
                           RETRIEVER_REQUEST_FILE=str(folder / "requests.txt"), RETRIEVER_INVITATION_SECONDS="86400",
                           RETRIEVER_MAX_ACTIVE_INVITATIONS="3", RETRIEVER_MAX_INVITATION_ATTEMPTS="9")
        subprocess.run(["bash", "backend/dev.sh", "seed-demo"], cwd=ROOT, env=environment,
                       check=True, stdout=subprocess.DEVNULL)
        subprocess.run(["bash", "backend/dev.sh", "test-compile"], cwd=ROOT, env=environment, check=True)
        provider = nullcontext((None, None)) if args.live_openrouter else provider_fixture(folder)
        with provider as (store, url), sync_playwright() as playwright:
            java = ["java", "--add-modules", "jdk.httpserver", "-cp", "backend/build/classes", "Main"]
            if args.live_openrouter:
                configured = {**environment, "OPENROUTER_API_KEY": os.environ["OPENROUTER_API_KEY"]}
            else:
                java[1:1] = [f"-Djavax.net.ssl.trustStore={store}", "-Djavax.net.ssl.trustStoreType=PKCS12",
                             "-Djavax.net.ssl.trustStorePassword=local-fixture"]
                configured = {**environment, "RETRIEVER_AI_API_KEY": FIXTURE_KEY,
                              "RETRIEVER_AI_BASE_URL": url, "RETRIEVER_AI_MODEL": "fixture-model"}
            options = {"executable_path": os.environ["RETRIEVER_CHROME_PATH"]} if "RETRIEVER_CHROME_PATH" in os.environ else {}
            browser = playwright.chromium.launch(headless=True, **options)
            try:
                verify(browser, folder, environment, configured, java, args.screenshots, args.live_openrouter)
            finally:
                browser.close()


if __name__ == "__main__":
    main()
