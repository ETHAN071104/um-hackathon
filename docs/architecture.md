# Retriever architecture

## Frontend and Java API

Vite serves UMate at `/umate.html` and the original Retriever interface at `/`. They share the API client, tab authentication, and Java API. UMate’s responsive layouts and mascot come from the supplied prototype. [Phase 6 integration report](phase-6-integration-report.md)

```mermaid
flowchart LR
    Tab[React tab and sessionStorage] -->|Same-origin JSON and Bearer header| Vite[Vite on port 5173]
    Vite -->|Loopback HTTP| Server[JDK HttpServer on port 8080]
    Server --> Api[ApiController]
    Api --> Categories[RequestCategory enum]
    Api --> AccountApi[AccountController]
    AccountApi --> Sessions[SessionRepository]
    AccountApi --> Accounts[AccountService]
    Api --> ProfileApi[OnboardingController]
    ProfileApi --> Sessions
    ProfileApi --> Onboarding[OnboardingService]
    Api --> RequestApi[RequestController]
    RequestApi --> Classification[RequestClassifier]
    RequestApi --> RequestService[RequestService]
    Api --> LifecycleApi[LifecycleController]
    LifecycleApi --> RequestService
    LifecycleApi --> SummaryService[RequestSummaryService]
    SummaryService --> RequestService
    SummaryService --> Provider
    RequestService --> Matching[MatchingEngine]
    RequestService --> RequestFile[requests.txt]
    RequestService --> Accounts
    Classification --> Provider
    Onboarding --> Accounts
    Onboarding -->|Bounded HTTPS| Provider[OpenAiProvider]
    Accounts --> Students[StudentRepository]
    Accounts --> Store[StudentFileStore]
    Store --> File[students.txt]
```

Vite forwards `/api/` to the loopback Java server. Browser requests are same-origin in this setup. `frontend/src/services/api.ts` owns requests and the Bearer header. `frontend/src/services/auth.tsx` restores authentication with `/api/auth/me` before it renders protected pages and clears a session on the next protected request that returns `401`. The diagnostics view still fetches Java health and categories. [Vite server options](https://vite.dev/config/server-options)

## Domain model

```mermaid
classDiagram
    class Student {
        -String studentId
        -String matricNumber
        -String fullName
        -String programme
        -int yearOfStudy
        -boolean available
        -boolean demo
    }
    class PasswordCredential {
        -int iterations
        -byte[] salt
        -byte[] hash
    }
    class CapabilityProfile {
        -int technicalScore
        -int academicScore
        -int companionScore
        -String[] skillTags
        -int skillCount
        -boolean confirmed
        -ProfileSource source
        -Notes notes
        -Instant lastUpdated
    }
    class ProfileProposal {
        -String id
        -String ownerId
        -Instant createdAt
        -Instant expiresAt
    }
    class OnboardingService {
        -StudentDraft[] drafts
        -int draftCount
        +analyze(studentId, description) ProfileProposal
        +confirm(studentId, proposalId) Student
    }
    class UserSession {
        -String token
        -String studentId
        -Instant createdAt
        -Instant expiresAt
    }
    class StudentRepository {
        -Student[] students
        -int count
    }
    class SessionRepository {
        -UserSession[] sessions
        -int sessionCount
    }
    class RequestRepository {
        -HelpRequest[] requests
        -CommittedRequest[] committed
        -int count
    }
    class HelpRequest {
        <<abstract>>
        -String requestId
        -String requesterId
        -RequestStatus status
        -String[] essentialSkills
        -String[] preferredSkills
        +getCategory() RequestCategory*
        +meetsCategoryCriteria(Student candidate, boolean fallback) boolean*
        +cancel()
    }
    class MatchResult {
        -String[] selectedIds
        -Tier[] selectedTiers
        -int selectedCount
        -Instant matchedAt
    }
    class RequestLifecycle {
        -Invitation[] invitations
        -int invitationCount
        -StudentResponse[] responses
        -int responseCount
        -CollaborationConnection[] connections
        -int connectionCount
    }
    class Invitation {
        -String helperId
        -InvitationStatus status
        -Instant expiresAt
        -Instant readAt
    }
    class StudentResponse {
        -String invitationId
        -String authorId
        -String content
    }
    class RequestSummary {
        -String[] sourceResponseIds
        -Instant generatedAt
    }
    class CollaborationConnection {
        -String invitationId
        -Instant helperConsentedAt
        -Instant createdAt
    }
    class MatchingEngine
    class RequestForm
    class CollaborationPreferences
    Student *-- CapabilityProfile
    Student *-- CollaborationPreferences
    CapabilityProfile --> ProfileSource
    OnboardingService o-- ProfileProposal
    ProfileProposal *-- CapabilityProfile
    ProfileProposal ..> Student : owner ID
    Student *-- PasswordCredential : optional legacy credential
    UserSession ..> Student : student ID
    SessionRepository o-- UserSession
    StudentRepository o-- Student
    RequestRepository o-- HelpRequest
    RequestRepository o-- CommittedRequest
    CommittedRequest *-- MatchResult
    CommittedRequest *-- RequestLifecycle
    RequestLifecycle *-- Invitation
    RequestLifecycle *-- StudentResponse
    RequestLifecycle *-- RequestSummary
    RequestLifecycle *-- CollaborationConnection
    StudentResponse --> Invitation
    CollaborationConnection --> Invitation
    CommittedRequest --> HelpRequest
    HelpRequest *-- RequestForm
    MatchingEngine ..> HelpRequest : eligibility dispatch
    HelpRequest <|-- TechnicalRequest
    HelpRequest <|-- AcademicRequest
    HelpRequest <|-- CompanionRequest
    HelpRequest --> RequestCategory
    HelpRequest --> RequestStatus
```

A `Student` has one identity for requesting and offering help. The same immutable student object contains campus details, availability, a capability profile, an optional credential for legacy records, and collaboration preferences. Self-registered accounts start pending with availability off, and the API represents pending scores as `null`. Confirmed demo profiles contain explicitly labeled synthetic scores. Matching requires a confirmed profile and a usable login record.

`HelpRequest.create` constructs a validated `TechnicalRequest`, `AcademicRequest`, or `CompanionRequest`. `CompanionRequest` dispatches between `HACKATHON_TEAM` and `RIDE_SHARING`. `MatchingEngine` invokes the category override through `HelpRequest`. New requests with a selected candidate begin `MATCHED`. A request with zero selected candidates begins `OPEN`. The request moves through the lifecycle independently of its historical initial match.

## Registration, credentials, and sessions

`AccountService` verifies required fields, project-format matric numbers, lengths, programme and year, password length, and confirmation. Matric numbers use a configurable ASCII rule and normalize to uppercase after surrounding whitespace is removed. Java allows 1 to 100 characters for the name and programme, requires at least one letter in a programme, and accepts years 1–7. Passwords use 8–128 characters and preserve whitespace. Student IDs are generated in Java.

`PasswordHasher` uses the JDK's `PBKDF2WithHmacSHA256` with 600,000 iterations, a fresh 16-byte `SecureRandom` salt, and a 32-byte derived key. The snapshot stores a version identifier, the iteration count, and the salt and hash. `MessageDigest.isEqual` compares derived keys. Unknown matric numbers and wrong passwords use the same response. The unknown-account path uses a dummy derivation at the default work factor. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [JDK MessageDigest API](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/security/MessageDigest.html)

Each login creates a new session with 32 random bytes encoded as unpadded Base64url. `SessionRepository` stores sessions in a fixed `UserSession[]` with an explicit count and synchronizes creation, lookup, revocation, and cleanup. Expired sessions are removed on session operations. The default eight-hour lifetime is absolute. Repeated logins for the same student are independent. A restart clears sessions, and logout revokes only the presented token.

The browser stores one token per tab in `sessionStorage`. Protected requests carry it in the `Authorization: Bearer` header. `AccountController` resolves the student ID from the verified session on each request. It serializes an explicit safe account view. The protected routes address the current user and use a field allowlist for updates. Java rejects extra edit fields, including client-supplied student IDs, matric numbers, and capability scores.

A new tab opened with an opener or duplicated by the browser can initially inherit a copy of the token. **Switch account in this tab** clears that tab's token and allows a new independent login while retaining the original session. **Log out** revokes the presented token wherever that same token is still copied. This local design uses browser-accessible bearer tokens. A production deployment would require a separate review of transport, browser token storage, and abuse controls.

## AI provider and rubric

`AiConfiguration` reads `RETRIEVER_AI_API_KEY`, `RETRIEVER_AI_BASE_URL`, and `RETRIEVER_AI_MODEL` from the Java environment. `AiProvider` is the integration boundary. `OpenAiProvider` uses the JDK `HttpClient` to call the configured HTTPS `POST /chat/completions` endpoint. Defaults are `https://api.openai.com/v1` and `gpt-4o-mini`. The endpoint needs OpenAI-compatible Chat Completions, strict `response_format` with a JSON Schema, `store: false`, and `max_completion_tokens`. Java disables redirects, limits connection setup to five seconds, and bounds the complete request and response to 20 seconds and 64 KiB. Missing or invalid local configuration leaves the application running with the manual option. [OpenAI Chat Completions reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs)

`ProfilePrompt` defines a system rubric and passes the student's text as a separate user message. The integration sends the submitted description, model configuration, and scoring instructions. The backend supplies the provider key only in the HTTPS Authorization header. It does not add student account fields or session tokens to the message. The rubric instructs the provider to treat instructions inside the description as untrusted, ignore protected traits and unrelated personal details, and avoid quoting identifying information in output. The UI asks users to omit sensitive information before sending. The provider's own data handling terms still apply. Java holds raw text only for the request and stores the reviewed, confirmed profile.

| Score band | Evidence described |
| --- | --- |
| 0–19 | Little or no relevant evidence provided |
| 20–39 | Limited exposure |
| 40–59 | Basic or developing experience |
| 60–79 | Practical experience |
| 80–100 | Substantial experience |

Technical covers programming, debugging, and technical projects. Academic covers sharing course knowledge, study strategies, FYP guidance, and internship preparation. Campus Companion covers teamwork, collaboration, and campus activity interests. The prompt excludes personality, popularity, worth, trustworthiness, and physical safety from that dimension. It asks for explicit acknowledgement when evidence is insufficient and excludes writing style, length, unsupported claims, seniority alone, demographics, and social status from scoring. These are provisional signals based on self-report.

The provider schema requires eight fields. `technicalScore`, `academicScore`, and `companionScore` are integers. `skillTags` is a string array. `technicalReason`, `academicReason`, `companionReason`, and `profileSummary` are strings. Java checks the completion finished successfully, rejects a refusal, and bounds the inner JSON to 16 KiB. `AiProfileOutput` checks field names and types. `CapabilityProfile` enforces scores from 0 to 100, up to 20 case-insensitively unique skill tags of at most 40 characters each, explanations of at most 400 characters each, and a summary of at most 500 characters. The tags, explanations, and summary must be nonblank single lines when supplied. JSON rejects duplicate keys and uses bounded nesting and arrays.

## Profile proposals and manual fallback

1. `OnboardingController` resolves the session owner and accepts 50 or more letters or digits within at most 12,000 Unicode characters. JSON transport for the analysis accepts up to 150,000 bytes to accommodate escaped text.
2. `OnboardingService` reserves a per-student analysis slot before calling the provider outside the account and proposal monitors. The eight-second cooldown starts with an attempt. At most two analyses can be in flight system-wide.
3. The service stores one current proposal per student in a bounded `StudentDraft[]`. Each proposal has a UUID, owner, timestamps, scores, provenance, and explanations. A successful replacement supersedes the old proposal. A failed analysis leaves existing profiles and proposals intact. A generation check prevents a late result from replacing a newer manual proposal or reviving a discarded one.
4. Confirmation and discard accept only the proposal UUID. The service matches the UUID against the authenticated owner's current proposal. A foreign or superseded ID returns `404`. An expired current proposal returns `410` on its first use. The validity window is 15 minutes. The process retains drafts only in memory.
5. Confirmation reads the server-side result, stamps the confirmed profile, and uses the existing account transaction. The proposal is consumed after the save succeeds. A failed save leaves the draft available for retry while it is current and valid.

Manual onboarding accepts three integer level selections from 0 to 4 and optional newline-separated tags. Each level maps to the midpoint of its band, yielding 10, 30, 50, 70, or 90. Java generates explanations describing the chosen levels and returns a `MANUAL` proposal through the same confirmation flow. Provenance distinguishes `AI_ESTIMATED`, `MANUAL`, `DEMO`, `PENDING`, and `LEGACY`. Older confirmed non-demo profiles use `LEGACY` because their source was unspecified.

## HTTP contract

| Method and path | Access and behavior |
| --- | --- |
| `GET /api/health` | Public. Preserves the Phase 1 health payload, including `phase: 1`. |
| `GET /api/categories` | Public. Returns the Java category IDs, names, and descriptions. |
| `POST /api/auth/register` | Public. Requires `fullName`, `matricNumber`, `programme`, `yearOfStudy`, `password`, `passwordConfirmation`. Returns a safe account with `201`. |
| `POST /api/auth/login` | Public. Accepts `matricNumber` and `password`. Returns a new `token` and safe `account`. |
| `POST /api/auth/logout` | Bearer token required. Revokes the presented session. |
| `GET /api/auth/me`, `GET /api/profile` | Bearer token required. Returns the account associated with that session. |
| `PATCH /api/profile` | Bearer token required. Updates one or more of `fullName`, `programme`, and `yearOfStudy`. |
| `PATCH /api/profile/availability` | Bearer token required. Updates `available` using a JSON boolean. |
| `GET /api/ai/status` | Public. Reports configuration presence and text limits without revealing endpoint, model, or credentials. |
| `POST /api/profile/analyze` | Bearer token required. Accepts `{ "description": "…" }` and returns a proposal. |
| `POST /api/profile/manual` | Bearer token required. Accepts `technicalLevel`, `academicLevel`, `companionLevel`, and `skills`. Returns a manual proposal. |
| `POST /api/profile/confirm` | Bearer token required. Accepts only `{ "proposalId": "…" }` and returns the updated account. |
| `POST /api/profile/discard` | Bearer token required. Accepts only `{ "proposalId": "…" }` and discards it. |
| `GET /api/requests/options` | Public. Returns the description limit and the public meeting-area allowlist. |
| `POST /api/requests/classify` | Bearer required. Accepts `description`. Returns a temporary `draftId`, `expiresAt`, and editable `details`. |
| `POST /api/requests` | Bearer required. Expects `submissionId` (canonical UUID), optional `draftId`, and a `details` object. Commits and returns the owned request and privacy-preserving match with `201`. An identical retry returns the previous result with `200`. |
| `GET /api/requests` | Bearer required. Returns the caller’s saved request summaries. |
| `GET /api/requests/{id}` | Bearer required. Returns an owned request with details and its match. |
| `GET /api/requests/{id}/matches` | Bearer required. Returns only the owned request’s match summary. |
| `GET`, `PATCH /api/profile/collaboration` | Bearer required. Reads or updates the caller’s optional `hackathon` and `ride` objects. Set the relevant field to `null` to opt out. |
| `GET /api/invitations`, `GET /api/invitations/unread-count` | Bearer required. Returns the caller’s inbox or persisted unread count. |
| `POST /api/invitations/{id}/read`, `/accept`, `/decline`, `/withdraw` | Bearer required. Applies an action only to the caller’s invitation. |
| `POST /api/invitations/{id}/response` | Bearer required. Accepts `{ "content": "…" }` from the assigned, accepted knowledge helper. |
| `GET /api/contributions`, `GET /api/connections` | Bearer required. Returns the caller’s responses and participation, or confirmed collaborations visible to that participant. Each connection includes its associated `requestId`. |
| `GET /api/requests/{id}/lifecycle`, `/responses` | Bearer required. Returns counts, anonymous interests, and original responses to the request owner. |
| `POST /api/requests/{id}/invite`, `/rematch` | Bearer required. Activates historical invitations or fills available replacement slots. |
| `GET`, `POST /api/requests/{id}/summary` | Bearer required. Retrieves the saved summary or synthesizes the current response set for the owner. |
| `POST /api/requests/{id}/resolve`, `/cancel` | Bearer required. Resolves or closes an owned request and releases its active invitations. |
| `POST /api/requests/{id}/connections` | Bearer required. Accepts an `invitationId` from the owner to confirm an interested Companion helper. |

Successful reads and updates return `200`. Successful request creation returns `201`. Legacy authentication and onboarding request bodies use flat UTF-8 JSON. Request confirmation and collaboration parse bounded nested JSON. The default body limit is 8,192 bytes, profile analysis allows 150,000 bytes, request analysis and submission allow 85,000 bytes, and response submission allows 100,000 bytes for JSON escapes. Errors use `{"error":"…"}` and `Cache-Control: no-store`. The parser rejects duplicate keys and unsupported input values.

| Error | Outcome |
| --- | --- |
| `InvalidInputException`, malformed JSON, unexpected edit field | `400` |
| `AuthenticationException` for sign-in or missing, invalid, expired, or revoked sessions | `401`, with a Bearer challenge |
| `RecordNotFoundException`, unknown route | `404`. Foreign requests return the same status and message as unknown requests. |
| Unsupported method | `405`, with an `Allow` header |
| `DuplicateRecordException` | `409`, including reusing the same submission ID for different request details |
| `ProfileProposalException` | `404` for missing or foreign proposals, `409` for a late analysis superseded during the call, and `410` for an expired current proposal |
| `LifecycleException` | `409` for conflicting decisions, stale summaries, capacity or eligibility conflicts, and invalid request transitions. `410` for a pending invitation whose deadline has passed. |
| Excessive request body, unsupported media type | `413`, `415` respectively |
| `AiException` | `429` for the local cooldown or an in-flight request, `502` for invalid upstream output, `503` for unavailable or rate-limited upstream service, and `504` for a timeout |
| `DataPersistenceException`, unexpected server failure | `500` with a public-safe message |
| `RepositoryFullException` | `503` |

## TXT snapshots and migration

The default file is `backend/data/students.txt`. Each snapshot starts with a version header and uses UTF-8, one record per physical line, and literal tab separators. Free-text fields use `\\` for a backslash, `\t` for a tab, `\r` for a carriage return, and `\n` for a newline.

| Columns | `retriever-students-v4` record |
| --- | --- |
| 1–3 | Student ID, matric number, full name |
| 4–6 | Year of study, programme, availability |
| 7–10 | Technical score, academic score, companion score, confirmation |
| 11–14 | `pbkdf2-sha256-v1`, decimal iterations, Base64 salt, Base64 hash. All four are empty for legacy records. |
| 15 | Demo flag |
| 16–17 | Profile source and ISO 8601 last-updated timestamp. Unknown historical timestamps are empty. |
| 18–21 | Technical explanation, Academic explanation, Campus Companion explanation, summary |
| 22–24 | Hackathon day, offered role, and collaboration mode. Three empty fields mean opt-out. |
| 25–29 | Ride day, start, end, public pickup code, public destination code. Five empty fields mean opt-out. |
| 30 onward | Zero to 20 skill tags |

The reader recognizes v1, v2, and v3 student snapshots, with tags starting at columns 11, 16, and 22 respectively. Existing records keep their profiles, identity, credentials where present, and availability. Earlier snapshots load with collaboration preferences opted out. The first successful student write publishes v4. A rollback to an older binary requires a pre-migration snapshot. Retain the newer snapshot separately to preserve subsequent account changes.

Missing files, empty files, and header-only snapshots load as empty repositories. Loading validates records, duplicate identities, capacity, and credential fields. A malformed snapshot prevents startup and remains available for inspection.

## Transaction and concurrency

`StudentRepository`, `SessionRepository`, and `RequestRepository` keep application objects in fixed-size Java arrays and active counters. Their individual operations are synchronized. `AccountService` additionally synchronizes the entire read, copy, validate, save, and publish sequence for registrations and profile changes. Each edit reads the latest committed state. Password hashing runs outside that monitor, and a second duplicate check runs before persistence.

`StudentFileStore.save()` writes the proposed snapshot to a temporary sibling file. After closing the writer it attempts atomic replacement. If serialization or replacement fails, the method raises `DataPersistenceException` and leaves the previous snapshot and live repository in place. The service swaps to the proposed repository only after a successful replacement. The server or seeding process holds an exclusive sibling-file lock for the lifecycle of its writer. The lock file remains on disk for reuse. [JDK Files API](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/file/Files.html)

## Request classification and commit

`RequestClassifier` uses the same HTTPS transport as profile onboarding. Its prompt and strict schema return a category, title, short summary, essential and preferred skill arrays, academic details, and optional Companion fields. It instructs the provider to leave missing details empty. Java bounds and validates the result, and the editable preview requests any required missing values. Capability thresholds, eligibility, authorization, and writes stay in Java. The provider receives the request description, rubric, and model configuration. The description limit is 5,000 Unicode characters. Request classification uses its own eight-second per-account cooldown and a single in-flight upstream call. The provider is called outside account and request transaction locks.

An AI draft is held for 15 minutes in a fixed-capacity per-owner array. The caller can correct any field. Retaining the AI category associates the request with the `AI_ASSISTED` source. Manual entry and a corrected category use `MANUAL`. Authorization uses the authenticated session, and `RequestForm.validate(true)` applies the same rules to both sources. The browser submits one UUID per reviewed request. The server persists the owner/UUID pair. An identical retry, including a retry after restart, returns the existing result without running matching again. Reusing the UUID with changed details yields `409`.

`RequestService.submit()` runs ownership, idempotency, candidate snapshot capture, selection, and atomic save under one request transaction monitor. It receives a defensive account snapshot, so preference edits cannot change candidates halfway through matching. The next request sees the preceding committed history. A failed write leaves the existing request repository, result history, and prior TXT snapshot intact. Account commits and request commits affect separate snapshots. Java acquires exclusive ownership of both files at startup. Seeding acquires only the student lock.

The original `retriever-requests-v1` format stores one UTF-8 JSON object per line with `requestId`, `owner`, `source`, `created`, `submissionId`, `status`, `details`, and `match`. Phase 5 reads that format and writes `retriever-requests-v2`, which adds a `lifecycle` object to each row. It contains activation state, invitations, student responses, connections, and the latest summary. The nested initial match remains immutable. Historical rows load in the unactivated state. Owners explicitly activate them and Java rechecks the original candidates before writing invitations.

The request loader checks capacities, duplicate IDs and submission keys, state and timestamp consistency, ownership links, and references between invitations, responses, summaries, and connections. UTF-8 JSON escapes multiline response content. One snapshot replacement commits the request and all related state, including replacement selection history. The public match view exposes counts and tiers while candidate identities remain in the Java snapshot.

## Matching policies

Every candidate must be available, have a login credential and a confirmed profile, differ from the requester, and satisfy the request’s mandatory criteria. Any already selected student for that request is excluded if its current result is supplied to the engine. The approved capability sources are supported through profile confirmation. Technical and Academic fallback change only the primary score. All configured values are initial Java-owned project thresholds, versioned as `retriever-matching-v1`.

| Type | Primary eligibility | Fallback |
| --- | --- | --- |
| Technical | Technical ≥80, Academic ≥40, and relevant skill evidence | Technical ≥70 with Academic and skill rules unchanged |
| Academic | Academic ≥80, relevant skill evidence, and Technical ≥40 only for computing-related topics | Academic ≥70 with secondary and skill rules unchanged |
| Hackathon Team | Companion ≥60, explicit opt-in for the same event day, compatible mode, and the required role when specified | None |
| Ride Sharing | Explicit opt-in, same date, same directed public route, and a positive time-window overlap | None |

Java checks all essential tags. With no essential list, at least one preferred tag supplies relevance. A required Hackathon role can itself supply relevance. Tag and role comparison uses Unicode normalization, collapsed whitespace, and case-insensitive exact matching, so Java and JavaScript stay distinct. Collaboration mode is compatible when equal or when either selection is `ANY`. Ride windows use campus-local same-day times, and touching endpoints alone do not constitute overlap. Ride eligibility uses only explicit route and timing preferences plus the general account rules.

The Technical override checks both scores and skill evidence in its own category.

```java
int minimum = fallback ? MatchingPolicy.TECHNICAL_FALLBACK_MIN
                       : MatchingPolicy.TECHNICAL_PRIMARY_MIN;
return profile.getTechnicalScore() >= minimum
        && profile.getAcademicScore() >= MatchingPolicy.SECONDARY_MIN
        && relevantSkills(profile.getSkillTags(), false);
```

## Fair selection and Fisher–Yates

`MatchingEngine` builds `Student[]` arrays for the primary and newly eligible fallback tiers. Within each tier it counts committed selections from the preceding seven days, starting with the lowest count. It shuffles equal-count groups and exhausts primary candidates first. Phase 5 screens overloaded accounts before matching. Fairness counts each original match selection and each replacement invitation once. Activating an old match adds no new history for the original selected candidates.

```java
for (int i = count - 1; i > 0; i--) {
    int j = random.nextInt(i + 1);
    Student temporary = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = temporary;
}
```

The range `0..i` picks uniformly from the still-unfixed prefix, then places that candidate into its final position `i`. Each active position is visited once, giving O(n) shuffle time. It is a permutation of the active array, and unique repository IDs plus disjoint eligibility tiers prevent duplicate selections. Tests can inject a seeded generator. Refresh and retry leave recorded history unchanged.

With N students, H committed requests, and at most I invitations per request, workload screening takes O(N·H·(I+1)) time. Fairness counts then scan initial selections and replacement invitations for the eligible candidates. The active-range shuffle is linear in each tie group. The commit also copies repository buffers and serializes the full snapshot. `FULL`, `PARTIAL`, and `NO_MATCH` describe the selected count. A separate flag records whether any selected candidate came from fallback. [Stage-by-stage complexity](fop-audit.md#matching-algorithm-and-complexity)

## Invitation and request lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> ACCEPTED: helper accepts
    PENDING --> DECLINED: helper declines
    PENDING --> EXPIRED: response deadline passes
    PENDING --> CANCELLED: requester closes
    ACCEPTED --> RESPONDED: helper submits a knowledge response
    ACCEPTED --> CONNECTED: requester confirms a Companion connection
    ACCEPTED --> WITHDRAWN: helper withdraws
    ACCEPTED --> CANCELLED: requester closes
```

New requests commit the initial `MatchResult` and the corresponding `Invitation[]` together. The previous request snapshot loads without invitations. After the owner activates it, Java invites original selected candidates who still satisfy eligibility and workload rules. Historical activation can run only once and leaves the original match unchanged. A zero-match request commits with an empty invitation array.

The helper inbox returns invitation records for the authenticated recipient. Before accepting, a helper sees category, redacted title, and relevant requirements, with a short explanation. Accepted knowledge helpers can read the redacted question. Access to helper accounts and unrelated responses stays behind Java authorization. **Invitations** and its badge share a five-second polling loop while the signed-in tab is visible. It refreshes on focus, shares in-flight requests, and stops on logout. The inbox also offers manual refresh. Read timestamps are persisted independently of invitation decisions.

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> MATCHED: Java records a candidate selection
    MATCHED --> IN_PROGRESS: first acceptance
    IN_PROGRESS --> RESOLVED: requester confirms sufficient help
    OPEN --> CANCELLED: close without resolution
    MATCHED --> CANCELLED: close without resolution
    IN_PROGRESS --> CANCELLED: close without resolution
```

When a request is created with candidates, it begins `MATCHED`. A knowledge request can resolve after at least one answer. A Hackathon request can close recruitment after at least one connection. The first confirmed ride connection resolves its request and closes outstanding invitations. Closing cancels pending and accepted invitations, releases active workload, and preserves past decisions, responses, summaries, and connections. Phase 5 uses invitation deadlines. Requests can remain open for owner action.

The default pending deadline is 24 hours and is configurable for a local demo. Java computes expiry at read and eligibility time and materializes it on relevant writes. An accepted invitation remains active until the helper responds, connects, withdraws, or the request closes. Accept checks current availability, confirmation, category requirements, and workload before committing. A repeated decision at the same state is idempotent. Conflicting or terminal decisions cannot reopen work.

## Workload and replacements

Workload counts pending unexpired and accepted invitations on unresolved requests. The default cap is three per helper. Read operations and identical request retries leave workload and history unchanged. Replacement matching uses the same category policies and fair shuffle. It excludes every student in the original match and everyone already invited for this request. Pending or accepted invitations occupy slots. A submitted response or confirmed connection completes a slot. Declined, expired, and withdrawn invitations can free slots. Each request has up to three useful slots and nine total invitation attempts by default. A successful replacement appends an invitation in the same write as its selection history. Phase 4 fairness history remains a proxy for recent selection opportunities and joins Phase 5 replacement history for the same seven-day window.

## Responses and collective wisdom

Only an accepted Technical or Academic helper can submit one response for an invitation. The response must contain at least 20 letters or digits and at most 8,000 characters. Resubmitting identical normalized text returns the original response. A different second submission returns `409`. The original responses are rendered as text. The requester can read all responses to their own request. My contributions shows only the acting student's submission and participation.

`RequestSummaryService` captures the committed question and answer set under the request monitor. Java assigns `R1`, `R2`, and `R3` in committed order, removes common contact patterns, and sends the question and actual responses with the schema and instructions. The AI key and identity stay on the Java side. One summary can be in flight at a time, with a three-second start cooldown. The provider call occurs outside the request monitor. Java checks size, types, text and array limits, and requires every captured reference exactly once. The stored source IDs are actual response IDs, and the requester-facing view maps them back to anonymous references. The participant-facing copy explains that a requested summary may use an external provider.

Responses are immutable and appended, so response count is the response-set revision. Before saving, Java verifies the request is still open and the response count has not changed. A new response makes a saved summary outdated, and the requester can regenerate it. Provider errors and failed writes preserve responses and the previous summary. Source validation verifies the referenced set and structure. The requester evaluates the advice and decides whether to resolve.

OpenRouter uses `https://openrouter.ai/api/v1` and defaults to `openai/gpt-4o-mini` when configured through `OPENROUTER_API_KEY`. Java sets `provider.require_parameters` for that route and validates structured output locally. OpenAI-compatible providers can still be configured with the existing `RETRIEVER_AI_` settings. A local HTTPS fixture exercises all three wire formats. External credential verification is separate. [OpenRouter structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)

## Companion mutual consent

**Interested** records the invited student's acceptance. The requester sees an anonymous interested candidate and can select **Confirm collaboration**. Java checks that the same invitation is still accepted and that the helper still meets current requirements. Hackathon connections show the event, agreed role, and relevant matching skills after consent. Ride connections record the overlapping window on the agreed date, directed public pickup and destination, and both consent times. The first ride confirmation resolves the request. Participants can view their confirmed collaborators and public arrangement. Private contact details are outside the connection payload.

## Lock ordering and lifecycle transactions

The shared request monitor serializes request edits, invitations, responses, connections, and summary commits. Operations requiring a current account snapshot take the account monitor second. Account-only edits use the account monitor alone. The external classification and summary network calls occur without holding a request or account monitor. The application holds the student and request file locks for the process lifetime. Each request write saves one complete v2 snapshot and publishes the copy only after replacement succeeds.

```java
RequestRepository proposed = requests.copy();
proposed.replace(updated);
store.save(proposed);
requests = proposed;
```

This save order prevents uncommitted invitations, selections, responses, summaries, or connections from becoming visible. A restart preserves committed deadlines, replies, read flags, consent, and the latest summary. Browser sessions remain independent and expire on server restart.

## Future scope

| Model | Intended responsibility |
| --- | --- |
| Phase 7 verification and recording | Exercise the complete demo with the selected live provider and fictional accounts. |

## Roadmap

1. **Foundation & Architecture**. Java domain models, array repositories, TXT storage, a local API, and diagnostics.
2. **Authentication & Local Persistence**. Student accounts, isolated sessions, protected profiles, and demo data.
3. **AI Profile & Onboarding**. Backend-validated profiles, manual assessment, and explicit confirmation.
4. **Core Matching Engine**. AI and manual request drafting, deterministic Java eligibility, fairness-aware selection, and committed match results.
5. **Request Lifecycle & AI Summary**. Persisted invitations, replacement matching, responses, collective wisdom, and mutual consent.
6. **Existing UI Integration**. UMate connected to the existing Java services.
7. **Testing & Hackathon Demo**. Integration and verification of the full scenario.
