import {accessSync, chmodSync, constants, statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import ffmpegPkg from '@ffmpeg-installer/ffmpeg';
import ffprobePkg from '@ffprobe-installer/ffprobe';

// AI voice speed multiplier (1.25x by default). Set UMATE_SPEED=1 for the old pace.
export const speed = Number(process.env.UMATE_SPEED || 1.25);
export const rated = (wordsPerMinute) => Math.round(wordsPerMinute * speed);
export const video = fileURLToPath(new URL('../', import.meta.url));
export const publicPath = (path) => resolve(video, 'public', path);
export const output = (path) => resolve(video, 'out', path);
export const ffmpeg = process.env.FFMPEG_BIN || ffmpegPkg.path;
export const ffprobe = process.env.FFPROBE_BIN || ffprobePkg.path;
export const run = (tool, args, {capture = true} = {}) => {
  const result = spawnSync(tool, args, {
    cwd: video, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${tool} failed: ${result.stderr ?? result.status}`);
  return result.stdout;
};
export function probe(file) {
  if (!process.env.FFPROBE_BIN) {
    try { accessSync(ffprobe, constants.X_OK); }
    catch { chmodSync(ffprobe, statSync(ffprobe).mode | 0o100); }
  }
  return JSON.parse(run(ffprobe, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]));
}
export const sceneManifest = fileURLToPath(new URL('../src/timeline/scenes.json', import.meta.url));
