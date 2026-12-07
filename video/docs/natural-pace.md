# UMate natural-pace technical cut

The technical cut runs **2:32.57** across 4,577 frames at 30 fps. It begins every chapter on a genuine UMate screen. The approved T01 design carries through to the other five chapters with smaller source excerpts and progressive visual events. [Prior 2:25 edition](../out/archive/feature-driven-145s/umate-technical-feature-driven-ai.mp4) · [Approved T01 proof](../out/archive/feature-driven-145s/t01-visual-review/umate-t01-visual-proof-ai.mp4)

## Measured speech and reading time

Speaking rate divides the words in the English script by the measured duration of the synthesized sentences, including the phrasing pauses in those recordings. Speech-free time also includes the deliberate gaps between cues. The final column measures the silent hold between the last speech cue and the cut.

| Scene | Cut start | English words | Speech (s) | Words/min | Scene (s) | Speech-free (s) | Final hold (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T01 | 0:00.00 | 40 | 17.80 | 134.8 | 24.13 | 6.33 | 1.46 |
| T02 | 0:24.13 | 36 | 17.01 | 126.9 | 21.83 | 4.82 | 1.32 |
| T03 | 0:45.97 | 38 | 17.88 | 127.5 | 22.73 | 4.85 | 1.38 |
| T04 | 1:08.70 | 50 | 25.12 | 119.4 | 32.50 | 7.38 | 1.36 |
| T05 | 1:41.20 | 34 | 17.53 | 116.4 | 22.47 | 4.94 | 1.32 |
| T06 | 2:03.67 | 50 | 22.68 | 132.3 | 28.90 | 6.22 | 1.42 |

Daniel reads each cue at a fixed synthesis setting selected for its phrasing. The generator measures the unmodified recording, adds silence between sentences, and derives each scene length at 30 fps. It resamples to 48 kHz and sets gain. AI and human narration both play at 1.0×. The render check compares each exported narration waveform against the corresponding source samples at the measured offset. [Timing manifest](../src/timeline/natural-pace.json) · [Media verification](../out/umate-technical-natural-pace-verification.json)

## English script and key visual cues

Times in this section are local to each chapter. Code uses verified application excerpts. An ellipsis marks gaps between selected source lines. The matching roster and intermediate objects are illustrations tied to the source. The opening screens are archived application captures. [Exact source excerpts](../src/timeline/evidence.json) · [Java OpenRouter transport](../../backend/src/service/ai/OpenAiProvider.java#L58)

### T01 · How UMate works

Removed the catalog of architecture layers and class names. The sequence follows one question from React through Java validation, matching, invitations, and saving.

| Visual cue | Narration in–out | English narration | Photograph, code, or result |
| ---: | ---: | --- | --- |
| 0.00 | 0.27–3.26 | Ask a question on the UMate home screen. | UMate Home and real question entry |
| 4.13 | 4.40–8.81 | React sends the reviewed question. Java validates the form. | Controller hands the checked submission to Java; validation follows in the same lane |
| 9.77 | 10.03–13.06 | We turn the checked form into a HelpRequest. | A HelpRequest appears after the factory call |
| 13.87 | 14.13–18.36 | MatchingEngine picks helpers. We prepare their invitations. | MatchResult appears, then the prepared invitations |
| 19.27 | 19.53–22.67 | Java saves the request and its matches together. | CommittedRequest and store.save reveal before the green saved state |

### T02 · Managing student information

Combined encapsulation and validation in the profile edit. The array scene focuses on one insertion and one counter increment before showing lookup and capacity.

| Visual cue | Narration in–out | English narration | Photograph, code, or result |
| ---: | ---: | --- | --- |
| 0.00 | 0.27–3.81 | Profile edits give matching a reliable student record. | Real student profile |
| 4.47 | 4.73–9.38 | Student fields are private. Java checks the capability profile. | Private fields and a newly validated Student; capability score check follows |
| 10.20 | 10.47–15.05 | Fixed arrays replace ArrayList. Each insert advances the count. | Fixed arrays, insertion at cue +2.40 s, counter increment at +3.40 s |
| 16.00 | 16.27–20.51 | The count bounds lookups. A full array rejects new records. | Occupied-prefix lookup at +1.35 s, full-array rejection at +3.75 s |

### T03 · Supporting different student needs

Removed the longer list of application examples. Shared fields appear before three subclasses and one concrete override.

| Visual cue | Narration in–out | English narration | Photograph, code, or result |
| ---: | ---: | --- | --- |
| 0.00 | 0.27–5.63 | Technical, Academic, and Campus Companion requests need different rules. | Real request composer and three categories |
| 6.30 | 6.57–10.39 | We put shared fields in the abstract HelpRequest class. | The abstract HelpRequest and shared fields |
| 11.17 | 11.43–15.38 | Three subclasses inherit those fields and supply their own rule. | Subclass branches at +1.50, +2.45, and +3.40 s |
| 16.33 | 16.60–21.35 | MatchingEngine calls one method. Java picks the override at runtime. | The actual virtual call precedes the Academic override at +1.45 s |

### T04 · Finding the right people

Moved score constants and the swap instruction into the picture. The spoken script gives one sentence to each decision.

| Visual cue | Narration in–out | English narration | Photograph, code, or result |
| ---: | ---: | --- | --- |
| 0.00 | 0.27–3.53 | This debugging request needs someone who knows Java. | Real debugging request and required Java skill |
| 4.20 | 4.47–10.69 | We check availability, credentials, confirmation, and exclude self-matches. | Roster starts at +1.10 s; self-match and unavailable candidates fade at +1.45 s |
| 11.50 | 11.77–15.63 | Skills and scores determine primary or fallback eligibility. | Essential skill and numeric tiers; eligibility appears at +2.55 s |
| 16.43 | 16.70–21.47 | Within a tier, fewer selections over seven days means higher priority. | Seven-day counts and the low-load primary tie at +1.45 s |
| 22.40 | 22.67–25.76 | Fisher–Yates shuffles just the tied candidates. | Fisher–Yates swap begins at +1.80 s and settles at +2.53 s |
| 26.97 | 27.23–31.14 | We pick up to three distinct helpers, primary first. | Selection reveals at +1.70, +2.00, and +2.30 s |

### T05 · Making UMate intelligent

Replaced the tooling description with what the three AI operations produce, what people review, and what Java validates or decides.

| Visual cue | Narration in–out | English narration | Photograph, code, or result |
| ---: | ---: | --- | --- |
| 0.00 | 0.27–3.89 | Collective Wisdom turns several replies into one summary. | Genuine live Collective Wisdom result |
| 4.57 | 4.83–9.73 | OpenRouter also suggests profile skills and classifies requests. | Three provider call sites build toward profile suggestions, classification, and summary at +1.20, +2.75, and +4.10 s |
| 10.63 | 10.90–16.29 | Students review suggestions. Java validates returned fields and references. | Field parsing at +1.45 s; summary reference evidence follows |
| 17.27 | 17.53–21.15 | Java still decides who matches and what gets saved. | Matching authority at +1.45 s and Java save at +3.05 s |

### T06 · Keeping UMate connected and reliable

Removed narrated call-by-call duplication. The API, custom exception, atomically replaced TXT snapshot, and startup load each retain a distinct demonstration.

| Visual cue | Narration in–out | English narration | Photograph, code, or result |
| ---: | ---: | --- | --- |
| 0.00 | 0.27–3.77 | Confirming a request sends the reviewed form to Java. | Real Confirm and find matches screen |
| 4.43 | 4.70–8.75 | Our controller calls the service and returns the saved ID. | POST at +1.45 s, Java service at +2.80 s, saved ID at +3.95 s |
| 9.67 | 9.93–15.42 | Custom exceptions turn invalid operations into specific HTTP errors. | Custom exception produces HTTP 400 at +1.40 s |
| 16.33 | 16.60–21.22 | We atomically replace a text snapshot before publishing the saved state. | Temporary UTF-8 write, then atomic replacement at +2.05 s |
| 22.20 | 22.47–27.48 | On restart, Java reads the same file and restores committed requests. | Load the same snapshot into the request repository at +1.45 s |

## Proposed full submission allocation

The Studio master runs **6:57.57**. The introduction and complete live-demo and runtime-evidence allocations fit within seven minutes. E02 keeps all eleven demonstrations and its 49-second hold, and R02 retains the JVM restart and recovery. The existing planned introduction and D01–D04 remain production placeholders. [Original demonstration evidence and requirements matrix](storyboard.md) · [Runtime proof](chapters-07-09.md)

| Master range | Allocation |
| --- | --- |
| 0:00.00–0:30.00 | I01 · Introduction and team |
| 0:30.00–3:02.57 | T01–T06 · Natural-pace technical cut |
| 3:02.57–3:40.57 | D01 · Registration and profile |
| 3:40.57–4:23.57 | D02 · Request, matching, and invitations |
| 4:23.57–4:59.57 | D03 · Responses and Collective Wisdom |
| 4:59.57–5:22.57 | D04 · Companion and Connections |
| 5:22.57–6:17.57 | E01–E03 · Eleven exception cases |
| 6:17.57–6:47.57 | R01–R03 · Persistence, restart, and results |
| 6:47.57–6:57.57 | F01–F02 · Closing |

## Files and reproduction

[AI preview](../out/umate-technical-natural-pace-ai.mp4) · [Clean video](../out/umate-technical-natural-pace-clean.mp4) · [Instrumental](../out/umate-technical-natural-pace-instrumental.mp4) · [Editable SRT](../out/umate-technical-natural-pace-captions.srt)

[Narration WAV](../out/umate-technical-natural-pace-narration.wav) · [Music WAV](../out/umate-technical-natural-pace-music.wav) · [Effects WAV](../out/umate-technical-natural-pace-sfx.wav)

Open `NaturalPaceTechnical` in Remotion Studio. Generate voice on macOS with `npm run audio -- --natural`, export with `npm run render -- all --natural`, and verify with `npm run verify -- --natural`. Place replacement recordings in `public/voiceover/human/T01.wav` through `T06.wav`; render using `npm run render -- human --natural --props team.json`. Extend the scene slot with timing props if a recorded take needs more room. [Audio controls and replacement workflow](../README.md#replace-the-temporary-narrator)

## Playback review

The encoded AI preview played continuously to 152.57 seconds at 1.0×, with zero seeks, stalls or rate changes. The playback client reported three dropped display frames of 4,577. Live checkpoints covered all six chapters, including the array and counter, dispatch to the Academic rule, the fairness and swap steps, and the atomic file replacement. The media check also compares picture streams and original waveform timing at the sample level.

The human-narration test placed a temporary original-speed WAV in a retimed 26-second T01 and removed the test file. Remotion metadata confirmed 4,577 technical frames and 12,527 master frames.
