import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, run, video} from './media.mjs';

const timeline = join(video, 'src/timeline');
const script = JSON.parse(readFileSync(join(timeline, 'social-impact-script.json'), 'utf8'));
const voice = process.env.UMATE_VOICE || 'Daniel';
const fps = 30;
const sampleRate = 48000;
const plan = [
  {id: 'S01', title: 'Same campus, different connections', rate: 104, lead: 3, minimum: 123, hold: 5,
    visuals: [0, 0.75, 1.65], effects: []},
  {id: 'S02', title: 'Connecting the campus', rate: 103, lead: 3, minimum: 122, hold: 4,
    visuals: [0, 0.22, 1.15, 2.15, 4.2], effects: [[0.62, 'select'], [2.15, 'insert']]},
  {id: 'S04', title: 'All 17 Sustainable Development Goals', minimum: 63, visuals: [0], effects: []},
  {id: 'S06', title: 'Camera focus and SDG 4 — Quality Education', rate: 103, lead: 4, minimum: 120, hold: 4,
    visuals: [0, 0.78, 1.37, 47 / fps], effects: [[0.09, 'send']]},
  {id: 'S07', title: 'SDG 10 — Reduced Inequalities', rate: 103, lead: 3, minimum: 120, hold: 4,
    visuals: [0, 0.29], effects: []},
  {id: 'S08', title: 'Better connections. More opportunities.', rate: 101, lead: 4, minimum: 93, hold: 19,
    visuals: [0], effects: [[0.05, 'swap']]},
];
const temp = mkdtempSync(join(tmpdir(), 'umate-impact-voice-'));
const staged = [];
let startFrame = 0;

try {
  const scenes = plan.map(({id, title, rate, lead = 0, minimum, hold = 0, visuals, effects}) => {
    const text = script[id];
    const lines = !text ? [] : id === 'S08' ? text.split(/(?<=\.)\s+/u) : [text];
    let offset = lead;
    let spokenEnd = 0;
    const inputs = [];
    const filters = [];
    const beats = lines.map((line, index) => {
      const input = join(temp, `${id}-${index}.aiff`);
      const speech = line.replaceAll('UMate', 'You Mate').replaceAll('SDG', 'S D G');
      run('/usr/bin/say', ['-v', voice, '-r', String(rate), '-o', input, speech]);
      const audioSeconds = Number(probe(input).format.duration);
      assert(Number.isFinite(audioSeconds) && audioSeconds > 0.2, `No local speech for ${id}`);
      const start = offset / fps;
      spokenEnd = offset + Math.ceil(audioSeconds * fps);
      inputs.push('-i', input);
      filters.push(`[${index}:a]aresample=${sampleRate},aformat=channel_layouts=mono,adelay=${offset * sampleRate / fps}S[p${index}]`);
      offset = spokenEnd + 4;
      return {text: line, rate, start, cue: start, end: start + audioSeconds, audioSeconds,
        words: line.split(/\s+/u).length};
    });
    const length = Math.max(minimum, spokenEnd + hold);
    const ai = text ? `voiceover/ai/social-impact/${id}.wav` : '';
    if (text) {
      const output = join(temp, `${id}.wav`);
      const tracks = beats.map((_, index) => `[p${index}]`).join('');
      filters.push(`${tracks}amix=inputs=${beats.length}:normalize=0,volume=0.82,apad,atrim=end_sample=${length * sampleRate / fps}[out]`);
      run(ffmpeg, ['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]',
        '-c:a', 'pcm_s16le', output]);
      staged.push([output, publicPath(ai)]);
    }
    const scene = {
      id, title, deck: '', chapter: '04', startFrame, duration: length / fps, adjust: [0, 12],
      speaker: '', ai, human: text ? `voiceover/human/${id}.wav` : '',
      visualCues: id === 'S08' ? [0, ...beats.map(({start}) => start)] : visuals,
      effects, subtitles: beats.map(({start, text}) => [start, text]),
      beats: beats.map((beat, index) => ({...beat, hold: (beats[index + 1]?.start ?? length / fps) - beat.end})),
    };
    startFrame += length;
    const speechSeconds = beats.reduce((total, beat) => total + beat.audioSeconds, 0);
    console.log(`${id} · ${scene.duration.toFixed(3)}s · ${speechSeconds.toFixed(3)}s original speech`);
    return scene;
  });
  mkdirSync(publicPath('voiceover/ai/social-impact'), {recursive: true});
  for (const [source, destination] of staged) copyFileSync(source, destination);
  writeFileSync(join(timeline, 'social-impact.json'), JSON.stringify(scenes, null, 2) + '\n');
  console.log(`${startFrame} frames · ${(startFrame / fps).toFixed(3)}s`);
} finally {
  rmSync(temp, {recursive: true, force: true});
}
