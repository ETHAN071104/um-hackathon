# UMate FOP source and security audit

The backend is Java 17 and uses the JDK HTTP server. The TypeScript layer renders forms, holds temporary drafts, sends REST requests, and displays server responses. The following audit covers the sources shipped in the submission and the local hackathon environment.

## Business logic and data ownership

| Concern | Authoritative Java implementation | Frontend responsibility |
| --- | --- | --- |
| Accounts, registration, and validation | `AccountService.register` verifies fields and uniqueness. `PasswordHasher` derives and verifies credentials. | Collects input and displays validation messages. |
| Authentication and authorization | `AccountController.studentId` accepts a single Bearer header. `SessionRepository.require` resolves an unexpired session. `RequestRepository` and `RequestLifecycleService` enforce owner or participant scope. | Keeps one token in `sessionStorage`, renders the account returned by Java, and clears local identity on 401. |
| Profiles and AI | `OnboardingService.analyze`, `manual`, and `confirm` validate and commit proposals. `AiProfileOutput` and `CapabilityProfile` validate scores, tags, and provenance. `AiConfiguration` and `OpenAiProvider` own the provider configuration and HTTPS call. | Selects a mode, submits a description or levels, and shows the proposed profile for confirmation. |
| Request interpretation, matching, and idempotency | `RequestClassifier.classify` and `RequestForm.validate` constrain output. `RequestService.submit` checks the owner’s submission ID, then calls `MatchingEngine`. | Renders an editable review, creates a submission UUID, and submits the reviewed details. |
| Invitations, responses, and resolution | `RequestLifecycleService.act`, `respond`, `rematch`, and `close` check state, actor, workload, deadlines, and valid transitions. | Shows actions for the displayed state, refreshes the inbox, and displays errors from Java. |
| Collective Wisdom | `RequestSummaryService.generate` takes committed responses, redacts text for AI, validates source references, rechecks snapshots, and atomically saves the synthesis. | Shows progress, originals, saved synthesis, and outdated status. |
| Companion consent | `RequestLifecycleService.connect` requires prior helper interest plus requester confirmation, rechecks eligibility, and creates participant-scoped connections. | Shows anonymous interest and renders details only when Java returns a connection. |
| Persistence | `AccountService`, `RequestService`, `StudentFileStore`, `RequestFileStore`, and `SnapshotFile` manage durable commits. | Saves only the tab’s session token. Form drafts and navigation state remain transient. |

The browser has convenience checks such as required inputs, text length limits, and state-derived button visibility. Changing, bypassing, or calling the UI controls does not grant permissions or bypass Java validation. [Frontend HTTP client](../frontend/src/services/api.ts) · [API controller](../backend/src/controller/ApiController.java)

## Plain arrays and their active lengths

| Object | Array | Counter or active range | Evidence |
| --- | --- | --- | --- |
| Student accounts | `StudentRepository.students: Student[]` | `count` is incremented after uniqueness and capacity checks in `add`. `getAll` copies the active prefix. | [StudentRepository](../backend/src/repository/StudentRepository.java) |
| Requests and result history | `RequestRepository.requests: HelpRequest[]` and `committed: CommittedRequest[]` | `count` indexes the parallel arrays. `getCommitted` builds a compact prefix with its local `active` counter. Each committed record contains a `MatchResult`. | [RequestRepository](../backend/src/repository/RequestRepository.java) |
| Sessions | `SessionRepository.sessions: UserSession[]` | `sessionCount` bounds lookups. `removeAt` swaps in the last active session and clears the old slot. | [SessionRepository](../backend/src/repository/SessionRepository.java) |
| Invitations, answers, connections | `Invitation[]`, `StudentResponse[]`, `CollaborationConnection[]` in `RequestLifecycle` | `invitationCount`, `responseCount`, and `connectionCount` track validated compact snapshots. Appends copy the affected array. | [RequestLifecycle](../backend/src/model/RequestLifecycle.java) |
| Match tiers and skill tags | `Student[]` tier buffers, `MatchResult.selectedIds: String[]`, and `CapabilityProfile.skillTags: String[]` | `primaryCount`, `fallbackCount`, `tiedCount`, `picked`, and `skillCount` track occupied slots. Committed selections have exact-length ID and tier arrays. | [MatchingEngine](../backend/src/service/MatchingEngine.java) · [MatchResult](../backend/src/model/MatchResult.java) · [CapabilityProfile](../backend/src/model/CapabilityProfile.java) |
| Pending AI work | `StudentDraft[]` and `Slot[]` | `draftCount` and `count` in `OnboardingService` and `RequestClassifier`. | [OnboardingService](../backend/src/service/OnboardingService.java) · [RequestClassifier](../backend/src/service/RequestClassifier.java) |

The application source contains no Java Collections Framework object store. The HTTP header API supplies JDK header lists, and `OpenAiProvider.BoundedBody.onNext(List<ByteBuffer>)` implements the JDK transport interface. It copies received bytes into a bounded byte buffer. `Arrays.copyOf`, `StringJoiner`, and code-point streams support array operations, encoding, and input validation. [JDK BodySubscriber contract](https://docs.oracle.com/en/java/javase/17/docs/api/java.net.http/java/net/http/HttpResponse.BodySubscriber.html)

## Inheritance and runtime dispatch

`HelpRequest` is abstract. Its `create` factory chooses `TechnicalRequest`, `AcademicRequest`, or `CompanionRequest`. Each overrides `getCategory()` and `meetsCategoryCriteria(Student, boolean)`. `MatchingEngine.eligible(HelpRequest request, …)` holds a parent-typed reference and calls the latter override. The runtime instance chooses the threshold, skill, or collaboration rule. Hackathon Team and Ride Sharing are modes inside the single `CompanionRequest` subclass. [HelpRequest](../backend/src/model/HelpRequest.java) · [MatchingEngine](../backend/src/service/MatchingEngine.java) · [UML](fop-diagrams.md)

## Matching algorithm and complexity

1. `RequestLifecycleService.availableCandidates` snapshots the roster and filters helpers at their active invitation limit.
2. `MatchingEngine.eligible` rejects the requester, unavailable accounts, absent credentials, and unconfirmed profiles, then dispatches to the subtype. All essential tags must match. If none are supplied, relevant preferred evidence or a required Hackathon role can qualify the candidate.
3. Technical uses Technical ≥80 and Academic ≥40, with a fallback Technical threshold of 70. Academic uses Academic ≥80 and requires Technical ≥40 for computing-related topics, with fallback Academic ≥70. Hackathon uses Companion ≥60 plus event-date, mode, role, opt-in and relevance rules. Ride Sharing matches a directed public route and a positive time overlap after explicit opt-in. The Companion branches use primary matching.
4. `select` groups candidates by the number of original selections and replacement invitations during the preceding seven days. It visits lower-count groups first and exhausts primary candidates before using fallback.
5. `fisherYates` walks the active tie group backward and swaps index `i` with a uniformly chosen `j` in `[0,i]`. `rematch` reuses screening and selection, excludes everyone already selected or invited for the request, and respects free slots and the attempt limit.

Let N be roster size, H committed requests, E eligible helpers, I maximum invitations stored in a request, M selection slots, R requested tags, C candidate tags, and L text comparison work per tag. The default is M = 3, with three concurrent invitations per helper and nine total attempts per request. Shuffling K tied helpers costs O(K) time and O(1) extra space inside the shuffle.

| Stage | Worst-case work |
| --- | --- |
| Active workload screening | O(N·H·(I+1)). `activeFor` walks request history and searches each lifecycle’s invitation array. |
| Eligibility and replacement exclusion | O(H + N·(M + I + R·C·L + 1)). Exclusion applies when a prior record exists. |
| Fairness history scan | O(E·H·(M+I+1)) from initial selections and replacement history. |
| Lowest-count bucket scans and shuffling | O(E·(M+1)) for bucket scans and O(E) total over disjoint shuffled groups. |
| Transaction | Repository buffer copies, ID scans, and encoding and replacing the full snapshot add work proportional to repository capacities and the stored snapshot bytes. |

Selection uses O(N+H+M) auxiliary references and counters including the compact history snapshot. Repositories and the serialized snapshot are separate storage costs. The shuffle itself is linear. History and workload scans account for the larger end-to-end bound. [MatchingEngine](../backend/src/service/MatchingEngine.java) · [RequestLifecycleService](../backend/src/service/RequestLifecycleService.java) · [PhaseFourTests](../backend/tests/PhaseFourTests.java) · [PhaseFiveTests](../backend/tests/PhaseFiveTests.java)

## Exception inventory

The main API translation is `ApiController.handle`. The display strings below are representative messages from the actual throw or catch branch.

| Exception | Trigger and throw location | Handling and example public message | Executed evidence |
| --- | --- | --- | --- |
| `AuthenticationException` | `AccountService.authenticate` rejects credentials. `AccountController.studentId` and `SessionRepository.requireIndex` reject missing, expired, or revoked tokens. | 401. “Invalid matric number or password.” | Phase 2 Java and HTTP, UMate invalid-login capture. |
| `InvalidInputException` | `Validation`, `RequestForm.validate`, `CapabilityProfile`, or `Json` rejects a bad value or input shape. | 400. For example, “Choose a request category.” Provider-origin errors are translated by the AI service. | Phases 1, 2, 3, and 4 Java and HTTP validations. |
| `DuplicateRecordException` | `AccountService.register` rejects an existing matric number. `RequestService.submit` rejects conflicting reuse of a submission UUID. | 409. “An account with that matric number already exists.” | Phase 2 HTTP and browser, Phase 4 HTTP idempotency. |
| `RecordNotFoundException` | `RequestRepository.findOwned` or the lifecycle service cannot find an actor-owned record. | 404. “Request not found.” Missing and foreign requests share the owner-facing message. | Phase 4 HTTP and Phase 6 browser. |
| `RepositoryFullException` | `StudentRepository.add`, `SessionRepository.create`, or `RequestService.submit` hits a size limit. | 503. “The student repository is full.” | Phases 1 and 2 capacity tests; HTTP mapping inspected in source. |
| `ProfileProposalException` | `OnboardingService` rejects a foreign, missing, expired, or superseded proposal. | 404, 410, or 409. An expired proposal asks the student to obtain a new proposal. | Phase 3 Java lifecycle and HTTP ownership. |
| `LifecycleException` | `Invitation`, `HelpRequest.withStatus`, or `RequestLifecycleService` rejects expiry, an invalid transition, or a duplicate answer. | 410 for expiry, otherwise 409. “You already submitted a response to this invitation.” | Phase 5 HTTP and Java, Phase 5 browser expiry. |
| `AiException` | `OpenAiProvider`, `OnboardingService`, `RequestClassifier`, or `RequestSummaryService` translates missing configuration, timeouts, invalid structured output, and cooldowns. | 503, 504, 502, or 429. Unavailable profile analysis offers manual onboarding. | Phase 3 provider/HTTP tests and Phase 5 summary failure tests; Phase 6 no-key fallback. |
| `DataPersistenceException` | `SnapshotFile.replace/acquireOwnership` or the stores encounter a read, validation, lock, or write failure. | At the API, 500 with “Could not save changes. Try again.” At startup, `Main` reports and exits. | Phase 2 HTTP write failure and Phases 4–5 snapshot integrity. |
| `AccountController.RequestBodyException` | The controller rejects unsupported content type or input that exceeds the byte limit. | 415 or 413 with the request-body error. | Phase 2 HTTP body and content-type checks. |
| `OpenAiProvider.ResponseTooLargeException` | The JDK subscriber rejects a response exceeding its byte cap. | `OpenAiProvider` converts it into an invalid AI output, then the API returns 502. | Local HTTPS provider body-limit test. |

[API exception translation](../backend/src/controller/ApiController.java) · [Public HTTP contract](architecture.md#http-contract)

## File I/O and restart

`StudentFileStore.load/save` uses versioned UTF-8 TSV (`retriever-students-v4`, reads v1–v3). It escapes special characters and stores salted PBKDF2 credentials, profile provenance, and preferences. `RequestFileStore.load/save` uses UTF-8 JSON Lines in `requests.txt` (`retriever-requests-v2`, reads v1). It retains requests, match tiers, invitations, original responses, summaries, and connections. Stores validate headers, record shape, uniqueness, capacity, and cross-references. Missing or empty input loads an empty repository. Invalid input stops startup.

`SnapshotFile` acquires a sibling lock, creates parent directories as needed, writes to a temporary sibling, and atomically replaces the target. `AccountService` and `RequestService` publish the new in-memory repository only after saving succeeds. Java reloads committed snapshots on startup and starts with new in-memory session and proposal state. The filesystem must support atomic replacement. [SnapshotFile](../backend/src/repository/SnapshotFile.java) · [JDK Files](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/file/Files.html)

## Privacy and submission boundary

- The only browser application fetch is the same-origin `/api/` client. Vite proxies to Java on loopback. Java alone calls OpenRouter over bounded HTTPS. The public AI status route returns configuration presence and limits.
- `PasswordHasher` uses PBKDF2-HMAC-SHA256 with 600,000 iterations, random 16-byte salts, and fixed-length comparison. Sessions use 32 random bytes, expire, support individual revocation, and remain in memory. Responses, invitations, and connections use separate authorization checks and redact contact-like text at relevant sharing boundaries. Use fictional inputs for provider demos. [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- The SHA and filename checks cover the shipped source, documents, assets, and ZIP. The actual saved key was compared to the built frontend and packaged files without printing it. The checkout has no Git commits, so there is no committed history to inspect. Fixtures contain clearly labeled synthetic demo passwords and mock-provider tokens. Runtime snapshots, configuration files, session data, and build directories are excluded.
- Local HTTP, browser-accessible tab tokens, self-reported capability profiles, and the single-writer TXT store fit a loopback hackathon prototype. Production authentication, abuse controls, and multi-instance operation would require separate design and review.
