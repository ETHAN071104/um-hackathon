# Chapter 05 · Live Product Demonstration

**UMateLiveDemonstration** runs **1:55.40** at 1920 × 1080 and 30 fps. D01–D03 use the previous takes. D04 now calls out Academic FYP, Campus Hack Day, Ride Sharing and Connections in the order they appear. Each companion example shows its own interest and confirmation before the next example begins. [Play revised version](../out/live-demo/umate-live-demo-preview-ai.mp4) · [Narration source](../src/timeline/live-demo-script.json) · [Full presentation script](full-video-script.md)

The title-card pass gives Requester and Helper 01 full-screen introductions. **Back to Requester** returns the type to the same upper-left identity badge. Academic FYP, Campus Hack Day, Ride Sharing and Connections each get a full-screen title before the application view. New Student opens directly in the application. The identity and feature title cards are carried into the reordered ending. The latest review covers the ending transition and the four new sentence windows. [Title frames](../out/live-demo/title-checks.png) · [Frame cues](../out/live-demo/title-cues.json) · [Ending checkpoints](../out/live-demo/d04-sync-checks.png)

| Scene | Previous length | Revised length | Chapter time | Review master time |
| --- | ---: | ---: | --- | --- |
| D01 · Registration and student profile | 22.27 s | 27.40 s | 00:00.00–00:27.40 | 01:29.10–01:56.50 |
| D02 · Asking for help and matching | 24.57 s | 26.93 s | 00:27.40–00:54.33 | 01:56.50–02:23.43 |
| D03 · Receiving help and Collective Wisdom | 28.07 s | 33.77 s | 00:54.33–01:28.10 | 02:23.43–02:57.20 |
| D04 · Beyond academic help | 19.00 s | 27.30 s | 01:28.10–01:55.40 | 02:57.20–03:24.50 |
| Chapter total | **93.90 s** | **115.40 s** | | |

## Pacing and transitions

| Change | Revised edit |
| --- | --- |
| Automatic zoom on each shot | Removed the moving zoom. Static crops keep text legible on large forms and result panels. |
| Repeated labels and quick cuts between clicks | 40 shots became 29. Labels stay steady during the same account's workflow. Registration through sign-in and each D04 form through matching play as continuous recordings. |
| Independent captures and changes of account | Fifteen 12-frame opacity dissolves mark these changes. The other shot boundaries are straight cuts. No dissolve interrupts the same account while it performs an action in the same screen. |
| Result timing | AI profile suggestions remain visible for about 4 seconds, the match result for about 5.97 seconds, Collective Wisdom with its references for about 8.73 seconds, and both confirmed connections for about 4 seconds after its introductory card fades. |
| Sound | Five edit effects became a single subtle request-submission cue. The soundtrack runs continuously. |

## Runtime verification

Fresh Java and React instances used loopback ports and the project's synthetic twelve-student seed. D01 uses **Demo Kai Tan**, a separate synthetic account created on camera. D02 and D03 follow the same Java CSV request from **Demo Requester**, with the helpers identified from the invitations actually returned by Java. Each account has a separate Playwright browser context. The runtime log records public route names and HTTP status codes from the browser, plus assertion records with observed states. Credential fields were masked during capture. [Runtime log](../out/live-demo/runtime.json) · [Fictional input and account manifest](../out/live-demo/inputs.json) · [Source recording markers](../out/live-demo/markers.json)

| Check | Observed result |
| --- | --- |
| Live profile analysis and confirmation | Java returned HTTP 200 for `/api/profile/analyze` and `/api/profile/confirm`. The review showed three provisional capability scores and skill tags. Confirming attached the profile to the signed-in account. |
| Live request interpretation | Java returned HTTP 200 and the draft showed Technical plus the Java essential skill. The request list was empty before explicit confirmation. |
| Initial technical match | Java selected three distinct students. DEMO-102 and DEMO-112 qualified as primary and DEMO-105 as fallback in the seed. The tiers were primary, primary, fallback. The editing order of the helper perspectives follows the invitations observed by the capture script. The requester received no invitation. |
| Live Collective Wisdom | Java returned HTTP 200 and exposed R1, R2 and R3 as anonymous aliases. The aliases matched the three saved original responses for the same request ID. The saved summary was current. |
| Resolution and persistence | The identical request remained resolved after reload and after terminating and restarting the isolated JVM. The three replies and AI summary were available after signing back in. |
| Mutual consent | The helper sent interest first. Their Connections list showed no entry for that request before the requester confirmed. Both participants later had the two confirmed connections. |
| Decline and replacement | A separate four-candidate Technical request started with three invitations. One helper declined. The fourth eligible student received a replacement invitation after **Need more help**. |
| Zero candidates | A separate Technical request with an unmatched fictional skill returned **No match** and zero invitations. |

Capture retries reused the initial D01 footage and preserved the last isolated D02–D04 dataset. Two earlier attempts each successfully classified the question, and one also generated a summary before the capture check stopped. During visual review, D01 needed one fresh analysis to record the **Confirm profile** action above the edge of the captured viewport. The final Connections capture and optional cases reused the persisted records without further AI calls. The raw directory contains the 24 original clips used for the edit and the supplementary cases. The screencast delivered 1920 × 992 source frames for D02–D04 and 1920 × 832 for the D01 pickup. The editor fits and reframes the genuine viewport inside the 1920 × 1080 presentation. [Browser capture script](../scripts/capture-live-demo.py) · [Earlier capture attempts](../out/live-demo/capture-retries)

## Narration accuracy

D01 retains “I can review them, make changes, or fill them in manually.” UMate lets students refine the experience description and regenerate a proposal, or choose their levels in manual self-assessment. The AI review card itself shows read-only scores. If the team wants to make the distinction explicit during human recording, the smallest suggested wording change is “I can review the suggestions, refine my description, or fill in the assessment manually.”

## Feature coverage

Times below are local to Chapter 05. **Main** features appear in the edited MP4. Supplemental cases are complete recordings in the raw folder. **Spoken** indicates a matching line in the approved narration. [Raw recording folder](../public/recordings/live-demo/raw) · [Sentence-to-footage manifest](../out/live-demo/umate-live-demo-sync.json)

| Feature | Scope | Raw recording | Verified runtime result | In edit | Explanation |
| --- | --- | --- | --- | --- | --- |
| Registration | Main | `D01-registration.mp4` | HTTP 201 and Account created notice | 00:01.60–00:07.87 | Spoken + visual |
| Login | Main | `D01-registration.mp4` | HTTP 200 and the new account's signed-in Me page | 00:01.60–00:07.87 | Visual |
| Capability profile editing and save | Main | `D01-ai-profile.mp4` | Review and explicit confirmation, then saved capability profile | 00:15.80–00:20.53 | Spoken + visual |
| Live AI capability analysis | Main | `D01-ai-profile.mp4` | Experience submitted and provisional tags and three scores returned | 00:07.87–00:15.80 | Spoken + visual |
| Manual profile assessment | Main | `D01-manual-assessment.mp4` | Three self-assessment levels and tags produced a real manual proposal | 00:20.53–00:23.03 | Spoken + visual |
| Availability | Main | `D01-availability.mp4` | Java saved Do not disturb toggles and the choice survived reload | 00:23.03–00:27.40 | Spoken + visual |
| Natural-language requests | Main | `D02-question-and-classification.mp4` | Original CSV question entered in Home | 00:27.40–00:37.60 | Spoken + visual |
| Live AI request classification | Main | `D02-question-and-classification.mp4` | Technical draft, Java skill and suggested title from Java | 00:37.60–00:43.93 | Spoken + visual |
| Confirmation and Technical matching | Main | `D02-confirmation-and-matching.mp4` | Reviewed request saved, three eligible distinct students selected | 00:43.93–00:54.33 | Spoken + visual |
| Primary and fallback | Main | `D02-confirmation-and-matching.mp4` | Java verified primary, primary, fallback. Matching panel exposes aggregate selection and fallback explanation. | 00:48.37–00:54.33 | Visual |
| Incoming invitations | Main | `D03-helper-01.mp4` | Actual invitation for the D02 request, visible in For you | 00:54.33–01:00.30 | Spoken + visual |
| Acceptance and individual replies | Main | `D03-helper-01.mp4`, `D03-helper-02.mp4`, `D03-helper-03.mp4` | Each matched helper accepted and Java stored three distinct replies | 01:00.30–01:13.00 | Spoken + visual |
| Collective Wisdom and original references | Main | `D03-originals-and-summary.mp4` | Live generated summary used R1–R3 for the same three originals | 01:13.00–01:22.50 | Spoken + visual |
| Request resolution | Main | `D03-resolution.mp4` | Resolved and original responses retained | 01:22.50–01:28.10 | Spoken + visual |
| Academic matching | Main | `D04-academic.mp4` | Three invitations for an Academic FYP request | 01:28.10–01:33.00 | Visual |
| Hackathon Team | Main | `D04-hackathon-request.mp4` | Eligible in-person Developer participant for Campus Hack Day | 01:33.00–01:40.40 | Spoken + visual |
| Ride Sharing | Main | `D04-ride-request.mp4` | Eligible participant for the UM Main Gate to Universiti LRT route, 09:00–09:30 | 01:40.40–01:49.47 | Spoken + visual |
| Companion consent | Main | `D04-hackathon-interest.mp4`, `D04-hackathon-confirmation.mp4`, `D04-ride-interest.mp4`, `D04-ride-confirmation.mp4` | Separate interest and requester confirmation actions for both workflows | 01:35.93–01:40.40 and 01:43.90–01:49.47 | Spoken + visual |
| Connections | Main | `D04-connections.mp4` | Both confirmed items visible in the real Connections page | 01:49.47–01:55.40 | Spoken + visual |
| Invitation decline | Supplemental | `D04-supplement-decline.mp4` | Declined status in the helper inbox | Raw only | Visual |
| Replacement matching | Supplemental | `D04-supplement-replacement-request.mp4`, `D04-supplement-replacement.mp4` | A fourth invitation after decline | Raw only | Visual |
| No eligible candidates | Supplemental | `D04-supplement-no-candidates.mp4` | No match and zero invitations | Raw only | Visual |

## Exports and recording replacement

[AI preview](../out/live-demo/umate-live-demo-preview-ai.mp4) · [Clean picture](../out/live-demo/umate-live-demo-clean.mp4) · [Music and effects version](../out/live-demo/umate-live-demo-instrumental.mp4) · [Editable SRT](../out/live-demo/umate-live-demo-captions.srt)

[AI narration WAV](../out/live-demo/umate-live-demo-narration.wav) · [Music WAV](../out/live-demo/umate-live-demo-music.wav) · [Effects WAV](../out/live-demo/umate-live-demo-sfx.wav) · [D01 contact sheet](../out/live-demo/contact-sheets/D01.png) · [D02](../out/live-demo/contact-sheets/D02.png) · [D03](../out/live-demo/contact-sheets/D03.png) · [Revised D04](../out/live-demo/d04-sync-checks.png)

Record one continuous WAV per scene as `video/public/voiceover/human/D01.wav` through `D04.wav`. Start each WAV at its scene in-point, with room for the opening Home beat in D01. In a props JSON, use `subtitleOverrides` for the actual human cue starts. Use `timing` to extend a scene within its configured adjustment window if needed. The renderer checks that the replacement WAV fits, keeps playback at 1×, and preserves the music and effects. Run `npm --prefix video run render -- human --live-demo --props /absolute/path/to/voice.json` from the repository root.

For optional audio from presenter footage, supply extracted scene-local WAVs under `video/public/recordings/live-demo/presenter/` and set `liveDemoPresenterAudio` to `true`. Each available presenter WAV replaces the human narration for its scene. Optional browser audio uses `video/public/recordings/D01.wav` through `D04.wav` and `audio.recordingAudioEnabled`. Those browser recordings have no audio by default. The master plays one background bed through Chapters 04, 05 and 06.

For reproduction, pass the raw capture and timing directories to `node video/scripts/live-demo-edit.mjs /path/to/capture /path/to/voice /path/to/exports`. The capture directory supplies `raw/`, `markers.json` and `ai-operations.json`. Combine the three original D01–D03 WAVs and timing records from the 93.90-second archive with the D04 WAV and timing generated by `node video/scripts/live-demo-voice.mjs /path/to/new-d04 D04`. Use `npm --prefix video run render -- all --live-demo` to export from the generated Remotion timeline. [Editorial builder](../scripts/live-demo-edit.mjs) · [Revised visual cuts and source ranges](../src/timeline/live-demo-shots.json) · [Revised scene and narration timing](../src/timeline/live-demo.json) · [Media verification script](../scripts/verify-live-demo.mjs)

## Critical review

The result remains grounded in the original local browser recordings and runtime log. The registration and profile save, Technical draft and match, three original replies with R1–R3, and the two confirmed companion connections have stable reading windows. The cropped lower edge of the **Mark as resolved** button is a limit of the original source viewport. The following screen shows the same request as **Resolved**. The three supplemental cases remain in the raw recordings. Team member voice files are pending. [Chapter 04 handoff](../out/live-demo/handoff-04-to-05.mp4) · [Chapter 06 handoff](../out/live-demo/handoff-05-to-06.mp4) · [Media verification](../out/live-demo/media-verification.json)

Before the title-card pass, the encoded pacing revision played through all 112.60 seconds at 1× with no stalls, seeks or rate changes. All 33 checkpoints were reached. The ending revision is checked with targeted frames and sentence windows. [Earlier playback evidence](../out/live-demo/playback-verification.json) · [Ending checkpoints](../out/live-demo/d04-sync-checks.png)

## Master timing

The current review master runs **7:34.23**. Chapter 05 ends at **3:24.50** on that timeline. The ending was paced for narration and visual clarity.

| Review master time | Section |
| --- | --- |
| 00:00.00–00:56.80 | Chapters 01–03 |
| 00:56.80–01:29.10 | Chapter 04 · Social impact |
| 01:29.10–03:24.50 | Chapter 05 · Live product demonstration |
| 03:24.50–05:59.23 | Chapter 06 · Technical explanation |
| 05:59.23–07:34.23 | Chapters 07–09 |

### Proposed savings for a separate submission edit

| Candidate | Estimated saving |
| --- | ---: |
| Chapter 01. Shorten the static Home hold after the reveal, which repeats the Home view in Chapter 05. | 1.0 s |
| Chapter 02. Tighten the silent pauses between the repeated senior, chat and forum cutaways while preserving the spoken setup. | 3.5 s |
| Chapter 06. Recover about 13.5 seconds across the five repeated UI lead-ins and waits before the code, especially around the profile and CSV request footage. Recover another 7 seconds in T06 by removing the repeated restart explanation and its adjacent hold. Preserve the Java rules and the actual file and restart evidence in Chapter 08. | 20.5 s |
| Chapters 08–09. Tighten the elapsed restart and fresh sign-in footage and the last brand holds. Preserve actual restart, data recovery, result numbers and the ending line. | 7.0 s |
| Total proposed | **32.0 s** |

These are estimates for a separate pass. The current ending edit did not apply these estimates.
