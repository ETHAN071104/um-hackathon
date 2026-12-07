# UMate demonstration and recording storyboard

**Target runtime 6:45.** Use the approved track and introduce each actual group member. Replace the presenter placeholders with the real contribution assignments. Record the application and edited evidence from the same fictional scenario. This is a recording plan.

## Preflight

1. Use an extracted submission copy. Run `npm ci` in `frontend`. Check `java -version` and `node --version` with JDK 17 and Node 22.12 or newer on PATH.
2. Copy the populated demo TXT files into a fresh temporary directory using the README. Keep the Java terminal’s exported TXT paths for the restart scene.
3. In the Java terminal, load the ignored `backend/.env` or enter the key at the hidden prompt in the README. Start Java and check `curl -fsS http://127.0.0.1:8080/api/ai/status`. The recording instance should show `"configured":true`. Use alternate ports if the main app is still running.
4. Start Vite and open [UMate](http://localhost:5173/umate.html#/home). Open four independent tabs in the same browser profile. If a duplicate inherited a token, use **Switch account in this tab**.
5. Rehearse with a different temporary dataset. Close rehearsal tabs before recording. Pre-open Java methods, source diagrams, and the safe TXT excerpt. Use genuine clips to shorten installation, API waiting, repeated clicks, and restart time.
6. Use a fictional fifth account for the registration and onboarding clip. Record the sample profile and confirm it. Keep this account unavailable so the seeded Java helpers stay the same.

[Startup and key setup](../README.md#start-the-application)

## Script and screen actions

| Elapsed | Action and expected state | Narration prompt and Java evidence |
| --- | --- | --- |
| 0:00–0:35 | Show the UMate homepage. State group number, confirmed track, and names as supplied. | “Students often need someone with relevant experience before they know whom to approach. UMate makes it easier to ask for support and connects students using rules enforced in Java. It supports peer learning and reduces dependence on existing contacts, aligning with SDGs 4 and 10.” |
| 0:35–1:20 | Show the system diagram, then open `HelpRequest.java`, the three subclasses, and `MatchingEngine.eligible`. | “The factory creates a Technical, Academic, or Companion request. Matching receives a HelpRequest reference. Java calls the appropriate override for that object. Companion checks either event compatibility or ride overlap.” |
| 1:20–2:15 | Show `StudentRepository.add/getAll`, `SessionRepository.removeAt`, `RequestRepository` arrays, then `MatchingEngine.selectCandidates`, `select`, and `fisherYates`. | “The counters bound the active array slots. Java filters workload and eligibility, checks previous selections, and prefers lower recent loads within a tier. The backward swap chooses from the active prefix only. History scans are separate from the shuffle.” Show the separate four-candidate scenario briefly. |
| 2:15–2:55 | Show `ApiController.handle`, `SnapshotFile.replace`, and the selected TXT fields in the evidence folder. Enter a wrong fictional login and show the 401 message. Briefly show actual edge-test output for the remaining exceptions. | “Domain exceptions become safe HTTP messages. Java writes a complete replacement snapshot before publishing its in-memory state. The TXT evidence shows version headers and committed records.” |
| 2:55–3:40 | Show fictional registration, **Me → Edit**, paste the sample experience, select **Analyze profile**, review scores and tags, and choose **Confirm profile**. | “The browser sends same-origin JSON to Vite’s proxy. Java alone calls OpenRouter and validates the structured result. The student confirms it before Java commits the profile. The manual assessment remains available.” |
| 3:40–4:25 | Switch to DEMO-101. Paste the sample question on Home without selecting a category and choose **Find people**. Review **Technical**, change the title to **Debug a Java CSV report crash**, set Java as the sole essential tag, clear preferred skills, then select **Confirm and find matches**. | “AI interprets the question. Java checks the reviewed draft, applies eligibility, and creates the match and invitations. A fresh roster produces three invitations, including a fallback.” |
| 4:25–5:15 | Visit **For you** in DEMO-102, DEMO-105, and DEMO-112. Show the unread badge, accept each invitation, and submit the answers below. Use a genuine cut between already-prepared response editors. | “Each tab holds a separate token. A helper must accept before responding. Java keeps the original, distinct replies.” Briefly show confirmed Hackathon Team and Ride Sharing connection clips. |
| 5:15–5:57 | Return to DEMO-101. Refresh request activity, check **Responses received 3**, then select **Generate AI summary**. Show R1–R3 and the original responses, then choose **Mark as resolved**. | “Java sends redacted, committed responses to OpenRouter and validates the returned anonymous reference list. The original answers remain available.” |
| 5:57–6:25 | Stop the recording Java process with Ctrl+C. Run `bash backend/dev.sh start` again in the same terminal. Sign DEMO-101 back in. Open **Your requests**, show the resolved request, summary, and originals. | “The new JVM creates new sessions and reloads committed business data from the same files.” |
| 6:25–6:45 | Let each group member state their actual contribution in one short recorded line. If more time is needed, place the individual lines during the relevant code segments and reserve this time for the outcome. | “The project delivers Java-driven campus matching, mutual consent, a local GUI, and reproducible restart recovery.” |

### Fictional accounts and script text

All four seeded accounts share `RetrieverDemo!25` for the local demo.

| Tab | Matric number | Action |
| --- | --- | --- |
| 1 | DEMO-101 | Request, confirm the interpretation, generate synthesis, resolve. |
| 2 | DEMO-102 | Accept, then submit Answer 1. |
| 3 | DEMO-105 | Accept, then submit Answer 2. |
| 4 | DEMO-112 | Accept, then submit Answer 3. |

**Experience.** “I built a Java study planner, debugged it with classmates, and volunteered at two campus hackathons.”

**Request.** “My Java command-line app crashes with a NullPointerException when I call printReport() after parsing a CSV file. I need someone experienced with Java debugging to help trace the null value and suggest a fix. Java is the only essential skill.”

1. “Read the stack trace and put a breakpoint at the first line in printReport that dereferences an object. Inspect which reference is null.”
2. “Check whether the CSV parser returns null for a blank field or a missing row. Add a test with one incomplete row and validate it before building the report.”
3. “Once you identify a required value, reject invalid rows with a clear validation message. If a field is genuinely optional, handle it explicitly and add a regression test.”

### Separate fairness and error clips

For the fairness clip, start a second fresh seed or rehearse in another dataset. Submit a manual Technical request whose sole essential tag is **Code review**. The fresh pool contains DEMO-102 and DEMO-112 at primary level, DEMO-105 and DEMO-110 at fallback level, and unavailable DEMO-106. Three are invited. One member of the four-person eligible pool remains, and the equal-load ordering is intentionally randomized. Decline one actual invitation and choose **Need more help**. Show the fourth cumulative invitation. Use `PhaseFourTests.fairness` and `shuffle` to show the least-recently-selected priority and deterministic seeded shuffle test.

| Case to show | Exact demo or test evidence |
| --- | --- |
| Invalid credentials, duplicate matric, invalid fields | Use a wrong password, then repeat a fictional registration. Show the public message and the `AuthenticationException`, `DuplicateRecordException`, and `InvalidInputException` catches. `test-api` also exercises malformed and bounded request bodies. |
| Unauthorized request | From a helper tab, paste the requester’s owned detail URL. Show the generic 404. |
| Expiry, conflicting transitions | Use Phase 5 HTTP or browser outputs for expiration and forbidden responses. Explain `LifecycleException` at the gate in `RequestLifecycleService`. |
| Invalid or expired AI proposal and provider failure | Show Phase 3 proposal lifecycle tests and the HTTPS fixture cases from `test-ai-api`. Label those clips as fixtures. |
| Capacity and file write failure | Show the Java capacity tests and the Phase 2 HTTP write-failure assertion. These tests use disposable files. Display the Java catch for `RepositoryFullException` and the safe public persistence message. |

Record the GUI, source, and TXT evidence with fictional records. Keep the camera away from credential settings, shell variables, and raw credential columns. Leave time for each member to explain their contribution in their own words. Verify the final video length and access permissions after recording, then insert the approved video link in the report.
