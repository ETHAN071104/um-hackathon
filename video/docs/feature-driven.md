# UMate feature-driven technical explanation

The revised cut runs **2:25**. It opens each chapter with a genuine UMate screen, frames the engineering problem, then pairs focused source with the behavior it explains. The original **2:40** technical video and its stems are preserved in the concept-first archive. [Archived AI preview](../out/archive/concept-first/umate-technical-ai.mp4)

## Revised storyboard

Times are relative to the new technical cut. The scene cue file retains the exact frame starts and editable subtitles. [Narration script](feature-narration.md) · [Scene manifest](../src/timeline/features.json)

| Time | Scene | Product-first sequence |
| --- | --- | --- |
| 0:00–0:15 | T01 · How UMate works | Start from the real Home composer. Follow a student question through React and Java’s account, request, and matching systems. |
| 0:15–0:40 | T02 · Managing student information | Start from Me. Connect the profile edit to private fields, validated replacement objects and scores. Animate inserting into the fixed roster, tracking occupied entries, and refusing a write when full. |
| 0:40–1:10 | T03 · Supporting different student needs | Start from the request composer and the three supported categories. Show the shared request model, subclass selection, and the runtime method Java uses for each category. |
| 1:10–1:40 | T04 · Finding the right people | Start from the real CSV debugging request. Filter a labelled example roster, apply Technical thresholds and essential Java skills, rank by tier and seven-day history, shuffle equal-history entries, then show the genuine match result separately. |
| 1:40–2:00 | T05 · Making UMate intelligent | Start from a live Collective Wisdom result. Show Java’s OpenRouter call and why review and validation matter for skills, request drafts and summaries. |
| 2:00–2:25 | T06 · Keeping UMate connected and reliable | Start at Confirm and find matches. Follow the submission, the returned ID, errors at the Java boundary, and buffered atomic file replacement and reload. The runtime error cases and JVM restart appear later in the video. |

## Feature-to-code mapping

| Feature and implementation challenge | Java choice and resulting behavior | Verified source |
| --- | --- | --- |
| T01 · Convert a UI action into application state | React owns screens and user interaction. HTTP controllers pass requests to Java services, and Java creates requests, matches helpers, and commits results. | [ApiController](../../backend/src/controller/ApiController.java#L45) · [RequestService](../../backend/src/service/RequestService.java#L65) |
| T02 · Keep edits and matching inputs valid | Encapsulated immutable fields and constructors validate updates. CapabilityProfile checks scores and skill tags. StudentRepository and RequestRepository use fixed arrays with explicit counters, capacity checks, and active-prefix lookups. | [Student](../../backend/src/model/Student.java#L31) · [CapabilityProfile](../../backend/src/model/CapabilityProfile.java#L35) · [StudentRepository](../../backend/src/repository/StudentRepository.java#L12) · [RequestRepository](../../backend/src/repository/RequestRepository.java#L18) |
| T03 · Support three needs with one request pipeline | HelpRequest keeps owner, fields, skills, and state in a shared model. The factory picks a subclass. MatchingEngine calls the override through the shared reference so each category keeps its own policy. | [HelpRequest](../../backend/src/model/HelpRequest.java#L9) · [MatchingEngine.eligible](../../backend/src/service/MatchingEngine.java#L68) · [AcademicRequest](../../backend/src/model/AcademicRequest.java#L15) · [CompanionRequest](../../backend/src/model/CompanionRequest.java#L27) |
| T04 · Find qualified helpers without exhausting the same candidates | Java checks candidate availability, credentials, confirmation, self-match prevention, skills and applicable score thresholds. Primary candidates precede fallback. Within a tier, lower counts in the seven-day window take priority. Fisher–Yates shuffles ties. The cap is three distinct eligible students. | [MatchingEngine](../../backend/src/service/MatchingEngine.java#L34) · [MatchingPolicy](../../backend/src/model/MatchingPolicy.java#L7) · [TechnicalRequest](../../backend/src/model/TechnicalRequest.java#L15) · [Required skills](../../backend/src/model/HelpRequest.java#L93) |
| T05 · Interpret free text and synthesize replies | Java uses OpenRouter for capability suggestions, editable request classification, and Collective Wisdom. Java checks provider output and keeps authority over matching, authorization and persistence. | [OpenAiProvider](../../backend/src/service/ai/OpenAiProvider.java#L43) · [OnboardingService](../../backend/src/service/OnboardingService.java#L70) · [RequestClassifier](../../backend/src/service/RequestClassifier.java#L55) · [RequestSummaryService](../../backend/src/service/RequestSummaryService.java#L97) |
| T06 · Complete a request without announcing success early | React sends POST /api/requests with reviewed details. The controller validates, calls RequestService, and returns the saved ID. Custom exceptions return safe errors. Java writes a temporary UTF-8 snapshot, atomically replaces the file, and reloads the committed records at startup. | [React client](../../frontend/src/services/matching.ts#L90) · [RequestController](../../backend/src/controller/RequestController.java#L65) · [RequestService commit](../../backend/src/service/RequestService.java#L73) · [API error mapping](../../backend/src/controller/ApiController.java#L54) · [SnapshotFile](../../backend/src/repository/SnapshotFile.java#L24) · [Startup files](../../backend/src/Main.java#L41) |

The excerpts are regenerated from the application sources by line range. Cropped UI evidence comes from the integrated frontend reports and its original Phase 7 captures. [Extraction script](../scripts/evidence.mjs) · [Annotated source ranges](../src/timeline/evidence.json) · [Complete runtime exception coverage](chapters-07-09.md#d-complete-custom-exception-coverage)

## Before and after

| Archived C01–C10 emphasis | Revised T01–T06 emphasis |
| --- | --- |
| Begin at backend layers and show their relationships | Begin at the Home composer and explain React input and Java authority. |
| Present encapsulation and arrays as separate lessons | Explain which student-profile data needs validation and why repositories use arrays and explicit counts. |
| Give inheritance and polymorphism separate concept scenes | Let the three types of student help motivate both design choices. |
| Explain filtering and shuffling as independent algorithms | Follow one genuine request and show which candidates progress through filtering, priority and tie-breaking. |
| Present AI architecture and the REST flow as topics | Start with visible results and the actual confirmation button, then trace how the implementation serves them. |

## Academic coverage and master timeline

All required technical topics are mapped above. The master still runs **6:50**, with the 15 seconds saved in the technical cut allocated to E02 so each of the eleven actual cases has a longer hold. The master uses a separate E02 narration take with normal speaking speed and additional space between cases. The independent Chapters 07–09 preview retains the original 40-, 30-, and 10-second chapter durations. [Updated master storyboard and FOP requirement matrix](storyboard.md)

D01–D04 remain planned placeholders in the full storyboard. The existing exception and restart recordings provide the runtime evidence already shown in Chapters 07–08. Team narration and actual member names and contributions remain to be supplied.

## Rendered media

[Feature-driven AI preview](../out/umate-technical-feature-driven-ai.mp4) · [Clean video](../out/umate-technical-feature-driven-clean.mp4) · [Instrumental](../out/umate-technical-feature-driven-instrumental.mp4) · [Editable SRT](../out/umate-technical-feature-driven-captions.srt)

[Narration WAV](../out/umate-technical-feature-driven-narration.wav) · [Music WAV](../out/umate-technical-feature-driven-music.wav) · [Sound effects WAV](../out/umate-technical-feature-driven-sfx.wav) · [Feature frame review](../out/feature-review/contact.png)

From `video/`, choose `FeatureDrivenTechnical` or T01–T06 in Remotion Studio. The familiar audio toggles, separated tracks, scene timing overrides, and human WAV replacement work on the revised composition.

```sh
npm run studio
npm run render -- all --features
npm run verify -- --features
node scripts/review-frames.mjs --features
```

Use `npm run audio -- --voice-only --features` to regenerate the temporary local English voiceover. Put team recordings in `public/voiceover/human/T01.wav` through `T06.wav`. Use `npm run render -- human --features --props team.json` after the team supplies the WAVs. [Replacement instructions](../README.md#replace-the-temporary-narrator)

## Verification

The three 1920×1080 exports share the same 4,350 video frames at 30 fps. The silent export has no audio stream. The separate 48 kHz WAV files each span the full 145 seconds. Checks cover all six chapters, 28 speech cues, effect placement, music ducking, and the editable SRT. [Export verification report](../out/umate-technical-feature-driven-verification.json)

Visual review covered 28 frames extracted from the encoded cut. A Studio metadata check confirmed the 6:50 master, and the human-voice test verified a local T01 WAV replacement with a 17-second timing override. The archived 2:40 video, original captions and stems match their source files byte for byte. [Frame review](../out/feature-review/contact.png)
