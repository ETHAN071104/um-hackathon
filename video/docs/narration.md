# Technical narration script

The time ranges below are relative to the 2:40 technical preview. The technical segment starts at 0:30 in the full storyboard. Each line is a timed preview cue. The bracketed speakers are production placeholders.

## C01 · Inside the Java backend

0:00–0:15 · [Backend presenter]

- `0.45` s · The API controller routes calls. RequestController checks the session.
- `5.05` s · RequestService creates a HelpRequest. MatchingEngine returns eligible matches.
- `10.35` s · RequestRepository stages the record. RequestFileStore saves it before publication.

## C02 · Encapsulation

0:15–0:25 · [Backend presenter]

- `0.35` s · Student keeps fields private and final.
- `3.35` s · The constructor rejects invalid state.
- `6.75` s · Getters read state. Updates create a new Student.

## C03 · Inheritance

0:25–0:45 · [Backend presenter]

- `0.45` s · HelpRequest is abstract. Its constructor validates shared data, including the requester, form, and skills.
- `6.55` s · The factory creates a Technical, Academic, or Companion request. Each subclass calls super for shared setup.
- `13.05` s · Each subclass overrides getCategory and meetsCategoryCriteria. The parent defines the shared contract.

## C04 · Runtime polymorphism

0:45–1:00 · [Backend presenter]

- `0.45` s · MatchingEngine calls meetsCategoryCriteria through a HelpRequest reference.
- `5.20` s · An AcademicRequest runs its academic override. A TechnicalRequest runs its technical override.
- `10.30` s · Inheritance shares the contract. Polymorphism chooses the method at runtime.

## C05 · Arrays and counters

1:00–1:25 · [Repository presenter]

- `0.40` s · A fixed Student array starts with empty slots. Count tracks active entries.
- `4.95` s · Insert at count, then increment it. Occupied entries stay together.
- `9.55` s · Search stops before count. A full array throws RepositoryFullException before the next write.
- `15.55` s · RequestRepository keeps two parallel arrays aligned with one count.
- `20.55` s · SessionRepository fills a removed slot from the end. Arrays and counters replace ArrayList.

## C06 · Exceptions and file I/O

1:25–1:40 · [Repository presenter]

- `0.40` s · A bad year throws InvalidInputException. The controller catches it and returns four hundred.
- `5.00` s · Java writes a temporary UTF-8 file, then atomically replaces the snapshot.
- `10.55` s · At startup, Java reloads the student and request arrays. Sessions start fresh.

## C07 · Matching rules

1:40–1:55 · [Matching presenter]

- `0.40` s · Java checks identity, availability, and account readiness.
- `4.70` s · Primary starts at eighty, fallback at seventy. Required skills must match.
- `9.75` s · Categories apply secondary scores or Companion compatibility rules.

## C08 · Fairness and Fisher–Yates

1:55–2:15 · [Matching presenter]

- `0.40` s · Primary comes first. Within a tier, Java favors fewer selections in the last seven days.
- `5.55` s · Fisher–Yates walks backwards through groups tied on recent selections.
- `11.05` s · Choose j from zero through i, then swap. These draws are fixed.
- `15.85` s · Java takes up to three distinct candidates. Shuffle time is linear within each group.

## C09 · What AI does in UMate

2:15–2:30 · [AI presenter]

- `0.40` s · Java sends a secure request to OpenRouter and reads its response.
- `4.90` s · AI suggests profiles, classifies requests, and summarizes replies for Collective Wisdom.
- `10.50` s · Java validates the output and enforces authorization, matching, and persistence.

## C10 · React meets Java

2:30–2:40 · [Frontend presenter]

- `0.35` s · React posts the reviewed request as JSON.
- `3.35` s · Java matches candidates and saves the request.
- `6.55` s · React opens the saved request using the returned ID.
