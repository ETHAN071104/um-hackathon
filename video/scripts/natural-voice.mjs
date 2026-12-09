import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, rated, run, speed, video} from './media.mjs';

const folder = join(video, 'src/timeline');
const read = (name) => JSON.parse(readFileSync(join(folder, name + '.json'), 'utf8'));
const script = read('natural-pace-script');
const scenes = read('features');
const voice = process.env.UMATE_VOICE || 'Daniel';
const temporary = mkdtempSync(join(tmpdir(), 'umate-natural-'));
const sampleRate = 48000;
const fps = 30;
const words = (text) => text.match(/[\p{L}\p{N}]+(?:[’'–-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
const hints = (text) => text
  .replaceAll('UMate', 'You Mate')
  .replaceAll('HTTP', 'H T T P')
  .replaceAll(' ID', ' I D')
  .replaceAll('Fisher–Yates', 'Fisher Yates')
  .replace(/([a-z])([A-Z])/g, '$1 $2');
const voiceRates = {
  T01: [106, 108, 106, 126, 108],
  T02: [118, 112, 114, 114],
  T03: [132, 120, 112, 122],
  T04: [116, 126, 126, 116, 126, 118],
  T05: [132, 126, 126, 108],
  T06: [105, 108, 126, 110, 119],
};
const actions = {
  T02: [[2, 2.40, 'insert'], [2, 3.40, 'count']],
  T04: [[4, 1.80, 'swap'], [5, 1.70, 'select']],
  T05: [[1, 1.70, 'send']],
  T06: [[3, 2.05, 'save']],
};

let startFrame = 0;
const manifest = [];
const staged = [];
try {
  mkdirSync(publicPath('voiceover/ai/natural'), {recursive: true});
  for (const scene of scenes) {
    let cueFrame = 0;
    const inputs = [];
    const filters = [];
    const beats = script[scene.id].map(({text, hold}, index) => {
      const rate = rated(voiceRates[scene.id][index]);
      const track = join(temporary, `${scene.id}-${index}.aiff`);
      run('/usr/bin/say', ['-v', voice, '-r', String(rate), '-o', track, hints(text)]);
      const audioSeconds = Number(probe(track).format.duration);
      if (!Number.isFinite(audioSeconds) || audioSeconds <= 0.2) throw new Error(`Missing raw speech in ${scene.id}, cue ${index + 1}`);
      const offset = cueFrame + 8;
      const beat = {
        text, rate, words: words(text), audioSeconds, cue: cueFrame / fps, start: offset / fps,
        end: offset / fps + audioSeconds, hold,
      };
      inputs.push('-i', track);
      filters.push(`[${index}:a]aresample=${sampleRate},aformat=channel_layouts=mono,adelay=${offset * (sampleRate / fps)}S[p${index}]`);
      cueFrame = offset + Math.ceil((audioSeconds + hold * (speed > 1 ? .4 : 1)) * fps);
      return beat;
    });
    const duration = cueFrame / fps;
    const ai = `voiceover/ai/natural/${scene.id}.wav`;
    const mixed = join(temporary, `${scene.id}.wav`);
    const tracks = beats.map((_, index) => `[p${index}]`).join('');
    filters.push(`${tracks}amix=inputs=${beats.length}:normalize=0,volume=0.82,apad,atrim=end_sample=${cueFrame * sampleRate / fps}[out]`);
    run(ffmpeg, ['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', mixed]);
    staged.push([mixed, publicPath(ai)]);
    const spoken = beats.reduce((sum, beat) => sum + beat.audioSeconds, 0);
    const count = beats.reduce((sum, beat) => sum + beat.words, 0);
    manifest.push({...scene, ai, startFrame, duration, adjust: [0, 90],
      effects: (actions[scene.id] ?? []).map(([index, time, name]) => [beats[index].cue + time, name]),
      visualCues: beats.map(({cue}) => cue), subtitles: beats.map(({start, text}) => [start, text]), beats});
    startFrame += cueFrame;
    console.log(`${scene.id}  ${count} words  ${spoken.toFixed(2)}s recorded  ${(count * 60 / spoken).toFixed(1)} effective WPM  ${duration.toFixed(2)}s scene`);
  }
  for (const [source, destination] of staged) copyFileSync(source, destination);
  writeFileSync(join(folder, 'natural-pace.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Technical timeline: ${(startFrame / fps).toFixed(2)}s, voice ${voice}, source playback 1.0`);
} finally {
  rmSync(temporary, {recursive: true, force: true});
}
