# Chapter 03 · Introducing UMate

**UMateIntroduction** runs **24.233 seconds** at 1920 × 1080 and 30 fps. The final question in Chapter 02 cuts to “That’s why we built UMate.” The chapter introduces the team and the project’s purpose in the **Fundamentals of Programming Hackathon**, **Track 2 — Campus Life & Student Services**. The purpose spans technical assistance, academic support, hackathon teams, ride sharing, student collaboration, and campus knowledge sharing.

## Scene timing and narration

| Scene | Chapter time | Chapter frames | Recorded English line |
| --- | --- | --- | --- |
| I01 · That’s why we built UMate | 0:00.000–0:08.333 | 0–249 | That's why we built UMate, an AI-assisted platform that connects students with the right people on campus. |
| I02 · Meet the team | 0:08.333–0:13.100 | 250–392 | We are the students behind UMate. |
| I03 · Track 02 | 0:13.100–0:24.233 | 393–726 | For Track Two, Campus Life and Student Services, our goal is to make campus life more connected, supportive, and accessible. |

The Daniel takes contain 7.300, 2.264, and 9.716 seconds of speech at their recorded speed. The track card holds for 1.217 seconds after the take. The approved team line in the script is “We are Team [Team Name], the students behind UMate.” The temporary take omits the team-name clause until the name is supplied. Populate `team.name` and `team.groupNumber` in the script file to use them throughout the edit. A props file can override the visible team fields. [Script and official track data](../src/timeline/introduction-script.json) · [Scene timing](../src/timeline/introduction.json) · [Editable SRT](../out/umate-introduction-captions.srt)

## Add team media in an editor

The right side of I02 reserves **x 1004, y 0, width 916, height 1080 px**, measured from the upper-left corner. That region is 47.7% of the frame. It lasts **143 frames**, from chapter frame **250** through **392** inclusive. In the master it starts at frame **1227** and ends at frame **1369** inclusive.

- Import the clean or AI preview. Place the photograph or video on a track above it during those frames. Crop the media to the reserved rectangle.
- For a layer-based edit, use the I02 **ProRes 4444 MOV** on top of your footage and background. Its local frame 0 aligns with chapter frame 250. The right side has zero alpha. Place it above the photo layer to retain the animated left-side typography and its offset shadow.
- Use the layout-review video to check framing. The guide exists in that export and in **UMateTeamLayout** in Studio. **UMateTeamTypographyOverlay** is the corresponding foreground-only composition.

## Configure team media in Remotion

Assets can be placed under `video/public/team/`. The right-side layer accepts group photographs, individual portraits and presenter footage. Each `teamMedia` entry can set `visible`, `left`, `top`, `width`, `height`, `fit`, and `crop` (CSS object position). Rectangles are kept inside the media-safe region. `startFrame` and `endFrame` are I02-local, with an exclusive end. A presenter clip can skip frames using `sourceStartFrame`. Paths refer to `video/public/`.

```json
{
  "teamMedia": [
    {
      "kind": "group",
      "path": "team/group.jpg",
      "visible": true,
      "left": 1004,
      "top": 0,
      "width": 916,
      "height": 1080,
      "fit": "cover",
      "crop": "50% 40%",
      "startFrame": 0,
      "endFrame": 143
    }
  ]
}
```

Change `kind` to `portrait` for separate photographs or to `presenter` for an MP4. The presenter image plays muted. Set `audioEnabled: true` on its entry to use the recording as the I02 voice source. The chapter’s music and effects remain on separate tracks. Missing media stays hidden.

For separate narration, record `I01.wav`, `I02.wav`, and `I03.wav` under `video/public/voiceover/human/`. Use `npm run render -- human --introduction --props team.json` from `video/`. To use presenter audio for I02, supply the two other WAVs with the presenter entry. The `timing` props accept scene durations in seconds, and `subtitleOverrides` accepts new cues. The renderer checks that speech fits its slot. Recheck the master budget whenever a scene grows.

## Master allocation

The existing 10.433-second introduction slot fell **13.800 seconds short** of the measured cut. Keeping the old live-demo allocation would put the master at **7:13.53**. The updated plan transfers 13.800 seconds from the unrecorded demo allocations by budgeting shorter waits, transitions, and repeated navigation. It retains all four demo topics and the 95-second evidence and closing sequence.

| Master time | Allocation |
| --- | --- |
| 0:00.00–0:07.00 | Opening product reveal |
| 0:07.00–0:32.57 | Chapter 02 |
| 0:32.57–0:56.80 | Chapter 03 |
| 0:56.80–3:31.53 | T01–T06 technical questions |
| 3:31.53–5:24.73 | D01–D04 planned live demonstrations |
| 5:24.73–6:59.73 | Chapters 07–09 |

| Planned demo | Previous | Updated |
| --- | ---: | ---: |
| D01 · Registration and profile | 34.0 s | 30.0 s |
| D02 · Request matching and invitations | 39.0 s | 35.0 s |
| D03 · Replies, summary and resolution | 33.0 s | 29.2 s |
| D04 · Team formation, ride sharing and Connections | 21.0 s | 19.0 s |

The master totals **12,592 frames**, or **6:59.73**. Team name, group number, member identities, photographs and recordings are pending. The next chapter’s social-impact material is outside this edit.

## Exports

From `video/`, run `npm run audio -- --introduction` to generate the local English narration. Use `npm run render -- all --introduction` to export the chapter and audio stems. Use the same command with `layout` or `overlay` in place of `all` for the media guide and alpha foreground. Run `node scripts/review-frames.mjs --introduction` to extract the review stills.

[AI preview](../out/umate-introduction-preview-ai.mp4) · [Clean video](../out/umate-introduction-clean.mp4) · [Instrumental](../out/umate-introduction-instrumental.mp4) · [Layout-review video](../out/umate-introduction-layout-review.mp4) · [Alpha foreground](../out/umate-introduction-team-overlay.mov)

[Narration WAV](../out/umate-introduction-narration.wav) · [Music WAV](../out/umate-introduction-music.wav) · [Effects WAV](../out/umate-introduction-sfx.wav) · [Review stills](../out/introduction-stills/contact.png)

## Playback and media verification

The master handoff and the complete Chapter 03 AI preview played through at 1× with no stalls or seeks. All eleven checkpoints appeared. The browser reported one dropped display frame during the chapter. The encoded file contains all 727 frames. The media checks also verified the continued music phase at the handoff, the original-speed narration and editable subtitle cue times, and zero alpha throughout the reserved right-hand region of the foreground MOV. Local solid-color and test-tone media verified image placement, presenter placement and the exclusive I02 narration source.
