import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {ffmpeg, probe, rated, run, video} from './media.mjs';

const destination = resolve(process.argv[2]);
mkdirSync(destination, {recursive: true});
const script = JSON.parse(readFileSync(join(video, 'src/timeline/live-demo-script.json'), 'utf8'));
const only = process.argv[3];
const entries = Object.entries(script).filter(([id]) => !only || id === only);
assert(entries.length > 0, `Unknown live demo scene: ${only}`);
const voice = process.env.UMATE_VOICE || 'Daniel';
const rate = rated(123);
const temp = mkdtempSync(join(tmpdir(), 'umate-demo-voice-'));
const detectedSilences = (input) => {
  const result = spawnSync(ffmpeg, ['-hide_banner', '-i', input, '-af', 'silencedetect=noise=-43dB:d=0.36', '-f', 'null', '-'], {encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  let from = 0;
  const spans = [];
  for (const match of result.stderr.matchAll(/silence_(start|end): ([\d.]+)/g)) {
    if (match[1] === 'start') from = Number(match[2]);
    else spans.push({from, to: Number(match[2])});
  }
  return spans;
};
try {
  const scenes = entries.map(([id, lines]) => {
    const file = join(temp, `${id}.aiff`);
    const voiceText = lines.map(line => line.replaceAll('UMate', 'You Mate').replaceAll('AI', 'A I').replaceAll('UM Main Gate', 'U M Main Gate').replaceAll('LRT', 'L R T')).join(' [[slnc 390]] ');
    run('/usr/bin/say', ['-v', voice, '-r', String(rate), '-o', file, voiceText]);
    const duration = Number(probe(file).format.duration);
    const silences = detectedSilences(file);
    const breaks = silences.filter(({from, to}) => from > 0.25 && to < duration - 0.12);
    assert.equal(breaks.length, lines.length - 1, `${id} speech divisions: ${JSON.stringify(silences)} (duration ${duration})`);
    const leadFrames = id === 'D01' ? 24 : 4;
    const lead = leadFrames / 30;
    const lastSilence = silences.at(-1);
    const speechEnd = lastSilence && lastSilence.to > duration - 0.025 ? lastSilence.from : duration;
    const tail = id === 'D04' ? 0.9 : 0.48;
    const frames = Math.ceil((lead + duration + tail) * 30);
    const beats = lines.map((text, index) => {
      const start = lead + (breaks[index - 1]?.to ?? 0);
      const end = lead + (breaks[index]?.from ?? speechEnd);
      return {text, rate, start, cue: start, end, audioSeconds: end - start, words: text.split(/\s+/).length,
        hold: lead + (breaks[index]?.to ?? frames / 30 - lead) - end};
    });
    run(ffmpeg, ['-v', 'error', '-y', '-i', file, '-af', `aresample=48000,adelay=${leadFrames * 1600}S,volume=0.82,apad,atrim=end_sample=${frames * 1600}`,
      '-c:a', 'pcm_s16le', join(destination, `${id}.wav`)]);
    console.log(`${id} · ${duration.toFixed(3)}s take · ${beats.reduce((sum, b) => sum + b.audioSeconds, 0).toFixed(3)}s speech · ${(frames / 30).toFixed(3)}s minimum window`);
    return {id, beats, frames, takeSeconds: duration};
  });
  writeFileSync(join(destination, 'voice-timing.json'), JSON.stringify(scenes, null, 2) + '\n');
} finally {
  rmSync(temp, {recursive: true, force: true});
}
