import {readdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {probe, publicPath, video} from './media.mjs';

const assets = publicPath('recordings/chapters');
const clips = Object.fromEntries(readdirSync(assets).filter((name) => name.endsWith('.mp4')).map((name) => {
  const stream = probe(resolve(assets, name)).streams.find(({codec_type}) => codec_type === 'video');
  const frames = Number(stream?.nb_frames);
  if (!Number.isInteger(frames) || frames < 2 || stream.r_frame_rate !== '30/1') {
    throw new Error(`Expected a 30 fps capture with a frame count: ${name}`);
  }
  return [name.slice(0, -4), frames];
}));
writeFileSync(resolve(video, 'src/timeline/chapter-clips.json'), JSON.stringify(clips, null, 2) + '\n');
