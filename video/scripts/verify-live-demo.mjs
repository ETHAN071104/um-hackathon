import assert from 'node:assert/strict';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {ffmpeg, output as defaultOutput, probe, publicPath, run, video} from './media.mjs';

const output = process.argv[2] ? resolve(process.argv[2]) : defaultOutput('live-demo');
const recap = JSON.parse(readFileSync(join(video, 'src/timeline/live-demo.json'), 'utf8'));
const shots = JSON.parse(readFileSync(join(video, 'src/timeline/live-demo-shots.json'), 'utf8'));
const approved = JSON.parse(readFileSync(join(video, 'src/timeline/live-demo-script.json'), 'utf8'));
const verification = JSON.parse(readFileSync(join(output, 'runtime.json'), 'utf8'));
const sync = JSON.parse(readFileSync(join(output, 'umate-live-demo-sync.json'), 'utf8'));
const aiOperations = JSON.parse(readFileSync(join(output, 'ai-operations.json'), 'utf8'));
const media = (name) => join(output, `umate-live-demo-${name}`);
const streamHash = (path) => run(ffmpeg, ['-v', 'error', '-i', path, '-map', '0:v:0', '-c', 'copy', '-f', 'streamhash', '-hash', 'sha256', '-']);
const fps = 30;
const length = recap.reduce((sum, scene) => sum + Math.round(scene.duration * fps), 0);
const allShots = Object.values(shots).flat();
const evidenceNames = new Set(allShots.flatMap(({evidence, related = []}) => [evidence, ...related.map(item => item.evidence)]));
const archive = defaultOutput('archive/live-demo-93s/live-demo-shots.json');
if (existsSync(archive)) {
  const old = Object.values(JSON.parse(readFileSync(archive, 'utf8'))).flat();
  assert(old.every(({evidence}) => evidenceNames.has(evidence)), 'Evidence from the previous cut was lost');
}
for (const shot of allShots) {
  for (const point of shot.related ?? []) {
    assert(shot.sourceFrom <= point.source && point.source <= shot.sourceTo, `Missing recorded state ${point.evidence}`);
  }
  if (shot.transition) {
    assert.equal(shot.transition.frames, 12);
    assert(existsSync(publicPath(shot.transition.asset)));
  }
}
for (const name of ['clean', 'preview-ai', 'instrumental']) {
  const path = media(`${name}.mp4`);
  const {streams} = probe(path);
  assert.deepEqual([streams[0].width, streams[0].height, streams[0].r_frame_rate, Number(streams[0].nb_frames)], [1920, 1080, '30/1', length]);
  assert.equal(streams.length, name === 'clean' ? 1 : 2);
  assert.equal(streamHash(path), streamHash(media('clean.mp4')));
}
for (const stem of ['narration', 'music', 'sfx']) {
  const {streams: [audio]} = probe(media(`${stem}.wav`));
  assert.deepEqual([audio.codec_name, audio.sample_rate, audio.duration_ts], ['pcm_s16le', '48000', length * 1600]);
}
const captionRows = readFileSync(media('captions.srt'), 'utf8').trim().split('\n\n');
const textLines = Object.values(approved).flat();
assert.deepEqual(captionRows.map(row => row.split('\n')[2]), textLines);
assert.deepEqual(sync.map(({text}) => text), textLines);
const stamp = (time) => time.split(/[: ,]+/u).map(Number).reduce((ms, n, i) => ms + n * [3600000, 60000, 1000, 1][i], 0);
for (const [index, cue] of sync.entries()) {
  const range = captionRows[index].split('\n')[1].split(' --> ').map(stamp);
  assert.deepEqual(range, [cue.audioStart, cue.audioEnd].map((time) => Math.round(time * 1000)));
  assert(cue.footage.length > 0);
  assert(cue.footage.some(shot => shot.editStart < cue.audioEnd && shot.editEnd > cue.audioStart));
}
assert(Object.values(aiOperations).every(Boolean));
const paidOps = ['POST /api/profile/analyze', 'POST /api/requests/classify'];
for (const operation of paidOps) assert(verification.some(row => row.operation === operation && row.status === 200));
assert(verification.some(row => row.operation.match(/^POST \/api\/requests\/.+\/summary$/u) && row.status === 200));
assert(verification.some(row => row.operation.endsWith('after JVM restart') && row.passed));
assert(verification.some(row => row.operation === 'GET /api/invitations across isolated accounts' && row.passed));
assert(verification.some(row => row.operation === 'replacement' && row.passed));
assert(verification.some(row => row.operation === 'no_candidates' && row.passed));

let cursor = 0;
const contacts = join(output, 'contact-sheets');
mkdirSync(contacts, {recursive: true});
const shotStartTimes = {};
for (const scene of recap) {
  assert.equal(cursor, scene.startFrame);
  const cuts = shots[scene.id];
  let offset = 0;
  const reviewFrames = [];
  for (const shot of cuts) {
    assert.equal(shot.from, offset);
    const {streams: [videoStream]} = probe(publicPath(shot.asset));
    assert.equal(Number(videoStream.nb_frames), shot.length);
    offset += shot.length;
    const at = cursor + shot.from + Math.round(shot.length * 0.52);
    reviewFrames.push(at);
    shotStartTimes[shot.evidence] ??= (cursor + shot.from) / fps;
  }
  assert.equal(offset, Math.round(scene.duration * fps));
  cursor += offset;
  const grid = `select='${reviewFrames.map(frame => `eq(n,${frame})`).join('+')}',scale=480:270,tile=4x${Math.ceil(cuts.length / 4)}:padding=5:margin=5:color=white`;
  run(ffmpeg, ['-v', 'error', '-y', '-i', media('clean.mp4'), '-vf', grid, '-frames:v', '1', join(contacts, `${scene.id}.png`)]);
}
const report = {dimensions: [1920, 1080], fps, frames: length, seconds: length / fps,
  narrationSentences: sync.length, encodedPictureMatch: true, audioStemsAligned: true, liveAI: aiOperations,
  mainJourneyVerified: true, persistedAfterRestart: true, clips: allShots.length,
  dissolves: allShots.filter(({transition}) => transition).length, soundEffects: recap.flatMap(({effects}) => effects).length,
  shotStartTimes, master: {frames: 13561 - 3396 + length, seconds: (13561 - 3396 + length) / fps}};
writeFileSync(join(output, 'media-verification.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`Verified ${report.frames} frames, ${report.clips} cuts, ${report.narrationSentences} SRT cues, live AI, persistence, and all three stems.`);
