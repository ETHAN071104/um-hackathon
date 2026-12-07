import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {output, video} from './media.mjs';

const scenes = JSON.parse(readFileSync(resolve(video, 'src/timeline/chapters.json'), 'utf8'));
const props = process.argv[2] ? JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8')) : {};
const fps = 30;
let from = 0;
const cues = scenes.flatMap((scene) => {
  const length = Math.round(fps * (props.timing?.[scene.id] ?? scene.duration));
  const sceneFrom = from;
  from += length;
  const override = props.subtitleOverrides?.[scene.id];
  const schedule = override ?? scene.subtitles;
  const toFrame = (time) => Math.round(time * (override ? fps : length / scene.duration));
  return schedule.map(([time, text], index) => ({
    sceneId: scene.id, startFrame: sceneFrom + toFrame(time),
    endFrame: sceneFrom + (schedule[index + 1] ? toFrame(schedule[index + 1][0]) : length),
    speaker: props.speakerNames?.[scene.id] ?? scene.speaker,
    narrationText: text, subtitleText: text, aiAudioPath: scene.ai, humanAudioPath: scene.human,
  }));
});
writeFileSync(output('chapters-07-09-cues.json'), JSON.stringify({fps, durationInFrames: from, cues}, null, 2) + '\n');
