# UMate full-screen chapter questions

The technical cut runs **2:34.73** at 1920 × 1080 and 30 fps. Each chapter opens on a solid UMate colour, with its question aligned to a consistent left margin. The layouts vary their line breaks and size hierarchy. The question page stays on screen through the measured speech and a 12-frame reading hold. A cut reveals the genuine feature as the answer starts. [Prior natural-pace cut](../out/archive/natural-pace/umate-technical-natural-pace-ai.mp4)

## Questions and cue timing

Each time interval is relative to the technical cut. After each question there are 45 frames of product evidence. The first answer begins five frames into that feature view, then the approved code and visualization sequence resumes.

| Scene | Question | Card range | Spoken question (s) |
| --- | --- | --- | ---: |
| T01 | How does UMate process a student's request? | 0:00.00–0:03.53 | 2.84 |
| T02 | How do we manage student data without ArrayList? | 0:25.03–0:28.87 | 3.15 |
| T03 | How do we support different requests using one system? | 0:47.73–0:52.10 | 3.67 |
| T04 | How does UMate find the right people? | 1:10.03–1:12.93 | 2.21 |
| T05 | How do we integrate AI into UMate? | 1:42.73–1:45.87 | 2.45 |
| T06 | How do we keep UMate connected and reliable? | 2:05.27–2:08.77 | 2.80 |

The SRT includes all six question cues for accessibility. On screen, the full question is the only text during each interlude. The dark bands and spoken captions return on the feature view. T02 answers with fixed arrays first. T05 introduces all three OpenRouter uses. T06 opens its answer with the React submission and saved Java response. The other 19 approved answer cues retain their exact source samples. [Editable subtitles](../out/umate-technical-questions-captions.srt) · [Narration and cue manifest](../src/timeline/technical-questions.json) · [Typography configuration](../src/timeline/questions-design.json)

## Preview each question

[T01](../out/question-transitions/T01.mp4) · [T02](../out/question-transitions/T02.mp4) · [T03](../out/question-transitions/T03.mp4) · [T04](../out/question-transitions/T04.mp4) · [T05](../out/question-transitions/T05.mp4) · [T06](../out/question-transitions/T06.mp4) · [Representative frames](../out/question-transitions/overview.png)

In Remotion Studio, choose `TechnicalQuestions` for the complete technical video, or `QuestionT01` through `QuestionT06` to preview interludes individually. The frame-based entrances respect the existing reduced-motion option.

## Master allocation

The full storyboard is **6:59.73** at 12,592 frames. The opening and Chapters 02–03 occupy 56.80 seconds. The live-demo allocation is 113.20 seconds and Chapters 07–09 occupy 95 seconds. The plan has eight frames before the seven-minute limit. [Current master allocation](introduction.md#master-allocation) · [Runtime evidence](chapter-story.md)

| Master range | Allocation |
| --- | --- |
| 0:00.00–0:07.00 | I00 · UMate product reveal |
| 0:07.00–0:32.57 | Q01–Q04 · Campus problem |
| 0:32.57–0:56.80 | I01–I03 · UMate, team and Track 2 |
| 0:56.80–3:31.53 | T01–T06 · Technical questions |
| 3:31.53–5:24.73 | D01–D04 · Live feature demonstration |
| 5:24.73–6:19.73 | E01–E03 · Error handling |
| 6:19.73–6:49.73 | R01–R03 · Results and restart recovery |
| 6:49.73–6:59.73 | F01–F02 · Closing |

## Media and reproduction

[AI preview](../out/umate-technical-questions-ai.mp4) · [Clean video](../out/umate-technical-questions-clean.mp4) · [Instrumental](../out/umate-technical-questions-instrumental.mp4) · [Media verification](../out/umate-technical-questions-verification.json) · [Question frame checks](../out/question-transitions/verification.json)

[Narration stem](../out/umate-technical-questions-narration.wav) · [Music stem](../out/umate-technical-questions-music.wav) · [Sound effects stem](../out/umate-technical-questions-sfx.wav)

From `video/`, regenerate the prompt and bridge voice cues on macOS with `npm run audio -- --questions`. Render the cut with `npm run render -- all --questions`, run `npm run verify -- --questions`, and extract individual previews with `node scripts/question-previews.mjs`. The existing continuous music bed and independent audio controls apply. Both AI and human recordings play at 1.0×. Record team WAVs in `public/voiceover/human/T01.wav` through `T06.wav` and use `npm run render -- human --questions --props team.json` for replacement. [Audio controls](../README.md#replace-the-temporary-narrator)

## Playback and verification

The encoded AI preview played through at 1.0×, with zero seeks, stalls, or rate changes. Eighteen in-playback checkpoints covered the entrance, complete question, and genuine interface for every chapter. The playback client reported seven dropped display frames during the review. The full file contains all 4,642 frames.

The six independently rendered clips passed a frame-by-frame check for consistent solid colour at the top and bottom. Palette contrast ranges from 7.17:1 to 14.73:1. The media check also verifies aligned stems, all question cues in the SRT, and the 19 preserved answer waveforms. A temporary human WAV played at its recorded speed in an extended 27-second T01.
