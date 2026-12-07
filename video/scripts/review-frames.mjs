import {mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {ffmpeg, output as defaultOutput, run, sceneManifest, video} from './media.mjs';

const chapters = process.argv.includes('--chapters');
const story = process.argv.includes('--chapter-story');
const features = process.argv.includes('--features');
const opening = process.argv.includes('--opening-reveal');
const problem = process.argv.includes('--question-problem');
const introduction = process.argv.includes('--introduction');
const impact = process.argv.includes('--social-impact');
const stage = process.argv.find((value) => value.startsWith('--output-dir='))?.slice('--output-dir='.length);
const output = stage ? (name) => resolve(stage, name) : defaultOutput;
const input = output(impact ? 'umate-social-impact-clean.mp4' : introduction ? 'umate-introduction-clean.mp4' : problem ? 'umate-question-clean.mp4' : opening ? 'umate-opening-reveal-clean.mp4' : story ? 'chapters-07-09-story-clean.mp4' : chapters ? 'chapters-07-09-clean.mp4' : features ? 'umate-technical-feature-driven-clean.mp4' : 'umate-technical-clean.mp4');
const scenes = JSON.parse(readFileSync(impact ? join(video, 'src/timeline/social-impact.json') : introduction ? join(video, 'src/timeline/introduction.json') : problem ? join(video, 'src/timeline/question-problem.json') : opening ? join(video, 'src/timeline/opening-reveal.json') : story ? join(video, 'src/timeline/chapter-story.json')
  : chapters ? join(video, 'src/timeline/chapters.json') : features ? join(video, 'src/timeline/features.json') : sceneManifest, 'utf8'));
const impactSamples = [
  ['S01', 'student-networks', 0.75], ['S02', 'connected-campus', 0.75],
  ['S04', 'all-17-goals', 0.55], ['S06', 'zoom-midpoint', 0.50], ['S06', 'quality-education', 0.76],
  ['S07', 'reduced-inequalities', 0.76], ['S08', 'closing-statement', 0.92],
];
const frames = impact ? impactSamples.map(([id, name, fraction]) => {
  const {startFrame, duration, visualCues} = scenes.find(scene => scene.id === id);
  const interval = name === 'zoom-midpoint' ? visualCues[3] : duration;
  return {name: `${id}-${name}.png`, frame: startFrame + Math.round((interval * 30 - 1) * fraction)};
}) : scenes.flatMap(({id, duration, startFrame, visualCues}) => visualCues.map((start, index) => {
  const end = visualCues[index + 1] ?? duration;
  return {id, name: `${id}-${index + 1}.png`, frame: startFrame + Math.round(30 * (start + (end - start) * 0.62))};
}));
const review = output(impact ? 'social-impact-stills' : introduction ? 'introduction-stills' : problem ? 'question-problem-stills' : opening ? 'opening-reveal-stills' : story ? 'chapter-story-review' : chapters ? 'chapters-review' : features ? 'feature-review' : 'review');
mkdirSync(review, {recursive: true});
const link = (name) => join(review, name);
const select = frames.map(({frame}) => `eq(n,${frame})`).join('+');
run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', input,
  '-vf', `select='${select}'`, '-vsync', 'vfr', link('frame-%03d.png')]);
for (const [index, {name}] of frames.entries()) {
  renameSync(link(`frame-${String(index + 1).padStart(3, '0')}.png`), link(name));
}
const columns = opening ? 3 : introduction ? 5 : 4;
const perSheet = Math.ceil(frames.length / columns);
const pngList = frames.map(({name}) => `file '${link(name)}'`).join('\n');
const ordering = link('order.ffconcat');
writeFileSync(ordering, 'ffconcat version 1.0\n' + pngList + '\n');
try {
  run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', ordering,
    '-vf', `scale=384:216,tile=${columns}x${perSheet}:padding=5:margin=5:color=white`, '-frames:v', '1', link('contact.png')]);
} finally {
  rmSync(ordering, {force: true});
}
if (!chapters && !story && !features && !opening && !problem && !introduction && !impact) {
  const inputs = ['C03-2.png', 'C03-3.png', 'C07-2.png', 'C08-4.png'].flatMap((name) => ['-i', link(name)]);
  run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...inputs,
    '-filter_complex', '[0:v]scale=960:540[a];[1:v]scale=960:540[b];[2:v]scale=960:540[c];[3:v]scale=960:540[d];[a][b][c][d]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0',
    '-frames:v', '1', link('code-layout.png')]);
}
console.log(`Extracted ${frames.length} full-resolution frames from the encoded MP4.`);
