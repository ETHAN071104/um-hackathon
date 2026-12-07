import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {ffmpeg, output, probe, run, video} from './media.mjs';

const target = process.argv.find((arg) => arg.startsWith('--output-dir='))?.slice('--output-dir='.length);
const root = target ? resolve(target) : output('.');
const directory = join(root, 'question-transitions');
mkdirSync(directory, {recursive: true});
const read = (name) => JSON.parse(readFileSync(join(video, 'src/timeline', name + '.json'), 'utf8'));
const scenes = read('technical-questions');
const designs = read('questions-design');
const theme = readFileSync(join(video, 'src/theme/website-tokens.css'), 'utf8');
const width = 1920;
const height = 1080;
const rate = 30;
const samplesPerFrame = 1600;
const source = join(root, 'umate-technical-questions-ai.mp4');
const rgbToken = (name) => {
  const hex = theme.match(new RegExp(`--${name}:#([0-9a-f]{6})[;\\s}]`, 'i'))?.[1];
  assert(hex, `Missing brand colour ${name}`);
  return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16));
};
const closeColor = (data, offset, rgb) => rgb.every((channel, index) => Math.abs(data[offset + index] - channel) <= 7);
const lum = (rgb) => rgb.map((channel) => channel / 255)
  .map((channel) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
  .reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
function pixels(file, filters, frames) {
  const result = spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-vf', filters, '-an', '-frames:v', String(frames), '-pix_fmt', 'rgb24',
    '-f', 'rawvideo', '-'], {maxBuffer: 12 * 1024 * 1024});
  assert.equal(result.status, 0, result.stderr?.toString());
  return result.stdout;
}

const results = [];
const images = [];
for (const scene of scenes) {
  const {id, startFrame, question: {endFrame}} = scene;
  const {background, foreground} = designs[id];
  const bg = rgbToken(background);
  const fg = rgbToken(foreground);
  const contrast = (Math.max(lum(bg), lum(fg)) + .05) / (Math.min(lum(bg), lum(fg)) + .05);
  assert(contrast >= 4.5, `Insufficient contrast for ${id}`);
  const clip = join(directory, `${id}.mp4`);
  const stop = startFrame + endFrame;
  run(ffmpeg, ['-v', 'error', '-y', '-i', source,
    '-vf', `trim=start_frame=${startFrame}:end_frame=${stop},setpts=PTS-STARTPTS`,
    '-af', `atrim=start_sample=${startFrame * samplesPerFrame}:end_sample=${stop * samplesPerFrame},asetpts=PTS-STARTPTS`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', clip]);
  const info = probe(clip);
  const picture = info.streams.find(({codec_type}) => codec_type === 'video');
  assert.deepEqual([picture.width, picture.height, Number(picture.nb_frames)], [width, height, endFrame]);
  assert(info.streams.some(({codec_type}) => codec_type === 'audio'));
  assert(Math.abs(Number(info.format.duration) - endFrame / rate) < .002);
  const top = pixels(clip, `format=rgb24,crop=${width}:1:0:0:exact=1`, endFrame);
  const bottom = pixels(clip, `format=rgb24,crop=${width}:1:0:${height-1}:exact=1`, endFrame);
  for (const edge of [top, bottom]) {
    assert.equal(edge.length, endFrame * width * 3);
    for (let offset = 0; offset < edge.length; offset += 3) {
      assert(closeColor(edge, offset, bg), `Non-background colour at a frame edge in ${id}`);
    }
  }
  const frame = Math.floor(endFrame * .72);
  const imagePath = join(directory, `${id}.png`);
  run(ffmpeg, ['-v', 'error', '-y', '-i', clip, '-vf', `select=eq(n\\,${frame})`, '-frames:v', '1', imagePath]);
  const image = pixels(imagePath, 'format=rgb24', 1);
  let textPixels = 0;
  let backgroundPixels = 0;
  for (let offset = 0; offset < image.length; offset += 3) {
    if (closeColor(image, offset, bg)) backgroundPixels++;
    if (closeColor(image, offset, fg)) textPixels++;
  }
  assert(textPixels > width * height * .025 && backgroundPixels > width * height * .55, `Unexpected text or background coverage in ${id}`);
  images.push(imagePath);
  results.push({scene: id, frames: endFrame, seconds: endFrame / rate, contrast, frame, edgesCheckedInEveryFrame: true});
  console.log(`${id} | ${endFrame} frames | ${contrast.toFixed(2)}:1 contrast | solid top and bottom on every frame`);
}

const list = join(directory, 'order.ffconcat');
writeFileSync(list, 'ffconcat version 1.0\n' + images.map((path) => `file '${path}'`).join('\n') + '\n');
try {
  run(ffmpeg, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list,
    '-vf', 'scale=640:360,tile=2x3:padding=7:margin=7:color=white', '-frames:v', '1', join(directory, 'overview.png')]);
} finally {
  rmSync(list, {force: true});
}
writeFileSync(join(directory, 'verification.json'), JSON.stringify(results, null, 2) + '\n');
