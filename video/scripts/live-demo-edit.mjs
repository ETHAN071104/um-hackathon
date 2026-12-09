import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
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
const GAP = 0.6, DWELL = 1.9, LEAD = 0.35, TAIL = 0.7;
/* Which narration line each recorded moment belongs to. A moment changes on screen when its line begins. */
const BEAT_OF = {
  D01: {home: 0, registration: 1, experience: 1, analyzing: 2, ai_profile: 2, profile_review: 3, manual: 3, availability_paused: 4},
  D02: {cat_tech: 0, cat_academic: 0, cat_career: 0, question: 1, interpreting: 2, classification: 3, review: 4, delivery: 5, matching: 5},
  D03: {invite1: 0, accepted1: 2, reply2: 2, reply3: 2, arrival: 3, responses: 3, meet_form: 4, meet_sent: 4,
    chat_open: 4, chat_sent: 4, summary_button: 5, summarizing: 5, summary: 5, resolve_action: 6, highfive: 6},
  D04: {team_form: 0, team_roles: 0, hackathon_match: 1, hackathon_interest: 1, hackathon_consent: 2, connections: 2},
};
/* window = seconds before/after the recorded moment to use; min = least screen time; focus = recorded element to push in on. */
const shot = (evidence, window, options = {}) => ({evidence, window, id: options.id ?? evidence, ...options});
const newStudent = 'New student';
const requester = 'Requester';
const companion = 'Companion';
const dissolve = {dissolve: true};
const plan = {
  D01: {title: 'Registration and student profile', shots: [
    shot('home', [-0.5, 5]),
    shot('registration', [-1.6, 6], {perspective: newStudent, covers: ['registered', 'login']}),
    shot('experience', [-3.6, 6], {perspective: newStudent}),
    shot('analyzing', [-1.5, 6], {perspective: newStudent}),
    shot('ai_profile', [-0.3, 6], {perspective: newStudent}),
    shot('profile_review', [-0.4, 5], {perspective: newStudent, covers: ['profile_saved']}),
    shot('manual', [-0.6, 5], {perspective: newStudent, covers: ['manual_review']}),
    shot('availability_paused', [-0.5, 8], {perspective: newStudent, focus: 'availability_paused', min: 3.0, covers: ['availability', 'availability_saved']}),
  ]},
  D02: {title: 'Asking for help and matching', shots: [
    shot('cat_tech', [-1.9, 2.5], {perspective: requester, min: 1.8}),
    shot('cat_academic', [-1.9, 2.5], {perspective: requester, min: 1.8}),
    shot('cat_career', [-1.9, 2.5], {perspective: requester, min: 1.8}),
    shot('question', [-3.7, 4], {perspective: requester}),
    shot('interpreting', [-1.5, 6], {perspective: requester}),
    shot('classification', [-0.4, 7], {perspective: requester, focus: 'classification'}),
    shot('review', [-0.3, 5], {perspective: requester}),
    shot('delivery', [-0.3, 6], {perspective: requester, focus: 'delivery', min: 2.9}),
    shot('matching', [-0.6, 5], {perspective: requester, focus: 'matching'}),
  ]},
  D03: {title: 'Receiving help and Collective Wisdom', shots: [
    shot('invite1', [-0.7, 11.5], {perspective: 'Helper 01', min: 5.4, speed: 1.1, covers: ['accepted1', 'reply1']}),
    shot('reply2', [-4.4, 0.8], {perspective: 'Helper 02', min: 1.8, speed: 1.7, covers: ['accepted2']}),
    shot('reply3', [-4.4, 0.8], {perspective: 'Helper 03', min: 1.8, speed: 1.7, optional: true, covers: ['accepted3']}),
    shot('arrival', [-1.8, 4], {perspective: requester, min: 1.8}),
    shot('responses', [-0.3, 5.0], {perspective: requester, focus: 'responses', min: 2.5}),
    shot('chat_open', [-1.8, 3.2], {perspective: requester, min: 2.0}),
    shot('chat_sent', [-3.0, 4], {perspective: requester, min: 1.9}),
    shot('meet_form', [-1.0, 3.4], {perspective: requester, focus: 'meet_form', min: 2.0}),
    shot('meet_sent', [-1.6, 3.4], {perspective: requester, focus: 'meet_sent', min: 2.0}),
    shot('summary_button', [-1.7, 3.5], {perspective: requester, focus: 'summary_button', min: 2.3}),
    shot('summarizing', [-0.2, 4.5], {perspective: requester, min: 1.8}),
    shot('summary', [-0.3, 5], {perspective: requester, focus: 'summary', min: 2.7}),
    shot('resolve_action', [-1.7, 3], {perspective: requester, min: 2.0}),
    shot('highfive', [-0.2, 4.5], {perspective: requester, focus: 'highfive', min: 2.5}),
  ]},
  D04: {title: 'Finding teammates', shots: [
    shot('team_form', [-3.4, 4.5], {perspective: requester, context: 'Hackathon Team', min: 2.5}),
    shot('team_roles', [-2.8, 4], {perspective: requester, context: 'Hackathon Team', min: 2.3}),
    shot('hackathon_match', [-0.5, 4], {perspective: requester, context: 'Hackathon Team'}),
    shot('hackathon_interest', [-0.4, 4], {perspective: companion, context: 'Hackathon Team'}),
    shot('hackathon_consent', [-0.5, 4], {perspective: requester, context: 'Hackathon Team'}),
    shot('connections', [-0.3, 5], {perspective: requester}),
  ]},
};

/* Fixed 16:9 crop that drops the page's top bar (it carries dev-only account switchers and would otherwise be cut mid-word),
 * plus a pixel scan of where the page content actually sits so the camera can frame it. */
const CROP = {x: 75, y: 84, w: 1770, h: 996};
function contentCrop(raw, from, to) {
  const length = Math.max(0.2, to - from), FW = 480, FH = 270, K = 4, bg = [248, 247, 244];
  const result = spawnSync(ffmpeg, ['-v', 'error', '-ss', String(from), '-t', String(length), '-i', raw,
    '-vf', `fps=2.5,scale=${FW}:${FH}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {maxBuffer: 256 * 1024 * 1024});
  if (result.status !== 0 || !result.stdout.length) return {...CROP};
  const data = result.stdout, size = FW * FH * 3;
  let x0 = FW, y0 = FH, x1 = -1, y1 = -1;
  for (let f = 0; f + size <= data.length; f += size) {
    for (let y = Math.ceil(CROP.y / K); y < FH; y++) for (let x = Math.ceil(CROP.x / K); x < Math.floor((CROP.x + CROP.w) / K); x++) {
      const i = f + (y * FW + x) * 3;
      if (Math.max(Math.abs(data[i] - bg[0]), Math.abs(data[i + 1] - bg[1]), Math.abs(data[i + 2] - bg[2])) > 14) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return {...CROP};
  return {...CROP, content: {x: x0 * K, y: y0 * K, w: (x1 - x0 + 1) * K, h: (y1 - y0 + 1) * K}};
}

/* Push-in target: the element the capture script was pointing at when it recorded a state (result card, status, button).
 * The recorded box is in source-frame pixels; this returns it padded and converted to clip coordinates. */
function focusBox(marker, box) {
  const target = marker.viewportBox;
  if (!target) return null;
  const [tx, ty, tw, th] = target;
  const w = Math.max(tw + 320, 760), h = Math.max(th + 220, 400);
  const x = Math.min(1920 - w, Math.max(0, tx + tw / 2 - w / 2)), y = Math.min(1080 - h, Math.max(0, ty + th / 2 - h / 2));
  const sx = 1920 / box.w, sy = 1080 / box.h;
  const cx = Math.max(0, (x - box.x) * sx), cy = Math.max(0, (y - box.y) * sy);
  const cw = Math.min(1920 - cx, w * sx), ch = Math.min(1080 - cy, h * sy);
  if (cw > 1500 || ch > 850) return null;
  return {x: Math.round(cx), y: Math.round(cy), w: Math.round(cw), h: Math.round(ch)};
}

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
  const {title} = plan[id];
  const head = 0;
  /* Voice-driven pacing: every cut follows the narration. A screen changes when its sentence begins, each screen stays long enough to be read,
   * and the gap after a sentence grows when the next sentence needs several screens. */
  const beatOf = BEAT_OF[id];
  const minOf = (shot) => shot.min ?? DWELL;
  const shotsIn = plan[id].shots.filter(shot => shot.id in beatOf && (markers[shot.evidence] || !shot.optional));
  assert(shotsIn.every(shot => markers[shot.evidence]), `${id} is missing captured moments`);
  const beatCount = track.beats.length;
  const perBeat = Array.from({length: beatCount}, (_, b) => shotsIn.filter(shot => beatOf[shot.id] === b));
  const pauses = [];
  const starts = [];
  let shift = head / fps;
  for (const [b, beat] of track.beats.entries()) {
    starts.push(beat.start + shift);
    const next = track.beats[b + 1];
    if (!next) break;
    const speaking = beat.end - beat.start, natural = next.start - beat.end;
    const need = Math.max(GAP - natural, perBeat[b].reduce((sum, shot) => sum + minOf(shot), 0) - speaking - natural, 0);
    const padFrames = Math.round(need * fps);
    pauses.push(padFrames);
    shift += padFrames / fps;
  }
  const lastBeat = track.beats.at(-1);
  const lastEnd = lastBeat.end + shift;
  const tail = Math.max(TAIL, perBeat[beatCount - 1].reduce((sum, shot) => sum + minOf(shot), 0) - (lastBeat.end - lastBeat.start));
  const total = Math.ceil((lastEnd + tail) * fps);
  const seconds = total / fps;
  const shots = shotsIn.map((shot, position) => {
    const b = beatOf[shot.id];
    const group = perBeat[b];
    const windowStart = b === 0 ? 0 : starts[b] - LEAD;
    const windowEnd = b + 1 < beatCount ? starts[b + 1] - LEAD : seconds;
    const total = group.reduce((sum, item) => sum + minOf(item), 0);
    const before = group.slice(0, group.indexOf(shot)).reduce((sum, item) => sum + minOf(item), 0);
    return {...shot, at: position === 0 ? 0 : windowStart + before / total * (windowEnd - windowStart)};
  });
  const effects = id === 'D02' ? [[(shots.find(shot => shot.evidence === 'delivery')?.at ?? 0) + 0.3, 'send']] : [];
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
    const speed = shot.speed ?? 1;
    const sourceTo = Math.min(durations.get(raw), sourceFrom + (length / fps - startHold) * speed, marker.source + shot.window[1]);
    assert(sourceTo - sourceFrom >= 0.17, `${shot.evidence} source range: ${sourceFrom}–${sourceTo}`);
    const asset = `${selected}/${id}-${String(index + 1).padStart(2, '0')}.mp4`;
    const box = contentCrop(raw, sourceFrom, sourceTo);
    const fit = `crop=${box.w}:${box.h}:${box.x}:${box.y},scale=1920:1080:flags=lanczos`;
    console.log(`  ${id} ${shot.evidence} crop ${box.w}x${box.h} at ${box.x},${box.y}`);
    run(ffmpeg, ['-v', 'error', '-y', '-ss', String(sourceFrom), '-i', raw, '-an',
      '-vf', `trim=duration=${sourceTo - sourceFrom},setpts=(PTS-STARTPTS)/${speed},fps=30,tpad=start_mode=clone:start_duration=${startHold}:stop_mode=clone:stop_duration=${length / fps},${fit},format=yuv420p`,
      '-frames:v', String(length), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-movflags', '+faststart', publicPath(asset)]);
    let transition;
    if (shot.dissolve && previous) {
      const asset = previous.asset.replace(/\.mp4$/u, '-hold.jpg');
      const at = (previous.length - 1) / fps;
      run(ffmpeg, ['-v', 'error', '-y', '-ss', String(at), '-i', publicPath(previous.asset), '-frames:v', '1', '-q:v', '2', publicPath(asset)]);
      transition = {asset, zoom: previous.zoom, origin: previous.origin, frames: dissolveFrames, fromPerspective: previous.perspective};
    }
    const k = {x: 1920 / box.w, y: 1080 / box.h};
    const content = box.content ? {x: Math.max(0, Math.round((box.content.x - box.x) * k.x)), y: Math.max(0, Math.round((box.content.y - box.y) * k.y)),
      w: Math.round(box.content.w * k.x), h: Math.round(box.content.h * k.y)} : undefined;
    const focusSource = shot.focus && markers[shot.focus]?.filename === marker.filename ? shot.focus : undefined;
    const focus = focusSource ? focusBox(markers[focusSource], box) : null;
    const focusAt = focusSource ? Math.max(0, Math.round((markers[focusSource].source - sourceFrom + startHold) * fps)) : 0;
    if (focus) console.log(`  ${id} ${focusSource} focus ${focus.w}x${focus.h} at ${focus.x},${focus.y}`);
    previous = {asset, length, zoom: 1, origin: center, perspective: shot.perspective};
    const related = (shot.covers ?? []).map(key => ({evidence: key, ...markers[key]}));
    return {from, length, asset, transition, related, perspective: shot.perspective, context: shot.context, zoom: 1, origin: center,
      evidence: shot.evidence, sourceFile: marker.filename, sourceFrom, sourceTo, startHold, expected: marker.expected, observed: marker.observed,
      focus: focus ?? undefined, focusAt: focus ? focusAt : undefined, content};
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
const helperFile = join(capture, 'helpers.json');
if (existsSync(helperFile)) copyFileSync(helperFile, join(video, 'src/timeline/live-demo-helpers.json'));
prettyJson(join(video, 'src/timeline/live-demo.json'), scenes);
prettyJson(join(video, 'src/timeline/live-demo-shots.json'), files);
prettyJson(join(output, 'umate-live-demo-sync.json'), sync);
prettyJson(join(output, 'voice-timing.json'), scenes.map(({id, startFrame, duration, beats}) => ({id, startFrame, duration, beats})));
console.log(`${startFrame} frames · ${(startFrame / fps).toFixed(3)}s`);
