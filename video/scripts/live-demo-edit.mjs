import assert from 'node:assert/strict';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {ffmpeg, probe, publicPath, run, video} from './media.mjs';

const [captureArgument, voiceArgument, outputArgument] = process.argv.slice(2);
if (!outputArgument) throw new Error('Usage: node scripts/live-demo-edit.mjs <capture> <voice> <report-output>');
const capture = resolve(captureArgument);
const voice = resolve(voiceArgument);
const output = resolve(outputArgument);
const tracks = JSON.parse(readFileSync(join(voice, 'voice-timing.json'), 'utf8'));
const markers = JSON.parse(readFileSync(join(capture, 'markers.json'), 'utf8'));
const liveAI = JSON.parse(readFileSync(join(capture, 'ai-operations.json'), 'utf8'));
assert(Object.values(liveAI).every(Boolean), 'Approved claims require the three live AI successes. Review the captured blocker before editing.');

const fps = 30;
const selected = 'recordings/live-demo/selected';
const voiceDestination = 'voiceover/ai/live-demo';
const center = '50% 50%';
const top = '50% 0%';
const left = '38% 30%';
const bottom = '50% 100%';
const dissolveFrames = 12;
const select = (at, evidence, window, zoom, origin = center, perspective, options = {}) =>
  ({at, evidence, window, zoom, origin, perspective, ...options});
const newStudent = 'New student';
const requester = 'Requester';
const companion = 'Companion';
const dissolve = {dissolve: true};
const plan = {
  D01: {title: 'Registration and student profile', seconds: 27.40, pauses: [39, 45, 54, 12], effects: [], shots: [
    select(0, 'home', [-0.34, 1.1], 1, top),
    select(1.60, 'registration', [-0.35, 6.00], 1.20, center, newStudent, {...dissolve, covers: ['registered', 'login']}),
    select(7.87, 'experience', [-1.89, 2.18], 1.22, top, newStudent, {covers: ['analyzing']}),
    select(11.83, 'ai_profile', [-0.06, 1.11], 1.18, center, newStudent),
    select(15.80, 'profile_review', [-0.43, 2.84], 1.22, bottom, newStudent, {covers: ['profile_saved']}),
    select(20.53, 'manual', [-0.12, 2.81], 1.18, bottom, newStudent, {...dissolve, covers: ['manual_review']}),
    select(23.03, 'availability', [-0.43, 3.11], 1.18, top, newStudent, {...dissolve, covers: ['availability_saved']}),
  ]},
  D02: {title: 'Asking for help and matching', seconds: 26.93, pauses: [0, 12, 18, 39], effects: [[20.77, 'send']], shots: [
    select(0, 'question', [-3.67, 0.55], 1.21, left, requester, dissolve),
    select(8.50, 'interpreting', [-1.03, 0.69], 1.21, left, requester),
    select(10.20, 'classification', [-0.06, 1.09], 1.20, '50% 45%', requester),
    select(16.53, 'review', [-0.06, 1.65], 1.20, '50% 45%', requester, {startHold: 2.73}),
    select(20.97, 'matching', [-0.07, 1.20], 1.20, top, requester),
  ]},
  D03: {title: 'Receiving help and Collective Wisdom', seconds: 33.77, pauses: [0, 0, 114, 15, 27], effects: [], shots: [
    select(0, 'invite1', [-0.14, 1.17], 1.20, top, 'Helper 01', dissolve),
    select(5.97, 'accepted', [-0.44, 3.10], 1.20, top, 'Helper 01', {covers: ['reply1']}),
    select(9.57, 'reply2', [-0.52, 1.24], 1.20, top, 'Helper 02', dissolve),
    select(11.67, 'reply3', [-0.53, 1.23], 1.20, top, 'Helper 03', dissolve),
    select(13.77, 'originals', [-0.14, 1.25], 1.17, top, requester, dissolve),
    select(18.67, 'summarizing', [-0.24, 0.53], 1.17, top, requester),
    select(19.43, 'summary', [-0.10, 1.21], 1.17, top, requester),
    select(28.17, 'resolve_action', [-0.04, 2.07], 1.10, bottom, requester, {startHold: 0.58}),
    select(30.90, 'resolved', [-0.08, 1.19], 1.17, top, requester),
  ]},
  D04: {title: 'Beyond academic help', seconds: 27.30, head: 9, pauses: [11, 89, 114], effects: [], shots: [
    select(0, 'academic_form', [-0.43, 3.17], 1.14, center, requester, {...dissolve, context: 'Academic', covers: ['academic']}),
    select(4.90, 'hackathon_form', [-0.43, 2.98], 1.14, center, requester, {...dissolve, context: 'Hackathon Team', covers: ['hackathon_match']}),
    select(7.83, 'hackathon_interest', [-0.49, 1.19], 1.16, top, companion, {...dissolve, context: 'Hackathon Team'}),
    select(9.33, 'hackathon_consent', [0.46, 2.91], 1.14, '56% 55%', requester, {...dissolve, context: 'Hackathon Team', covers: ['hackathon_confirmed']}),
    select(12.30, 'ride_form', [-0.42, 3.19], 1.14, center, requester, {...dissolve, context: 'Ride Sharing', covers: ['ride_match']}),
    select(15.80, 'ride_interest', [-0.49, 1.16], 1.16, top, companion, {...dissolve, context: 'Ride Sharing'}),
    select(17.60, 'ride_consent', [-0.12, 2.74], 1.14, top, requester, {...dissolve, context: 'Ride Sharing'}),
    select(21.37, 'connections', [-0.21, 1.23], 1.14, top, requester),
  ]},
};

function retimeNarration(track, head, pauses, total, destination) {
  assert.equal(pauses.length, track.beats.length - 1);
  const adjusted = [];
  const trims = [];
  let offset = head;
  let sampleIn = 0;
  for (const [index, beat] of track.beats.entries()) {
    adjusted.push({...beat, start: beat.start + offset / fps, cue: beat.cue + offset / fps, end: beat.end + offset / fps});
    const next = track.beats[index + 1];
    const sampleOut = next ? Math.round((beat.end + next.start) * 24000) : track.frames * 1600;
    const padSamples = (pauses[index] ?? 0) * 1600;
    trims.push(`[s${index}]atrim=start_sample=${sampleIn}:end_sample=${sampleOut},asetpts=PTS-STARTPTS${padSamples ? `,apad=pad_len=${padSamples}` : ''}[a${index}]`);
    sampleIn = sampleOut;
    offset += pauses[index] ?? 0;
  }
  assert(adjusted.at(-1).end < total / fps, `${track.id} narration overruns the scene`);
  const directPath = join(voice, `${track.id}.wav`);
  const source = existsSync(directPath) ? directPath : join(voice, 'scene-narration', `${track.id}.wav`);
  const pads = trims.map((_, index) => `[s${index}]`).join('');
  const inputs = trims.map((_, index) => `[a${index}]`).join('');
  const filter = [`[0:a]asplit=${trims.length}${pads}`, ...trims,
    `${inputs}concat=n=${trims.length}:v=0:a=1${head ? `,adelay=${head * 1600}S` : ''},apad,atrim=end_sample=${total * 1600}[out]`].join(';');
  run(ffmpeg, ['-v', 'error', '-y', '-i', source, '-filter_complex', filter, '-map', '[out]',
    '-c:a', 'pcm_s16le', publicPath(destination)]);
  return adjusted.map((beat, index) => ({...beat, hold: (adjusted[index + 1]?.start ?? total / fps) - beat.end}));
}

const prettyJson = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
mkdirSync(publicPath(selected), {recursive: true});
mkdirSync(publicPath(voiceDestination), {recursive: true});
mkdirSync(output, {recursive: true});
const durations = new Map();
const files = {};
const sync = [];
let startFrame = 0;
let previous;
const scenes = tracks.map((track) => {
  const {id} = track;
  const {title, shots, seconds: duration, head = 0, pauses, effects} = plan[id];
  const total = Math.round(duration * fps);
  const seconds = total / fps;
  const shotRecords = shots.map((shot, index) => {
    const marker = markers[shot.evidence];
    assert(marker, `${id} requires captured state ${shot.evidence}`);
    const from = Math.round(shot.at * fps);
    const next = shots[index + 1];
    const length = (next ? Math.round(next.at * fps) : total) - from;
    assert(length > 0, `${id} shot ${index + 1} length`);
    const raw = join(capture, 'raw', marker.filename);
    if (!durations.has(raw)) durations.set(raw, Number(probe(raw).streams[0].duration));
    const sourceFrom = Math.max(0, marker.source + shot.window[0]);
    const startHold = shot.startHold ?? 0;
    const sourceTo = Math.min(durations.get(raw), sourceFrom + length / fps - startHold, marker.source + shot.window[1]);
    assert(sourceTo - sourceFrom >= 0.17, `${shot.evidence} source range: ${sourceFrom}–${sourceTo}`);
    const asset = `${selected}/${id}-${String(index + 1).padStart(2, '0')}.mp4`;
    const fit = 'scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0xF8F7F4';
    run(ffmpeg, ['-v', 'error', '-y', '-ss', String(sourceFrom), '-i', raw, '-an',
      '-vf', `trim=duration=${sourceTo - sourceFrom},setpts=PTS-STARTPTS,fps=30,tpad=start_mode=clone:start_duration=${startHold}:stop_mode=clone:stop_duration=${length / fps},${fit},format=yuv420p`,
      '-frames:v', String(length), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-movflags', '+faststart', publicPath(asset)]);
    let transition;
    if (shot.dissolve && previous) {
      const asset = previous.asset.replace(/\.mp4$/u, '-hold.jpg');
      const at = (previous.length - 1) / fps;
      run(ffmpeg, ['-v', 'error', '-y', '-ss', String(at), '-i', publicPath(previous.asset), '-frames:v', '1', '-q:v', '2', publicPath(asset)]);
      transition = {asset, zoom: previous.zoom, origin: previous.origin, frames: dissolveFrames, fromPerspective: previous.perspective};
    }
    previous = {asset, length, zoom: shot.zoom, origin: shot.origin, perspective: shot.perspective};
    const related = (shot.covers ?? []).map(key => ({evidence: key, ...markers[key]}));
    return {from, length, asset, transition, related, perspective: shot.perspective, context: shot.context, zoom: shot.zoom, origin: shot.origin,
      evidence: shot.evidence, sourceFile: marker.filename, sourceFrom, sourceTo, startHold, expected: marker.expected, observed: marker.observed};
  });
  const ai = `${voiceDestination}/${id}.wav`;
  const beats = retimeNarration(track, head, pauses, total, ai);
  files[id] = shotRecords;
  for (const beat of beats) {
    const start = startFrame / fps + beat.start;
    const end = startFrame / fps + beat.end;
    const visible = shotRecords.filter(shot => shot.from / fps < beat.end && (shot.from + shot.length) / fps > beat.start);
    sync.push({scene: id, text: beat.text, audioStart: start, audioEnd: end, footage: visible.map((shot) => ({
      ...shot, editStart: (startFrame + shot.from) / fps, editEnd: (startFrame + shot.from + shot.length) / fps,
    }))});
  }
  const scene = {id, title, deck: '', chapter: '05', startFrame, duration: seconds, adjust: [0, 12], speaker: '',
    ai, human: `voiceover/human/${id}.wav`, visualCues: shotRecords.map(({from}) => from / fps),
    subtitles: beats.map(({start, text}) => [start, text]), beats, effects};
  console.log(`${id} · ${seconds.toFixed(3)}s · ${shotRecords.length} recorded viewport cuts`);
  startFrame += total;
  return scene;
});
prettyJson(join(video, 'src/timeline/live-demo.json'), scenes);
prettyJson(join(video, 'src/timeline/live-demo-shots.json'), files);
prettyJson(join(output, 'umate-live-demo-sync.json'), sync);
prettyJson(join(output, 'voice-timing.json'), scenes.map(({id, startFrame, duration, beats}) => ({id, startFrame, duration, beats})));
console.log(`${startFrame} frames · ${(startFrame / fps).toFixed(3)}s`);
