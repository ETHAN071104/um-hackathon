import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {ffmpeg, publicPath, rated, run, video} from './media.mjs';

const folder = join(video, 'src/timeline');
const read = (name) => JSON.parse(readFileSync(join(folder, name + '.json'), 'utf8'));
const approved = read('natural-pace');
const design = read('questions-design');
const voice = process.env.UMATE_VOICE || 'Daniel';
const fps = 30;
const rate = 48000;
const samplesPerFrame = rate / fps;
const frames = (seconds) => Math.round(seconds * fps);
const sample = (seconds) => Math.round(seconds * rate);
const temporary = mkdtempSync(join(tmpdir(), 'umate-questions-'));
const wordCount = (text) => text.match(/[\p{L}\p{N}]+(?:['’–-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
const pronounce = (text) => text.replaceAll('UMate', 'You Mate')
  .replace(/\bAI\b/g, 'A I').replace(/\bID\b/g, 'I D')
  .replace(/([a-z])([A-Z])/g, '$1 $2');

function pcm(path, gain = '1') {
  const result = spawnSync(ffmpeg, ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(rate), '-af', `volume=${gain}`,
    '-c:a', 'pcm_s16le', '-f', 's16le', '-'], {maxBuffer: 8 * 1024 * 1024});
  if (result.status !== 0) throw new Error(result.error?.message || result.stderr.toString());
  return result.stdout;
}

function speak(id, text, synthesisRate) {
  const path = join(temporary, `${id}.aiff`);
  run('/usr/bin/say', ['-v', voice, '-r', String(synthesisRate), '-o', path, pronounce(text)]);
  const data = pcm(path, '0.82');
  assert(data.length > sample(0.4) * 2, `Missing speech for ${id}`);
  return {data, text, audioSeconds: data.length / (rate * 2), words: wordCount(text), rate: synthesisRate};
}

function place({data, ...source}, start, cue, hold, mix) {
  const offset = sample(start) * 2;
  assert(offset + data.length <= mix.length, `Voice crosses the scene boundary for ${source.text}`);
  data.copy(mix, offset);
  return {...source, start, end: start + source.audioSeconds, cue, hold};
}

try {
  const output = publicPath('voiceover/ai/questions');
  mkdirSync(output, {recursive: true});
  const staged = [];
  const scenes = [];
  let cursor = 0;
  for (const scene of approved) {
    const {question, answer, voiceRate, lines} = design[scene.id];
    assert.equal(lines.map(({text}) => text).join(' '), question);
    const speech = speak(`${scene.id}-question`, question, rated(voiceRate));
    const titleLead = 8;
    const holdFrames = 6;
    const endFrame = titleLead + Math.ceil(speech.audioSeconds * fps) + holdFrames;
    const evidenceFrames = 18;
    const techFrame = endFrame + evidenceFrames;
    const origin = frames(scene.visualCues[1]);
    const originalAnswerStart = scene.beats[1].start;
    const originalAnswer = scene.beats[1];
    const raw = pcm(publicPath(scene.ai));
    const slice = ({start, end}) => raw.subarray(sample(start) * 2, sample(end) * 2);
    const firstAnswer = answer
      ? speak(`${scene.id}-answer`, answer, originalAnswer.rate)
      : {...originalAnswer, data: slice(originalAnswer)};
    const answerStart = (endFrame + 5) / fps;
    const extra = Math.max(0, Math.ceil((answerStart + firstAnswer.audioSeconds + originalAnswer.hold) * fps - (frames(scene.visualCues[2]) + techFrame - origin)));
    const shift = techFrame - origin;
    const durationFrames = frames(scene.duration) + shift + extra;
    const mix = Buffer.alloc(durationFrames * samplesPerFrame * 2);
    const beats = [
      place(speech, titleLead / fps, 0, holdFrames / fps, mix),
      place(firstAnswer, answerStart, techFrame / fps, originalAnswer.hold, mix),
      ...scene.beats.slice(2).map((beat) => place({...beat, data: slice(beat)}, beat.start + (shift + extra) / fps,
        beat.cue + (shift + extra) / fps, beat.hold, mix)),
    ];
    assert(beats.every((beat, index) => beat.end <= (beats[index + 1]?.start ?? durationFrames / fps)), scene.id);
    const rawPath = join(temporary, `${scene.id}.pcm`);
    const wavePath = join(temporary, `${scene.id}.wav`);
    writeFileSync(rawPath, mix);
    run(ffmpeg, ['-v', 'error', '-y', '-f', 's16le', '-ac', '1', '-ar', String(rate), '-i', rawPath, '-c:a', 'pcm_s16le', wavePath]);
    staged.push([wavePath, join(output, `${scene.id}.wav`)]);
    const effects = scene.effects.map(([at, name]) => [at + (shift + (at >= scene.visualCues[2] ? extra : 0)) / fps, name]);
    scenes.push({...scene, ai: `voiceover/ai/questions/${scene.id}.wav`, startFrame: cursor,
      duration: durationFrames / fps, visualCues: beats.map(({cue}) => cue), effects,
      question: {endFrame, spokenStartFrame: titleLead, spokenEndFrame: titleLead + Math.ceil(speech.audioSeconds * fps), holdFrames},
      subtitles: beats.map(({text, start}) => [start, text]), beats});
    cursor += durationFrames;
    console.log(`${scene.id} | ${speech.audioSeconds.toFixed(2)} s question speech | ${(endFrame / fps).toFixed(2)} s card | ${(durationFrames / fps).toFixed(2)} s scene`);
  }
  for (const [source, destination] of staged) copyFileSync(source, destination);
  writeFileSync(join(folder, 'technical-questions.json'), JSON.stringify(scenes, null, 2) + '\n');
  console.log(`Technical time ${(cursor / fps).toFixed(2)} seconds; all audio at recorded speed.`);
} finally {
  rmSync(temporary, {recursive: true, force: true});
}
