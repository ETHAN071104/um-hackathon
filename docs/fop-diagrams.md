# UMate system diagrams

Class and method names match the Java source. [Source audit](fop-audit.md)

## 1. System architecture

```mermaid
flowchart LR
  Tabs["UMate React tabs<br/>one sessionStorage token per tab"]
  Vite["Vite loopback proxy"]
  Java["Java 17 HttpServer<br/>controllers and services"]
  Store["StudentFileStore and RequestFileStore"]
  TXT["Versioned UTF-8 TXT snapshots"]
  AI["OpenRouter over HTTPS"]
  Tabs -->|"same-origin /api + Bearer"| Vite
  Vite -->|loopback| Java
  Java --> Store --> TXT
  Java -->|"profile, classification, summary"| AI
```

## 2. Domain classes and HelpRequest inheritance

```mermaid
classDiagram
  direction TB
  class HelpRequest {
    <<abstract>>
    -String requestId
    -String requesterId
    -RequestForm form
    -RequestStatus status
    -String[] essentialSkills
    +getCategory() RequestCategory*
    +meetsCategoryCriteria(Student, boolean) boolean*
    +withStatus(RequestStatus) HelpRequest
  }
  class TechnicalRequest
  class AcademicRequest
  class CompanionRequest {
    -CompanionType type
    +getCompanionType() CompanionType
  }
  class Student {
    -String studentId
    -boolean available
    -CapabilityProfile capabilityProfile
  }
  class CapabilityProfile {
    -int technicalScore
    -int academicScore
    -int companionScore
    -String[] skillTags
    -int skillCount
  }
  class StudentRepository {
    -Student[] students
    -int count
    +add(Student)
    +getAll() Student[]
  }
  class RequestRepository {
    -HelpRequest[] requests
    -CommittedRequest[] committed
    -int count
    +getCommitted() CommittedRequest[]
  }
  class SessionRepository {
    -UserSession[] sessions
    -int sessionCount
    +require(String) UserSession
  }
  class UserSession {
    -String studentId
    -Instant expiresAt
    +isExpiredAt(Instant) boolean
  }
  class CommittedRequest {
    +request() HelpRequest
    +match() MatchResult
    +lifecycle() RequestLifecycle
  }
  class RequestLifecycle {
    -Invitation[] invitations
    -int invitationCount
    -StudentResponse[] responses
    -int responseCount
    -CollaborationConnection[] connections
    -int connectionCount
  }
  class MatchResult {
    -String[] selectedIds
    -Tier[] selectedTiers
    +includes(String) boolean
  }
  class MatchingEngine {
    +eligible(HelpRequest, Student, Tier) boolean
    +fisherYates(Student[], int, RandomGenerator)
  }
  HelpRequest <|-- TechnicalRequest
  HelpRequest <|-- AcademicRequest
  HelpRequest <|-- CompanionRequest
  Student *-- CapabilityProfile
  StudentRepository o-- Student
  SessionRepository o-- UserSession
  UserSession ..> Student : studentId
  RequestRepository o-- HelpRequest
  RequestRepository o-- CommittedRequest
  CommittedRequest --> HelpRequest
  CommittedRequest *-- RequestLifecycle
  CommittedRequest *-- MatchResult
  MatchingEngine ..> HelpRequest : dispatches override
  MatchingEngine ..> Student
```

## 3. Java matching pipeline

```mermaid
flowchart TD
  A["Review and submit<br/>RequestService.submit"] --> B["Reject conflicting UUID reuse<br/>Return identical saved retry"]
  B -->|"new submission"| C["Screen active invitation workload"]
  C --> D["Reject self, unavailable, unconfirmed<br/>and missing credentials"]
  D --> E["HelpRequest override checks<br/>scores, tags, date, role or route"]
  E --> F["Primary and fallback arrays"]
  F --> G["Count selections in seven-day history<br/>Visit lowest counts first"]
  G --> H["Apply Fisher–Yates to equal-count ties"]
  H --> I["Pick up to three, primary first"]
  I --> J["Save match and actual invitations atomically"]
  R["Replacement: free slots and attempt limits"] --> C
  R -. "Exclude previously selected or invited helpers" .-> E
```

## 4. Invitations, knowledge responses, and Companion consent

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Pending: Mark read
  Pending --> Declined: Pass
  Pending --> Expired: Deadline
  Pending --> Accepted: Accept or express interest
  Accepted --> Withdrawn: Withdraw
  Accepted --> Responded: Commit Knowledge answer
  Accepted --> Connected: Requester confirms Companion interest
  Pending --> Cancelled: Request closes
  Accepted --> Cancelled: Request closes before completion
  Declined --> [*]
  Expired --> [*]
  Withdrawn --> [*]
  Responded --> [*]
  Connected --> [*]
  Cancelled --> [*]
```

Pending, accepted, or expired invitations can release replacement slots when the request remains open. Committed responses and connections remain available to authorized participants after closure.

## 5. Collective Wisdom

```mermaid
sequenceDiagram
  actor Owner
  participant Java as RequestSummaryService
  participant Provider as OpenAiProvider and OpenRouter
  participant Store as RequestService / requests.txt
  Owner->>Java: Generate summary
  Java->>Store: Check ownership and snapshot actual responses
  Java->>Provider: Redacted question and answers with R1–R3 aliases
  Provider-->>Java: Structured synthesis and source references
  Java->>Java: Validate content and references
  Java->>Store: Recheck captured response IDs and save atomically
  Java-->>Owner: Saved synthesis and original responses
  Note over Java,Store: Provider failure preserves answers and any previous summary
  Note over Owner,Store: A later committed answer makes an older synthesis outdated
```

## 6. TXT persistence and restart

```mermaid
flowchart TD
  A["Java starts and locks snapshot paths"] --> B["Decode and validate UTF-8 TXT"]
  B --> C["Rebuild StudentRepository and RequestRepository<br/>Start fresh SessionRepository"]
  C --> D["Validate a proposed edit in a separate snapshot"]
  D --> E["Write and close temporary sibling TXT"]
  E --> F{"Atomic replace succeeds?"}
  F -->|yes| G["Publish updated memory and respond"]
  F -->|no| H["Throw DataPersistenceException<br/>Keep previous snapshot and memory"]
  G --> I["Restart uses the same TXT paths"]
  I --> A
```
