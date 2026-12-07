import assert from 'node:assert/strict';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {ffmpeg, output as defaultOutput, probe, run, sceneManifest, publicPath, video} from './media.mjs';

const chapters = process.argv.includes('--chapters');
const story = process.argv.includes('--chapter-story');
const features = process.argv.includes('--features');
const natural = process.argv.includes('--natural');
const questions = process.argv.includes('--questions');
const measured = natural || questions || story;
const stage = process.argv.find((value) => value.startsWith('--output-dir='))?.slice('--output-dir='.length);
const output = stage ? (name) => resolve(stage, name) : defaultOutput;
const manifest = story ? join(video, 'src/timeline/chapter-story.json') : chapters ? join(video, 'src/timeline/chapters.json')
  : questions ? join(video, 'src/timeline/technical-questions.json')
    : natural ? join(video, 'src/timeline/natural-pace.json')
    : features ? join(video, 'src/timeline/features.json') : sceneManifest;
const scenes = JSON.parse(readFileSync(manifest, 'utf8'));
const duration = scenes.reduce((total, scene) => total + scene.duration, 0);
const names = story ? {
  clean: 'chapters-07-09-story-clean.mp4',
  ai: 'chapters-07-09-story-preview-ai.mp4',
  instrumental: 'chapters-07-09-story-instrumental.mp4',
  voice: 'chapters-07-09-story-narration.wav',
  music: 'chapters-07-09-story-music.wav',
  sfx: 'chapters-07-09-story-sfx.wav',
} : chapters ? {
  clean: 'chapters-07-09-clean.mp4',
  ai: 'chapters-07-09-preview-ai.mp4',
  instrumental: 'chapters-07-09-instrumental.mp4',
  voice: 'chapters-07-09-narration.wav',
  music: 'chapters-07-09-music.wav',
  sfx: 'chapters-07-09-sfx.wav',
} : measured ? {
  clean: questions ? 'umate-technical-questions-clean.mp4' : 'umate-technical-natural-pace-clean.mp4',
  ai: questions ? 'umate-technical-questions-ai.mp4' : 'umate-technical-natural-pace-ai.mp4',
  instrumental: questions ? 'umate-technical-questions-instrumental.mp4' : 'umate-technical-natural-pace-instrumental.mp4',
  voice: questions ? 'umate-technical-questions-narration.wav' : 'umate-technical-natural-pace-narration.wav',
  music: questions ? 'umate-technical-questions-music.wav' : 'umate-technical-natural-pace-music.wav',
  sfx: questions ? 'umate-technical-questions-sfx.wav' : 'umate-technical-natural-pace-sfx.wav',
} : features ? {
  clean: 'umate-technical-feature-driven-clean.mp4',
  ai: 'umate-technical-feature-driven-ai.mp4',
  instrumental: 'umate-technical-feature-driven-instrumental.mp4',
  voice: 'umate-technical-feature-driven-narration.wav',
  music: 'umate-technical-feature-driven-music.wav',
  sfx: 'umate-technical-feature-driven-sfx.wav',
} : {
  clean: 'umate-technical-clean.mp4',
  ai: 'umate-technical-ai.mp4',
  instrumental: 'umate-technical-instrumental.mp4',
  voice: 'umate-stem-ai.wav',
  music: 'umate-stem-music.wav',
  sfx: 'umate-stem-sfx.wav',
};
const measurements = {};
let videoHash;
for (const [key, name] of Object.entries(names)) {
  const path = output(name);
  const info = probe(path);
  const v = info.streams.find(({codec_type}) => codec_type === 'video');
  const a = info.streams.find(({codec_type}) => codec_type === 'audio');
  assert(Math.abs(Number(info.format.duration) - duration) < 0.001, `Unexpected duration in ${name}`);
  if (name.endsWith('.mp4')) {
    assert.equal(v?.codec_name, 'h264');
    assert.equal(v.width, 1920);
    assert.equal(v.height, 1080);
    assert.equal(v.r_frame_rate, '30/1');
    assert.equal(Number(v.nb_frames), Math.round(duration * 30));
    const hash = run(ffmpeg, ['-v', 'error', '-i', path, '-map', '0:v', '-c', 'copy', '-f', 'streamhash', '-hash', 'sha256', '-']).trim();
    videoHash ??= hash;
    assert.equal(hash, videoHash, 'MP4s must contain the same visual edit');
  }
  if (key === 'clean') assert.equal(a, undefined);
  else assert.equal(a?.sample_rate, '48000');
  if (name.endsWith('.wav')) assert.equal(a.codec_name, 'pcm_s16le');
  measurements[name] = {seconds: Number(info.format.duration), videoFrames: v ? Number(v.nb_frames) : 0, audio: a?.codec_name ?? null};
}

const sampleRate = 48000;
function pcm(path) {
  const result = spawnSync(ffmpeg, ['-v', 'error', '-i', path, '-map', '0:a:0', '-ac', '1',
    '-ar', String(sampleRate), '-c:a', 'pcm_s16le', '-f', 's16le', '-'], {maxBuffer: 32 * 1024 * 1024});
  if (result.status !== 0) throw new Error(result.stderr?.toString() || result.error?.message);
  return result.stdout;
}
function rms(samples, start, end) {
  let total = 0;
  const first = Math.round(start * sampleRate);
  const stop = Math.min(Math.round(end * sampleRate), samples.length / 2);
  for (let index = first; index < stop; index++) total += (samples.readInt16LE(index * 2) / 32768) ** 2;
  return Math.sqrt(total / (stop - first));
}
const voice = pcm(output(names.voice));
const music = pcm(output(names.music));
const sfx = pcm(output(names.sfx));
const ai = pcm(output(names.ai));
const instrumental = pcm(output(names.instrumental));
for (const [track, samples] of Object.entries({voice, music, sfx})) {
  assert.equal(samples.length, Math.round(duration * sampleRate) * 2, `${track} stem sample count`);
}
for (const {startFrame, duration: length, id, subtitles, effects = []} of scenes) {
  const start = startFrame / 30;
  if (subtitles.length) {
    assert(rms(voice, start, start + Math.min(0.24, subtitles[0][0] - 0.035)) < 0.002, `${id} narration lead-in leaked`);
    assert(rms(voice, start + 0.55, start + length - 0.1) > 0.012, `${id} speech is absent`);
  } else {
    assert(rms(voice, start, start + length) < 0.0001, `${id} should be an unvoiced evidence hold`);
  }
  for (const [at, name] of effects) {
    const cueFrame = startFrame + Math.round(at * 30);
    const seconds = cueFrame / 30;
    assert(rms(sfx, seconds + 0.02, seconds + 0.13) > 0.004, `${id} ${name} SFX is absent at its cue`);
  }
}
const firstEffect = Math.min(...scenes.flatMap(({startFrame, effects = []}) => effects.map(([at]) => startFrame / 30 + at)));
assert(rms(sfx, 0, firstEffect - 0.08) < 0.0001, 'SFX stem unexpectedly starts before the first effect');
assert(rms(music, 1, 10) > 0.005, 'Music stem is silent');
assert(rms(ai, 1, 10) > 2 * rms(instrumental, 1, 10), 'No audible narration difference in the MP4s');
const firstSpeech = scenes[0].subtitles[0][0];
const duckRange = story ? [firstSpeech - 0.08, firstSpeech - 0.025]
  : chapters ? [0.075, 0.135] : features || measured ? [0.18, 0.235] : [0.38, 0.44];
const duckRatio = rms(ai, ...duckRange) / rms(instrumental, ...duckRange);
assert(duckRatio < 0.88, 'Music did not duck before the first narration cue');
const captions = readFileSync(output(story ? 'chapters-07-09-story-captions.srt' : chapters ? 'chapters-07-09-captions.srt'
  : questions ? 'umate-technical-questions-captions.srt' : natural ? 'umate-technical-natural-pace-captions.srt'
    : features ? 'umate-technical-feature-driven-captions.srt' : 'umate-technical-captions.srt'), 'utf8');
assert.equal((captions.match(/ --> /g) ?? []).length, scenes.reduce((total, scene) => total + scene.subtitles.length, 0));
if (!measured) assert(captions.includes(chapters ? '00:01:20,000' : features ? '00:02:25,000' : '00:02:40,000'));
const naturalChecks = [];
const questionChecks = [];
if (measured) {
  const questionDesign = questions ? JSON.parse(readFileSync(join(video, 'src/timeline/questions-design.json'), 'utf8')) : {};
  const approved = questions ? JSON.parse(readFileSync(join(video, 'src/timeline/natural-pace.json'), 'utf8')) : [];
  const toMillis = (stamp) => {
    const [hours, minutes, seconds, millis] = stamp.split(/[:,]/).map(Number);
    return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
  };
  const rows = captions.trim().split('\n\n');
  let caption = 0;
  let startFrame = 0;
  for (const scene of scenes) {
    assert.equal(scene.startFrame, startFrame);
    const offset = scene.startFrame * sampleRate / 30;
    const length = Math.round(scene.duration * sampleRate);
    startFrame += Math.round(scene.duration * 30);
    if (!scene.beats.length) continue;
    const source = pcm(publicPath(scene.ai));
    assert.equal(source.length, length * 2);
    if (questions) {
      const {question, answer} = questionDesign[scene.id];
      const [prompt, response] = scene.beats;
      const {endFrame, spokenStartFrame, spokenEndFrame, holdFrames} = scene.question;
      const earlier = approved.find(({id}) => id === scene.id);
      const original = pcm(publicPath(earlier.ai));
      assert.equal(prompt.text, question);
      assert.equal(response.text, answer ?? earlier.beats[1].text);
      assert.equal(Math.round(prompt.start * 30), spokenStartFrame);
      assert(spokenEndFrame / 30 >= prompt.end);
      assert.equal(endFrame - spokenEndFrame, holdFrames);
      assert(response.start > endFrame / 30 && response.start < scene.visualCues[1]);
      assert(rms(voice, offset / sampleRate + prompt.end + .05, offset / sampleRate + endFrame / 30 - .02) < .001);
      const slice = (samples, {start, end}) => samples.subarray(Math.round(start * sampleRate) * 2, Math.round(end * sampleRate) * 2);
      let unchangedAnswers = 0;
      for (let index = answer ? 2 : 1; index < earlier.beats.length; index++) {
        const newBeat = scene.beats[index];
        const oldBeat = earlier.beats[index];
        assert.equal(newBeat.text, oldBeat.text);
        assert.deepEqual(slice(source, newBeat), slice(original, oldBeat), `Changed approved answer waveform in ${scene.id}, cue ${index + 1}`);
        unchangedAnswers++;
      }
      questionChecks.push({scene: scene.id, question, speechSeconds: prompt.audioSeconds, cardFrames: endFrame,
        readingHoldFrames: holdFrames, evidenceFrames: Math.round(scene.visualCues[1] * 30) - endFrame, unchangedAnswers});
    }
    let minimumCorrelation = 1;
    for (const [index, {start, end, cue, hold, text, audioSeconds, evidence}] of scene.beats.entries()) {
      const [, timestamps, lines] = rows[caption++].split('\n');
      const [captionStart, captionEnd] = timestamps.split(' --> ').map(toMillis);
      assert.equal(captionStart, Math.round((offset / sampleRate + start) * 1000));
      assert.equal(captionEnd, Math.round((offset / sampleRate + end) * 1000));
      assert.equal(lines, text);
      if (!story) assert.equal(cue, scene.visualCues[index]);
      if (story) {
        assert(evidence?.label && start >= evidence.from && end <= evidence.to,
          `${scene.id} cue ${index + 1} spills beyond the visible evidence`);
        const landmarks = [...scene.visualCues, scene.duration];
        assert(landmarks.includes(evidence.from) && landmarks.includes(evidence.to),
          `${scene.id} cue ${index + 1} evidence must start and end on visual landmarks`);
      }
      assert(Math.abs(end - start - audioSeconds) < 0.000001);
      const next = story ? scene.beats[index + 1]?.start : scene.visualCues[index + 1];
      assert((next ?? scene.duration) - end + 0.000001 >= hold);
      assert(rms(source, start, end) > 0.008);
      let ab = 0, aa = 0, bb = 0;
      for (let i = Math.ceil(start * sampleRate); i < end * sampleRate; i++) {
        const a = source.readInt16LE(i * 2);
        const b = voice.readInt16LE((offset + i) * 2);
        ab += a * b;
        aa += a * a;
        bb += b * b;
      }
      const correlation = ab / Math.sqrt(aa * bb);
      assert(correlation > .995, `${scene.id} cue ${index + 1} differs from its original waveform at the intended sample offset`);
      minimumCorrelation = Math.min(minimumCorrelation, correlation);
    }
    const words = scene.beats.reduce((sum, beat) => sum + beat.words, 0);
    const speechSeconds = scene.beats.reduce((sum, beat) => sum + beat.audioSeconds, 0);
    naturalChecks.push({scene: scene.id, words, speechSeconds, effectiveWpm: words * 60 / speechSeconds,
      sceneSeconds: scene.duration, nonSpeechSeconds: scene.duration - speechSeconds, minimumCorrelation,
      ...(story ? {evidenceWindows: scene.beats.map(({start, end, rate, evidence}) => ({start, end, rate, ...evidence}))} : {})});
  }
}
if (features) {
  const speech = JSON.parse(readFileSync(join(video, 'src/timeline/feature-voice-timing.json'), 'utf8'));
  assert.deepEqual(scenes.map(({id, duration}) => [id, duration]), [
    ['T01', 15], ['T02', 25], ['T03', 30], ['T04', 30], ['T05', 20], ['T06', 25],
  ]);
  for (const scene of scenes) {
    assert.equal(speech[scene.id].length, scene.subtitles.length);
    for (const [index, [at]] of scene.subtitles.entries()) {
      const {start, end} = speech[scene.id][index];
      assert.equal(at, start);
      assert(rms(voice, scene.startFrame / 30 + at + 0.08, scene.startFrame / 30 + end - 0.08) > 0.006,
        `Silent ${scene.id} narration cue ${index + 1}`);
    }
    assert(Math.abs(Number(probe(publicPath(scene.ai)).format.duration) - scene.duration) < 0.06);
  }
}
if (chapters || story) {
  const recorded = JSON.parse(readFileSync(publicPath('recordings/chapters/persistence.json'), 'utf8'));
  const tests = JSON.parse(readFileSync(publicPath('recordings/chapters/exceptions.json'), 'utf8'));
  assert.deepEqual(recorded.files.fresh, {});
  assert.equal(recorded.files.seeded['students.txt'].header, 'retriever-students-v4');
  assert.equal(recorded.files.requestCreated['requests.txt'].header, 'retriever-requests-v2');
  assert.deepEqual(recorded.files.afterRestart, recorded.files.resolved);
  assert.equal(recorded.restart.exitStatus, 130);
  assert.notEqual(recorded.restart.stoppedPid, recorded.restart.startedPid);
  assert(recorded.restart.restoredSameRequest && recorded.restart.savedSummaryMatches);
  assert.equal(recorded.restart.originalResponses, 3);
  assert.equal(Object.keys(recorded.exceptions).length, 4);
  const classes = resolve(video, '../backend/src');
  const detected = readdirSync(classes, {recursive: true})
    .filter((name) => name.endsWith('.java'))
    .flatMap((name) => [...readFileSync(join(classes, name), 'utf8').matchAll(/\bclass\s+(\w+)\s+extends\s+\w*Exception\b/g)].map((entry) => entry[1]))
    .sort();
  assert.deepEqual(Object.keys(tests.cases).sort(), detected);
  assert.deepEqual(Object.fromEntries(['07', '08', '09'].map((chapter) => [
    chapter, scenes.filter((scene) => scene.chapter === chapter).reduce((sum, scene) => sum + scene.duration * 30, 0),
  ])), {'07': story ? 1650 : 1200, '08': 900, '09': 300});
  assert.equal(Object.keys(tests.suites).length, 4);
  if (story) {
    const cases = scenes.find(({id}) => id === 'E02');
    assert.equal(cases.visualCues.length, detected.length);
    for (const [index, start] of cases.visualCues.entries()) {
      assert((cases.visualCues[index + 1] ?? cases.duration) - start >= 4);
    }
    assert.deepEqual([3, 5, 8].map((index) => cases.startFrame + Math.round(cases.visualCues[index] * 30)), [502, 778, 1193]);
    assert.deepEqual(cases.beats.slice(4, 7).map(({evidence}) => evidence.from), cases.visualCues.slice(5, 8));
    const restart = scenes.find(({id}) => id === 'R02');
    assert.deepEqual(restart.beats.map(({evidence}) => evidence.from), [restart.visualCues[1], restart.visualCues[3]]);
    for (const scene of scenes.filter(({question}) => question)) {
      const {endFrame, spokenEndFrame, holdFrames} = scene.question;
      assert.equal(endFrame, Math.round(scene.duration * 30));
      assert(endFrame - spokenEndFrame >= holdFrames);
    }
  }
}
if (chapters) {
  const chapterVoices = JSON.parse(readFileSync(`${video}/src/timeline/chapter-voice-timing.json`, 'utf8'));
  let start = 0;
  for (const scene of scenes) {
    assert.equal(scene.startFrame, start);
    start += scene.duration * 30;
    assert.equal(chapterVoices[scene.id].length, scene.subtitles.length);
    if (scene.id === 'E02') {
      assert.equal(scene.subtitles.length, scene.visualCues.length);
      for (const [index, [at]] of scene.subtitles.entries()) {
        assert(at >= scene.visualCues[index] && at - scene.visualCues[index] <= 0.2);
        const clipStart = scene.startFrame / 30 + at;
        const clipEnd = scene.startFrame / 30 + chapterVoices[scene.id][index].end;
        assert(rms(voice, clipStart + 0.1, clipEnd - 0.1) > 0.006, `Silent E02 cue ${index + 1}`);
      }
    }
    assert(Math.abs(Number(probe(publicPath(scene.ai)).format.duration) - scene.duration) < 0.06);
  }
}
writeFileSync(output(story ? 'chapters-07-09-story-verification.json' : chapters ? 'chapters-07-09-verification.json'
  : questions ? 'umate-technical-questions-verification.json' : natural ? 'umate-technical-natural-pace-verification.json'
  : features ? 'umate-technical-feature-driven-verification.json' : 'verification.json'),
JSON.stringify({duration, videoHash, files: measurements, sceneAudioChecks: scenes.length, firstCueDuckingRatio: duckRatio,
  ...(measured ? {narrationPlaybackRate: 1, naturalChecks} : {}),
  ...(questions ? {questionChecks} : {})}, null, 2) + '\n');
console.log(JSON.stringify(measurements, null, 2));
console.log('Matched visual streams, exact WAV sample counts, aligned speech and effect cues, and editable subtitles verified.');
