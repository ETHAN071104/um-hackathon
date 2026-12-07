import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, run, video} from './media.mjs';

const timeline = join(video, 'src/timeline');
const script = JSON.parse(readFileSync(join(timeline, 'question-problem-script.json'), 'utf8'));
const voice = process.env.UMATE_VOICE || 'Daniel';
const fps = 30;
const sampleRate = 48000;
const plan = [
  {id: 'Q01', title: 'Imagine you need help', rate: 89, lead: 8, minimum: 200, hold: 26, effects: [[0.32, 'send']],
    phrase: text => text.replace('Imagine ', 'Imagine [[slnc 230]] '),
    landmarks: start => [0, start, start + 0.88, start + 1.50]},
  {id: 'Q02', title: 'Where do you ask?', rate: 97, lead: 8, minimum: 168, hold: 18,
    landmarks: (_, beats) => [0, ...beats.map(({start}) => start)], effects: []},
  {id: 'Q03', title: 'Too many platforms', rate: 106, lead: 6, minimum: 166, hold: 12, effects: [[0.72, 'swap'], [1.9, 'insert']],
    landmarks: () => [0, 0.65, 1.45, 2.15, 3.15]},
  {id: 'Q04', title: 'The big question', rate: 90, lead: 8, minimum: 220, hold: 39, effects: [[0.07, 'select']],
    phrase: text => text.replace('what if ', 'what if [[slnc 160]] ').replace('campus, ', 'campus, [[slnc 200]] '),
    landmarks: start => [0, start, start + 0.99, start + 2.03, start + 2.68]},
];
const temp = mkdtempSync(join(tmpdir(), 'umate-question-voice-'));
const assets = [];
let startFrame = 0;

try {
  const scenes = plan.map(({id, title, rate, lead, minimum, hold, effects, phrase, landmarks}) => {
    let offset = lead;
    let spokenEnd = 0;
    const paths = [];
    const filters = [];
    const beats = script[id].map((text, index) => {
      const file = join(temp, `${id}-${index}.aiff`);
      run('/usr/bin/say', ['-v', voice, '-r', String(rate), '-o', file, phrase?.(text) ?? text]);
      const audioSeconds = Number(probe(file).format.duration);
      assert(Number.isFinite(audioSeconds) && audioSeconds > 0.2, `No speech in ${id} cue ${index + 1}`);
      const start = offset / fps;
      spokenEnd = offset + Math.ceil(audioSeconds * fps);
      paths.push('-i', file);
      filters.push(`[${index}:a]aresample=${sampleRate},aformat=channel_layouts=mono,adelay=${offset * sampleRate / fps}S[p${index}]`);
      offset = spokenEnd + 16;
      return {text, rate, start, cue: start, end: start + audioSeconds, audioSeconds,
        words: text.split(/\s+/u).length, hold: 0};
    });
    const length = Math.max(minimum, spokenEnd + hold);
    const visualCues = landmarks(lead / fps, beats).map(seconds => Math.round(seconds * fps) / fps);
    const ai = `voiceover/ai/question-problem/${id}.wav`;
    const track = join(temp, `${id}.wav`);
    const inputs = beats.map((_, index) => `[p${index}]`).join('');
    filters.push(`${inputs}amix=inputs=${beats.length}:normalize=0,volume=0.82,apad,atrim=end_sample=${length * sampleRate / fps}[out]`);
    run(ffmpeg, ['-v', 'error', '-y', ...paths, '-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', track]);
    assets.push([track, publicPath(ai)]);
    const scene = {
      id, title, deck: '', chapter: '02', startFrame, duration: length / fps, adjust: [0, 0],
      speaker: '', ai, human: `voiceover/human/${id}.wav`, visualCues, beats,
      subtitles: beats.map(({start, text}) => [start, text]),
      effects: id === 'Q02' ? beats.map(({start}) => [start, 'select']) : effects,
    };
    startFrame += length;
    console.log(`${id} · ${scene.duration.toFixed(3)}s · speech ${beats.map(beat => `${beat.start.toFixed(2)}–${beat.end.toFixed(2)}s`).join(', ')}`);
    return scene;
  });
  assert(startFrame <= 26 * fps, `The original-speed narration needs ${(startFrame / fps).toFixed(2)}s. Adjust the scene budget before publishing.`);
  mkdirSync(publicPath('voiceover/ai/question-problem'), {recursive: true});
  for (const [source, destination] of assets) copyFileSync(source, destination);
  writeFileSync(join(timeline, 'question-problem.json'), JSON.stringify(scenes, null, 2) + '\n');
  console.log(`${startFrame} frames · ${(startFrame / fps).toFixed(3)}s`);
} finally {
  rmSync(temp, {recursive: true, force: true});
}
