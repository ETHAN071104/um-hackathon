# Chapter 02 · Imagine you need help

The chapter runs **25.567 seconds** at 1920 × 1080 and 30 fps. The combined opening and question preview runs **32.567 seconds**. Select **UMateQuestionProblem** or **UMateOpeningAndQuestion** in Remotion Studio.

## Narration and scene timing

| Scene | Chapter time | Approved English narration |
| --- | --- | --- |
| Q01 · Imagine you need help | 0:00.000–0:06.667 | Imagine you need help with a coding assignment, but you don't know who to ask. |
| Q02 · Where do you ask? | 0:06.667–0:12.300 | A senior you know? A group chat? An online forum? |
| Q03 · Too many platforms | 0:12.300–0:17.967 | You keep switching between platforms, hoping someone has the answer. |
| Q04 · The big question | 0:17.967–0:25.567 | But what if the right person is already on campus, and you just don't know who they are? |

The six original-speed Daniel takes contain 20.113 seconds of measured speech. Q02 places each illustrative channel at the start of its recorded line. The Q04 typography finishes its entrance before the narration ends, and the card stays on screen for about 1.31 seconds after the last words. The original desktop reveal and the archived mobile Home screen provide the starting device views. Subsequent windows use labelled fictional examples and repeat the same coding question. [Timing manifest](../src/timeline/question-problem.json) · [Editable narration script](../src/timeline/question-problem-script.json) · [Editable subtitles](../out/umate-question-captions.srt)

## Replace the voice and presenter

The media exports use the temporary English voice and leave the presenter off. **UMateQuestionPresenterLayout** in Studio shows the reserved box. Q04 uses a full-screen text card and the picture layer ends at its first frame. [Presenter layout still](../out/umate-question-presenter-layout.png)

1. Place your recording at `video/public/presenter/question.mp4`. Set `presenter.visible` to `true` in a Remotion props file. Use `start` and `end` for seconds relative to the start of Chapter 02. Use `sourceStart` for seconds to skip at the beginning of the recording.
2. Set `left`, `top`, `width`, and `height` in 1080p pixels to move or resize the frame inside the lower-right safe area. Use `fit` with `cover` or `contain`, and set `crop` as a CSS object position such as `50% 40%`. Toggle the frame with `border`.
3. For a separate voice track, leave `presenter.audioEnabled` off and supply scene WAVs at `video/public/voiceover/human/Q01.wav` through `Q04.wav`. Export with `npm run render -- human --question-problem --props presenter.json` from `video/`.
4. For the audio from a presenter video, enable `presenter.audioEnabled`, record all four spoken scenes in a single take, and use the same human render command. The presenter audio takes over the chapter's narration. It can continue under Q04 after the picture disappears. Use the full chapter timing or trim the video with `sourceStart` to align the delivery. Update `subtitleOverrides` to match your delivery when needed.

```json
{
  "presenter": {
    "visible": true,
    "audioEnabled": false,
    "path": "presenter/question.mp4",
    "start": 0.3,
    "end": null,
    "sourceStart": 0,
    "left": 1338,
    "top": 742,
    "width": 436,
    "height": 246,
    "fit": "cover",
    "crop": "50% 40%",
    "border": true
  }
}
```

## Chapter 02 master allocation at delivery

Chapter 03 now occupies the introduction slot. [Current master allocation](introduction.md#master-allocation)

| Master time | Allocation |
| --- | --- |
| 0:00.00–0:07.00 | Opening product reveal |
| 0:07.00–0:32.57 | Chapter 02 |
| 0:32.57–0:43.00 | Introduction placeholder |
| 0:43.00–3:17.73 | T01–T06 technical questions |
| 3:17.73–5:24.73 | D01–D04 planned live demonstrations |
| 5:24.73–6:59.73 | Chapters 07–09 |

The 13-second transfer from the planned live-demo allocation comes from D01 (4 seconds), D02 (4 seconds), D03 (3 seconds), and D04 (2 seconds). The rehearsal should spend those savings on pauses and navigation between required actions. All four demonstration topics stay in the plan and the total is **12,592 frames**, within seven minutes.

## Exports

From `video/`, use `npm run audio -- --question-problem` to regenerate the English voice on macOS, `npm run render -- all --question-problem` to export the chapter, and `npm run render -- preview --question-problem --with-opening` to render the joining preview with one continuous music mix. Run `node scripts/review-frames.mjs --question-problem` to extract stills from the clean encode.

[Opening and Chapter 02](../out/umate-question-continuity-preview-ai.mp4) · [AI preview](../out/umate-question-preview-ai.mp4) · [Clean video](../out/umate-question-clean.mp4) · [Instrumental](../out/umate-question-instrumental.mp4)

[Narration WAV](../out/umate-question-narration.wav) · [Music WAV](../out/umate-question-music.wav) · [Sound effects WAV](../out/umate-question-sfx.wav) · [Sample frames](../out/question-problem-stills/contact.png)

## Playback verification

The opening and Chapter 02 played through at 1× and reached all twelve checkpoints. The browser reported one dropped display frame, zero stalls and zero seeks. The exports contain 767 frames for the chapter and 977 frames for the continuity preview. The media checks verified the shared image and music phase at the 7-second handoff, all six narration and SRT ranges, and the solid edges of the final question card. A local color-and-tone test verified the presenter layout and exclusive recording audio path.
