"""Record the real UMate browser on a fresh roster. Live AI is never replaced by a fixture."""
import argparse
import base64
from contextlib import contextmanager, nullcontext
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from urllib.parse import urlparse
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'frontend/tests'))
import phase6_browser as umate
import phase5_browser as lifecycle

FPS = 30
VIEW = {'width': 1920, 'height': 1080}
ENTRY = 'DEMO-VIDEO'
ENTRY_NAME = 'Demo Kai Tan'
REQUESTER = 'DEMO-101'
QUESTION = ('I have an internship interview at Intel next week. I want to hear from students who have done an '
            'internship, so I know what to prepare.')
QUESTION_TITLE = 'Prepare for an Intel internship interview'
CHAT_TEXT = 'Thanks! What did they ask you in the interview?'
TEAM_TITLE = 'UM Hackathon 2026 team'
TEAM_PROMPT = 'I am joining UM Hackathon 2026 and need a developer for our team.'
EXPERIENCE = ('I did a three-month software internship last year and helped two friends prepare for their interviews. '
              'I also led a campus hackathon team and used Java and Git every week.')
INTERNSHIP_POOL = {'DEMO-103', 'DEMO-107', 'DEMO-109'}
HELPER_NAMES = {'DEMO-103': 'Demo Helper B', 'DEMO-107': 'Demo Citra Lau', 'DEMO-109': 'Demo Erin Koh'}
# Replies are typed by the capture on behalf of fictional demo helpers; each says who they are in their own words.
ANSWER_BY = {
    'DEMO-103': 'I did my Intel internship last summer. They asked me to walk through one project in detail, so prepare a two-minute story with the problem, your part and the result.',
    'DEMO-107': 'I did a Shopee internship on a data team. Be ready to explain your numbers in plain words, and bring one question about what the team does every day.',
    'DEMO-109': 'I did a Grab internship, and the interview was mostly about teamwork. Practise two stories about a deadline or a disagreement, and ask what a normal week looks like.',
}
HIGHLIGHT = {'DEMO-103': 'Intel internship', 'DEMO-107': 'Shopee internship', 'DEMO-109': 'Grab internship'}
SKILLS_VOCAB = ['Java', 'OOP', 'Debugging', 'Git', 'Code review', 'Revision groups', 'Linux', 'Statistics', 'FYP guidance',
                'Internships', 'Peer tutoring', 'Team planning', 'Hackathons', 'Study groups', 'Campus events', 'Testing',
                'Teammate recruitment', 'Ride sharing']

CURSOR_SCRIPT = """
(() => {
  const start = () => {
    if (document.getElementById('demo-cursor')) return;
    const cursor = document.createElement('div');
    cursor.id = 'demo-cursor';
    cursor.style.cssText = 'position:fixed;left:0;top:0;width:30px;height:30px;margin:-3px 0 0 -3px;z-index:2147483647;pointer-events:none;display:none';
    cursor.innerHTML = '<svg viewBox="0 0 26 26" width="30" height="30"><path d="M3 2 L3 20 L8 15.5 L11.5 23 L14.5 21.7 L11 14.5 L18 14.5 Z" fill="#2b2118" stroke="#fffdf8" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(cursor);
    addEventListener('mousemove', (event) => {
      cursor.style.display = 'block';
      cursor.style.transform = 'translate(' + event.clientX + 'px,' + event.clientY + 'px)';
    }, true);
    addEventListener('mousedown', (event) => {
      const ring = document.createElement('div');
      ring.style.cssText = 'position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:4px solid #b5553a;z-index:2147483646;pointer-events:none;left:' + event.clientX + 'px;top:' + event.clientY + 'px';
      document.documentElement.appendChild(ring);
      ring.animate([{transform: 'scale(.3)', opacity: .95}, {transform: 'scale(1.5)', opacity: 0}], {duration: 520, easing: 'ease-out'}).onfinish = () => ring.remove();
    }, true);
  };
  if (document.documentElement) start(); else addEventListener('DOMContentLoaded', start);
})();
"""


def glide(page, target, pause=320, steps=28):
    """Move the visible demo cursor to the control first, so the click can be seen."""
    target.scroll_into_view_if_needed()
    box = target.bounding_box()
    if box:
        page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, steps=steps)
        page.wait_for_timeout(pause)


def free_port():
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        return probe.getsockname()[1]


def provider_key():
    key = os.environ.get('OPENROUTER_API_KEY')
    local = ROOT / 'backend/.env'
    if not key and local.is_file():
        for line in local.read_text().splitlines():
            name, sep, value = line.strip().removeprefix('export ').partition('=')
            if sep and name.strip() == 'OPENROUTER_API_KEY':
                words = shlex.split(value, comments=True)
                return words[0] if len(words) == 1 else None
    return key


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


class Recorder:
    def __init__(self, output, resume=False):
        self.output = output
        self.raw = output / 'raw'
        self.raw.mkdir(parents=True, exist_ok=resume)
        self.ffmpeg = os.environ.get('FFMPEG_BIN') or subprocess.check_output(
            ['node', '-p', "require('@ffmpeg-installer/ffmpeg').path"], cwd=ROOT / 'video', text=True
        ).strip()
        self.log = json.loads((output / 'runtime.json').read_text()) if resume else []
        self.markers = json.loads((output / 'markers.json').read_text()) if resume else {}
        self.accounts = {ENTRY: ENTRY_NAME, REQUESTER: 'Demo Requester'}
        self.request = None
        self.sent = []
        self.students_file = None

    def flush(self):
        write_json(self.output / 'runtime.json', self.log)
        write_json(self.output / 'markers.json', self.markers)

    @contextmanager
    def clip(self, page, name, account):
        page.bring_to_front()
        session = page.context.new_cdp_session(page)
        images = []
        previous_request = self.request
        markers = []

        def frame(event):
            images.append((event['metadata']['timestamp'], base64.b64decode(event['data'])))
            session.send('Page.screencastFrameAck', {'sessionId': event['sessionId']})

        def mark(key, expected, observed, anchor=None, center=False, hold=3400):
            box = None
            if anchor is not None:
                # Resolve and scroll together so a React refresh cannot detach an element in between.
                box = anchor.evaluate("""(element, center) => {
                    const rect = element.getBoundingClientRect();
                    if (center || rect.top < 96 || rect.bottom > window.innerHeight - 165)
                        element.scrollIntoView({block: 'center', behavior: 'instant'});
                    const position = element.getBoundingClientRect();
                    return [position.x, position.y, position.width, position.height].map(Math.round);
                }""", center)
            page.wait_for_timeout(290)
            markers.append((key, time.time(), expected, observed, box))
            page.wait_for_timeout(hold)

        def response(event):
            path = urlparse(event.url).path
            if not path.startswith('/api/') or event.request.method == 'GET':
                return
            self.log.append({'recordedAt': datetime.now(timezone.utc).isoformat(), 'account': account,
                             'requestId': self.request, 'operation': f'{event.request.method} {path}',
                             'status': event.status, 'recording': name + '.mp4'})

        page.on('response', response)
        session.on('Page.screencastFrame', frame)
        session.send('Page.startScreencast', {'format': 'jpeg', 'quality': 96, 'maxWidth': VIEW['width'], 'maxHeight': VIEW['height']})
        try:
            page.wait_for_timeout(400)
            yield mark
            page.wait_for_timeout(350)
        finally:
            ended = time.time()
            page.remove_listener('response', response)
            session.send('Page.stopScreencast')
            session.detach()
            request = self.request
            self.request = previous_request
            if not images:
                raise RuntimeError(f'No browser frames for {name}')
            first = images[0][0]
            with tempfile.TemporaryDirectory(prefix='umate-raw-frames-') as folder:
                folder = Path(folder)
                concat = []
                for index, (timestamp, data) in enumerate(images):
                    frame_path = folder / f'{index}.jpg'
                    frame_path.write_bytes(data)
                    next_time = images[index + 1][0] if index + 1 < len(images) else ended
                    concat.extend((f"file '{frame_path}'", f'duration {max(0.001, next_time - timestamp):.6f}'))
                concat.append(f"file '{frame_path}'")
                (folder / 'sequence.txt').write_text('\n'.join(concat))
                subprocess.run([self.ffmpeg, '-v', 'error', '-n', '-f', 'concat', '-safe', '0', '-i',
                                str(folder / 'sequence.txt'), '-vf', f'fps={FPS},crop=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
                                '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '17', '-movflags', '+faststart',
                                str(self.raw / (name + '.mp4'))], check=True)
            for key, timestamp, expected, observed, box in markers:
                assert key not in self.markers, key
                self.markers[key] = {'filename': name + '.mp4', 'source': round(timestamp - first, 3),
                                     'expected': expected, 'observed': observed, 'account': account, 'viewportBox': box}
                self.log.append({'recordedAt': datetime.fromtimestamp(timestamp, timezone.utc).isoformat(),
                                 'account': account, 'requestId': request, 'operation': key,
                                 'expected': expected, 'observed': observed, 'passed': expected != 'Live AI operation',
                                 'recording': name + '.mp4'})
            self.flush()
            print(f'Recorded {name} ({round(ended - first, 1)}s)', flush=True)


def text_field(page, label, text, slow=False):
    field = page.get_by_label(label, exact=True)
    if slow:
        field.press_sequentially(text, delay=12)
    else:
        field.fill(text)
    return field


def assert_mode(page, path, predicate):
    data = lifecycle.api(page, 'GET', path)
    assert data.ok and predicate(data.json()), f'Unexpected saved state for GET {path}: {data.status}'
    return data.json()


def record_profile(rec, owner, tab, configured):
    profile_available = False
    new = tab()
    with rec.clip(owner, 'D01-home', REQUESTER) as mark:
        mark('home', 'UMate Home loads', 'Live Home with Find people composer', owner.get_by_role('heading', name="Find someone who's been there."))
    new.goto(umate.UMATE)
    new.wait_for_load_state('networkidle')
    with rec.clip(new, 'D01-registration', ENTRY) as mark:
        new.get_by_role('link', name='Create an account', exact=True).click()
        for label, value in (('Full name', ENTRY_NAME), ('Matric number', ENTRY), ('Programme', 'Computer Science'),
                             ('Year of study', '2'), ('Password', umate.ENTRY_PASSWORD), ('Confirm password', umate.ENTRY_PASSWORD)):
            field = text_field(new, label, value)
            if 'assword' in label:
                expect(field).to_have_attribute('type', 'password')
        mark('registration', 'Synthetic signup form ready', 'Fields populated and passwords masked', new.get_by_role('button', name='Create account', exact=True))
        new.get_by_role('button', name='Create account', exact=True).click()
        notice = new.get_by_role('status')
        expect(notice).to_have_text('Account created. Sign in to continue.')
        mark('registered', 'Registration accepted', 'Account created. Sign in to continue.', notice)
        umate.login(new, ENTRY, umate.ENTRY_PASSWORD, visit=False)
        umate.identity(new, ENTRY, ENTRY_NAME)
        mark('login', 'New account can sign in', 'Signed in as ' + ENTRY_NAME, new.get_by_role('heading', name=ENTRY_NAME))
    new.get_by_role('link', name='Set up your capability profile', exact=True).click()
    # Capture the no-cost alternative on a separate, genuine run before returning to the AI form.
    with rec.clip(new, 'D01-manual-assessment', ENTRY) as mark:
        new.get_by_role('button', name='Use manual assessment').click()
        manual = new.get_by_role('region', name='Manual self-assessment')
        for label in ('Technical experience', 'Academic experience', 'Collaboration experience'):
            manual.get_by_label(label).select_option(index=2)
        manual.get_by_label('Your skills (one per line, optional)').fill('Java\nGit')
        mark('manual', 'Manual assessment can be completed independently', 'Three manual levels and editable skill tags', manual)
        manual.get_by_role('button', name='Review manual profile').click()
        manual_review = new.get_by_role('region', name='Review your proposed profile')
        expect(manual_review.get_by_text('Manual self-assessment', exact=False)).to_be_visible()
        mark('manual_review', 'Java returns a manual proposal', 'Manual capability assessment preview', manual_review)
        manual_review.get_by_role('button', name='Discard proposal').click()
        new.get_by_role('button', name='Hide manual assessment').click()
    with rec.clip(new, 'D01-ai-profile', ENTRY) as mark:
        experience = text_field(new, 'Your experience', EXPERIENCE, slow=True)
        mark('experience', 'Fictional experience entered', 'Java, programming coursework and teamwork in the experience field', experience)
        if configured:
            with new.expect_response(lambda r: r.request.method == 'POST' and '/api/profile/analyze' in r.url, timeout=28000) as event:
                glide(new, new.get_by_role('button', name='Analyze profile'))
                new.get_by_role('button', name='Analyze profile').click()
                mark('analyzing', 'Profile analysis launched', 'Browser submitted the fictional experience to Java')
            profile_available = event.value.ok
        proposal = new.get_by_role('region', name='Review your proposed profile')
        if profile_available:
            expect(proposal.get_by_text('AI-estimated profile', exact=True)).to_be_visible()
            expect(proposal.locator('.capability-scores dd strong')).to_have_count(3)
            mark('ai_profile', 'Live AI proposal shows tags and three scores', 'AI-estimated profile with capability scores and tags', proposal)
            confirm = proposal.get_by_role('button', name='Confirm profile')
            mark('profile_review', 'Review before confirmation', 'Unverified scores and explicit Confirm profile control', confirm, center=True)
        else:
            mark('profile_blocker', 'Live AI operation', 'Live profile analysis unavailable or rejected by provider')
            if new.get_by_role('button', name='Use manual assessment').is_visible():
                new.get_by_role('button', name='Use manual assessment').click()
            manual = new.get_by_role('region', name='Manual self-assessment')
            for label in ('Technical experience', 'Academic experience', 'Collaboration experience'):
                manual.get_by_label(label).select_option(index=2)
            manual.get_by_label('Your skills (one per line, optional)').fill('Java\nGit')
            manual.get_by_role('button', name='Review manual profile').click()
        glide(new, proposal.get_by_role('button', name='Confirm profile'))
        proposal.get_by_role('button', name='Confirm profile').click()
        expect(new.get_by_role('heading', name=ENTRY_NAME)).to_be_visible()
        new.get_by_text('Capability profile', exact=True).click()
        expect(new.get_by_text('AI-estimated profile' if profile_available else 'Manual self-assessment', exact=False)).to_be_visible()
        mark('profile_saved', 'Confirmed profile saved by Java', 'Capability profile remains attached to the signed-in student', new.get_by_text('Capability profile', exact=True))
    with rec.clip(new, 'D01-availability', ENTRY) as mark:
        toggle = new.get_by_role('switch', name='Do not disturb')
        expect(toggle).to_be_checked()
        preference = new.locator('.pref').first
        mark('availability_paused', 'New accounts start paused', 'Do not disturb on: new invitations paused', preference, center=True, hold=3400)
        glide(new, toggle)
        toggle.click()
        expect(toggle).not_to_be_checked()
        mark('availability', 'Student chooses availability', 'Do not disturb off', preference, hold=3400)
        new.reload()
        expect(toggle).not_to_be_checked()
        glide(new, toggle)
        toggle.click()
        expect(toggle).to_be_checked()
        mark('availability_saved', 'Availability persists and can be restored', 'Do not disturb on; new profile excluded from matching', preference, hold=3400)

    return profile_available


def main(browser, rec, app, configured, reuse_profile):
    contexts = []
    errors = []

    def tab(matric=None):
        # Motion stays on: Umi's delivery, Mati's arrival and the high-five are part of the product.
        context = browser.new_context(viewport=VIEW, device_scale_factor=1, reduced_motion='no-preference')
        context.add_init_script(CURSOR_SCRIPT)
        contexts.append(context)
        page = context.new_page()
        page.on('pageerror', lambda err: errors.append(err.name))
        if matric:
            umate.login(page, matric)
        return page

    owner = tab(REQUESTER)
    flags = {'profile': reuse_profile, 'classification': False, 'summary': False}
    if not reuse_profile:
        flags['profile'] = record_profile(rec, owner, tab, configured)

    with rec.clip(owner, 'D02-categories', REQUESTER) as mark:
        umate.nav(owner, 'Home')
        composer = owner.locator('.composer')
        typed = composer.locator('textarea')
        expect(typed).to_be_visible()
        for label, sample, key in (('Tech', 'My nested loop prints one row short. Why?', 'cat_tech'),
                                   ('Academic', 'Which WIX1002 topics should I revise?', 'cat_academic'),
                                   ('Career', 'How should I prepare for a software engineering interview?', 'cat_career')):
            category_tab = owner.get_by_role('button', name=label, exact=True)
            glide(owner, category_tab, 200, 18)
            category_tab.click()
            typed.fill('')
            typed.press_sequentially(sample, delay=14)
            mark(key, f'{label} tab shows its own fields', f'{label} question typed; nothing is submitted', composer, hold=1400)
    owner.reload()

    with rec.clip(owner, 'D02-question-and-classification', REQUESTER) as mark:
        umate.nav(owner, 'Home')
        question = owner.locator('.composer textarea')
        expect(question).to_be_visible()
        question.click()
        question.press_sequentially(QUESTION, delay=22)
        mark('question', 'Requester describes an internship question', 'Natural-language question in Home without a category selected',
             owner.locator('.composer'), hold=3400)
        find = owner.get_by_role('button', name='Find people', exact=True)
        glide(owner, find)
        if configured:
            with owner.expect_response(lambda r: r.request.method == 'POST' and '/api/requests/classify' in r.url, timeout=28000) as event:
                find.click()
                mark('interpreting', 'Classification launched', 'Browser submitted the natural-language question to Java', hold=900)
            flags['classification'] = event.value.ok
        else:
            find.click()
        review = owner.get_by_role('region', name='Review your request')
        if flags['classification']:
            expect(review.get_by_text('AI-assisted interpretation.', exact=False)).to_be_visible()
            category = review.get_by_label('Category', exact=True)
            if category.input_value() != 'ACADEMIC':
                category.select_option('ACADEMIC')
            topic = review.get_by_label('Academic topic', exact=True)
            if not topic.input_value().strip():
                topic.fill('Internship interview preparation')
            mark('classification', 'Real proposal understands the internship question',
                 'AI proposal with category, topic and suggested skills', review, hold=3600)
        else:
            mark('classification_blocker', 'Live AI operation', 'Live classification unavailable or rejected by provider')
            if not review.is_visible():
                umate.manual(owner, 'Academic', QUESTION_TITLE, QUESTION)
        assert_mode(owner, 'requests', lambda items: len(items) == 0)
        title = review.get_by_label('Title', exact=True).input_value().strip() or QUESTION_TITLE
        review.get_by_label('Title', exact=True).fill(title)
        # Seed students carry Internships and FYP guidance tags; asking for either keeps the pool at three real helpers.
        review.get_by_label('Essential skills (one per line)').fill('')
        review.get_by_label('Preferred skills (one per line)').fill('Internships\nFYP guidance')
    with rec.clip(owner, 'D02-confirmation-and-matching', REQUESTER) as mark:
        confirm = owner.get_by_role('button', name='Confirm and find matches', exact=True)
        mark('review', 'User review before submission', 'Editable request with the internship skills to look for', confirm, hold=3400)
        glide(owner, confirm)
        region = umate.submit(owner, title)
        request_id = owner.url.rsplit('/', 1)[-1]
        rec.request = request_id
        stage = owner.get_by_role('region', name='Request delivery')
        expect(stage).to_be_visible()
        mark('delivery', 'Umi delivers the invitations', 'Umi sends one invitation to each matched student', stage, hold=3400)
        expect(stage).to_be_hidden(timeout=12000)
        saved = assert_mode(owner, f'requests/{request_id}', lambda d: d['title'] == title and d['category'] == 'ACADEMIC')
        match = saved['match']
        assert 2 <= match['selectedCount'] <= 3, match
        assert match['tiers'] == sorted(match['tiers'], key=lambda tier: tier != 'PRIMARY')
        umate.count(region, 'Invitations created', match['selectedCount'])
        why = region.get_by_text('Why these students?', exact=True)
        glide(owner, why)
        why.click()
        mark('matching', 'Java creates at most three invitations in priority order',
             f"{match['selectedCount']} invitations · tiers {', '.join(match['tiers'])}", region.get_by_role('region', name='Matching result'), hold=3400)
    rec.request = request_id
    pages = {}

    def account(matric):
        if matric not in pages:
            pages[matric] = tab(matric)
        return pages[matric]

    def invited(identifier, candidates):
        winners = []
        for matric in candidates:
            inbox = assert_mode(account(matric), 'invitations', lambda d: isinstance(d['invitations'], list))
            winners.extend((matric, item['id']) for item in inbox['invitations'] if item['requestId'] == identifier)
        return winners

    all_students = [f'DEMO-{number}' for number in range(102, 113)]
    actual = invited(request_id, all_students)
    assert len(actual) == len(set(actual)) == match['selectedCount']
    assert not invited(request_id, [REQUESTER])
    assert {m for m, _ in actual} <= INTERNSHIP_POOL, 'Selection does not satisfy the verified Java seed profile criteria'
    rec.log.append({'recordedAt': datetime.now(timezone.utc).isoformat(), 'account': REQUESTER,
                    'requestId': request_id, 'operation': 'GET /api/invitations across isolated accounts', 'status': 200,
                    'expected': 'Distinct eligible helpers, no requester, primary before fallback',
                    'observed': {'actualHelpers': [m for m, _ in actual], 'tiers': match['tiers']}, 'passed': True,
                    'recording': 'D02-confirmation-and-matching.mp4'})
    for index, (matric, invitation) in enumerate(actual, 1):
        helper = account(matric)
        answer = ANSWER_BY[matric]
        rec.sent.append(answer)
        rec.accounts[matric] = HELPER_NAMES[matric]
        with rec.clip(helper, f'D03-helper-{index:02}', matric) as mark:
            card = umate.select_invitation(helper, title)
            mark(f'invite{index}', 'Matched student receives the same request', f'Incoming invitation {invitation}', card, hold=3400)
            accept = card.get_by_role('button', name='Accept', exact=True)
            glide(helper, accept)
            accept.click()
            box = card.get_by_label('Your answer', exact=True)
            expect(box).to_be_visible()
            mark(f'accepted{index}', 'Invitation accepted before replying', 'Accepted invitation and answer editor', box, hold=500)
            box.press_sequentially(answer, delay=24)
            send = card.get_by_role('button', name='Send answer')
            glide(helper, send, 260, steps=18)
            send.click()
            expect(card.get_by_text(answer, exact=True)).to_be_visible()
            mark(f'reply{index}', 'Distinct answer is saved by Java', answer, card.get_by_text(answer, exact=True), hold=3400)

    with rec.clip(owner, 'D03-originals-and-summary', REQUESTER) as mark:
        # The requester's tab was already open while the helpers replied, so the app had already shown Mati's note unseen.
        # Reset the per-tab 'seen' counter and reload: this is what a requester returning to the request would see.
        owner.evaluate("id => sessionStorage.setItem('umate.seen.' + id, '0')", request_id)
        owner.reload()
        arrival = owner.locator('.mati-note')
        expect(arrival).to_be_visible(timeout=12000)
        umate.count(umate.activity(owner), 'Responses received', len(actual))
        mark('arrival', 'Mati brings the new responses', f'{len(actual)} new responses', arrival, hold=3400)
        originals = owner.get_by_role('region', name='Original student responses')
        for answer in rec.sent:
            expect(originals.get_by_text(answer, exact=True)).to_be_visible()
        mark('responses', 'All original student replies are readable together', f'{len(rec.sent)} anonymous replies', originals, center=True, hold=4200)
        chat_button = originals.get_by_role('button', name='Message R1', exact=True)
        chat_button.scroll_into_view_if_needed()
        glide(owner, chat_button)
        chat_button.click()
        chat = owner.get_by_role('region', name='Chat with R1')
        expect(chat).to_be_visible()
        mark('chat_open', 'Requester can message a helper anonymously', 'Chat opens and says names stay hidden until both agree', chat, center=True, hold=2200)
        chat_field = chat.get_by_label('Message R1', exact=True)
        chat_field.press_sequentially(CHAT_TEXT, delay=16)
        chat_send = chat.get_by_role('button', name='Send', exact=True)
        glide(owner, chat_send, 240, steps=18)
        chat_send.click()
        expect(chat.get_by_role('log')).to_contain_text(CHAT_TEXT)
        mark('chat_sent', 'Message is sent without revealing names', 'Message appears in the anonymous chat', chat, center=True, hold=3400)
        meetup = chat.get_by_role('button', name='Meetup', exact=True)
        glide(owner, meetup)
        meetup.click()
        invite_form = chat.locator('form.meet-form')
        expect(invite_form).to_be_visible()
        mark('meet_form', 'Requester can choose a meetup or an online meeting', 'Online meeting and Meetup options, meetup form open', chat, center=True, hold=2600)
        invite_form.locator('input[type=date]').fill((datetime.now() + timedelta(days=3)).date().isoformat())
        send_invite = invite_form.get_by_role('button', name='Send invitation')
        glide(owner, send_invite, 260, steps=18)
        send_invite.click()
        expect(chat.get_by_text('Meetup invitation')).to_be_visible()
        mark('meet_sent', 'Meetup invitation appears in the chat', 'Meetup invitation waiting for the helper', chat, center=True, hold=3200)
        chat.get_by_role('button', name='Close chat').click()
        if configured:
            button = owner.get_by_role('button', name='Generate AI summary')
            button.scroll_into_view_if_needed()
            glide(owner, button)
            mark('summary_button', 'Requester asks for a summary', 'Generate AI summary action', button, center=True, hold=1500)
            with owner.expect_response(lambda r: r.request.method == 'POST' and r.url.endswith('/summary'), timeout=40000) as event:
                button.click()
                mark('summarizing', 'Summary launched for committed replies', 'Java summary request submitted', hold=1400)
            flags['summary'] = event.value.ok
        if flags['summary']:
            count = len(rec.sent)
            refs = owner.get_by_text(f'Based on {count} of {count} responses · ' + ', '.join(f'R{n}' for n in range(1, count + 1)), exact=True)
            expect(refs).to_be_visible()
            state = assert_mode(owner, f'requests/{request_id}/lifecycle', lambda d: d['responseCount'] == count and bool(d['summary']))
            assert state['summary']['sourceResponseCount'] == count and not state['summary']['outdated']
            assert state['summary']['sourceResponseIds'] == [response['reference'] for response in state['responses']]
            mark('summary', 'Live AI summary references all original responses', f'Based on {count} of {count} responses; aliases match the saved replies',
                 owner.get_by_role('region', name='Collective Wisdom summary'), center=True, hold=3600)
        else:
            mark('summary_blocker', 'Live AI operation', 'Collective Wisdom unavailable or rejected by provider')
    with rec.clip(owner, 'D03-resolution', REQUESTER) as mark:
        close = owner.get_by_role('button', name='Mark as resolved', exact=True)
        glide(owner, close)
        mark('resolve_action', 'Requester can close the request', 'Mark as resolved action on the original request', close, hold=1300)
        close.click()
        status = owner.get_by_role('heading', name='Resolved', exact=True)
        expect(status).to_be_visible()
        mark('highfive', 'Umi and Mati celebrate the resolved request', 'Resolved with the high-five moment', status, hold=3400)
        owner.reload()
        expect(status).to_be_visible()
        assert_mode(owner, f'requests/{request_id}/lifecycle', lambda d: d['status'] == 'RESOLVED' and d['responseCount'] == len(rec.sent))
        mark('resolved', 'Resolution and replies survive reload', 'Resolved status and original responses', status, hold=3400)
    write_json(rec.output / 'ai-operations.json', flags)

    rec.request = None
    partner = account('DEMO-104')
    rec.accounts['DEMO-104'] = 'Demo Helper C'
    companion_ids = []
    prefix = 'D04-hackathon'
    with rec.clip(owner, prefix + '-request', REQUESTER) as mark:
        umate.nav(owner, 'Home')
        team_tab = owner.get_by_role('button', name='Team', exact=True)
        glide(owner, team_tab)
        team_tab.click()
        composer = owner.locator('.composer')
        description = composer.locator('textarea')
        description.click()
        description.press_sequentially(TEAM_PROMPT, delay=18)
        mark('team_form', 'Team tab asks for the hackathon details', 'Hackathon name, team size, current members and roles in one form', composer, hold=3400)
        roles = owner.get_by_role('group', name='Roles needed')
        for name, wanted in (('Designer', False), ('Pitcher', False), ('Developer', True)):
            chip = roles.get_by_role('button', name=name, exact=True)
            if (chip.get_attribute('aria-pressed') == 'true') != wanted:
                glide(owner, chip, 200)
                chip.click()
        mark('team_roles', 'Requester picks the role the team needs', 'Developer selected as the needed role', composer, hold=3400)
        find_team = owner.get_by_role('button', name='Find teammates', exact=True)
        glide(owner, find_team)
        find_team.click()
        review = owner.get_by_role('region', name='Review your request')
        expect(review).to_be_visible()
        owner.get_by_label('Title', exact=True).fill(TEAM_TITLE)
        owner.get_by_label('Event date', exact=True).fill(umate.DAY)
        owner.get_by_label('Collaboration mode', exact=True).select_option('IN_PERSON')
        owner.get_by_label('Required role (optional)', exact=True).fill('Developer')
        mark('team_review', 'Hackathon request is reviewed before it is sent', 'Event, date, mode and role in the review form', review, hold=3400)
        confirm_team = owner.get_by_role('button', name='Confirm and find matches', exact=True)
        glide(owner, confirm_team)
        area = umate.submit(owner, TEAM_TITLE)
        identifier = owner.url.rsplit('/', 1)[-1]
        rec.request = identifier
        companion_ids.append(identifier)
        stage = owner.get_by_role('region', name='Request delivery')
        if stage.is_visible():
            mark('team_delivery', 'Umi delivers the hackathon invitations', 'Delivery animation for the team request', stage, hold=1500)
            expect(stage).to_be_hidden(timeout=12000)
        assert_mode(owner, f'requests/{identifier}', lambda d: d['companionType'] == 'HACKATHON_TEAM' and d['match']['selectedCount'] > 0)
        mark('hackathon_match', 'Eligible Companion participants selected', 'Java matched the request and opened recruitment',
             area.get_by_role('region', name='Matching result'), hold=3400)
    rec.request = identifier
    with rec.clip(partner, prefix + '-interest', 'DEMO-104') as mark:
        invitation = umate.select_invitation(partner, TEAM_TITLE)
        interested = invitation.get_by_role('button', name='Interested', exact=True)
        glide(partner, interested)
        interested.click()
        expect(invitation.get_by_role('status')).to_have_text('Interest sent.')
        assert_mode(partner, 'connections', lambda connections: all(c['requestId'] != identifier for c in connections))
        mark('hackathon_interest', 'Participant expresses interest', 'Interest sent and still no confirmed connection', invitation, hold=3400)
    with rec.clip(owner, prefix + '-confirmation', REQUESTER) as mark:
        area.get_by_role('button', name='Refresh activity').click()
        confirm_interest = owner.get_by_role('button', name='Confirm collaboration')
        expect(confirm_interest).to_be_visible()
        umate.count(area, 'Confirmed connections', 0)
        mark('hackathon_consent', 'Requester still needs to confirm', 'Anonymous interest and explicit confirmation button', confirm_interest, center=True, hold=3400)
        glide(owner, confirm_interest)
        confirm_interest.click()
        umate.count(area, 'Confirmed connections', 1)
        mark('hackathon_confirmed', 'Both parties consent before the connection is created', 'Java reports 1 confirmed connection',
             area.get_by_text('Confirmed connections', exact=True), hold=3400)
        owner.get_by_role('button', name='Close recruitment').click()
        expect(owner.get_by_text('Resolved', exact=True)).to_be_visible()
    finish_recording(rec, owner, account, partner, companion_ids, invited)
    assert not errors, errors
    save_inputs(rec, app, [m for m, _ in actual], request_id)
    return contexts, owner, request_id, flags


def save_inputs(rec, app, matched, request_id):
    rows = {}
    if rec.students_file and Path(rec.students_file).is_file():
        for line in Path(rec.students_file).read_text().splitlines()[1:]:
            cells = line.split('\t')
            if len(cells) > 9:
                rows[cells[1]] = cells
    helpers = []
    for index, matric in enumerate(matched, 1):
        cells = rows.get(matric, [])
        helpers.append({'index': index, 'matric': matric,
                        'skills': [cell for cell in cells if cell in SKILLS_VOCAB],
                        'scores': {'technical': int(cells[6]), 'academic': int(cells[7]), 'collaboration': int(cells[8])} if cells else None,
                        'highlight': HIGHLIGHT.get(matric, '')})
    write_json(rec.output / 'helpers.json', helpers)
    write_json(rec.output / 'inputs.json', {'syntheticAccountsUsed': rec.accounts, 'seed': 'backend/dev.sh seed-demo',
               'experience': EXPERIENCE, 'question': QUESTION, 'replyInputs': rec.sent,
               'matchedHelperOrderShown': matched, 'mainRequestId': request_id, 'sameOriginApp': app,
               'companionDate': umate.DAY, 'demoRoute': None})


def finish_recording(rec, owner, account, partner, companion_ids, invited):
    with rec.clip(owner, 'D04-connections', REQUESTER) as mark:
        owner.get_by_role('link', name='View confirmed collaborations').click()
        for title in (TEAM_TITLE,):
            expect(owner.get_by_role('region', name=title).get_by_text('Demo Helper C', exact=True)).to_be_visible()
        partner_data = assert_mode(partner, 'connections', lambda data: {p['requestId'] for p in data} == set(companion_ids))
        assert all(row['peerName'] == rec.accounts[REQUESTER] for row in partner_data)
        mark('connections', 'Both confirmed connections are visible to both participants', 'Hackathon Team in real Connections view', owner.get_by_role('heading', name='Connections'))

    with rec.clip(owner, 'D04-supplement-replacement-request', REQUESTER) as mark:
        title = 'Code review replacement'
        umate.manual(owner, 'Tech', title, 'I need a code review to test edge cases in a fictional project.')
        owner.get_by_label('Essential skills (one per line)').fill('Code review')
        owner.get_by_label('Preferred skills (one per line)').fill('')
        area = umate.submit(owner, title)
        umate.count(area, 'Invitations created', 3)
        replacement_id = owner.url.rsplit('/', 1)[-1]
        rec.request = replacement_id
        mark('replacement_initial', 'Separate replacement rehearsal request', 'Three initial invitations in a four-student pool', area.get_by_role('region', name='Matching result'))
    rec.request = replacement_id
    candidates = ['DEMO-102', 'DEMO-105', 'DEMO-110', 'DEMO-112']
    first = invited(replacement_id, candidates)
    assert len(first) == 3
    declined = first[0][0]
    replacement = next(m for m in candidates if m not in {i for i, _ in first})
    with rec.clip(account(declined), 'D04-supplement-decline', declined) as mark:
        helper = account(declined)
        umate.select_invitation(helper, title).get_by_role('button', name='Pass', exact=True).click()
        expect(helper.get_by_text('Invitation declined.', exact=True)).to_be_visible()
        mark('decline', 'One matched student declines', 'Invitation declined in the helper inbox', helper.get_by_text('Invitation declined.', exact=True))
    with rec.clip(owner, 'D04-supplement-replacement', REQUESTER) as mark:
        area.get_by_role('button', name='Refresh activity').click()
        umate.count(area, 'Declined', 1)
        area.get_by_role('button', name='Need more help').click()
        umate.count(area, 'Invitations created', 4)
        assert len(invited(replacement_id, [replacement])) == 1
        mark('replacement', 'Java sends a replacement invitation after decline', 'One decline and four invitations cumulatively; new helper verified', area.get_by_role('region', name='Matching result'))
    rec.request = None
    with rec.clip(owner, 'D04-supplement-no-candidates', REQUESTER) as mark:
        title = 'Rare skills practice'
        umate.manual(owner, 'Tech', title, 'I need help with a fictional technical topic for the availability demonstration.')
        owner.get_by_label('Essential skills (one per line)').fill('UMate no-candidate sample')
        area = umate.submit(owner, title)
        rec.request = owner.url.rsplit('/', 1)[-1]
        assert_mode(owner, f'requests/{rec.request}', lambda d: d['match']['outcome'] == 'NO_MATCH')
        umate.count(area, 'Invitations created', 0)
        mark('no_candidates', 'Unsupported skill returns no eligible invitation', 'No match and zero invitations', area.get_by_role('region', name='Matching result'))


def resume_connections(browser, rec, app):
    validation = next(row for row in rec.log if row['operation'] == 'GET /api/invitations across isolated accounts')
    request_id = validation['requestId']
    matched = validation['observed']['actualHelpers']
    flags = json.loads((rec.output / 'ai-operations.json').read_text())
    contexts = []
    pages = {}

    def account(matric):
        if matric not in pages:
            context = browser.new_context(viewport=VIEW, device_scale_factor=1, reduced_motion='no-preference')
            context.add_init_script(CURSOR_SCRIPT)
            contexts.append(context)
            page = context.new_page()
            umate.login(page, matric)
            pages[matric] = page
        return pages[matric]

    def invited(identifier, candidates):
        return [(matric, item['id']) for matric in candidates
                for item in assert_mode(account(matric), 'invitations', lambda d: isinstance(d['invitations'], list))['invitations']
                if item['requestId'] == identifier]

    rec.accounts.update({matric: name for matric, name in umate.ACCOUNTS})
    rec.accounts['DEMO-104'] = 'Demo Helper C'
    owner = account(REQUESTER)
    partner = account('DEMO-104')
    connected = assert_mode(owner, 'connections', lambda rows: {row['title'] for row in rows} == {TEAM_TITLE})
    companion_ids = [row['requestId'] for row in connected]
    hackathon = next(row for row in connected if row['title'] == TEAM_TITLE)
    rec.request = hackathon['requestId']
    finish_recording(rec, owner, account, partner, companion_ids, invited)
    save_inputs(rec, app, matched, request_id)
    return contexts, owner, request_id, flags


def run(output, reuse_profile_from=None, workdir=None, resume=False, profile_only=False):
    rec = Recorder(output, resume)
    if reuse_profile_from:
        previous = json.loads((reuse_profile_from / 'runtime.json').read_text())
        assert any(row['operation'] == 'POST /api/profile/analyze' and row.get('status') == 200 for row in previous)
        rec.log = [row for row in previous if row.get('recording', '').startswith('D01-')]
        rec.markers = {key: marker for key, marker in json.loads((reuse_profile_from / 'markers.json').read_text()).items()
                       if marker['filename'].startswith('D01-')}
        for source in (reuse_profile_from / 'raw').glob('D01-*.mp4'):
            shutil.copy2(source, rec.raw)
        assert 'availability_saved' in rec.markers
        rec.flush()
    if workdir and not resume:
        workdir.mkdir(parents=True, exist_ok=False)
    if resume and not workdir:
        raise ValueError("--resume-connections requires the original --private-workdir")
    with (nullcontext(workdir) if workdir else tempfile.TemporaryDirectory(prefix='umate-live-recording-')) as working:
        folder = Path(working)
        rec.students_file = folder / 'students.txt'
        backend = folder / 'backend'
        if not resume:
            shutil.copytree(ROOT / 'backend/src', backend / 'src')
            shutil.copy2(ROOT / 'backend/dev.sh', backend)
        java_port, web_port = free_port(), free_port()
        app = f'http://127.0.0.1:{web_port}/'
        umate.UMATE = app + 'umate.html'
        lifecycle.APP = app
        health = f'http://127.0.0.1:{java_port}/api/health'
        environment = {**umate.fixture_environment(), 'RETRIEVER_STUDENT_FILE': str(folder / 'students.txt'),
                       'RETRIEVER_REQUEST_FILE': str(folder / 'requests.txt'), 'RETRIEVER_HTTP_PORT': str(java_port),
                       'RETRIEVER_DEV_PORT': str(web_port)}
        if not resume:
            subprocess.run(['bash', 'dev.sh', 'seed-demo'], cwd=backend, env=environment, check=True)
        java = ['java', '--add-modules', 'jdk.httpserver', '-cp', str(backend / 'build/classes'), 'Main']
        vite = ['node', 'frontend/node_modules/vite/bin/vite.js', 'frontend']
        chrome = Path(os.environ.get('RETRIEVER_CHROME_PATH', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
        key = None if resume else provider_key()
        ai_env = {**environment, **({'OPENROUTER_API_KEY': key} if key else {})}
        with sync_playwright() as playwright, umate.stop_on_exit(vite, umate.UMATE, environment, folder / 'vite.log'):
            browser = playwright.chromium.launch(headless=True, args=['--window-size=1920,1220'], **({'executable_path': str(chrome)} if chrome.is_file() else {}))
            try:
                with umate.stop_on_exit(java, health, ai_env, folder / 'java.log'):
                    with urlopen(app + 'api/ai/status') as response:
                        configured = json.load(response)['configured']
                    print(f'Isolated app: {umate.UMATE} · live OpenRouter configured: {configured}', flush=True)
                    if profile_only:
                        context_options = {'viewport': {'width': 1920, 'height': 920}, 'device_scale_factor': 1,
                                           'reduced_motion': 'reduce'}
                        def profile_tab():
                            return browser.new_context(**context_options).new_page()
                        home = profile_tab()
                        umate.login(home, REQUESTER)
                        assert record_profile(rec, home, profile_tab, configured), 'Live profile analysis could not be completed'
                        return
                    if resume:
                        contexts, owner, request_id, flags = resume_connections(browser, rec, app)
                    else:
                        contexts, owner, request_id, flags = main(browser, rec, app, configured, bool(reuse_profile_from))
                with umate.stop_on_exit(java, health, environment, folder / 'java-restarted.log'):
                    owner.reload()
                    expect(owner.get_by_role('button', name='Log in', exact=True)).to_be_visible()
                    umate.login(owner, REQUESTER, visit=False)
                    state = assert_mode(owner, f'requests/{request_id}/lifecycle', lambda value: value['status'] == 'RESOLVED')
                    assert not rec.sent or {response['content'] for response in state['responses']} == set(rec.sent)
                    assert bool(state['summary']) == flags['summary']
                    rec.log.append({'recordedAt': datetime.now(timezone.utc).isoformat(), 'account': REQUESTER,
                                    'requestId': request_id, 'operation': f'GET /api/requests/{request_id}/lifecycle after JVM restart',
                                    'status': 200, 'expected': 'Committed resolution, three replies and any live summary survive',
                                    'observed': f"Resolved, 3 replies, saved summary: {bool(state['summary'])}", 'passed': True,
                                    'recording': None})
                    rec.flush()
                for context in contexts:
                    context.close()
            finally:
                browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='New capture directory')
    parser.add_argument('--reuse-profile-from', type=Path, help='Reuse a completed D01 capture after a failed later run')
    parser.add_argument('--private-workdir', type=Path, help='Keep isolated data for recovery; store outside public media')
    parser.add_argument('--resume-connections', action='store_true', help='Resume after both companion confirmations, using existing captures and data')
    parser.add_argument('--profile-only', action='store_true', help='Record D01 only to pick up visible profile actions')
    options = parser.parse_args()
    run(options.output.resolve(), options.reuse_profile_from, options.private_workdir, options.resume_connections, options.profile_only)
