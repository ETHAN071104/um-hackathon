# Phase 6 UMate integration report

## A. Implementation summary

UMate now runs locally with the Retriever Java backend. The original Home composer, For you inbox, Me page, request details, and team view present real account and request activity. The original Retriever entry remains available at the Vite root. The integrated UMate entry is [UMate](http://localhost:5173/umate.html#/home).

## B. Supplied frontend

The supplied `UMate.html` is a standalone HTML prototype with an inline stylesheet, hash routing, an embedded JPEG mascot, DOM templates, and a mock API over an in-memory dataset. Its student screens use DM Sans and Bricolage Grotesque, the rust and mint palette, top navigation on desktop, and bottom navigation on mobile. The local integration uses the original stylesheet and mascot file and ports the student templates into React. [Original deployment](https://umate-gamma.vercel.app/#/home)

## C. Repository structure

| Path | Responsibility |
| --- | --- |
| `frontend/umate.html`, `frontend/src/umate/` | UMate entry, navigation, Home, inbox, Me, request and team views, original styles and mascot. |
| `frontend/src/pages/`, `frontend/src/components/` | Shared registration, onboarding, profile editing, request review, invitation actions, request lifecycle, contribution and connection views. |
| `frontend/src/services/` | Shared typed same-origin API client, tab-scoped authentication, and five-second polling with focus refresh. |
| `frontend/vite.config.ts` | Both HTML build entries and the loopback Java API proxy. |
| `backend/src/` | Java business logic, authorization, matching, AI, consent, and TXT persistence. |
| `frontend/tests/phase6_browser.py` | UMate-specific browser verification, optional captures, and opt-in live OpenRouter mode. |

## D. Actual API bindings

All paths below are under `/api`. Java verifies Bearer authentication and identifies the actor for every protected operation. The UI presents pending, empty, success, retry, and error states for operations. Account-specific screens unmount when the token is cleared or the account changes.

| UMate surface | Existing Java binding |
| --- | --- |
| Login, registration, restore, and logout | `POST /auth/login` sends matric number and password. `POST /auth/register` sends student details and password confirmation. `GET /auth/me` restores the tab identity. `POST /auth/logout` revokes the presented token. |
| Account and availability | `GET /profile` loads the edit screen. `PATCH /profile` submits changed name, programme, or year. **Do not disturb** uses `PATCH /profile/availability` with the inverse `available` flag and renders the returned account. |
| AI profile and manual self-assessment | `GET /ai/status` supplies availability and limits. `POST /profile/analyze` submits experience. `POST /profile/manual` submits three level selections and skills. `POST /profile/confirm` and `/profile/discard` use the proposal ID. |
| Home request composer | `POST /requests/classify` submits the question and returns a reviewable draft. `GET /requests/options` supplies description limits and allowed meeting areas. Manual entry supports Technical, Academic, Hackathon Team, and Ride Sharing. The Career shortcut uses Academic guidance. |
| Request confirm, history, and matching | `POST /requests` sends a submission UUID, optional draft ID, and reviewed details. Java creates the request, match, and invitations. `GET /requests` fills Your requests. `GET /requests/{id}` supplies the detail and matching explanation. |
| For you and notification badge | `GET /invitations` provides the caller’s real inbox and unread count for both navigation variants and the Home feed. The shared hook refreshes visible tabs every five seconds, on focus, and when requested. |
| Helper actions | `POST /invitations/{id}/read`, `/accept`, `/decline`, and `/withdraw` commit the selected action. `POST /invitations/{id}/response` sends the answer after Java records acceptance. |
| Request progress and replacement | `GET /requests/{id}/lifecycle` supplies invitation and response counts, original answers, available slots, interests, and summary. `POST /requests/{id}/invite` activates historical requests. `POST /requests/{id}/rematch` adds eligible replacements. |
| Collective Wisdom and closing | `POST /requests/{id}/summary` generates or regenerates from committed responses. The lifecycle read supplies the saved summary, anonymous references, and outdated indicator. `POST /requests/{id}/resolve` and `/cancel` commit the final status. |
| Hackathon Team and Ride Sharing | `GET/PATCH /profile/collaboration` reads and saves an explicit opt-in with dates, roles and mode, or a public route and time window. Helpers accept invitations to signal interest. `POST /requests/{id}/connections` confirms an interested invitation. `GET /connections` supplies participant-scoped confirmed peers and agreed details. |
| Contributions | `GET /contributions` supplies the signed-in user’s committed responses and collaborations. It also drives the sent-response count on Me. |

The existing connections response adds the associated `requestId`, so UMate can render the correct confirmed team even when different requests share a title. Java uses the same participant authorization and redaction. The matching algorithms, profile scoring, invitation rules, consent mechanism, storage formats, and provider configuration use the Phase 1–5 implementations.

## E. Mock functionality removed

The integrated entry has no demo-login bypass, simulated API delay, fake matches or notification counts, sample activity, fabricated team members, or canned AI answers. Java supplies the account, saved requests, candidates, invitation states, actual student responses, summary, and consent records. The original category examples remain as input placeholders. Account names and other personal fields come from the signed-in account or the applicable consent-scoped endpoint.

## F. Visual preservation

The integration retained the wordmark, original mascot image, brand tokens, fonts, button styles, Home layout, responsive navigation, desktop inbox split pane, mobile invitation expansion, Me layout, team roster card, and mascot animations. The original and integrated views were compared at 1440 × 900 and 390 × 844. Home gained manual fallback and review controls, Login now uses a matric number, and invitation details require acceptance before opening the answer editor. Progress, summary, and consent controls use the source’s existing styles. The views show different content and action states because the after captures were created through Java.

## G. Main files

- [UMate entry](../frontend/umate.html), [app shell](../frontend/src/umate/UmateApp.tsx), and [stylesheet](../frontend/src/umate/umate.css)
- [Home composer](../frontend/src/umate/Home.tsx), [For you](../frontend/src/umate/ForYou.tsx), [Me](../frontend/src/umate/Me.tsx), and [request and team details](../frontend/src/umate/RequestView.tsx)
- [Shared request review](../frontend/src/pages/FindHelpPage.tsx), [invitation actions](../frontend/src/pages/InvitationsPage.tsx), and [request lifecycle](../frontend/src/pages/RequestLifecyclePanel.tsx)
- [Connections serializer](../backend/src/controller/LifecycleController.java) and [UMate browser suite](../frontend/tests/phase6_browser.py)

## H. Before and after screenshots

Before images are from the deployed demo. After images are from the integrated UMate browser suite with synthetic accounts and a test-only HTTPS AI fixture. Both sets use the same viewport sizes. The mobile after captures show the initial 844-pixel viewport.

| Screen | Desktop before | Desktop after | Mobile before | Mobile after |
| --- | --- | --- | --- | --- |
| Login | [Before](phase-6-visual-baseline/umate-login-before-desktop.png) | [After](phase-6-visual-after/umate-login-after-desktop.png) | [Before](phase-6-visual-baseline/umate-login-before-mobile.png) | [After](phase-6-visual-after/umate-login-after-mobile.png) |
| Home | [Before](phase-6-visual-baseline/umate-home-before-desktop.png) | [After](phase-6-visual-after/umate-home-after-desktop.png) | [Before](phase-6-visual-baseline/umate-home-before-mobile.png) | [After](phase-6-visual-after/umate-home-after-mobile.png) |
| For you | [Before](phase-6-visual-baseline/umate-foryou-before-desktop.png) | [After](phase-6-visual-after/umate-foryou-after-desktop.png) | [Before](phase-6-visual-baseline/umate-foryou-before-mobile.png) | [After](phase-6-visual-after/umate-foryou-after-mobile.png) |
| Me | [Before](phase-6-visual-baseline/umate-me-before-desktop.png) | [After](phase-6-visual-after/umate-me-after-desktop.png) | [Before](phase-6-visual-baseline/umate-me-before-mobile.png) | [After](phase-6-visual-after/umate-me-after-mobile.png) |
| Request open | [Before](phase-6-visual-baseline/umate-request-open-before-desktop.png) | [After](phase-6-visual-after/umate-request-open-after-desktop.png) | — | — |
| Request resolved | [Before](phase-6-visual-baseline/umate-request-resolved-before-desktop.png) | [After](phase-6-visual-after/umate-request-resolved-after-desktop.png) | — | — |
| Team | [Before](phase-6-visual-baseline/umate-team-before-desktop.png) | [After](phase-6-visual-after/umate-team-after-desktop.png) | — | — |

## I. Frontend and browser regression results

| Command | Result |
| --- | --- |
| `npm --prefix frontend run build` | PASS for TypeScript and both Vite entries. |
| `python3 frontend/tests/phase2_browser.py` | PASS. Registration, login, four tabs, profile and availability isolation, logout and outage recovery. |
| `python3 frontend/tests/phase3_browser.py` | PASS. AI onboarding via HTTPS fixture, manual assessment, confirmation, restart, and failure recovery. |
| `python3 frontend/tests/phase4_browser.py` | PASS. Editable classification, Technical, Academic, Hackathon Team, Ride Sharing, manual fallback, privacy, and request persistence. |
| `python3 frontend/tests/phase5_browser.py` | PASS. Four-account lifecycle, invitation and response workflow, summaries, replacements, consent, expiry, and restart. |
| `python3 frontend/tests/phase6_browser.py` | PASS. Integrated UMate registration, onboarding, availability, tab isolation, consent, replacement and withdrawal, unresolved closure, four-account lifecycle, restart, and no-key fallback. |

The existing Phase 2–5 assertions and selectors were preserved. Tests used separate working copies, ports, and synthetic TXT snapshots. The user’s existing processes and data stayed in place.

## J. Java regression results

| Command | Result |
| --- | --- |
| `bash backend/dev.sh test` | PASS. All 53 groups. |
| `bash backend/dev.sh test-api` | PASS. Account, session, validation, and write-failure HTTP checks. |
| `bash backend/dev.sh test-ai-api` | PASS. Three AI operations over local HTTPS and OpenRouter configuration contract. |
| `bash backend/dev.sh test-matching-api` | PASS. Confirmation, idempotency, matching, privacy, and manual fallback. |
| `bash backend/dev.sh test-lifecycle-api` | PASS. Invitations, responses, summary, resolution, expiry, and participant privacy. |

## K. Four-account UMate verification

**PASS with the HTTPS fixture and live OpenRouter.** DEMO-101 reviewed and committed an AI-interpreted Technical request. DEMO-102, DEMO-105, and DEMO-112 each saw a real unread invitation, accepted it, and submitted a distinct answer. DEMO-101 saw the three originals, generated a summary referencing R1–R3, resolved the request, and recovered the committed data after Java restarted. The fixture run also verified a partial summary and its outdated state after new responses arrived. The four tabs kept independent identities across refresh, account switching, and logout.

## L. Live OpenRouter verification

| Live operation through UMate | Result |
| --- | --- |
| Capability analysis | PASS. Generated and confirmed a three-score profile from fictional experience. |
| Natural-language classification | PASS. OpenRouter returned a Technical draft for a fictional Java debugging request. The requester reviewed and submitted it. |
| Multi-response summary | PASS. Generated from three independently submitted Java responses, then reloaded after restart. |

The live environment used the ignored Java credential file and Java’s default OpenRouter model. The Vite and browser processes sent application requests to the local API. [OpenRouter startup](../README.md#configure-openrouter-and-verify-live-ai)

## M. Exact startup commands

Run from the repository root in two terminals with the default ports free.

**Java with the saved OpenRouter key**

```bash
unset RETRIEVER_AI_API_KEY RETRIEVER_AI_BASE_URL RETRIEVER_AI_MODEL
set -a
source backend/.env
set +a
bash backend/dev.sh start
```

For an offline start, use `bash backend/dev.sh start` without loading AI credentials. For demonstration accounts, set the separate TXT snapshot paths in the README and seed them first. [Demo setup](../README.md#record-the-four-account-lifecycle-demo)

**Vite**

```bash
cd frontend
npm ci
npm run dev
```

Open [UMate](http://localhost:5173/umate.html#/home). The original [Retriever entry](http://localhost:5173/) also works. For a second local instance, use a separate working copy and TXT dataset with `RETRIEVER_HTTP_PORT=18080` in both terminals and `RETRIEVER_DEV_PORT=15173` in the frontend terminal. [Alternate UMate URL](http://localhost:15173/umate.html#/home)

## N. Remaining limitations

- Java has matric-number authentication. The prototype’s admin dashboard, demo shortcuts, and UM email verification have no existing backend workflow.
- Per-student weekly quotas, scheduled pauses, team goals and hours, free-form chat, profile portfolio links, public contribution settings, helpful votes, replies, and thank-you notes had no Java contract. UMate surfaces actual availability, support requests, and consent.
- The public Vercel deployment serves the original design reference. The integrated application runs locally. Original fonts load from Google Fonts when available.

## O. Acceptance checklist

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Original UMate source integrated | PASS |
| 2 | Visual identity and responsive layouts preserved | PASS with functional differences in section F. |
| 3 | Mock business data removed | PASS |
| 4 | Required actions bound to Java | PASS |
| 5 | Authentication | PASS |
| 6 | Four independent accounts | PASS |
| 7 | AI onboarding and review | PASS |
| 8 | Natural-language request classification | PASS |
| 9 | Java matching | PASS |
| 10 | Real invitations and notification counts | PASS |
| 11 | Student responses and replacement workflow | PASS |
| 12 | Collective Wisdom | PASS |
| 13 | Both Companion workflows | PASS |
| 14 | TXT persistence and restart | PASS |
| 15 | Java regression suites | PASS |
| 16 | Both frontend builds | PASS |
| 17 | Phase 2–6 browser suites | PASS |
| 18 | Before-and-after desktop and mobile evidence | PASS |
| 19 | Phase scope and Java business rules preserved | PASS |
| 20 | Live OpenRouter verification | PASS |

## P. Phase 7 readiness

Phase 6 is ready for the local hackathon demonstration. Phase 7 remains pending.
