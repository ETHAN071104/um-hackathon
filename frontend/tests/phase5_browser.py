"""Phase 5 end-to-end tests using real Java and a test-only HTTPS summarizer."""

import os
import socket
import subprocess
import tempfile
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from phase2_browser import (
    APP, JAVA, ROOT, BACKEND_PORT, FRONTEND_PORT, DEMO_PASSWORD, fixture_environment,
    identity, login, signed_out, stop_on_exit,
)
from phase3_browser import FIXTURE_KEY, provider_fixture
from phase4_browser import DAY, manual, submit, saved_titles, fill_ride

CLINIC = "Java polymorphism clinic"
ACADEMIC = "Fictional FYP review"
MORE = "Code review replacement"
HACK = "Campus Hack Day team"
RIDE = "Library route"
EXPIRED = "Short expiry practice"
ANSWERS = [
    "Use a parent reference to a child instance and call an overridden method to see runtime dispatch.",
    "Add the Override annotation and compare a method call with the declared variable type.",
    "Put two different subclasses in the same array and invoke their common method inside a loop.",
]


def sign_in(page, matric, name):
    page.goto(APP)
    login(page, matric, DEMO_PASSWORD)
    identity(page, name, matric)


def tab(context, matric, name):
    page = context.new_page()
    sign_in(page, matric, name)
    return page


def activity(page):
    area = page.get_by_role("region", name="Request activity", exact=True)
    expect(area).to_be_visible()
    return area


def count(area, label, value):
    expect(area.get_by_text(label, exact=True).locator("xpath=..").locator("dd")).to_have_text(str(value))


def inbox(page, title):
    page.bring_to_front()
    page.get_by_role("link", name="Invitations", exact=True).click()
    page.get_by_role("button", name="Refresh invitations", exact=True).click()
    card = page.get_by_role("region", name=title, exact=True)
    expect(card).to_be_visible()
    return card


def answer(page, title, text):
    card = inbox(page, title)
    card.get_by_role("button", name="Accept", exact=True).click()
    card.get_by_label("Your response", exact=True).fill(text)
    card.get_by_role("button", name="Submit response", exact=True).click()
    expect(card.get_by_text(text, exact=True)).to_be_visible()


def visit_request(page, title):
    page.bring_to_front()
    saved_titles(page, title)
    page.get_by_role("link", name=title, exact=True).click()
    return activity(page)


def refresh_activity(page):
    page.bring_to_front()
    area = activity(page)
    area.get_by_role("button", name="Refresh activity", exact=True).click()
    return area


def api(page, method, path, data=None):
    token = page.evaluate("sessionStorage.getItem('retriever.session')")
    return page.request.fetch(APP + "api/" + path, method=method, data=data, headers={"Authorization": f"Bearer {token}"})


def invite_id(page, title):
    rows = api(page, "GET", "invitations").json()["invitations"]
    return next(row["id"] for row in rows if row["title"] == title)


def verify(browser, folder, env, store, provider_url):
    java = ["java", f"-Djavax.net.ssl.trustStore={store}", "-Djavax.net.ssl.trustStoreType=PKCS12",
            "-Djavax.net.ssl.trustStorePassword=local-fixture", "--add-modules", "jdk.httpserver",
            "-cp", "backend/build/classes", "Main"]
    configured = {**env, "RETRIEVER_AI_API_KEY": FIXTURE_KEY, "RETRIEVER_AI_BASE_URL": provider_url,
                  "RETRIEVER_AI_MODEL": "fixture-model"}
    context = browser.new_context(viewport={"width": 390, "height": 850})
    page_errors = []
    context.on("page", lambda page: page.on("pageerror", lambda error: page_errors.append(str(error))))
    try:
        with stop_on_exit(["npm", "--prefix", "frontend", "run", "dev"], APP, env, folder / "vite.log"):
            with stop_on_exit(java, JAVA, configured, folder / "java.log"):
                owner = tab(context, "DEMO-101", "Demo Requester")
                first = tab(context, "DEMO-102", "Demo Helper A")
                second = tab(context, "DEMO-105", "Demo Aira Lin")
                third = tab(context, "DEMO-112", "Demo Iman Lee")
                assert len(context.pages) == 4
                owner.bring_to_front()
                manual(owner, "Technical", CLINIC, "I need help understanding Java polymorphism for my fictional coursework.")
                owner.get_by_label("Essential skills (one per line)", exact=True).fill("Java")
                submit(owner, 3, "Full match")
                count(activity(owner), "Invitations created", 3)
                for helper in (first, second, third):
                    inbox(helper, CLINIC)
                    expect(helper.get_by_text("1 unread", exact=True)).to_be_visible()

                card = inbox(first, CLINIC)
                card.get_by_role("button", name="Mark as read", exact=True).click()
                expect(first.get_by_text("0 unread", exact=True)).to_be_visible()
                first_id = invite_id(first, CLINIC)
                assert api(second, "POST", f"invitations/{first_id}/accept").status == 404
                assert api(second, "POST", f"invitations/{first_id}/response", {"content": ANSWERS[1]}).status == 404
                assert "Demo Requester" not in card.inner_text(), "Identity disclosed before consent"

                answer(first, CLINIC, ANSWERS[0])
                count(refresh_activity(owner), "Responses received", 1)
                owner.get_by_role("button", name="Generate AI summary", exact=True).click()
                expect(owner.get_by_text("Based on 1 of 3 responses", exact=False)).to_be_visible()
                answer(second, CLINIC, ANSWERS[1])
                answer(third, CLINIC, ANSWERS[2])
                count(refresh_activity(owner), "Responses received", 3)
                expect(owner.get_by_text("This summary is out of date.", exact=False)).to_be_visible()
                time.sleep(3.1)
                owner.get_by_role("button", name="Regenerate summary", exact=True).click()
                expect(owner.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible()
                originals = owner.get_by_role("region", name="Original student responses")
                for original in ANSWERS:
                    expect(originals.get_by_text(original, exact=True)).to_be_visible()
                activity(owner).get_by_role("button", name="Mark as resolved", exact=True).click()
                expect(activity(owner).get_by_text("Resolved", exact=True)).to_be_visible()
                assert api(first, "POST", f"invitations/{first_id}/response", {"content": ANSWERS[1]}).status == 409
                owner.reload()
                expect(owner.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible()
                first.reload()
                expect(inbox(first, CLINIC).get_by_text(ANSWERS[0], exact=True)).to_be_visible()
                print("PASS four tabs, committed invitations, unread counts, three replies, partial and updated HTTPS fixture summaries, and resolution", flush=True)

                academic = tab(context, "DEMO-103", "Demo Helper B")
                owner.bring_to_front()
                manual(owner, "Academic", ACADEMIC, "I would like guidance on narrowing the scope of my fictional final-year project.")
                owner.get_by_label("Academic topic", exact=True).fill("Project scope")
                owner.get_by_label("Essential skills (one per line)", exact=True).fill("FYP guidance")
                submit(owner, 3, "Full match")
                answer(academic, ACADEMIC, "Start with a narrow research question and agree on a measurable deliverable with your supervisor.")
                count(refresh_activity(owner), "Responses received", 1)

                manual(owner, "Technical", MORE, "Can someone review a fictional code sample and suggest how to test its edge cases?")
                owner.get_by_label("Essential skills (one per line)", exact=True).fill("Code review")
                submit(owner, 3, "Full match")
                decline = inbox(first, MORE)
                decline.get_by_role("button", name="Decline", exact=True).click()
                expect(decline.get_by_text("Invitation declined.", exact=True)).to_be_visible()
                count(refresh_activity(owner), "Declined", 1)
                activity(owner).get_by_role("button", name="Need more help", exact=True).click()
                expect(activity(owner).get_by_text("1 invitation created.", exact=True)).to_be_visible()
                count(activity(owner), "Invitations created", 4)
                print("PASS Academic response and an actual replacement after decline", flush=True)

                companion = tab(context, "DEMO-104", "Demo Helper C")
                owner.bring_to_front()
                manual(owner, "Campus Companion", HACK, "I am looking for a Developer for a fictional in-person campus hackathon.")
                owner.get_by_label("Companion type", exact=True).select_option("HACKATHON_TEAM")
                owner.get_by_label("Event name", exact=True).fill("Campus Hack Day")
                owner.get_by_label("Event date", exact=True).fill(DAY)
                owner.get_by_label("Collaboration mode", exact=True).select_option("IN_PERSON")
                owner.get_by_label("Required role (optional)", exact=True).fill("Developer")
                submit(owner, 2, "Partial match")
                owner_request = owner.url.rsplit("/", 1)[1]
                selected = inbox(companion, HACK)
                hack_id = invite_id(companion, HACK)
                assert api(owner, "POST", f"requests/{owner_request}/connections", {"invitationId": hack_id}).status == 409
                selected.get_by_role("button", name="Interested", exact=True).click()
                expect(selected.get_by_text("Interest sent.", exact=True)).to_be_visible()
                refresh_activity(owner)
                expect(owner.get_by_text("Interested student 1", exact=True)).to_be_visible()
                expect(owner.get_by_text("Demo Helper C", exact=True)).to_have_count(0)
                owner.get_by_role("button", name="Confirm collaboration", exact=True).click()
                expect(owner.get_by_text("Collaboration confirmed. View it in Connections.", exact=True)).to_be_visible()
                activity(owner).get_by_role("button", name="Close recruitment", exact=True).click()
                expect(activity(owner).get_by_text("Resolved", exact=True)).to_be_visible()

                manual(owner, "Campus Companion", RIDE, "I would like a ride between two public campus meeting areas.")
                fill_ride(owner, "09:00", "09:30")
                submit(owner, 2, "Partial match")
                ride_card = inbox(companion, RIDE)
                ride_card.get_by_role("button", name="Interested", exact=True).click()
                expect(ride_card.get_by_text("Interest sent.", exact=True)).to_be_visible()
                refresh_activity(owner)
                owner.get_by_role("button", name="Confirm collaboration", exact=True).click()
                expect(activity(owner).get_by_text("Resolved", exact=True)).to_be_visible()
                count(activity(owner), "Closed or withdrawn", 1)
                for page, collaborator in ((owner, "Demo Helper C"), (companion, "Demo Requester")):
                    page.bring_to_front()
                    page.get_by_role("link", name="Connections", exact=True).click()
                    ride = page.get_by_role("region", name=RIDE, exact=True)
                    expect(ride.get_by_text(collaborator, exact=True)).to_be_visible()
                    expect(ride.get_by_text("09:00–09:30", exact=True)).to_be_visible()
                stranger = api(academic, "GET", "connections").json()
                assert not stranger, "Unrelated students must not see either connection"
                print("PASS Hackathon and Ride Sharing mutual consent, participant privacy, and ride closure", flush=True)

            offline = {**env, "RETRIEVER_INVITATION_SECONDS": "4"}
            with stop_on_exit(java, JAVA, offline, folder / "java-restart.log"):
                for page in (owner, first, second, third):
                    page.reload()
                    signed_out(page, expired=True)
                login(owner, "DEMO-101", DEMO_PASSWORD)
                identity(owner, "Demo Requester", "DEMO-101")
                visit_request(owner, CLINIC)
                expect(owner.get_by_text("Based on 3 of 3 responses · R1, R2, R3", exact=True)).to_be_visible()
                expect(activity(owner).get_by_text("Resolved", exact=True)).to_be_visible()
                login(first, "DEMO-102", DEMO_PASSWORD)
                first.get_by_role("link", name="My contributions", exact=True).click()
                expect(first.get_by_text(ANSWERS[0], exact=True)).to_be_visible()
                owner.get_by_role("link", name="Connections", exact=True).click()
                expect(owner.get_by_role("region", name=RIDE, exact=True).get_by_text("Demo Helper C", exact=True)).to_be_visible()

                visit_request(owner, ACADEMIC)
                owner.get_by_role("button", name="Generate AI summary", exact=True).click()
                expect(owner.get_by_role("alert").get_by_text("Summary generation is unavailable", exact=False)).to_be_visible()
                expect(owner.get_by_text("Start with a narrow research question", exact=False)).to_be_visible()
                activity(owner).get_by_role("button", name="Mark as resolved", exact=True).click()
                expect(activity(owner).get_by_text("Resolved", exact=True)).to_be_visible()

                manual(owner, "Technical", EXPIRED, "I would like programming guidance on a fictional Java problem.")
                owner.get_by_label("Essential skills (one per line)", exact=True).fill("Java")
                submit(owner, 3, "Full match")
                time.sleep(4.2)
                count(refresh_activity(owner), "Expired", 3)
                expired_id = invite_id(first, EXPIRED)
                assert api(first, "POST", f"invitations/{expired_id}/accept").status == 410
                activity(owner).get_by_role("button", name="Close without resolution", exact=True).click()
                expect(activity(owner).get_by_text("Closed without resolution", exact=True)).to_be_visible()
                print("PASS restart restores invitations, responses, summaries and connections; offline resolution and expired-invite closure", flush=True)
        assert not page_errors, page_errors
    finally:
        context.close()


def main():
    for port in (BACKEND_PORT, FRONTEND_PORT):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) == 0:
                raise SystemExit(f"Use a free test port instead of {port}.")

    with tempfile.TemporaryDirectory(prefix="retriever-lifecycle-browser-") as temporary:
        folder = Path(temporary)
        env = fixture_environment()
        env.update(RETRIEVER_STUDENT_FILE=str(folder / "data" / "students.txt"),
                   RETRIEVER_REQUEST_FILE=str(folder / "data" / "requests.txt"), RETRIEVER_INVITATION_SECONDS="86400",
                   RETRIEVER_MAX_ACTIVE_INVITATIONS="3", RETRIEVER_MAX_INVITATION_ATTEMPTS="9")
        seed = subprocess.run(["bash", "backend/dev.sh", "seed-demo"], cwd=ROOT, env=env,
                              check=True, capture_output=True, text=True)
        assert "Demo accounts created: 12." in seed.stdout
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
