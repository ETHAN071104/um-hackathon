# UMate Chapters 07–09 production report

This report documents the archived 1:20 edit. [Current 1:35 engineering story and exception matrix](chapter-story.md)

## A. Visual reference analysis

The first reference uses a large left headline, a tilted inset word, a hard offset shadow, and a contrasting right field. E01 applies that rhythm to “Wrong input. Right response.” while keeping the technical preview’s cream background and UMate wordmark at the transition.

The second reference makes the comparison the focal point. R02 borrows the offset panel labels, heavy frames, and arrow, with full-width evidence beats before the paired comparison. The before panel uses UMate terracotta and the after panel uses its success mint.

The third reference pairs a stepped headline with independently tilted strips. F01 puts the roadmap in those strips and uses a simple branching line to suggest future campus connections. The three reference images informed structure, scale, and motion. All pictured application content and brand assets come from UMate.

## B. Extracted UMate brand tokens

| Use | Frontend source |
| --- | --- |
| Page and paper | `--bg #FFFDF9`, `--surface #FFFFFF`, and the segmented-control surface `#F6EEE8`. |
| Main and supporting ink | `--ink #2B2622`, `--ink-2 #4A403A`, and `--muted #6B625B`. Thick borders and offset shadows use the main ink. |
| Terracotta | `--brand #C2502F`, `--brand-dark #943A1E`, `--brand-soft #FBE3D6`, and `--brand-tint #FBEDE5`. |
| Success and exception states | `--mint #DDF3EA`, `--mint-ink #146B52`, `--mint-deep #0F4F3C`, and the GUI error style `#B3261E`. |
| Typography | Bricolage Grotesque for headlines and DM Sans for explanatory text. The website serves headline weights to 700. The locally bundled Bricolage family provides its 800 weight for editorial headings. Source remains in the established monospace. |
| Brand | Actual UMate text wordmark treatment and the site’s original mascot JPEG. |

The large chapter numerals use translucent brand-dark or mint-deep. The other layout changes are geometry, outline, rotation, and solid shadow. [Frontend tokens](../../frontend/src/umate/umate.css) · [Frontend typography](../../frontend/umate.html) · [Mascot](../../frontend/src/umate/mascot.jpg)

## C. Final Chapter 07 storyboard

| Chapter time | Scene | Screen |
| --- | --- | --- |
| 0:00–0:03 | E01 | Oversized opener with three staggered procedural strips. |
| 0:03–0:37 | E02 | Eleven demonstrations at roughly three seconds each. Four show real GUI error responses. Seven show controlled test inputs, runtime trace output, the actual Java handling, and observed test evidence. |
| 0:37–0:40 | E03 | “Handled. Not crashed.” with the recorded resolved-request state. |

## D. Complete custom exception coverage

The exception inventory covers nine public domain classes and both nested classes. The evidence run passed the existing account, matching, lifecycle, and HTTPS provider suites. Its JFR capture recorded all eleven exception types. The four GUI cases independently asserted the live HTTP status and visible frontend message. [JFR and suite results](../public/recordings/chapters/exceptions.json) · [Source excerpts](../src/timeline/evidence.json)

| Case | Custom class | Demonstrated input and handling |
| --- | --- | --- |
| 01 | `InvalidInputException` | GUI registration submits mismatched passwords. `AccountService.register` throws, and `ApiController` returns 400 with “Passwords must match.” |
| 02 | `AuthenticationException` | GUI login submits a wrong password. `AccountService.authenticate` throws, and `ApiController` returns 401. |
| 03 | `DuplicateRecordException` | GUI registration repeats a synthetic matric number. The duplicate check throws, and the catch returns 409. |
| 04 | `RecordNotFoundException` | A synthetic helper opens another student's request. The owned lookup throws, and the GUI shows “Request not found.” for the 404. |
| 05 | `RepositoryFullException` | Account HTTP fixture fills a small-capacity repository. The existing API test asserts 503. |
| 06 | `DataPersistenceException` | Account HTTP fixture blocks a snapshot write in disposable storage. The API returns a safe 500, and the test verifies the prior account survives. |
| 07 | `LifecycleException` | Lifecycle HTTP fixture tries to accept an expired invitation. `Invitation.decide` throws, and the test asserts 410. |
| 08 | `ProfileProposalException` | HTTPS-backed fixture confirms a proposal owned by another student. The API test asserts 404. |
| 09 | `AiException` | HTTPS fixture returns malformed output. The API test asserts 502 and verifies the previously confirmed profile. |
| 10 | `AccountController.RequestBodyException` | Account HTTP fixture sends a request above the allowed body length. The API catches it and returns 413. |
| 11 | `OpenAiProvider.ResponseTooLargeException` | HTTPS fixture returns 65,537 bytes. The bounded reader completes its future exceptionally. The provider catches the wrapper and converts its cause to `AiException.INVALID_RESPONSE`. The transport test asserts that conversion. |

The standalone rendition keeps the 34-second E02. The revised master gives E02 49 seconds for the same evidence, using the time saved by the feature-driven technical cut.

## E. Final Chapter 08 storyboard

| Chapter time | Scene | Screen |
| --- | --- | --- |
| 0:00–0:08 | R01 | Capture registration, request confirmation, and a helper reply. Reveal the observed TXT files and a terminal recording of safe file inspection. |
| 0:08–0:25 | R02 | Show the resolved request, capture the stop and restart command output, sign in again, and compare the original replies and saved summary. |
| 0:25–0:30 | R03 | Present 53/53 Java groups, 4/4 HTTP suites, and 3/3 live AI operations as Phase 7 results. |

The historic numbers come from Sections E–G of the delivery report. R02 contains a fresh live OpenRouter summary from the isolated recording run. R03 preserves the historical Phase 7 counts. [Phase 7 delivery report](../../docs/phase-7-delivery.md)

## F. Actual file creation and restart evidence

The recording started in an empty directory. The Java seeder created `students.txt` with 12 synthetic records. GUI registration wrote the thirteenth. `requests.txt` first appeared after the first real request confirmation. The reply and resolution workflow updated that request snapshot. Output inspection showed the two actual version headers and sizes. [File and runtime observations](../public/recordings/chapters/persistence.json) · [Terminal file recording](../public/recordings/chapters/terminal-files.mp4)

The original recording JVM received SIGINT and exited with status 130. A different JVM started on the same data and reported loading 13 student records. The existing session required a new sign-in. The script verified the same request URL and matching resolved state, original replies, and live OpenRouter summary in the rendered GUI. [Before recording](../public/recordings/chapters/before.mp4) · [Stop/restart recording](../public/recordings/chapters/terminal-restart.mp4) · [After recording](../public/recordings/chapters/after.mp4)

The terminal capture is a screen recording of a dedicated transcript view showing actual command output and observed process information. The file inspection includes names, header lines, and byte counts. Credential columns, session tokens, and real account details are outside the capture.

## G. Final Chapter 09 storyboard

| Chapter time | Scene | Screen |
| --- | --- | --- |
| 0:00–0:07 | F01 | “One campus. Endless connections.” The knowledge library, smarter matching, and more faculties appear as three proposed directions. |
| 0:07–0:10 | F02 | The original mascot and wordmark accompany “Find the right people.” The score fades on the closing hold. |

The knowledge library would preserve useful summaries, smarter matching would improve skill-to-request relationships, and faculty expansion would widen access across campus.

## H. Representative rendered frames

[Contact sheet from the encoded video](../out/chapters-review/contact.png)

[Error opener](../out/chapters-review/E01-1.png) · [GUI validation and catch](../out/chapters-review/E02-1.png) · [Error close](../out/chapters-review/E03-1.png) · [Generated files](../out/chapters-review/R01-3.png) · [Restart](../out/chapters-review/R02-2.png) · [Restoration](../out/chapters-review/R02-4.png) · [Test results](../out/chapters-review/R03-1.png) · [Roadmap](../out/chapters-review/F01-1.png) · [Closing](../out/chapters-review/F02-1.png)

## I. Temporary AI narration scripts

The eight scene scripts and role placeholders are in the chapter manifest. E02 has one short cue per exception, using ordinals at the start and simpler transitions through the remaining cases. Apple's local English Daniel voice supplies the independent preview takes. [Scene scripts and timings](../src/timeline/chapters.json) · [Frame-based cue sheet](../out/chapters-07-09-cues.json) · [Editable SRT](../out/chapters-07-09-captions.srt)

## J. Independent audio asset locations

[Eight MP3 scene takes](../public/voiceover/ai) · [Human WAV slots](../public/voiceover/human/README.md) · [Narration stem](../out/chapters-07-09-narration.wav) · [Music stem](../out/chapters-07-09-music.wav) · [Effects stem](../out/chapters-07-09-sfx.wav)

Studio and exports share the same narration source, gain, music, ducking, effects, and optional recording-audio controls. Align a human WAV and the chapter-local subtitle overrides using `timing`, `speakerNames`, and `subtitleOverrides` in render props. The preview editor uses the same music source as C01–C10.

## K. Rendered MP4 locations

[AI preview](../out/chapters-07-09-preview-ai.mp4) · [Clean](../out/chapters-07-09-clean.mp4) · [Instrumental](../out/chapters-07-09-instrumental.mp4)

## L. Exact Remotion preview and render commands

Run from `video/`.

```sh
npm ci
npm run studio
npm run render -- all --chapters
npm run render -- stills --chapters
node scripts/review-frames.mjs --chapters
node scripts/chapter-cues.mjs
npm run verify -- --chapters
```

Studio registers `Chapter07ErrorHandling` (1,200 frames), `Chapter08ResultsPersistence` (900), `Chapter09FutureClosing` (300), and `Chapters07To09` (2,400). Use the same IDs with `npx remotion render src/index.tsx <composition> <output.mp4>`. On macOS the wrapper uses the installed Chrome when available. The shared wrapper also accepts `preview`, `clean`, `instrumental`, `stem-ai`, `stem-music`, and `stem-sfx` individually with `--chapters`.

To reproduce the runtime evidence, run `python3 scripts/capture-chapters.py /absolute/new-output --live` with Playwright and Chrome available. Omit `--live` to use the HTTPS fixture. The source clips contain application visuals and recorded terminal transcript output only. Regenerate frame counts with `node scripts/chapter-clips.mjs` after adopting a replacement take.

Team recordings use `npm run render -- human --chapters --props team.json` once all selected WAVs arrive. To regenerate only the temporary MP3s locally on macOS, run `npm run audio -- --voice-only --chapters`.

## M. Academic requirement coverage

The updated 6:50 storyboard puts Chapters 07–09 at 5:15, 6:10, and 6:40. The standalone chapter durations are 40, 30, and 10 seconds. Error handling and file recovery have actual runtime evidence. The full early feature demonstration, group introduction, and team contribution recordings retain their planned status. [Updated seven-requirement matrix](storyboard.md#fop-requirement-traceability)

## N. Missing evidence or remaining limitations

The named localhost service returned `configured: true`. The final capture used a separate synthetic instance with the existing OpenRouter configuration so the named service could remain running and the restart could start from empty files. R03’s live AI figures refer to the earlier Phase 7 run. Seven exception cases use controlled evidence because those states are unsuitable for the ordinary GUI path. The standalone cut holds each case for about three seconds. The revised master holds each case for about four and a half seconds.

A temporary WAV verified human replacement by expanding F02 from three to four seconds. The chapter preview uses temporary narration. Actual member recordings, names and contributions are needed for the academic cut. The completed technical scenes and the application business source remain as supplied.

## Verification

### Layout and evidence

The 1080p review inspected 23 frames extracted from the final encode, covering all eight scenes and every E02 case. The dark header and subtitle band frame the light evidence area. Presenter roles stay in the cue data. The E02 divider is neutral and sits to the left of the exception index. Form footage is cropped to keep the actual error message visible. Restart uses both full-size evidence beats and a paired comparison. The roadmap is labelled proposed.

### Runtime and application integrity

The capture harness asserts GUI status codes, the initial empty directory, actual TXT creation, process exit and restart, a fresh sign-in, and an identical resolved request with its saved live summary. Source extraction and TypeScript checks passed. The C01–C10 scene sources, manifest, and original encoded preview matched their pre-work hashes. The recording and HTTP harnesses compiled disposable copies of the Java source.

### Audio and timing

Remotion registered each requested duration and a 12,300-frame master. The F02 check played a temporary WAV at the recorded speed in a four-second retime and removed the temporary source. The media verification checks frame counts, matching picture streams, exact WAV sample counts, cue alignment, and music ducking. [Media verification](../out/chapters-07-09-verification.json)
