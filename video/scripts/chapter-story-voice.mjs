import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ffmpeg, probe, publicPath, rated, run, video} from './media.mjs';

const folder = join(video, 'src/timeline');
const read = (name) => JSON.parse(readFileSync(join(folder, name + '.json'), 'utf8'));
const script = read('chapter-story-script');
const byId = Object.fromEntries(read('chapters').map((scene) => [scene.id, scene]));
const temp = mkdtempSync(join(tmpdir(), 'umate-story-sync-'));
const fps = 30;
const sampleRate = 48000;
const voice = process.env.UMATE_VOICE || 'Daniel';
const frames = (seconds) => Math.round(seconds * fps);
const seconds = (frame) => frame / fps;
const wordCount = (text) => text.match(/[\p{L}\p{N}]+(?:['’–-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

function window(label, from, to, padding = 5, placement = 'start') {
  return {label, from, to, padding, placement};
}

try {
  const audio = Object.fromEntries(Object.entries(script).map(([id, lines]) => [id, lines.map((text, index) => {
    const rate = rated(id === 'F01' ? 75 : id === 'E01' || id === 'R00' || id === 'R02' && index === 1 ? 102 : 110);
    const path = join(temp, `${id}-${index}.aiff`);
    const phrased = id === 'E01' ? text.replace('what if ', 'what if [[slnc 280]] ')
      : id === 'R00' ? text.replace('survive ', 'survive [[slnc 260]] ') : text;
    const pronounced = phrased.replaceAll('UMate', 'You Mate').replaceAll('TXT', 'text').replace(/\bAI\b/g, 'A I');
    run('/usr/bin/say', ['-v', voice, '-r', String(rate), '-o', path, pronounced]);
    const audioSeconds = Number(probe(path).format.duration);
    assert(audioSeconds > 0.2, `Empty speech for ${id}`);
    return {text, rate, words: wordCount(text), audioSeconds, path};
  })]));

  const speechFrames = (id, index = 0) => Math.ceil(audio[id][index].audioSeconds * fps);
  const errorTitle = 5 + speechFrames('E01') + 10;
  const errorEnd = 1608;
  const cases = [errorTitle, 225, 364, 502, 640, 778, 904, 1026, 1193, 1331, 1470, errorEnd].map((frame) => frame - errorTitle);
  const exception = (label, index, padding, placement) => window(label, cases[index], cases[index + 1], padding, placement);
  const errorWindows = [
    exception('Mismatched passwords and input validation', 0, 24),
    exception('Credentials rejected', 1, 22),
    exception('Duplicate account blocked', 2, 22),
    window('Request and profile proposal access control', cases[3], cases[5], 9),
    exception('Repository capacity reached', 5, 18),
    exception('Snapshot write fails safely', 6, 19),
    exception('Expired invitation rejected', 7, 2),
    exception('Invalid AI profile response', 8, 16),
    exception('Oversized API request rejected', 9, 6, 'end'),
    exception('Oversized provider response converted', 10, 3),
  ];

  const resultTitle = 6 + speechFrames('R00') + 12;
  const files = 177;
  const stats = 105;
  const restart = 30 * fps - resultTitle - files - stats;
  const terminalStarts = 48;
  const signInStarts = terminalStarts + 4 + speechFrames('R02') + 6;
  const comparisonStarts = signInStarts + 69;

  const closing = 99;
  const roadmap = 10 * fps - closing;
  const proposalsStart = 75;
  const plan = [
    {id: 'E01', length: errorTitle, visual: [0], title: true, windows: [window('Error-handling question', 0, errorTitle, 5)]},
    {id: 'E02', length: errorEnd - errorTitle, visual: cases.slice(0, -1), windows: errorWindows,
      effects: [0, 3, 5, 8].map((index) => [cases[index] + 5, 'count'])},
    {id: 'E03', length: 55 * fps - errorEnd, visual: [0], windows: []},
    {id: 'R00', length: resultTitle, visual: [0], title: true, windows: [window('Full-screen restart statement', 0, resultTitle, 6)]},
    {id: 'R01', length: files, visual: [0, 60, 117], windows: [window('Recorded student and request TXT creation and inspection', 0, files, 7)],
      effects: [[65, 'insert'], [125, 'save']]},
    {id: 'R02', length: restart, visual: [0, terminalStarts, signInStarts, comparisonStarts],
      windows: [window('Recorded JVM stop and restart', terminalStarts, signInStarts, 4),
        window('Restored request, three replies and AI summary', comparisonStarts, restart, 4)],
      effects: [[terminalStarts + 2, 'send'], [comparisonStarts + 1, 'save']]},
    {id: 'R03', length: stats, visual: [0], windows: []},
    {id: 'F01', length: roadmap, visual: [0, proposalsStart], windows: [
      window('Future headline', 0, proposalsStart, 10), window('Proposed directions', proposalsStart, roadmap, 4)],
      effects: [[proposalsStart + 6, 'swap']]},
    {id: 'F02', length: closing, visual: [0], windows: [window('Original wordmark and mascot', 0, closing, 7)]},
  ];

  let startFrame = 0;
  const staged = [];
  const manifest = plan.map(({id, length, visual, windows, effects = [], title}) => {
    const source = byId[id] ?? {...byId.R01, id, human: `voiceover/human/${id}.wav`};
    const duration = seconds(length);
    const take = audio[id] ?? [];
    assert.equal(windows.length, take.length);
    assert(visual.at(-1) < length, `Visual cue outside ${id}`);
    const offsets = [];
    const beats = take.map(({path, ...beat}, index) => {
      const {label, from, to, padding, placement} = windows[index];
      const offset = placement === 'end' ? to - padding - speechFrames(id, index) : from + padding;
      const start = seconds(offset);
      const end = start + beat.audioSeconds;
      assert(start >= seconds(from) && end <= seconds(to) && to <= length,
        `${id} cue ${index + 1} has ${beat.audioSeconds.toFixed(2)}s of speech for ${label}, ending ${end.toFixed(2)}s in ${seconds(from).toFixed(2)}–${seconds(to).toFixed(2)}s`);
      offsets.push(offset);
      return {...beat, cue: start, start, end, hold: 0, evidence: {label, from: seconds(from), to: seconds(to)}};
    });
    const ai = take.length ? `voiceover/ai/chapter-story/${id}.wav` : '';
    if (take.length) {
      const track = join(temp, `${id}.wav`);
      const inputs = take.flatMap(({path}) => ['-i', path]);
      const filters = take.map((_, index) => `[${index}:a]aresample=${sampleRate},aformat=channel_layouts=mono,adelay=${offsets[index] * sampleRate / fps}S[p${index}]`);
      filters.push(`${take.map((_, index) => `[p${index}]`).join('')}amix=inputs=${take.length}:normalize=0,volume=0.82,apad,atrim=end_sample=${length * sampleRate / fps}[out]`);
      run(ffmpeg, ['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', track]);
      staged.push([track, publicPath(ai)]);
    }
    const updatedTitles = {F01: 'One answer. More possibilities.', R02: 'Persistence in practice.'};
    const item = {...source, title: updatedTitles[id] ?? source.title, ai, startFrame, duration, adjust: [0, 20], visualCues: visual.map(seconds),
      subtitles: beats.map(({start, text}) => [start, text]), effects: effects.map(([frame, name]) => [seconds(frame), name]), beats,
      ...(title ? {title: id === 'R00' ? 'Restart. Not reset.' : script[id][0],
        question: {endFrame: length, spokenStartFrame: offsets[0], spokenEndFrame: offsets[0] + speechFrames(id),
          holdFrames: length - offsets[0] - speechFrames(id)}} : {})};
    startFrame += length;
    console.log(id, duration.toFixed(2), beats.map(({start, end, words, audioSeconds}) => `${start.toFixed(2)}–${end.toFixed(2)}s (${(words * 60 / audioSeconds).toFixed(1)} WPM)`).join(' | '));
    return item;
  });
  assert.equal(startFrame, 95 * fps);
  mkdirSync(publicPath('voiceover/ai/chapter-story'), {recursive: true});
  for (const [input, output] of staged) copyFileSync(input, output);
  writeFileSync(join(folder, 'chapter-story.json'), JSON.stringify(manifest, null, 2) + '\n');
} finally {
  rmSync(temp, {recursive: true, force: true});
}
