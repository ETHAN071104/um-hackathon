# UMate Remotion video

The current technical explanation is **TechnicalQuestions**, running **2:34.73** at 1920 × 1080 and 30 fps. Each full-screen question leads into an authentic UMate screen and the approved Java explanation. The planned **UMateStoryboard** runs **6:59.73** and opens with **UMateOpeningReveal**.

- [Full-screen questions, media, cue timing, and master allocation](docs/technical-questions.md)
- [Chapter 02 narration, presenter replacement and exports](docs/question-problem.md)
- [Chapter 03 narration, team-media insertion and exports](docs/introduction.md)
- [Chapter 04 SDG artwork sources, social-impact exports and master budget](docs/social-impact.md)
- [Chapters 07–09 engineering story, narration and exception matrix](docs/chapter-story.md)
- [Natural-pace English script, reading holds, and master allocation](docs/natural-pace.md)
- [Feature-driven revision, mapping, and render commands](docs/feature-driven.md)
- [Revised English narration](docs/feature-narration.md)
- [Chapters 07–09 production report](docs/chapters-07-09.md)
- [V1 technical production report](docs/report.md)
- [Visual design, source excerpts, and exception inventory](docs/evidence.md)
- [Full storyboard and seven-requirement traceability](docs/storyboard.md)
- [Archived English narration script](docs/narration.md)
- [Audio sources](docs/audio-sources.md)

## Open and render

Run these commands from the repository root. Use a supported Node.js release with npm, such as Node 22 or newer. The renderer uses installed Google Chrome on macOS, or Remotion's managed browser when Chrome is unavailable. Set `REMOTION_BROWSER` to supply another Chrome executable. `FFMPEG_BIN` and `FFPROBE_BIN` can replace the packaged tools.

```sh
cd video
npm ci
npm run check
npm run studio
```

In Studio, choose **TechnicalQuestions** for the current edit, or **QuestionT01** through **QuestionT06** for the title cards. **NaturalPaceTechnical** opens the 2:32.57 edition. **FeatureDrivenTechnical** opens the 2:25 edition, **T01VisualProof** opens its approved visual sample, and **CodeExplanation** opens the 2:40 edition. **UMateStoryboard** shows the planned total with labelled placeholders.

## Opening reveal

**UMateOpeningReveal** runs for 7 seconds at 1920 × 1080 and 30 fps. It opens with a 4.5-second mascot solo (`MascotIntro`): Umi's and Mati's eyes light up in the dark, the lights come on, both cheer and high-five, and the pair shrinks into the dot. The animation then builds the desktop Home layout from that dot at 2.6× speed, using the frontend's palette, original mascot layers, page copy and recorded demo data, and Umi peeks over the composer and follows a pretend cursor. The frame hold leads directly to **UMateQuestionProblem**.

Run `npm run render -- all --opening-reveal` from `video/` to export the [preview](out/umate-opening-reveal-preview.mp4), [clean video](out/umate-opening-reveal-clean.mp4), [instrumental](out/umate-opening-reveal-instrumental.mp4), [music WAV](out/umate-opening-reveal-music.wav), and [effects WAV](out/umate-opening-reveal-sfx.wav). The preview and instrumental share the same mix. Run `node scripts/review-frames.mjs --opening-reveal` to extract the [review stills](out/opening-reveal-stills/contact.png) from the clean export. The scene uses the shared audio controls and supports the `reducedMotion` prop.

## Export commands

| Output | Command from `video/` | File in `out/` |
| --- | --- | --- |
| Current technical media and captions | `npm run render -- all --questions` | Three MP4s, three WAV stems, and an SRT with the `umate-technical-questions-` prefix. |
| Verify the question edit | `npm run verify -- --questions` | `umate-technical-questions-verification.json` |
| Extract individual question previews and stills | `node scripts/question-previews.mjs` | `question-transitions/` |
| Reproduce the archival media and captions | `npm run render -- all` | The original naming scheme and `umate-technical-captions.srt`. |
| Review with temporary AI narration, music, and effects | `npm run render -- preview` | `umate-technical-ai.mp4` |
| Clean, video stream only | `npm run render -- clean` | `umate-technical-clean.mp4` |
| Instrumental with music and effects | `npm run render -- instrumental` | `umate-technical-instrumental.mp4` |
| AI narration stem | `npm run render -- stem-ai` | `umate-stem-ai.wav` |
| Independent music stem | `npm run render -- stem-music` | `umate-stem-music.wav` |
| Independent sound effects stem | `npm run render -- stem-sfx` | `umate-stem-sfx.wav` |
| Human version, after recordings arrive | `npm run render -- human --props team.json` | `umate-technical-human.mp4` and `umate-human-captions.srt` |
| Representative still of each technical beat | `npm run render -- stills` | `frames/C01-1.png` through `frames/C10-3.png` |
| Verify existing standard media | `npm run verify` | `verification.json` |

Add `--scene T04` to a question-edition render for a separate scene. Add `--full-audio` to a question-edition stem command to use the master positions and its corresponding silence and music spans. Filenames gain the scene or storyboard suffix. Add `--reuse` to reuse an existing clean encode after audio-only edits, using the same visuals, timing, and subtitle settings as that encode. For a portable Studio configuration, start it with `npm run studio -- --props team.json`, or edit the shared defaults in source.

For a direct Remotion CLI render in the same directory:

```sh
npx remotion render src/index.tsx CodeExplanation out/umate-direct-preview.mp4 --codec=h264
```

The command may download Remotion's browser on first use. The wrapper command uses the installed Chrome on macOS automatically. [Remotion rendering reference](https://www.remotion.dev/docs/render)

## Audio controls

The workspace contains ten temporary narration MP3s, one original unducked instrumental loop, and six individual effects. Adjust the small [audio defaults file](src/audio/defaults.json) or pass a JSON props file to the wrapper.

```json
{
  "audio": {
    "narrationSource": "none",
    "narrationVolume": 0.94,
    "musicEnabled": true,
    "musicVolume": 0.22,
    "ducking": true,
    "soundEffectsEnabled": true,
    "soundEffectsVolume": 0.28,
    "recordingAudioEnabled": false,
    "recordingAudioVolume": 1
  },
  "subtitles": false,
  "reducedMotion": false
}
```

The wrapper merges partial audio settings with the shared defaults. For direct Studio or CLI props, provide the entire audio object if you override it. The available narration choices are `ai`, `human`, and `none`. The independent music stem is exported with a timeline fade and without narration-triggered gain reduction. A preview mix applies ducking during the AI cue intervals or the duration of the placed human file. For the optional application layer, use a separate WAV at `public/recordings/<scene ID>.wav` and enable `recordingAudioEnabled`.

Regenerate only the original music and effects with `npm run audio -- --instruments-only`. On macOS, regenerate the question narration and its measured timing manifest with `npm run audio -- --questions`. The generated WAVs are included, so rendering on other platforms does not require Apple speech tools.

## Replace the temporary narrator

1. Record each assigned member and export one WAV per scene to `public/voiceover/human/T01.wav` through `T06.wav`. Line up speech as desired within each WAV. Final export requires every selected narration file and rejects any recording that exceeds its scene.
2. Add actual presenter names and any duration adjustments to `team.json` under `video/`. Durations are in seconds, rounded to the nearest frame. The [timing manifest](src/timeline/technical-questions.json) states the question window, default start frame, duration, and adjustment range of each scene.
3. Edit `subtitleOverrides` with scene-local cue start times and the words actually spoken. Each caption runs until the next cue or scene end. Keep overrides in ascending order. Leave `subtitles` off if you will deliver captions separately.
4. Review `TechnicalQuestions` and then run `npm run render -- human --questions --props team.json`. A changed scene duration updates every subsequent start and the storyboard automatically. Planned scene IDs such as `I01` also accept duration overrides. Check that the master stays within 5–7 minutes when you adjust it. Visual beats scale proportionally within the scene. A human recording plays at its recorded speed.

```json
{
  "timing": {"T02": 23},
  "speakerNames": {"T02": "Actual presenter name"},
  "subtitleOverrides": {"T02": [[0.45, "Student keeps fields private and final."]]},
  "subtitles": true
}
```

Visual cue landmarks, production subtitle data, AI speech measurements, and audio effects are stored separately. Existing preview and instrumentals can be exported without embedded caption graphics by passing a props file with `"subtitles": false`. The SRT remains an editable sidecar.
