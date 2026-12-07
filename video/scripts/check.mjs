import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {probe, publicPath, sceneManifest, video} from './media.mjs';

const parse = (file) => JSON.parse(readFileSync(file, 'utf8'));
const evidence = parse(join(video, 'src/timeline/evidence.json'));
for (const [id, {path, ranges, lines}] of Object.entries(evidence)) {
  const source = readFileSync(resolve(video, '..', path), 'utf8').split(/\r?\n/);
  const numbers = ranges.flatMap(([from, to]) => Array.from({length: to - from + 1}, (_, offset) => from + offset));
  assert.deepEqual(lines.map(({number}) => number), numbers, id);
  for (const {source: line, number} of lines) assert.equal(line, source[number - 1], `${path}:${number}`);
  for (const {source: line} of lines) assert.doesNotMatch(line, /\b(?:sk-or-v1-|sk-proj-)[\w-]+|\.apiKey\(\)|BEGIN (?:RSA |EC )?PRIVATE KEY/);
}
assert.deepEqual(readFileSync(publicPath('assets/mascot.jpg')), readFileSync(resolve(video, '../frontend/src/umate/mascot.jpg')));
assert.deepEqual(readFileSync(publicPath('assets/archived-match.png')), readFileSync(resolve(video, '../docs/phase-7-evidence/08-matching-result.png')));
const scenes = parse(sceneManifest);
const speech = parse(join(video, 'src/timeline/voice-timing.json'));
let startFrame = 0;
for (const [index, scene] of scenes.entries()) {
  const expected = `C${String(index + 1).padStart(2, '0')}`;
  assert.equal(scene.id, expected);
  assert.equal(scene.startFrame, startFrame);
  assert.equal(scene.visualCues[0], 0);
  assert.equal(scene.visualCues.length, scene.subtitles.length);
  assert.equal(scene.ai, `voiceover/ai/${scene.id}.mp3`);
  assert.equal(scene.human, `voiceover/human/${scene.id}.wav`);
  const duration = Number(probe(publicPath(scene.ai)).format.duration);
  assert(Math.abs(duration - scene.duration) < 0.06, `${scene.id} narration MP3 must match the scene slot`);
  const intervals = speech[scene.id];
  assert.equal(intervals.length, scene.subtitles.length);
  for (const [i, [at, words]] of scene.subtitles.entries()) {
    assert(words.trim());
    assert(at >= scene.visualCues[i] && at < scene.duration);
    assert.equal(at, intervals[i].start);
    assert(intervals[i].end > at && intervals[i].end <= (intervals[i + 1]?.start ?? scene.duration));
  }
  startFrame += scene.duration * 30;
}
assert.equal(startFrame, 4800);
console.log(`${Object.keys(evidence).length} exact source excerpts, two original assets, ten speech files, and ${startFrame} scene frames verified.`);
