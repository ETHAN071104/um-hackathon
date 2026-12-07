import {copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, run, sceneManifest, video} from './media.mjs';

const RATE = 48000;
const sampleCount = (seconds) => Math.round(seconds * RATE);
const wave = (samples, path) => {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + samples.length * 2, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(samples.length * 2, 40);
  const pcm = Buffer.alloc(samples.length * 2);
  for (let index = 0; index < samples.length; index++) {
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[index])) * 32767), index * 2);
  }
  writeFileSync(path, Buffer.concat([header, pcm]));
};

function makeOriginalInstruments() {
  const chords = [
    [48, 55, 59, 62], [45, 52, 55, 60], [41, 48, 52, 55], [43, 50, 57, 60],
    [48, 55, 62, 64], [45, 52, 59, 60], [41, 48, 55, 57], [43, 50, 57, 62],
  ];
  const music = new Float64Array(sampleCount(32));
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
  const add = (start, duration, instrument) => {
    for (let index = 0; index < sampleCount(duration); index++) {
      music[(sampleCount(start) + index) % music.length] += instrument(index / RATE);
    }
  };
  chords.forEach((chord, bar) => {
    chord.forEach((note, voice) => add(bar * 4, 5, (time) => {
      const f = hz(note);
      const envelope = Math.sin(Math.PI * time / 5) ** 1.4;
      return envelope * (0.031 * sine(f, time) + 0.006 * sine(f * (voice % 2 ? 2.001 : 1.997), time));
    }));
    [0.25, 1.25, 2.5, 3.3].forEach((start, beat) => add(bar * 4 + start, 1.4, (time) => {
      const f = hz(chord[[1, 3, 2, 3][beat]] + 12);
      const envelope = Math.min(time / 0.026, 1) * Math.exp(-time * 4.7) * Math.min((1.4 - time) / 0.1, 1);
      return envelope * (0.065 * sine(f, time) + 0.012 * sine(2 * f, time));
    }));
  });
  wave(music, publicPath('audio/music/study-loop.wav'));

  const sounds = {insert: [420], count: [625], save: [520, 745], swap: [325, 420], select: [520, 660], send: [410, 530]};
  for (const [event, frequencies] of Object.entries(sounds)) {
    const seconds = 0.28;
    const sound = Float64Array.from({length: sampleCount(seconds)}, (_, index) => {
      const time = index / RATE;
      return frequencies.reduce((total, f, voice) => {
        const lead = time - voice * 0.045;
        if (lead < 0) return total;
        const envelope = Math.min(lead / 0.018, 1) * Math.exp(-lead * 22) * Math.min((seconds - time) / 0.04, 1);
        return total + 0.22 * envelope * sine(f, lead);
      }, 0);
    });
    wave(sound, publicPath(`audio/sfx/${event}.wav`));
  }
}

const voiceHints = [
  [/UMate/g, 'You Mate'],
  [/UTF-8/g, 'U T F eight'], [/HTTPS/g, 'H T T P S'], [/HTTP/g, 'H T T P'],
  [/JSON/g, 'Jason'], [/TXT/g, 'text'], [/GUI/g, 'G U I'], [/API/g, 'A P I'],
  [/HelpRequest/g, 'Help Request'], [/MatchingEngine/g, 'Matching Engine'],
  [/meetsCategoryCriteria/g, 'meets category criteria'], [/getCategory/g, 'get category'],
  [/([a-z])([A-Z])/g, '$1 $2'],
];

function synthesize() {
  if (process.platform !== 'darwin') throw new Error('Apple say is available on macOS. Keep the supplied MP3 clips or substitute another TTS engine.');
  const voice = process.env.UMATE_VOICE || 'Daniel';
  const chapters = process.argv.includes('--chapters');
  const features = process.argv.includes('--features');
  if (chapters && features) throw new Error('Choose Chapters 07–09 or the feature-driven edit');
  const manifest = chapters ? join(video, 'src/timeline/chapters.json')
    : features ? join(video, 'src/timeline/features.json') : sceneManifest;
  const selected = process.argv.find((argument) => argument.startsWith('--scene='))?.slice('--scene='.length);
  const scenes = JSON.parse(readFileSync(manifest, 'utf8')).filter(({id}) => !selected || id === selected);
  if (!scenes.length) throw new Error(`Unknown scene ${selected}`);
  const timings = join(video, chapters ? 'src/timeline/chapter-voice-timing.json' : features ? 'src/timeline/feature-voice-timing.json' : 'src/timeline/voice-timing.json');
  const temp = mkdtempSync(join(tmpdir(), 'umate-voice-'));
  const report = selected ? JSON.parse(readFileSync(timings, 'utf8')) : {};
  const staged = [];
  try {
    for (const scene of scenes) {
      const parts = [];
      const filters = [];
      report[scene.id] = [];
      scene.subtitles.forEach(([start, words], index) => {
        const text = voiceHints.reduce((line, [search, replace]) => line.replace(search, replace), words);
        const track = join(temp, `${scene.id}-${index}.aiff`);
        const next = scene.subtitles[index + 1]?.[0] ?? scene.duration;
        const available = next - start - 0.16;
        const rate = 126;
        run('/usr/bin/say', ['-v', voice, '-r', String(rate), '-o', track, text]);
        const length = Number(probe(track).format.duration);
        if (!Number.isFinite(length) || length <= 0) {
          throw new Error(`macOS say returned empty audio for ${scene.id}; allow access to the local speech service.`);
        }
        if (length > available) throw new Error(`${scene.id} cue ${index + 1} needs ${(length - available).toFixed(2)}s more narration space. Adjust the cue times or use the narration-first --natural edit.`);
        parts.push('-i', track);
        filters.push(`[${index}:a]aresample=${RATE},aformat=channel_layouts=mono,adelay=${Math.round(start * 1000)}[p${index}]`);
        report[scene.id].push({start, end: +(start + length).toFixed(3), rate});
      });
      const tracks = scene.subtitles.map((_, i) => `[p${i}]`).join('');
      const filter = [...filters, `${tracks}amix=inputs=${scene.subtitles.length}:normalize=0,volume=0.82,apad,atrim=duration=${scene.duration}[out]`].join(';');
      const destination = join(temp, `${scene.id}.mp3`);
      run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...parts, '-filter_complex', filter,
        '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '128k', destination]);
      staged.push([destination, publicPath(scene.ai)]);
      console.log(`${scene.id} · ${scene.duration}s · ${voice}`);
    }
    for (const [source, destination] of staged) copyFileSync(source, destination);
    writeFileSync(timings, JSON.stringify(report, null, 2) + '\n');
  } finally {
    rmSync(temp, {recursive: true, force: true});
  }
}

if (process.argv.includes('--social-impact')) await import('./social-impact-voice.mjs');
else if (process.argv.includes('--introduction')) await import('./introduction-voice.mjs');
else if (process.argv.includes('--question-problem')) await import('./question-problem-voice.mjs');
else if (process.argv.includes('--chapter-story')) await import('./chapter-story-voice.mjs');
else if (process.argv.includes('--questions')) await import('./question-voice.mjs');
else if (process.argv.includes('--natural')) await import('./natural-voice.mjs');
else if (process.argv.includes('--instruments-only')) makeOriginalInstruments();
else if (process.argv.includes('--voice-only')) synthesize();
else {
  makeOriginalInstruments();
  synthesize();
}
