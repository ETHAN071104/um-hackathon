# UMate visual and technical evidence

## Website style

I inspected the prototype `UMate.html` and compared it with the integrated website. Its embedded JPEG matches the integrated mascot byte for byte. The prototype and React student site share the same student-facing tokens, font imports, and styled UMate wordmark. The prototype also defines two admin-only neutrals, `#F7F5F2` and `#E8E3DC`. The video draws from the student interface used in the demonstration. [Integration report](../../docs/phase-6-integration-report.md)

| Feature | Source values and use in the video |
| --- | --- |
| Surfaces and text | Cream `#FFFDF9`, white `#FFFFFF`, ink `#2B2622`, secondary ink `#4A403A`, muted `#6B625B`. |
| Primary and feedback | Rust `#C2502F` and dark rust `#943A1E`, with `#FBE3D6` and `#FBEDE5` highlights. Mint `#DDF3EA` and `#146B52` communicate successful or eligible states. Amber `#FFF1C9` is used for warnings. |
| Typography | Bricolage Grotesque at 600–700 for display, DM Sans at 400–700 for body and labels. The video bundles the original type families locally. Menlo or an equivalent monospace family distinguishes source code and literal values. |
| Lines and radii | The two separators are `#EFE7DF` and `#E2D9D0`. The video uses 12 px control and notice corners, 16–18 px surfaces, and the website's 24 px panels. |
| Layout and spacing | Website components step through the existing 6–48 px gaps. The video uses that rhythm in cards, arrays, and flow diagrams with an 80 px canvas margin. |
| Icons and brand | The app uses line icons and text-first controls. The video uses simple directional arrows and connector lines. The original 700-weight wordmark is recreated from the site's styled text and paired with the actual family mascot JPEG. |
| Components | White input-like code panels, segmented cream headers, mint notices, and the authentic request detail screenshot echo the integrated UMate interface. |

[Student CSS and tokens](../../frontend/src/umate/umate.css) · [Font imports](../../frontend/umate.html) · [Wordmark](../../frontend/src/umate/UmateApp.tsx#L170) · [Mascot](../../frontend/src/umate/mascot.jpg) · [Desktop and mobile references](../../docs/phase-6-integration-report.md#before-and-after)

## Java and frontend evidence inventory

The evidence generator reads the listed files by source range. The video prints real line numbers, shows a marker at each intentional omission, and normalizes common leading indentation in the display. [Evidence extraction](../scripts/evidence.mjs) · [Exact extracted lines](../src/timeline/evidence.json)

| Scene | Source shown or supporting the diagram | Evidence used |
| --- | --- | --- |
| C01 | [ApiController.java](../../backend/src/controller/ApiController.java#L45), [RequestService.java](../../backend/src/service/RequestService.java#L67), [Main.java](../../backend/src/Main.java#L75) | Routing and dependency wiring, HelpRequest creation, matching, invitations, staged repo, save before publication. |
| C02 | [Student.java](../../backend/src/model/Student.java#L6) | Private final fields at 6–13, constructor checks at 38–46, getters and replacement construction at 54–69. |
| C03 | [HelpRequest.java](../../backend/src/model/HelpRequest.java#L9), [TechnicalRequest.java](../../backend/src/model/TechnicalRequest.java#L6), [AcademicRequest.java](../../backend/src/model/AcademicRequest.java#L6), [CompanionRequest.java](../../backend/src/model/CompanionRequest.java#L6) | Abstract class, shared constructor, category factory, super call and declared overrides. |
| C04 | [MatchingEngine.java](../../backend/src/service/MatchingEngine.java#L68), [AcademicRequest.java](../../backend/src/model/AcademicRequest.java#L15), [TechnicalRequest.java](../../backend/src/model/TechnicalRequest.java#L15) | A HelpRequest reference calls the two-argument override. The Academic and Technical bodies demonstrate runtime dispatch. |
| C05 | [StudentRepository.java](../../backend/src/repository/StudentRepository.java#L12), [RequestRepository.java](../../backend/src/repository/RequestRepository.java#L18), [SessionRepository.java](../../backend/src/repository/SessionRepository.java#L71) | Declarations, insert then increment, active-prefix lookup and copy, full guard, parallel request arrays, session swap-delete. Four slots are illustrative. |
| C06 | [Student.java](../../backend/src/model/Student.java#L39), [ApiController.java](../../backend/src/controller/ApiController.java#L54), [SnapshotFile.java](../../backend/src/repository/SnapshotFile.java#L48), [Main.java](../../backend/src/Main.java#L41), [StudentFileStore.java](../../backend/src/repository/StudentFileStore.java#L36), [RequestFileStore.java](../../backend/src/repository/RequestFileStore.java#L35) | Throw/catch, buffered UTF-8, atomic replacement, and startup load. The TXT diagrams show file names and safe descriptions. |
| C07 | [MatchingEngine.java](../../backend/src/service/MatchingEngine.java#L68), [MatchingPolicy.java](../../backend/src/model/MatchingPolicy.java#L7), [HelpRequest.java](../../backend/src/model/HelpRequest.java#L93), [CollaborationPreferences.java](../../backend/src/model/CollaborationPreferences.java#L22), [RequestLifecycleService.java](../../backend/src/service/RequestLifecycleService.java#L48) | Identity, availability, credential and confirmation checks. Technical and Academic use 80/70 with category-specific 40 secondary checks. Essential tags must all match when skills apply. Hackathon uses 60 plus event compatibility and relevant evidence. Ride checks date, route, and overlapping time. Workload is upstream. |
| C08 | [MatchingEngine.java](../../backend/src/service/MatchingEngine.java#L34), [MatchingPolicy.java](../../backend/src/model/MatchingPolicy.java#L7), [MatchResult.java](../../backend/src/model/MatchResult.java#L35), [PhaseFourTests.java](../../backend/tests/PhaseFourTests.java#L126) | Primary then fallback, seven-day history, low-count groups, active-prefix Fisher–Yates, and at most three distinct IDs. The animation draws `j=0` for `i=2` and `i=1`, turning A/B/C into B/C/A. The shuffle is linear in the tied group size. |
| C09 | [OpenAiProvider.java](../../backend/src/service/ai/OpenAiProvider.java#L43), [OnboardingService.java](../../backend/src/service/OnboardingService.java#L70), [RequestClassifier.java](../../backend/src/service/RequestClassifier.java#L55), [RequestSummaryService.java](../../backend/src/service/RequestSummaryService.java#L97) | Java HTTPS provider, three prompts, validation and review. The authorization-header line is omitted from the excerpt. No runtime configuration or credential values are used. |
| C10 | [api.ts](../../frontend/src/services/api.ts#L84), [matching.ts](../../frontend/src/services/matching.ts#L90), [vite.config.ts](../../frontend/vite.config.ts#L11), [RequestController.java](../../backend/src/controller/RequestController.java#L65), [FindHelpPage.tsx](../../frontend/src/pages/FindHelpPage.tsx#L73), [Request GUI](../../docs/phase-7-evidence/08-matching-result.png) | Same-origin JSON request, authenticated controller and service submission, status 201 or idempotent 200, serialized fields, and navigation using the returned ID. The screenshot is the real Phase 7 GUI. |

The main application architecture, UML, matching flow, and persistence diagrams supplied the relationships that appear in the smaller animated diagrams. Existing repository tests and phase evidence checked the real behavior. [Architecture](../../docs/architecture.md) · [FOP diagrams](../../docs/fop-diagrams.md) · [Original UML image](../../docs/phase-7-evidence/diagram-uml.png) · [Phase 7 evidence and verification](../../docs/phase-7-delivery.md)

## Custom exceptions

The repository defines nine public domain exceptions and two nested implementation exceptions. HTTP mappings below follow the API controller, with the provider's internal conversion listed separately. C06 animates the first case using source. The Chapter 07 evidence now covers all eleven cases. The table below supplies the original trigger plan. [Recorded coverage](chapters-07-09.md#d-complete-custom-exception-coverage) [Domain exception classes](../../backend/src/exception) · [API catch block](../../backend/src/controller/ApiController.java#L54)

| Class | Trigger and actual handling | Planned source for E01 |
| --- | --- | --- |
| InvalidInputException | Invalid input or syntax, such as an invalid study year. API returns 400. | Enter an invalid value through an eligible request form or send invalid JSON fields to the isolated API. Pair with the source catch. |
| AuthenticationException | Invalid credentials or absent/expired session. API returns 401. | Wrong fictional login. Pair the GUI response with the API catch. |
| DuplicateRecordException | Duplicate matric/ID or conflicting reuse of a submission ID. API returns 409. | Attempt a second registration for the same fictional matric number. |
| RecordNotFoundException | Missing or unowned record, or expired/replaced classification draft. API returns 404. | Open the request detail from a different fictional account. |
| RepositoryFullException | Fixed-capacity insert rejected. API returns 503 if thrown through a route. | Run the small-capacity repository fixture and pair it with the API catch. |
| DataPersistenceException | Snapshot locking, validation, load, or save failed. API save errors return a safe 500. Startup has its own catch. | Run the local write-failure fixture with disposable paths. Show that the committed snapshot stays intact. |
| LifecycleException | Conflict or an expired lifecycle action. API returns 409 or 410. | Use the Phase 5 conflicting transition or expired invitation fixture. |
| ProfileProposalException | Proposal missing, expired, or superseded. API returns 404, 410, or 409. | Use the Phase 3 owned proposal fixture to reproduce these states. |
| AiException | Unavailable, timeout, malformed response, or local rate limiting. API returns 503, 504, 502, or 429. | Use the Phase 3 HTTPS fixture and API catch. A provider 429 is translated by the provider to unavailable. |
| AccountController.RequestBodyException | Content type unsupported or body over the endpoint limit. API returns 415 or 413. | Send bounded invalid requests using the Phase 2 HTTP fixture. [Bounds and status](../../backend/src/controller/AccountController.java#L103) |
| OpenAiProvider.ResponseTooLargeException | The bounded body subscriber rejects an oversized provider response. Java converts it to `AiException.INVALID_RESPONSE`, returning 502 through the API. | Use the oversized Phase 3 provider fixture. Show both the internal throw path and the public mapping. [Provider conversion](../../backend/src/service/ai/OpenAiProvider.java#L76) |

Phase 7 screenshots cover the request GUI, generated TXT files, and restart state. They are references for the next recording pass. [Generated TXT screenshot](../../docs/phase-7-evidence/14-generated-txt.png) · [Restored state screenshot](../../docs/phase-7-evidence/15-restored-after-restart.png)
