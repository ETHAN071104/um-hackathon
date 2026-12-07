import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, run, video} from './media.mjs';

const questions = process.argv.includes('--questions');
const story = process.argv.includes('--chapter-story');
const natural = questions || process.argv.includes('--natural');
const scene = story || process.argv.includes('--chapters') ? 'F02' : natural || process.argv.includes('--features') ? 'T01' : 'C02';
const duration = questions ? 27 : natural ? 26 : {F02: 4, T01: 17, C02: 12}[scene];
const target = publicPath(`voiceover/human/${scene}.wav`);
if (existsSync(target)) throw new Error(`${scene} already has a team recording. The test leaves it in place.`);
const tmp = mkdtempSync(join(tmpdir(), 'umate-replacement-'));
const audio = {...JSON.parse(readFileSync(join(video, 'src/audio/defaults.json'), 'utf8')),
  narrationSource: 'human', musicEnabled: false, soundEffectsEnabled: false,
};
const pathname = join(tmp, 'human-slot-verification.wav');
const browser = process.env.REMOTION_BROWSER || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
try {
  const props = join(tmp, 'props.json');
  writeFileSync(props, JSON.stringify({audio, naturalPace: natural || story, questionTransitions: questions, chapterStory: story, selection: [scene], timing: {[scene]: duration}}));
  run(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=500:sample_rate=48000:duration=1.2', '-c:a', 'pcm_s16le', target]);
  run(process.execPath, [join(video, 'node_modules/@remotion/cli/remotion-cli.js'), 'render', 'src/index.tsx',
    'AudioTimeline', pathname, '--codec=wav', '--enforce-audio-track', '--log=error', `--props=${props}`,
    ...(existsSync(browser) ? [`--browser-executable=${browser}`, '--chrome-mode=chrome-for-testing'] : []),
  ], {capture: false});
  assert(Math.abs(Number(probe(pathname).format.duration) - duration) <= 1 / 30);
  const tone = spawnVolume(pathname, '0.7');
  const silence = spawnVolume(pathname, '3');
  assert(tone > -35, 'Temporary human-slot marker was not heard');
  assert(silence < -75, 'The human-slot marker extended outside its duration');
  console.log(`Human WAV replacement heard in the retimed ${duration}-second ${scene} slot. Original temporary file removed.`);
} finally {
  rmSync(target, {force: true});
  rmSync(tmp, {force: true, recursive: true});
}

function spawnVolume(path, at) {
  const filter = `atrim=start=${at}:duration=0.2,astats=metadata=1:reset=0,ametadata=print:key=lavfi.astats.Overall.Peak_level:file=-`;
  const log = run(ffmpeg, ['-v', 'error', '-i', path, '-af', filter, '-f', 'null', '-']);
  const values = [...log.matchAll(/Peak_level=(-?[\d.]+|-inf)/g)].map((match) => match[1] === '-inf' ? -Infinity : Number(match[1]));
  assert(values.length);
  return Math.max(...values);
}
