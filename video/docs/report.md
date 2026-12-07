# UMate V1 production report

This report preserves the original technical-preview delivery. See the [feature-driven revision](feature-driven.md) for the current technical edit and the [Chapters 07–09 report](chapters-07-09.md) for the recorded runtime evidence.

## A. Implementation summary

The isolated `video/` project uses Remotion, React, and TypeScript. C01–C10 use the same dark header and caption band as Chapters 07–09. The captions are centered, and speaker assignments are kept in the production cue data. Ten scenes form the 2:40 `CodeExplanation` composition, with individual compositions available for review. The current master timing is documented in the revised storyboard. All production files are under `video/`.

## B. UMate visual design extraction

The video uses UMate's cream, rust, and mint palette, original mascot and text wordmark, DM Sans, Bricolage Grotesque, light borders, and rounded surfaces. The typography loads locally. [Website style extraction](evidence.md#website-style)

## C. Actual Java source-code evidence

The project extracts 37 line-numbered excerpts directly from the original Java and frontend sources. Intentional omissions are marked in the code panels. The evidence inventory links every scene to its implementation and lists all eleven application-defined exception classes. [Source and exceptions](evidence.md)

## D. Technical scene inventory

Times are relative to the technical preview. Add 0:30 for the master storyboard.

| ID | Time | Explanation |
| --- | --- | --- |
| C01 | 0:00–0:15 | Trace the responsibilities of models, controllers, services, repositories, and file stores. |
| C02 | 0:15–0:25 | Show private state, constructor validation, getters, and validated replacement objects. |
| C03 | 0:25–0:45 | Visualize the HelpRequest hierarchy and shared contract. |
| C04 | 0:45–1:00 | Follow polymorphic dispatch from HelpRequest to a category override. |
| C05 | 1:00–1:25 | Insert into a fixed array, increment counters, scan active entries, guard capacity, and remove a session. |
| C06 | 1:25–1:40 | Trace a representative exception and the UTF-8 snapshot save and load path. |
| C07 | 1:40–1:55 | Filter an illustrative roster using the actual policy and category thresholds. |
| C08 | 1:55–2:15 | Walk through recent selection history, tie groups, deterministic swaps, and distinct picks. |
| C09 | 2:15–2:30 | Show Java's OpenRouter calls and validation for profiles, drafts, and summaries. |
| C10 | 2:30–2:40 | Follow POST /api/requests from React to Java and back to the saved-request GUI. |

## E. Technical narration script

The cue sheet names the placeholder speaker and scene-local start for every English line. The timing manifest also contains each default start frame, duration range, and visual landmarks. [English script](narration.md) · [Editable manifest](../src/timeline/scenes.json)

## F. Temporary AI voiceover status

Ten scene MP3s were generated locally with Apple's Daniel English voice. They are development takes. [AI MP3s](../public/voiceover/ai) · [Cue measurements](../src/timeline/voice-timing.json)

## G. Audio separation architecture

Separate layers route AI narration, human narration, music, effects, and optional application audio. The two narration sources are switchable. Music and sound effects have independent toggles and gain controls. The music file is dry, and the preview ducking envelope is applied at mix time based on the active narration. [Audio settings](../src/audio/defaults.json) · [Asset sources](audio-sources.md)

## H. Human voice replacement

Place individual WAVs into the named slots, update the actual speakers, set per-scene durations where needed, and align the editable caption cues with the recorded words. The timeline recalculates later start frames when a scene changes. [Human replacement instructions](../README.md#replace-the-temporary-narrator)

## I. Technical preview MP4

[AI narrated technical preview](../out/umate-technical-ai.mp4) · [Editable caption sidecar](../out/umate-technical-captions.srt)

## J. Clean video

[Technical video with the audio track removed](../out/umate-technical-clean.mp4)

## K. Instrumental video

[Technical video with music and sound effects](../out/umate-technical-instrumental.mp4)

## L. Independent audio stems

[AI narration](../out/umate-stem-ai.wav) · [Unducked music](../out/umate-stem-music.wav) · [Sound effects](../out/umate-stem-sfx.wav)

## M. Remotion Studio and render commands

From `video/`, run `npm ci`, then `npm run studio`. Run `npm run render -- all` to reproduce the V1 outputs. Each MP4 variant and WAV stem has its own command. [Commands and options](../README.md#open-and-render)

## N. FOP requirement coverage

The code explanation and implementation are present in V1. The storyboard identifies the evidence and open recording work for all seven requirements. [Requirement traceability](storyboard.md#fop-requirement-traceability)

## O. Known limitations and remaining work

The archived match screenshot is the only application frame used in the technical preview. Candidate rosters, array capacities, shuffle draws, and diagrams are labelled illustrations. Final academic work consists of recording the introduction, genuine GUI demonstration, individual exception cases, TXT file generation and restart, and contributions. Each member supplies their own voice.

## P. Next production phase readiness

The full playback order, demo scenarios, planned error cases, and recovery evidence are mapped out. The technical preview is ready for team review before work starts on the remaining footage. [Full storyboard](storyboard.md)

## Verification record

### Scene renders and readability

I inspected 33 frames extracted from the encoded technical MP4, covering all ten scenes and every primary visual beat. A second pass checked array insertion, the counter update, and both Fisher–Yates swaps during movement. Code remained inside the reading area and the subtitle band stayed clear. [Frame review](../out/review/contact.png) · [Motion check](../out/review/motion-check.png)

### Source accuracy and branding

`npm run check` verified the 37 extracted excerpts against their source lines, compared the mascot and archived screenshot byte for byte, checked all cue slots, and passed TypeScript. The visual review confirmed the local font families and website colors in the encoded frames.

### Human voice replacement and timing

`npm run verify-human` queued a temporary 1.2-second WAV in the human slot, retimed C02 from 10 to 12 seconds, and confirmed that the marker was audible only in its intended span. The test removed the temporary source. Remotion registered the 4,800-frame technical edit, the 12,150-frame storyboard, and all ten stand-alone scenes.

### Credential review

The export uses generated snippets from the listed source paths, the original mascot, and the archived match screen. The source check rejects credential-shaped text and the OpenRouter API-key accessor. The provider authorization line and runtime environment values stay outside the video assets.

### Existing application verification

The existing Java test command passed 53 groups. The account, provider, matching, and lifecycle HTTP suites passed in disposable local copies. The provider suite used its local HTTPS fixture. The integrated frontend built successfully into a temporary directory. The application source and data were untouched by video production.

### Narration and independent music and effects

The instrumental MP4 contains music and effects with narration disabled. The narration-only and effects-only stems were exported with the music layer disabled. The narration-only and music-only stems were exported with effects disabled. Sample checks found speech in all ten narration slots and the intended transients in the effects stem. The preview’s music dropped approximately 2.4 dB ahead of the first spoken cue, confirming the runtime ducking envelope.

### Clean and instrumental exports

FFprobe measured all three H.264 MP4s at 1920 × 1080, 30 fps, 4,800 frames, and exactly 160 seconds. The video stream hashes match across the three versions. The clean MP4 has one video stream. The other two also carry 48 kHz AAC.

### Stem and subtitle alignment

Each PCM WAV measures exactly 160 seconds at 48 kHz. The verification script checked each narration lead-in and every SFX cue against the shared timeline. The editable SRT contains 33 cues and ends at 2:40. [Measured export report](../out/verification.json)
