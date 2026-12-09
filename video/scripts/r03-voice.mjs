// Re-record the short-edition R03 line ("We verified Java, HTTP, and live AI.") with the same voice and the same 5.04 s file length.
import {mkdtempSync, rmSync, copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, run} from './media.mjs';

const target = publicPath('voiceover/ai/R03.mp3');
const length = Number(probe(target).format.duration);
const voice = process.env.UMATE_VOICE || 'Daniel';
const temp = mkdtempSync(join(tmpdir(), 'umate-r03-'));
try {
  const speech = join(temp, 'R03.aiff');
  run('/usr/bin/say', ['-v', voice, '-r', '126', '-o', speech, 'We verified Java, H T T P, and live A I.']);
  const out = join(temp, 'R03.mp3');
  run(ffmpeg, ['-v', 'error', '-y', '-i', speech, '-af', `aresample=48000,aformat=channel_layouts=mono,adelay=250,volume=0.82,apad,atrim=end=${length}`, '-c:a', 'libmp3lame', '-b:a', '128k', out]);
  copyFileSync(target, target.replace('.mp3', '.before-r03.mp3'));
  copyFileSync(out, target);
  console.log(`R03 re-recorded, ${length.toFixed(2)}s, speech ${Number(probe(speech).format.duration).toFixed(2)}s`);
} finally { rmSync(temp, {recursive: true, force: true}); }
