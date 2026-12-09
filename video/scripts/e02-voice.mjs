// Re-records the short-edition E02 ("every custom exception") as five short lines for the new exception wall + three deep dives,
// measures each line, and writes the matching duration, beats, subtitles and sound cues into src/timeline/chapters.json.
import {mkdtempSync, rmSync, copyFileSync, readFileSync, writeFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, rated, run, video} from './media.mjs';

const lines = [
  {say: 'UMate defines eleven custom exceptions.', show: 'UMate defines eleven custom exceptions.', gap: 0.55},
  {say: 'Each failure becomes a clear response, never a crash.', show: 'Each failure becomes a clear response, never a crash.', gap: 0.95},
  {say: 'A wrong password returns H T T P four oh one.', show: 'A wrong password returns HTTP 401.', gap: 1.0},
  {say: 'An expired invitation returns H T T P four ten.', show: 'An expired invitation returns HTTP 410.', gap: 1.0},
  {say: 'Malformed A I output returns H T T P five oh two, and the saved profile stays intact.', show: 'Malformed AI output returns HTTP 502, and the saved profile stays intact.', gap: 0.6},
];
const LEAD = 0.2;
const voice = process.env.UMATE_VOICE || 'Daniel';
const target = publicPath('voiceover/ai/E02.mp3');
const temp = mkdtempSync(join(tmpdir(), 'umate-e02-'));
try {
  const files = lines.map((line, index) => {
    const aiff = join(temp, `l${index}.aiff`);
    run('/usr/bin/say', ['-v', voice, '-r', String(rated(124)), '-o', aiff, line.say]);
    return {...line, file: aiff, seconds: Number(probe(aiff).format.duration)};
  });
  let at = LEAD; const starts = [];
  for (const line of files) { starts.push(at); at += line.seconds + line.gap; }
  const total = Math.ceil((at) * 10) / 10;
  const inputs = [], chain = [];
  const silence = (seconds, i) => { inputs.push('-f', 'lavfi', '-t', String(seconds), '-i', 'anullsrc=r=48000:cl=mono'); chain.push(`[${i}:a]aformat=sample_rates=48000:channel_layouts=mono[s${i}]`); return `[s${i}]`; };
  const parts = [silence(LEAD, 0)]; let n = 1;
  files.forEach((line, index) => {
    inputs.push('-i', line.file); chain.push(`[${n}:a]aresample=48000,aformat=channel_layouts=mono[s${n}]`); parts.push(`[s${n}]`); n += 1;
    parts.push(silence(index === files.length - 1 ? Math.max(0.3, total - starts[index] - line.seconds) : line.gap, n)); n += 1;
  });
  const out = join(temp, 'E02.mp3');
  run(ffmpeg, ['-v', 'error', '-y', ...inputs, '-filter_complex', `${chain.join(';')};${parts.join('')}concat=n=${parts.length}:v=0:a=1,volume=0.82[a]`, '-map', '[a]', '-c:a', 'libmp3lame', '-b:a', '128k', out]);
  if (!existsSync(target.replace('.mp3', '.before-board.mp3'))) copyFileSync(target, target.replace('.mp3', '.before-board.mp3'));
  copyFileSync(out, target);

  const json = join(video, 'src/timeline/chapters.json');
  const scenes = JSON.parse(readFileSync(json, 'utf8'));
  const scene = scenes.find(({id}) => id === 'E02');
  const r = (x) => Math.round(x * 100) / 100;
  scene.duration = total;
  scene.visualCues = [0, ...starts.slice(1).map((s) => r(s - 0.12))];
  scene.subtitles = files.map((line, i) => [r(starts[i]), line.show]);
  scene.effects = [[0.3, 'insert'], [1.0, 'insert'], [1.7, 'insert'], [2.4, 'insert'], [r(starts[1] + 0.25), 'save'],
    ...[2, 3, 4].flatMap((i) => [[r(starts[i] + 0.4), 'swap'], [r(starts[i] + 1.6), 'save']])];
  writeFileSync(json, JSON.stringify(scenes, null, 2) + '\n');
  console.log(`E02 re-recorded: ${total}s (was 34s)`, starts.map(r));
} finally { rmSync(temp, {recursive: true, force: true}); }
