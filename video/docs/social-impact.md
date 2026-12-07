# Chapter 04 · Social Impact & Sustainable Development Goals

**UMateSocialImpact** runs **32.300 seconds** at 1920 × 1080 and 30 fps. The revised English Daniel recording contains **28.191 seconds** of measured speech and plays at its recorded speed. The full grid has a 2.10-second hold. The Quality Education line begins over the camera move so the image and speech introduce the focus together. [Previous chapter preview](../out/archive/social-impact-v1/umate-social-impact-preview-ai.mp4)

## Narration and picture cues

| Scene | Chapter time | Picture and narration |
| --- | --- | --- |
| S01 | 0:00.000–0:04.167 | “Not every student has the same connections on campus.” |
| S02 | 0:04.167–0:10.300 | “UMate helps students discover relevant peers beyond their existing social circles.” |
| S04 | 0:10.300–0:12.400 | All 17 goals are visible in rows of 6, 6, and 5 tiles. |
| S06 | 0:12.400–0:19.867 | “By making peer learning more accessible, we aim to support SDG 4, Quality Education.” |
| S07 | 0:19.867–0:28.267 | “And by reducing barriers to student support, we aim to contribute to SDG 10, Reduced Inequalities.” |
| S08 | 0:28.267–0:32.300 | “Better connections. More opportunities.” |

The first line accompanies the two different student networks. The second line accompanies the new paths to relevant peers. In S06 one camera moves toward the shared center of Goals 4 and 10, and the Quality Education note appears as the camera settles. The border and supporting copy shift to Reduced Inequalities in S07. Both goals stay framed together and all 17 tiles retain their world positions throughout the move and the hold. The revised closing uses the approved typographic reveal with one line timed to each closing phrase. [Approved script](../src/timeline/social-impact-script.json) · [Narration and animation timings](../src/timeline/social-impact.json) · [Editable SRT](../out/umate-social-impact-captions.srt)

## United Nations artwork

The attached reference determines the row order and centering. The 17 English square tiles are the original JPEGs from the UN Department of Economic and Social Affairs’ goals website. The files use the direct asset path pattern `https://sdgs.un.org/sites/default/files/goals/E_SDG_Icons-NN.jpg`, where NN is 01 through 17. The render preserves the full square, colours, wording and artwork for every goal. The official Goal 10 tile uses the current arrow-and-equals symbol. The SDG frames display the UN source address and the publication disclaimer specified in its communications guidance. [UN artwork index](https://sdgs.un.org/goals) · [Official Goal 4 tile](https://sdgs.un.org/sites/default/files/goals/E_SDG_Icons-04.jpg) · [Official Goal 10 tile](https://sdgs.un.org/sites/default/files/goals/E_SDG_Icons-10.jpg) · [UN communications and usage guidance](https://www.un.org/sustainabledevelopment/news/communications-material/) · [UN icon design guidance](https://www.un.org/sustainabledevelopment/wp-content/uploads/2023/09/E_SDG_Guidelines_Sep20238.pdf#page=40)

## Voice replacement and exports

From `video/`, run `npm run audio -- --social-impact` on macOS to regenerate the local narrator, `npm run render -- all --social-impact` for the three videos and the three stems, and `node scripts/review-frames.mjs --social-impact` for the review stills.

For human narration, place `S01.wav`, `S02.wav`, `S06.wav`, `S07.wav`, and `S08.wav` in `video/public/voiceover/human/` and use `npm run render -- human --social-impact --props voice.json`. S06 begins as the zoom begins, and S08 contains both closing phrases. Use scene-local `subtitleOverrides` for the recorded lines. If using audio from presenter recordings in Studio, place the extracted WAVs in the corresponding slots under `video/public/recordings/`, set `audio.recordingAudioEnabled` to `true` and `audio.narrationSource` to `none`. The music and effects remain on independent layers.

[AI preview](../out/umate-social-impact-preview-ai.mp4) · [Clean video](../out/umate-social-impact-clean.mp4) · [Instrumental](../out/umate-social-impact-instrumental.mp4)

[Narration WAV](../out/umate-social-impact-narration.wav) · [Music WAV](../out/umate-social-impact-music.wav) · [Effects WAV](../out/umate-social-impact-sfx.wav) · [Review stills](../out/social-impact-stills/contact.png)

## Playback verification

The 1× playback review completed all 969 frames and verified the network reveal, complete grid, shared zoom, emphasis shift and closing. The master transition was played through the cut to UMate Home. The three MP4s share the same picture stream, the three 48 kHz WAVs span the whole chapter, and the six editable caption cues match the narration timings.

## Master timeline impact

**UMateStoryboard** is the **6:59.73** submission-length plan. **UMateStoryboardImpactReview** adds the revised chapter after Chapter 03. The planned live demonstration begins at **1:29.10** with the recorded UMate Home still. The shared master music continues to that handoff. The revised review timeline runs **7:32.03**, which is **6.20 seconds** longer than its previous version and **32.03 seconds** over the submission limit.

| Review master time | Section |
| --- | --- |
| 0:00.00–0:56.80 | Chapters 01–03 |
| 0:56.80–1:29.10 | Chapter 04 · Social impact |
| 1:29.10–3:22.30 | D01–D04 · Planned live product demonstration |
| 3:22.30–5:57.03 | T01–T06 · Technical questions |
| 5:57.03–7:32.03 | Chapters 07–09 · Evidence and closing |

The earlier optional-trim estimate of about 26.3 seconds leaves a further **5.73 seconds** to recover with the revised chapter.
