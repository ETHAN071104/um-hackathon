# UMate FOP Project Report

Universiti Malaya  
Faculty of Computer Science and Information Technology  
Fundamentals of Programming (FOP)

| Cover field | Value |
| --- | --- |
| Track | [Official track number and name] |
| Group | [Official group name and number] |
| Lecturer | [Lecturer name] |
| Backend | Java 17, JDK HttpServer |
| Frontend | React, TypeScript, and Vite |
| Submission date | [DD/MM/YYYY] |
| Video link | [Approved recording link] |

| No. | Full name | Matric number | Role |
| --- | --- | --- | --- |
| 1 | [Name] | [Matric number] | [Role] |
| 2 | [Name] | [Matric number] | [Role] |
| 3 | [Name] | [Matric number] | [Role] |
| 4 | [Name] | [Matric number] | [Role] |

## 1. Introduction

### 1.1 Project Overview

UMate is a campus peer-support application for Universiti Malaya students. A student with a Java debugging question, an academic planning question, or a campus collaboration need can describe it in ordinary language and request relevant peer help. Matching reduces reliance on an established personal network. That design supports access to peer learning under SDG 4 and more equitable access to campus support under SDG 10. We did not measure educational or equity outcomes in this prototype. (United Nations Department of Economic and Social Affairs, n.d.-a, n.d.-b)

### 1.2 Objectives

- Help students request Technical, Academic, and Campus Companion support through a local GUI.
- Demonstrate inheritance, polymorphism, array-based storage, manual matching, and exception handling in Java.
- Give students control over AI-generated profile and request proposals before saving.
- Persist responses and consent decisions so work can resume after restarting Java.

### 1.3 Scope and User Roles

A student can request help or help another student using the same matric-number account. A requester reviews a draft, confirms matching, sees committed answers, and resolves or closes the request. An invited helper accepts before sending an answer and may decline or withdraw where appropriate. Matching excludes self-matches and checks availability, a confirmed profile, relevant skills or collaboration preferences, and workload. Up to three helpers are selected. For Hackathon Team and Ride Sharing, the helper first signals interest and the requester then confirms the connection. Java discloses the confirmed peer to the two participants. This is a local student application.

## 2. System Design

### 2.1 Class Diagram

![Figure A. UML for the Java domain, repositories, and matcher.](phase-7-evidence/diagram-uml.png)

The editable diagram definitions also cover system architecture, matching, invitations, Collective Wisdom, and restart recovery. [System diagrams](fop-diagrams.md)

### 2.2 Class Descriptions

| Java type | Purpose |
| --- | --- |
| Student, CapabilityProfile, UserSession | Account identity, three-dimensional profile, and temporary session state. |
| HelpRequest | Abstract request contract and shared validation and status. |
| TechnicalRequest, AcademicRequest, CompanionRequest | Concrete request types with distinct eligibility methods. |
| StudentRepository, SessionRepository, RequestRepository | Own arrays and active counters for students, sessions, and committed requests. |
| RequestService, MatchingEngine | Commit an owned request, filter candidates, apply fairness and shuffle ties. |
| RequestLifecycleService, RequestLifecycle | Apply invitation and consent actions, store responses, create replacements, and track closure. |
| OnboardingService, RequestClassifier, RequestSummaryService | Orchestrate the three AI operations, validate structured data, and control when results become committed. |
| StudentFileStore, RequestFileStore, SnapshotFile | Decode, validate, and write the TXT snapshots and hold exclusive writer ownership. |

### 2.3 Inheritance and Polymorphism

`HelpRequest.create` constructs the appropriate concrete subclass. `MatchingEngine.eligible` receives a `HelpRequest` reference and calls `request.meetsCategoryCriteria(candidate, fallback)`. Java dispatches that call to the object's override. Technical checks Technical and Academic scores and skill evidence. Academic applies the Academic threshold and requires a secondary Technical score for computing-related topics. Companion checks a Hackathon role, date and mode or an overlapping ride window on the same directed route.

### 2.4 Data Files

| File | Encoding and format | Selected fields from the recorded demo |
| --- | --- | --- |
| students.txt | UTF-8 TSV, header `retriever-students-v4`. IDs, programme, year, availability, capability values and provenance, salted credentials, preferences, and skills. | `UMATE-TEST<TAB>UMate Browser Student<TAB>2<TAB>Computer Science` |
| requests.txt | UTF-8 JSON Lines, header `retriever-requests-v2`. Request fields and immutable initial match plus invitations, responses, summaries, and connections. | `{"status":"RESOLVED","source":"AI_ASSISTED"}` |

The examples show a subset of each record. Full version layouts are documented in the repository's architecture guide. The packaged TXT starters contain version headers, and the Java seeder creates the 12 fictional accounts.

## 3. Implementation Details

### 3.1 Use of Arrays (No Collections)

`StudentRepository` stores a `Student[]`. After uniqueness and capacity checks, it assigns `students[count] = student` and increments `count`. Session removal fills a gap by moving the final active entry into it.

```java
sessionCount--;
sessions[index] = sessions[sessionCount];
sessions[sessionCount] = null;
```

`RequestRepository` uses parallel `HelpRequest[]` and `CommittedRequest[]` arrays. `RequestLifecycle` uses separate arrays and counts for invitations, responses, and confirmed connections. The only explicit `List` in application source is the JDK HTTP body-subscriber interface's buffer parameter. It delivers network bytes, which UMate copies into a bounded buffer. (Oracle, n.d.-b)

### 3.2 Key Methods and Business Rules

| Method | Behavior |
| --- | --- |
| AccountService.register / authenticate | Normalize and validate identifiers, detect duplicate accounts, and issue sessions only after password verification. |
| RequestService.submit | Validate reviewed fields and ownership, deduplicate identical retries, then commit the request and invitations as one snapshot. |
| MatchingEngine.selectCandidates | Screen candidates, keep primary and fallback tiers separate, count seven-day workload history for fairness, and choose lower-count groups first. |
| MatchingEngine.fisherYates | Swap each active index from the end with a uniform index in the remaining prefix. |
| RequestLifecycleService.respond / rematch | Enforce authorization and acceptance, validate replies, then use only free slots and previously uninvited candidates during replacement. |
| RequestLifecycleService.connect | Require helper interest plus owner confirmation, recheck eligibility, and commit a participant-scoped connection. |

```java
for (int i = count - 1; i > 0; i--) {
    int j = random.nextInt(i + 1);
    Student temporary = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = temporary;
}
```

For K tied candidates, the shuffle takes O(K) time and O(1) auxiliary space. Overall matching also scans the roster and request history. For N students, H committed requests, and up to I invitations per request, active workload screening takes O(N·H·(I+1)). The source audit documents the separate eligibility, history, tie selection, and save costs.

### 3.3 Custom Exception Handling

| Exception | Representative trigger | Handling |
| --- | --- | --- |
| AuthenticationException | Wrong matric number or password, invalid or expired token. | ApiController returns 401. Figure 13 shows the login error. |
| InvalidInputException | Invalid form, score, or malformed JSON. | ApiController returns 400, or the AI boundary translates provider-origin errors. |
| DuplicateRecordException | Existing matric number or reusing a submission UUID with changed details. | ApiController returns 409. |
| RecordNotFoundException | An owned record is unknown to the authenticated account. | ApiController returns a safe 404. |
| RepositoryFullException | An array reaches its configured capacity. | ApiController returns 503. |
| ProfileProposalException | Missing, superseded, or expired proposal. | ApiController returns 404, 409, or 410. |
| LifecycleException | Conflicting actions, invalid transitions, or expired invitation. | ApiController returns 409 or 410. |
| AiException | Unavailable provider, timeout, invalid reply, or cooldown. | ApiController returns the appropriate 503, 504, 502, or 429 error. |
| DataPersistenceException | Corrupt input or snapshot lock/write failure. | Startup stops on an unreadable snapshot. The API returns a safe 500 on write failure. |

### 3.4 File Input and Output

Java opens the files at startup, checks the schema version and each record, and rebuilds the arrays. `SnapshotFile.replace` writes UTF-8 to a temporary sibling, closes it, and requests an atomic move. The service updates its in-memory state after that succeeds. A sibling lock prevents two Java writers from opening the same snapshot. A failed save leaves the previous state available. After restart the student signs in again and sees their existing request, originals, summary, and connections. (Oracle, n.d.-a)

### 3.5 Frontend and Connection to the Backend

UMate runs in React and TypeScript. Home collects requests and shows history. For you displays the Java invitation inbox. Me contains profile, availability, and links to contributions and connections. Vite proxies same-origin `/api` calls to Java on the loopback interface. Each tab sends its own Bearer session. The browser renders Java's results and errors. (Vite, n.d.)

Passwords are stored with salted PBKDF2-HMAC-SHA256 credentials. Session tokens stay in memory on the server and in `sessionStorage` for the individual browser tab. The project is a loopback prototype. (OWASP Foundation, n.d.)

### 3.6 AI Feature

Java sends three bounded HTTPS requests to OpenRouter as needed. Capability analysis accepts fictional experience and proposes three scores, tags, and reasons. Classification interprets the request and leaves it editable before Java matches. Collective Wisdom reads real committed responses, substitutes anonymous references, and validates the result before saving. The original responses remain readable if AI fails. Manual assessment and manual request entry also work. (OpenRouter, n.d.)

In the live demo the fictional experience produced Technical 80, Academic 60, and Companion 60. The CSV debugging question produced a Technical draft with Java as an essential skill. The three-response synthesis recommended examining the stack trace, testing an incomplete row, and validating missing values.

## 4. Screenshots of Output

All captures below come from the running integrated UMate app and use fictional student records. Figures 5, 7, 11, and 15 show results from the live OpenRouter workflow. Figure 14 is a safe projection of the actual generated files with credential columns omitted.

![Figure 1. Home composer and request history.](phase-7-evidence/01-home.png)
![Figure 2. Matric-number login.](phase-7-evidence/02-login.png)
![Figure 3. Student registration.](phase-7-evidence/03-registration.png)
![Figure 4. Fictional experience entered for onboarding.](phase-7-evidence/04-onboarding.png)
![Figure 5. Live capability proposal showing scores, tags, and explanations.](phase-7-evidence/05-ai-profile.png)
![Figure 6. Natural-language request before classification.](phase-7-evidence/06-request-composer.png)
![Figure 7. Editable Technical request draft returned by live classification.](phase-7-evidence/07-request-review.png)
![Figure 8. Java matching result and three real invitations.](phase-7-evidence/08-matching-result.png)
![Figure 9. Helper inbox and unread invitation.](phase-7-evidence/09-unread-invitation.png)
![Figure 10. Original response committed by a helper.](phase-7-evidence/10-response-submitted.png)
![Figure 11. Live Collective Wisdom generated from R1, R2, and R3.](phase-7-evidence/11-live-collective-wisdom.png)
![Figure 12. Confirmed Companion connections for two workflows.](phase-7-evidence/12-connections.png)
![Figure 13. Invalid credentials handled by the Java API.](phase-7-evidence/13-invalid-login.png)
![Figure 14. Generated TXT versions and selected committed data.](phase-7-evidence/14-generated-txt.png)
![Figure 15. Resolved request, originals, and summary restored after restarting Java.](phase-7-evidence/15-restored-after-restart.png)
![Figure 16. Anonymous Hackathon interest before the requester confirms.](phase-7-evidence/16-team.png)

## 5. Requirements Checklist

| Required item | Result | Evidence |
| --- | --- | --- |
| Java backend | Yes | Sections 2–3 and `backend/src/Main.java`. |
| Integrated GUI | Yes | Sections 3.5 and 4. |
| Plain arrays and counters | Yes | Section 3.1 and `backend/src/repository`. |
| Inheritance and polymorphism | Yes | Sections 2.1 and 2.3 and the Phase 4 tests. |
| Custom exceptions | Yes | Section 3.3, Figure 13, and the Java and HTTP suites. |
| TXT I/O and reload | Yes | Sections 2.4 and 3.4, Figures 14–15. |
| AI feature | Yes | Section 3.6 and the live evidence in Figures 5, 7, and 11. |
| Planned student workflows | Yes | Figures 1–16 and the Phase 2–6 browser suites. |

## 6. Challenges Faced

| Challenge | Implementation response |
| --- | --- |
| Demonstrating independent active users in one browser | Tab-scoped tokens and separate server sessions keep each identity isolated. Four-tab tests verify refresh, account switching, and logout. |
| Selecting fairly without collection-backed stores | The engine collects eligible tiers into arrays and shuffles only tied groups. Versioned results allow fairness history to survive restart. |
| Keeping memory consistent after failed writes | A locked temporary snapshot is committed by atomic replacement before the in-memory state is published. Java and HTTP failure tests verify the original state remains. |
| Keeping AI output reviewable and tied to real data | Java checks shape, score ranges, provenance, and summary references. Separate fixture and live checks exercise output validation and manual fallback. |
| Preserving the original UMate design while replacing demo data | The original mascot, colors, type, and layout were carried into an integrated frontend entry. Real activity replaced mock identities, counts, and answers. |

## 7. Conclusion

The prototype lets students review a request, find eligible campus peers, exchange scoped answers or confirm a collaboration, and return to persisted work after restart. It demonstrates runtime polymorphism, array storage, manual matching, structured AI calls, and custom Java exceptions. Production use would require a separate review of authentication, data handling, filesystem durability, and scaling.

## 8. Individual Contribution

| Member name | Matric number | Actual tasks and classes completed |
| --- | --- | --- |
| [Member 1] | [Matric number] | [Verified contributions] |
| [Member 2] | [Matric number] | [Verified contributions] |
| [Member 3] | [Matric number] | [Verified contributions] |
| [Member 4] | [Matric number] | [Verified contributions] |

## 9. References

OpenRouter. (n.d.). *Structured outputs*. https://openrouter.ai/docs/guides/features/structured-outputs

Oracle. (n.d.-a). *Files (Java SE 17 and JDK 17)*. https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/file/Files.html

Oracle. (n.d.-b). *HttpResponse.BodySubscriber (Java SE 17 and JDK 17)*. https://docs.oracle.com/en/java/javase/17/docs/api/java.net.http/java/net/http/HttpResponse.BodySubscriber.html

OWASP Foundation. (n.d.). *Password storage cheat sheet*. https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

United Nations Department of Economic and Social Affairs. (n.d.-a). *Goal 4*. https://sdgs.un.org/goals/goal4

United Nations Department of Economic and Social Affairs. (n.d.-b). *Goal 10*. https://sdgs.un.org/goals/goal10

Universiti Malaya, Faculty of Computer Science and Information Technology. (n.d.). *Fundamentals of Programming project report template* [Course submission guide and template].

Vite. (n.d.). *Server options*. https://vite.dev/config/server-options#server-proxy
