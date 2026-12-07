# Chapters 07–09 · Narrative and evidence synchronization

The revised edit runs **1:35.00** at 1080p and 30 fps. Chapter 07 starts with “But what if something goes wrong?” Chapter 08 uses the full-screen “RESTART. NOT RESET.” statement. Chapter 09 closes the story with “ONE ANSWER. MORE POSSIBILITIES.” Each voice cue fits the window of the evidence it describes. [Previous engineering-story cut](../out/archive/chapters-07-09-engineering-story/chapters-07-09-story-preview-ai.mp4)

## Measured speech and evidence windows

The project uses the same Daniel voice as the technical cut. The preceding edition used native synthesis settings of 120 for most cues and 115 for the closing line. This edit uses 110 for the main evidence, 102 for the opening question and recovery statements, and 75 for the two proposal lines. The opening question has a 280 ms phrasing pause and measures 2.75 seconds at 130.8 effective words per minute, followed by a one-third-second visual hold. The 18 cues measure 55.78 seconds of recorded speech at 125.9 words per minute overall. Short phrases can have different measured words per minute at the same setting. Source takes play at 1.0×.

| Cut cue | Visible window | Evidence | English narration | Speech (s) | Effective WPM |
| --- | --- | --- | --- | ---: | ---: |
| 0:00.17–0:02.92 | 0:00.00–0:03.27 | Error-handling question | But what if something goes wrong? | 2.75 | 130.8 |
| 0:04.07–0:06.52 | 0:03.27–0:07.50 | Mismatched passwords and input validation | We start by validating user input, | 2.45 | 146.9 |
| 0:08.23–0:10.52 | 0:07.50–0:12.13 | Credentials rejected | rejecting incorrect credentials | 2.29 | 78.6 |
| 0:12.87–0:15.14 | 0:12.13–0:16.73 | Duplicate account blocked | and preventing duplicate accounts. | 2.28 | 105.4 |
| 0:17.03–0:22.12 | 0:16.73–0:25.93 | Request and profile proposal access control | To protect student privacy, Java also rejects unauthorised access. | 5.08 | 106.2 |
| 0:26.53–0:28.53 | 0:25.93–0:30.13 | Repository capacity reached | When storage reaches its limit, | 2.00 | 150.1 |
| 0:30.77–0:32.11 | 0:30.13–0:34.20 | Snapshot write fails safely | saving fails, | 1.35 | 89.1 |
| 0:34.27–0:39.54 | 0:34.20–0:39.77 | Expired invitation rejected | or invitations expire, our custom exceptions handle these situations safely. | 5.27 | 113.8 |
| 0:40.30–0:42.97 | 0:39.77–0:44.37 | Invalid AI profile response | We also handle invalid AI outputs | 2.67 | 134.8 |
| 0:47.00–0:48.79 | 0:44.37–0:49.00 | Oversized API request rejected | and oversized requests | 1.79 | 100.5 |
| 0:49.10–0:50.29 | 0:49.00–0:53.60 | Oversized provider response converted | or responses. | 1.19 | 101.1 |
| 0:55.20–0:59.39 | 0:55.00–0:59.80 | Full-screen restart statement | Our data needs to survive even when UMate is closed. | 4.19 | 143.1 |
| 1:00.03–1:04.56 | 0:59.80–1:05.70 | Recorded student and request TXT creation and inspection | Java stores student records and requests in local TXT files. | 4.52 | 132.7 |
| 1:07.43–1:11.46 | 1:07.30–1:11.67 | Recorded JVM stop and restart | To prove that persistence works, we restarted the backend. | 4.03 | 134.0 |
| 1:14.10–1:20.54 | 1:13.97–1:21.50 | Restored request, three replies and AI summary | The original request, all three replies, and the saved AI summary are still available. | 6.44 | 130.4 |
| 1:25.33–1:27.14 | 1:25.00–1:27.50 | Future headline | This is just the beginning. | 1.80 | 166.3 |
| 1:27.63–1:31.12 | 1:27.50–1:31.70 | Proposed directions | We want campus knowledge to reach more students. | 3.48 | 137.9 |
| 1:31.93–1:34.12 | 1:31.70–1:35.00 | Original wordmark and mascot | UMate. Find the right people. | 2.18 | 137.4 |

The recovery sentence omits “As you can see” so it fits entirely inside the restored-data comparison at the slower recorded delivery. The recurring music continues through the pauses, including the exception close, the fresh sign-in beat, and the final statistics montage.

[Editable SRT](../out/chapters-07-09-story-captions.srt) · [Narration and animation cue manifest](../src/timeline/chapter-story.json) · [Editable narration source](../src/timeline/chapter-story-script.json)

## Chapter 07 · Exception coverage

Four recorded GUI demonstrations and seven controlled Java tests retain their separate labels. The privacy, reliability, and AI groups begin at 16.73, 25.93, and 39.77 seconds. The opening uses 0.37 seconds from the first account case for a natural pause. Inside the reliability group, the expired-invitation case starts 0.97 seconds earlier to fit its spoken ending. All eleven cases retain between 4.07 and 5.57 seconds on screen. The closing hold remains at 53.60–55.00 seconds. [Recorded observations](../public/recordings/chapters/exceptions.json) · [Verified source excerpts](../src/timeline/evidence.json)

| Start | Group | Exception class | Evidence | Trigger | Throw or completion site | Handling | Observed result |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 0:03.27 | Accounts | `InvalidInputException` | Recorded GUI | Mismatched registration passwords | `AccountService.java:39` | ApiController catch → 400 | “Passwords must match.” |
| 0:07.50 | Accounts | `AuthenticationException` | Recorded GUI | Wrong login password | `AccountService.java:99` | ApiController catch → 401 | Invalid credentials; login blocked |
| 0:12.13 | Accounts | `DuplicateRecordException` | Recorded GUI | Register an existing matric number | `AccountService.java:79` | ApiController catch → 409 | Existing registration preserved |
| 0:16.73 | Access control | `RecordNotFoundException` | Recorded GUI | Open another student’s request | `RequestRepository.java:124` | ApiController catch → 404 | “Request not found.” |
| 0:21.33 | Access control | `ProfileProposalException` | Controlled Java test | Confirm another student’s proposal | `OnboardingService.java:118–119` | ApiController catch → 404 | Proposal remains private |
| 0:25.93 | Reliability and lifecycle | `RepositoryFullException` | Controlled Java test | Fill the fixture repository | `StudentRepository.java:31` | ApiController catch → 503 | Insert rejected |
| 0:30.13 | Reliability and lifecycle | `DataPersistenceException` | Controlled Java test | Block a snapshot write | `SnapshotFile.java:65` | ApiController catch → 500 | Previous committed account survives |
| 0:34.20 | Reliability and lifecycle | `LifecycleException` | Controlled Java test | Accept an expired invitation | `Invitation.java:30` | ApiController catch → 410 | Invitation remains expired |
| 0:39.77 | AI and API protection | `AiException` | Controlled Java test | Parse a malformed AI profile | `AiProfileOutput.java:35–41` | Invalid input converted to INVALID_RESPONSE; ApiController catch → 502 | Confirmed profile remains saved |
| 0:44.37 | AI and API protection | `AccountController.RequestBodyException` | Controlled Java test | Submit an oversized request body | `AccountController.java:110` | ApiController catch → 413 | Request body rejected |
| 0:49.00 | AI and API protection | `OpenAiProvider.ResponseTooLargeException` | Controlled Java test | Return 65,537 response bytes | `OpenAiProvider.java:132` | Future completes exceptionally; ExecutionException cause → AiException.INVALID_RESPONSE | HTTPS transport test observes the conversion |

## Chapter 08 · File creation and restart

The file sequence keeps the registration, request confirmation and reply captures alongside verified TXT metadata and terminal inspection. The restart line starts on the recorded stop and new JVM output. The fresh-sign-in recording gets a speech-free beat. The recovery line starts after the before-and-after comparison appears and can be read through the end of the sentence. The result montage shows 53/53 Java test groups, 4/4 HTTP test suites and 3/3 live AI operations. [Recorded file and process observations](../public/recordings/chapters/persistence.json) · [Original evidence captures](../public/recordings/chapters)

## Chapter 09 · Future development

The future headline introduces the final idea before the proposal labels appear. Knowledge Library, Smarter Matching and Cross-faculty Expansion remain labelled as proposals. The original mascot and wordmark close the cut over the music’s final fade.

## Playback verification

The AI preview played from start to finish at 1× with no seeks, stalls or speed changes. The browser reported two dropped display frames and reached all 21 checkpoints. The review checked the picture at all 18 speech cues and at the quiet exception close, fresh sign-in and statistics montage. The evidence frames also cover all eleven individual exceptions, including the second access-control case that shares a spoken cue. The media check confirms the speech and effects sample timing against the cue manifest, checks the subtitle timings, and verifies that all three exports share the same 2,850 video frames.

## Master allocation

The Remotion master stays at **6:59.73**. The chapter allocation is still 55 seconds for error handling, 30 for results and persistence, and 10 for future development. No additional runtime is needed to keep all eleven exceptions or the actual restart recovery.

| Chapter | Master range |
| --- | --- |
| 07 | 5:24.73–6:19.73 |
| 08 | 6:19.73–6:49.73 |
| 09 | 6:49.73–6:59.73 |

## Media and reproduction

[AI preview](../out/chapters-07-09-story-preview-ai.mp4) · [Clean video](../out/chapters-07-09-story-clean.mp4) · [Instrumental](../out/chapters-07-09-story-instrumental.mp4) · [Review frames](../out/chapter-story-review/contact.png)

[Narration WAV](../out/chapters-07-09-story-narration.wav) · [Music WAV](../out/chapters-07-09-story-music.wav) · [Effects WAV](../out/chapters-07-09-story-sfx.wav) · [Render verification](../out/chapters-07-09-story-verification.json)

In Remotion Studio, open `Chapters07To09Story` or one of `Chapter07Story`, `Chapter08Story` and `Chapter09Story`. From `video/`, run `npm run audio -- --chapter-story` on macOS to regenerate the temporary narrator, `npm run render -- all --chapter-story` to export media, and `npm run verify -- --chapter-story` to reproduce the checks. Use `npm run render -- human --chapter-story --props team.json` for team recordings. The narrated scenes use the corresponding files in `public/voiceover/human/`; E03 and R03 stay silent unless a replacement is supplied.

Application recording audio has separate `public/recordings/<scene-id>.wav` slots. Set `audio.recordingAudioEnabled` in the render props to include those tracks. The three exported WAVs are aligned to the start of the 95-second cut for independent mixing.
