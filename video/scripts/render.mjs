import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {availableParallelism} from 'node:os';
import {parseArgs} from 'node:util';
import {bundle} from '@remotion/bundler';
import {openBrowser, selectComposition, renderMedia, renderStill} from '@remotion/renderer';
import {ffmpeg, output, probe, publicPath, run, sceneManifest, video} from './media.mjs';

const {positionals: [mode = 'all'], values: options} = parseArgs({allowPositionals: true, options: {
  props: {type: 'string'}, scene: {type: 'string'}, reuse: {type: 'boolean'}, 'full-audio': {type: 'boolean'}, chapters: {type: 'boolean'}, 'chapter-story': {type: 'boolean'}, features: {type: 'boolean'}, natural: {type: 'boolean'}, questions: {type: 'boolean'}, 'output-dir': {type: 'string'},
  'opening-reveal': {type: 'boolean'},
  'question-problem': {type: 'boolean'}, 'with-opening': {type: 'boolean'},
  introduction: {type: 'boolean'},
  'social-impact': {type: 'boolean'},
  'live-demo': {type: 'boolean'},
}});
const modes = ['all', 'preview', 'clean', 'instrumental', 'stem-ai', 'stem-music', 'stem-sfx', 'human', 'stills', 'layout', 'overlay'];
if (!modes.includes(mode)) throw new Error(`Use one of: ${modes.join(', ')}`);
if (options['full-audio'] && !mode.startsWith('stem-')) throw new Error('--full-audio applies to stems');
if (options.scene && options['full-audio']) throw new Error('Choose a scene or the full storyboard timeline');
const story = Boolean(options['chapter-story']);
const opening = Boolean(options['opening-reveal']);
const problem = Boolean(options['question-problem']);
const continuity = Boolean(options['with-opening']);
const introduction = Boolean(options.introduction);
const impact = Boolean(options['social-impact']);
const liveDemo = Boolean(options['live-demo']);
const teamOnly = mode === 'layout' || mode === 'overlay';
if ([options.chapters, story, options.features, options.natural, options.questions, opening, problem, introduction, impact, liveDemo].filter(Boolean).length > 1) throw new Error('Choose one rendition');
if ((options.chapters || story || opening || problem || introduction || impact || liveDemo) && options['full-audio']) throw new Error('Choose a standalone rendition or the full storyboard stem');
if (teamOnly && (!introduction || options.scene)) throw new Error('Use layout or overlay with --introduction to export the team scene');
if (continuity && (!problem || options.scene)) throw new Error('--with-opening applies to the complete question chapter');
if (opening && ['human', 'stem-ai'].includes(mode)) throw new Error('The opening has no narration track');
const openingManifest = join(video, 'src/timeline/opening-reveal.json');
const manifest = opening ? openingManifest : problem ? join(video, 'src/timeline/question-problem.json')
  : introduction ? join(video, 'src/timeline/introduction.json')
  : impact ? join(video, 'src/timeline/social-impact.json')
  : liveDemo ? join(video, 'src/timeline/live-demo.json')
  : story ? join(video, 'src/timeline/chapter-story.json') : options.chapters ? join(video, 'src/timeline/chapters.json')
  : options.questions ? join(video, 'src/timeline/technical-questions.json')
    : options.natural ? join(video, 'src/timeline/natural-pace.json')
    : options.features ? join(video, 'src/timeline/features.json') : sceneManifest;
const allScenes = JSON.parse(readFileSync(manifest, 'utf8'));
if (continuity) allScenes.unshift(...JSON.parse(readFileSync(openingManifest, 'utf8')));
const visual = opening ? 'UMateOpeningReveal' : problem ? continuity ? 'UMateOpeningAndQuestion' : 'UMateQuestionProblem'
  : introduction ? mode === 'layout' ? 'UMateTeamLayout' : mode === 'overlay' ? 'UMateTeamTypographyOverlay' : 'UMateIntroduction'
  : impact ? 'UMateSocialImpact'
  : liveDemo ? 'UMateLiveDemonstration'
  : story ? 'Chapters07To09Story' : options.chapters ? 'Chapters07To09' : options.questions ? 'TechnicalQuestions' : options.natural ? 'NaturalPaceTechnical'
  : options.features ? 'FeatureDrivenTechnical' : 'CodeExplanation';
const audioDefaults = JSON.parse(readFileSync(join(video, 'src/audio/defaults.json'), 'utf8'));
const custom = options.props ? JSON.parse(readFileSync(resolve(options.props), 'utf8')) : {};
const selectedScene = teamOnly ? 'I02' : options.scene;
const scenes = selectedScene ? allScenes.filter(({id}) => id === selectedScene) : allScenes;
if (!scenes.length) throw new Error('Unknown scene');
const measured = Boolean(story || problem || introduction || impact || liveDemo || options.natural || options.questions);
const props = {...custom, naturalPace: measured, questionTransitions: Boolean(options.questions), fullTimeline: Boolean(options['full-audio']),
  chapterStory: story || Boolean(options.questions && options['full-audio']),
  teamLayoutGuide: mode === 'layout', teamOverlay: mode === 'overlay',
  selection: !opening && !options.chapters && !options.features && !measured && scenes.length === allScenes.length ? [] : scenes.map(({id}) => id),
  ...((options.features || options.natural) && options['full-audio'] ? {timing: {E02: 49, ...custom.timing}} : {}),
  audio: {...audioDefaults, ...custom.audio}};
const label = options.scene ? `-${options.scene}` : options['full-audio'] ? '-storyboard' : '';
const chapterNames = {
  'technical-clean': 'clean', 'technical-ai': 'preview-ai', 'technical-instrumental': 'instrumental',
  'technical-human': 'human', 'stem-ai': 'narration', 'stem-music': 'music', 'stem-sfx': 'sfx',
  'technical-captions': 'captions', 'human-captions': 'human-captions',
};
const featureNames = {...chapterNames, 'technical-ai': 'ai'};
const openingNames = {...chapterNames, 'technical-ai': 'preview'};
const location = options['output-dir'] ? (name) => resolve(options['output-dir'], name)
  : liveDemo ? (name) => output(`live-demo/${name}`) : output;
const out = (name, suffix) => opening ? location(`umate-opening-reveal-${openingNames[name]}${label}.${suffix}`) : problem
  ? location(`umate-question${continuity ? '-continuity' : ''}-${chapterNames[name]}${label}.${suffix}`) : introduction
  ? location(`umate-introduction-${chapterNames[name]}${label}.${suffix}`) : impact
  ? location(`umate-social-impact-${chapterNames[name]}${label}.${suffix}`) : liveDemo
  ? location(`umate-live-demo-${chapterNames[name]}${label}.${suffix}`) : story
  ? location(`chapters-07-09-story-${chapterNames[name]}${label}.${suffix}`) : options.chapters
  ? location(`chapters-07-09-${chapterNames[name]}${label}.${suffix}`)
  : options.questions ? location(`umate-technical-questions-${featureNames[name]}${label}.${suffix}`)
  : options.natural ? location(`umate-technical-natural-pace-${featureNames[name]}${label}.${suffix}`)
  : options.features ? location(`umate-technical-feature-driven-${featureNames[name]}${label}.${suffix}`)
  : location(`umate-${name}${label}.${suffix}`);
const cleanFile = out('technical-clean', 'mp4');
const noAudio = {
  ...props.audio, narrationSource: 'none', musicEnabled: false, soundEffectsEnabled: false, recordingAudioEnabled: false,
};
const tag = process.env.REMOTION_BROWSER || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '');
const browserOptions = tag && existsSync(tag) ? {browserExecutable: tag, chromeMode: 'chrome-for-testing'} : {};
const concurrency = Number(process.env.REMOTION_CONCURRENCY || Math.min(6, availableParallelism()));
if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('REMOTION_CONCURRENCY must be a positive integer');

function verifyVoice(source) {
  for (const scene of scenes) {
    if (impact && !scene[source]) continue;
    if (source === 'human' && scene.id === 'I02' && useTeamAudio) continue;
    const presenterAudio = source === 'human' && liveDemo && custom.liveDemoPresenterAudio;
    const presenterPath = `recordings/live-demo/presenter/${scene.id}.wav`;
    const path = presenterAudio && existsSync(publicPath(presenterPath)) ? presenterPath : scene[source];
    const file = publicPath(path);
    if ((story || problem) && !scene.subtitles.length && (source === 'ai' || !existsSync(file))) continue;
    if (!existsSync(file)) throw new Error(`Supply ${path} before rendering this version.`);
    const seconds = Number(probe(file).format.duration);
    if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`Unreadable narration: ${scene[source]}`);
    const slot = custom.timing?.[scene.id] ?? scene.duration;
    if (source === 'human' && seconds > slot + 0.001) {
      throw new Error(`${scene.id} human recording is ${seconds.toFixed(2)}s and the slot is ${slot}s. Adjust its timing in the props file.`);
    }
  }
}
const usePresenterAudio = problem && Boolean(custom.presenter?.audioEnabled);
if (usePresenterAudio && ['all', 'preview', 'human'].includes(mode)) {
  const file = publicPath(custom.presenter.path ?? 'presenter/question.mp4');
  if (!existsSync(file) || !probe(file).streams.some(({codec_type}) => codec_type === 'audio')) {
    throw new Error('Supply a presenter video with an audio track or turn off presenter audio.');
  }
}
if (!opening && ['all', 'preview', 'stem-ai'].includes(mode)) verifyVoice('ai');
const teamRecording = introduction && custom.teamMedia?.find(item =>
  item.kind === 'presenter' && item.visible !== false && item.audioEnabled && existsSync(publicPath(item.path)));
const teamScene = scenes.find(({id}) => id === 'I02');
const teamSource = teamRecording && teamScene && ['all', 'preview', 'human'].includes(mode)
  ? probe(publicPath(teamRecording.path)) : null;
if (teamSource && !teamSource.streams.some(({codec_type}) => codec_type === 'audio')) {
  throw new Error('The selected team presenter video has no audio track.');
}
const teamVoiceStart = Math.max(0, Math.round(teamRecording?.startFrame ?? 0));
const teamVoiceEnd = Math.min(Math.round(Number(custom.timing?.I02 ?? teamScene?.duration) * 30), Math.round(teamRecording?.endFrame ?? Infinity));
const useTeamAudio = Boolean(teamSource && teamVoiceStart < teamVoiceEnd
  && Math.max(0, Math.round(teamRecording.sourceStartFrame ?? 0)) < Math.round(Number(teamSource.format.duration) * 30));
if (mode === 'human' && !usePresenterAudio) verifyVoice('human');

mkdirSync(location('.'), {recursive: true});
run(process.execPath, [join(video, 'scripts/evidence.mjs')]);
const temp = mkdtempSync(join(tmpdir(), 'umate-remotion-'));
let browser;
try {
  const serveUrl = await bundle({entryPoint: join(video, 'src/index.tsx'), outDir: join(temp, 'bundle'), publicDir: join(video, 'public')});
  browser = await openBrowser('chrome', {...browserOptions, logLevel: 'warn'});
  const inspect = (id, audio = noAudio, extra = {}) => {
    const inputProps = {...props, ...extra, audio};
    return selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser, logLevel: 'warn'})
      .then((composition) => ({composition, inputProps}));
  };
  async function render(id, audio, file, codec, extra = {}) {
    const {composition, inputProps} = await inspect(id, audio, extra);
    let printed = -10;
    await renderMedia({
      serveUrl, composition, inputProps, puppeteerInstance: browser, codec, outputLocation: file,
      ...(codec === 'h264' ? {muted: true, crf: 17, x264Preset: 'veryfast', imageFormat: 'jpeg', jpegQuality: 95, pixelFormat: 'yuv420p', colorSpace: 'bt709'}
        : codec === 'prores' ? {muted: true, proResProfile: '4444', imageFormat: 'png', pixelFormat: 'yuva444p10le'} : {enforceAudioTrack: true}),
      concurrency, sampleRate: 48000, logLevel: 'warn',
      onProgress: ({progress}) => {
        const percent = Math.floor(progress * 100);
        if (percent >= printed + 10 || percent === 100 && printed !== 100) {
          console.log(`${file.split('/').at(-1)} · ${percent}%`);
          printed = percent;
        }
      },
    });
    return composition;
  }

  async function exportAudio(audio, name, destination, presenterAudio = false, teamAudio = false, demoPresenterAudio = false) {
    const intermediate = join(temp, `raw-${name}.wav`);
    const {durationInFrames, fps} = await render('AudioTimeline', audio, intermediate, 'wav',
      {presenter: {...props.presenter, audioEnabled: presenterAudio}, liveDemoPresenterAudio: demoPresenterAudio,
        teamMedia: teamAudio ? props.teamMedia : props.teamMedia?.map(item => ({...item, audioEnabled: false}))});
    const duration = durationInFrames / fps;
    run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', intermediate,
      '-af', `apad,atrim=duration=${duration}`, '-ar', '48000', '-c:a', 'pcm_s16le', destination]);
  }

  const clean = async () => {
    if (options.reuse && existsSync(cleanFile)) {
      const actual = probe(cleanFile);
      const {composition} = await inspect(visual);
      const stream = actual.streams.find(({codec_type}) => codec_type === 'video');
      if (Number(stream?.nb_frames) !== composition.durationInFrames || actual.streams.length !== 1) {
        throw new Error('Existing clean MP4 does not match this timeline. Render without --reuse.');
      }
      return;
    }
    const visualAudio = mode === 'human' ? {...noAudio, narrationSource: 'human', narrationVolume: 0} : noAudio;
    await render(visual, visualAudio, cleanFile, 'h264');
  };
  async function mux(source, name) {
    const settings = {...props.audio, narrationSource: source};
    const mix = join(temp, `${name}.wav`);
    await exportAudio(settings, name, mix, source !== 'none' && usePresenterAudio, source !== 'none' && useTeamAudio,
      source === 'human' && liveDemo && Boolean(custom.liveDemoPresenterAudio));
    const seconds = probe(cleanFile).format.duration;
    run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', cleanFile, '-i', mix, '-t', seconds,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out(name, 'mp4')]);
  }

  if (teamOnly) {
    const destination = mode === 'layout' ? 'umate-introduction-layout-review.mp4' : 'umate-introduction-team-overlay.mov';
    await render(visual, noAudio, location(destination), mode === 'layout' ? 'h264' : 'prores');
  } else if (mode === 'stills') {
    const {composition, inputProps} = await inspect(visual);
    let startFrame = 0;
    const review = location(liveDemo ? 'scene-frames' : impact ? 'social-impact-stills' : introduction ? 'introduction-stills' : problem ? 'question-problem-stills' : opening ? 'opening-reveal-stills' : story ? 'chapter-story-review' : options.chapters ? 'chapters-review' : options.questions ? 'question-review'
      : options.natural ? 'natural-pace-review' : options.features ? 'feature-review' : 'frames');
    mkdirSync(review, {recursive: true});
    for (const scene of scenes) {
      const length = Math.round((custom.timing?.[scene.id] ?? scene.duration) * composition.fps);
      const scale = length / (scene.duration * composition.fps);
      const cuts = [...scene.visualCues, scene.duration];
      for (let index = 0; index < cuts.length - 1; index++) {
        const time = cuts[index] + (cuts[index + 1] - cuts[index]) * 0.62;
        const frame = startFrame + Math.round(time * composition.fps * scale);
        const outputLocation = join(review, `${scene.id}-${index + 1}.png`);
        await renderStill({composition, inputProps, serveUrl, puppeteerInstance: browser, frame, output: outputLocation, logLevel: 'warn'});
      }
      startFrame += length;
      console.log(`Reviewed frame renders · ${scene.id}`);
    }
  } else {
    if (['all', 'preview', 'clean', 'instrumental', 'human'].includes(mode)) await clean();
    if (mode === 'preview' || mode === 'all' && !opening) await mux(opening ? 'none' : 'ai', 'technical-ai');
    if (mode === 'all' || mode === 'instrumental') await mux('none', 'technical-instrumental');
    if (mode === 'all' && opening) copyFileSync(out('technical-instrumental', 'mp4'), out('technical-ai', 'mp4'));
    if (mode === 'human') await mux('human', 'technical-human');
    for (const stem of opening ? ['music', 'sfx'] : ['ai', 'music', 'sfx']) {
      if (mode !== 'all' && mode !== `stem-${stem}`) continue;
      await exportAudio({
        ...noAudio,
        narrationSource: stem === 'ai' ? 'ai' : 'none',
        musicEnabled: stem === 'music',
        soundEffectsEnabled: stem === 'sfx',
      }, stem, out(`stem-${stem}`, 'wav'));
    }
  }
  if (!opening && ['all', 'preview', 'human'].includes(mode)) {
    const asTime = (seconds) => {
      const ms = Math.round(seconds * 1000);
      return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60].map((x) => String(x).padStart(2, '0')).join(':')
        + ',' + String(ms % 1000).padStart(3, '0');
    };
    let cursor = 0;
    const cues = [];
    for (const scene of scenes) {
      const seconds = Math.round((custom.timing?.[scene.id] ?? scene.duration) * 30) / 30;
      const scale = seconds / scene.duration;
      const override = custom.subtitleOverrides?.[scene.id];
      const rows = override ?? scene.subtitles.map(([at, text]) => [mode === 'human' || !measured ? at * scale : at, text]);
      for (const [index, [at, text]] of rows.entries()) {
        const end = !override && measured && mode !== 'human' ? scene.beats[index].end : rows[index + 1]?.[0] ?? seconds;
        cues.push(`${cues.length + 1}\n${asTime(cursor + at)} --> ${asTime(cursor + end)}\n${text}\n`);
      }
      cursor += seconds;
    }
    writeFileSync(out(mode === 'human' ? 'human-captions' : 'technical-captions', 'srt'), cues.join('\n'));
  }
} finally {
  try { await browser?.close({silent: true}); } finally { rmSync(temp, {force: true, recursive: true}); }
}
