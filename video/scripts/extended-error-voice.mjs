import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {ffmpeg, publicPath, run, video} from './media.mjs';

const timeline = (file) => join(video, 'src/timeline', file);
const original = JSON.parse(readFileSync(timeline('chapters.json'), 'utf8')).find(({id}) => id === 'E02');
const speech = JSON.parse(readFileSync(timeline('chapter-voice-timing.json'), 'utf8')).E02;
const duration = original.duration + 15;
const scale = duration / original.duration;
const path = 'voiceover/ai/E02-master.mp3';
const cues = speech.map(({start, end, rate}) => ({
  start: Math.round(start * scale * 1000) / 1000, end: Math.round((start * scale + end - start) * 1000) / 1000, rate,
}));
const filters = speech.map(({start, end}, index) =>
  `[0:a]atrim=start=${start}:end=${end + 0.03},asetpts=PTS-STARTPTS,adelay=${Math.round(cues[index].start * 1000)}[a${index}]`);
filters.push(`${speech.map((_, index) => `[a${index}]`).join('')}amix=inputs=${speech.length}:normalize=0,apad,atrim=duration=${duration}[out]`);
run(ffmpeg, ['-v', 'error', '-y', '-i', publicPath(original.ai), '-filter_complex', filters.join(';'), '-map', '[out]',
  '-c:a', 'libmp3lame', '-b:a', '128k', publicPath(path)]);
writeFileSync(timeline('extended-error-voice.json'), JSON.stringify({duration, path, cues}, null, 2) + '\n');
