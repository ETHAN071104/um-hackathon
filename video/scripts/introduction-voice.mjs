import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, run, video} from './media.mjs';

const timeline = join(video, 'src/timeline');
const {narration, team} = JSON.parse(readFileSync(join(timeline, 'introduction-script.json'), 'utf8'));
const voice = process.env.UMATE_VOICE || 'Daniel';
const fps = 30;
const sampleRate = 48000;
const plan = [
  {id: 'I01', title: "That's why we built UMate", rate: 98, lead: 5, minimum: 211, hold: 25,
    effects: [[0.03, 'swap'], [1.27, 'insert']], visualCues: [0, 0.17, 0.7, 1.27, 2.35],
    phrase: text => text.replace('UMate, ', 'UMate, [[slnc 130]] ')},
  {id: 'I02', title: 'Meet the team', rate: 98, lead: 9, minimum: 450, hold: 31,
    effects: [[0.10, 'select']], visualCues: [0, 0.30, 0.67, 1.02, 1.4]},
  {id: 'I03', title: 'Track 2 — Campus Life & Student Services', rate: 99, lead: 6, minimum: 248, hold: 36,
    effects: [[0.17, 'count']], visualCues: [0, 0.20, 0.77, 1.25, 2.2],
    phrase: text => text.replace('Services, ', 'Services, [[slnc 160]] ')},
];
const temp = mkdtempSync(join(tmpdir(), 'umate-intro-voice-'));
const assets = [];
let startFrame = 0;

try {
  const scenes = plan.map(({id, title, rate, lead, minimum, hold, effects, visualCues, phrase}) => {
    const text = id === 'I02'
      ? team.name.trim() ? narration[id].replace('[Team Name]', team.name.trim()) : 'We are the students behind UMate.'
      : narration[id];
    const speech = (phrase?.(text) ?? text).replaceAll('UMate', 'You Mate').replace(/\bAI\b/g, 'A I').replace(/\bFCSIT\b/g, 'F C S I T');
    const input = join(temp, `${id}.aiff`);
    run('/usr/bin/say', ['-v', voice, '-r', String(rate), '-o', input, speech]);
    const audioSeconds = Number(probe(input).format.duration);
    assert(Number.isFinite(audioSeconds) && audioSeconds > 0.2, `No speech in ${id}`);
    const start = lead / fps;
    const end = start + audioSeconds;
    const length = Math.max(minimum, lead + Math.ceil(audioSeconds * fps) + hold);
    const beat = {text, rate, start, cue: start, end, audioSeconds, words: text.split(/\s+/u).length, hold: length / fps - end};
    const ai = `voiceover/ai/introduction/${id}.wav`;
    const output = join(temp, `${id}.wav`);
    run(ffmpeg, ['-v', 'error', '-y', '-i', input, '-af',
      `aresample=${sampleRate},aformat=channel_layouts=mono,adelay=${lead * sampleRate / fps}S,volume=0.82,apad,atrim=end_sample=${length * sampleRate / fps}`,
      '-c:a', 'pcm_s16le', output]);
    assets.push([output, publicPath(ai)]);
    const scene = {
      id, title, deck: '', chapter: '03', startFrame, duration: length / fps, adjust: [-2, 20],
      speaker: '', ai, human: `voiceover/human/${id}.wav`, visualCues, beats: [beat],
      subtitles: id === 'I02' ? [[start, text], [2.6, 'Hui Xuan: I designed the interface you see.'], [5.2, 'Ethan: I built the matching backend.'], [7.8, 'Imran: I added the AI assistance.'], [10.4, 'Zi Jian: I tested it until it was reliable.']] : [[start, text]], effects,
    };
    startFrame += length;
    console.log(`${id} · ${scene.duration.toFixed(3)}s · original speech ${audioSeconds.toFixed(3)}s · hold ${beat.hold.toFixed(3)}s`);
    return scene;
  });
  mkdirSync(publicPath('voiceover/ai/introduction'), {recursive: true});
  for (const [source, destination] of assets) copyFileSync(source, destination);
  writeFileSync(join(timeline, 'introduction.json'), JSON.stringify(scenes, null, 2) + '\n');
  console.log(`${startFrame} frames · ${(startFrame / fps).toFixed(3)}s`);
} finally {
  rmSync(temp, {recursive: true, force: true});
}
