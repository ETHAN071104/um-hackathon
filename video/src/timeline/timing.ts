import data from './scenes.json';
import tailData from './chapters.json';
import storyData from './chapter-story.json';
import featureData from './features.json';
import naturalData from './natural-pace.json';
import questionData from './technical-questions.json';
import openingData from './opening-reveal.json';
import questionProblemData from './question-problem.json';
import introductionData from './introduction.json';
import socialImpactData from './social-impact.json';
import liveDemoData from './live-demo.json';
import type {QuestionTiming} from '../components/FullscreenQuestionTransition';
import type {PresenterSettings} from '../components/PresenterVideo';
import type {TeamMediaItem} from '../components/TeamMediaLayer';
import audioDefaults from '../audio/defaults.json';

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const frames = (seconds: number) => Math.round(seconds * FPS);

type NarrationBeat = typeof naturalData[number]['beats'][number];

export type Scene = {
  id: string;
  title: string;
  deck: string;
  chapter: string;
  startFrame: number;
  duration: number;
  adjust: number[];
  speaker: string;
  ai: string;
  human: string;
  visualCues: number[];
  subtitles: [number, string][];
  beats?: NarrationBeat[];
  question?: QuestionTiming;
  effects?: [number, string][];
};

export const scenes = data as Scene[];
export const openingReveal: Scene = {
  ...openingData[0],
  effects: openingData[0].effects.map((cue) => cue as [number, string]),
};
export const questionProblemScenes: Scene[] = questionProblemData.map(scene => ({
  ...scene,
  effects: scene.effects.map(cue => cue as [number, string]),
  subtitles: scene.subtitles.map(cue => cue as [number, string]),
}));
export const questionProblemSelection = questionProblemScenes.map(({id}) => id);
export const introductionScenes: Scene[] = introductionData.map(scene => ({
  ...scene,
  effects: scene.effects.map(cue => cue as [number, string]),
  subtitles: scene.subtitles.map(cue => cue as [number, string]),
}));
export const introductionSelection = introductionScenes.map(({id}) => id);
export const socialImpactScenes: Scene[] = socialImpactData.map(scene => ({
  ...scene,
  effects: scene.effects.map(cue => cue as [number, string]),
  subtitles: scene.subtitles.map(cue => cue as [number, string]),
}));
export const socialImpactSelection = socialImpactScenes.map(({id}) => id);
export const liveDemoScenes: Scene[] = (liveDemoData as Scene[]);
export const liveDemoSelection = liveDemoScenes.map(({id}) => id);
export const liveDemoStart = [...openingData, ...questionProblemData, ...introductionData, ...socialImpactData]
  .reduce((start, scene) => start + frames(scene.duration), 0);
export const chapterScenes = tailData as Scene[];
export const chapterStoryScenes: Scene[] = storyData.map((scene) => ({
  ...scene,
  subtitles: scene.subtitles.map((cue) => cue as [number, string]),
  effects: scene.effects.map((cue) => cue as [number, string]),
}));
export const featureScenes = featureData as Scene[];
export const featureSelection = featureScenes.map(({id}) => id);
export const naturalScenes = naturalData as (Scene & {beats: NarrationBeat[]})[];
export const questionScenes = questionData as (Scene & {question: QuestionTiming})[];
export const chapterCompositions = [
  ['Chapter07ErrorHandling', '07'],
  ['Chapter08ResultsPersistence', '08'],
  ['Chapter09FutureClosing', '09'],
  ['Chapters07To09', 'all'],
] as const;
export const chapterSelection = (chapter: string) => chapterScenes
  .filter((scene) => chapter === 'all' || scene.chapter === chapter)
  .map(({id}) => id);
export type NarrationSource = 'ai' | 'human' | 'none';
export type AudioSettings = {
  narrationSource: NarrationSource;
  narrationVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  ducking: boolean;
  soundEffectsEnabled: boolean;
  soundEffectsVolume: number;
  recordingAudioEnabled: boolean;
  recordingAudioVolume: number;
};
export type VideoProps = {
  audio: AudioSettings;
  subtitles: boolean;
  reducedMotion: boolean;
  timing: Record<string, number>;
  speakerNames: Record<string, string>;
  subtitleOverrides: Record<string, [number, string][]>;
  selection: string[];
  fullTimeline: boolean;
  assetSeconds: Record<string, number>;
  t01VisualProof?: boolean;
  naturalPace?: boolean;
  questionTransitions?: boolean;
  questionOnly?: boolean;
  chapterStory?: boolean;
  presenter?: Partial<PresenterSettings>;
  presenterGuide?: boolean;
  team?: {name?: string; groupNumber?: string};
  teamMedia?: TeamMediaItem[];
  teamMediaAssets?: string[];
  teamLayoutGuide?: boolean;
  teamOverlay?: boolean;
  impactReview?: boolean;
  liveDemoPresenterAudio?: boolean;
};

export const defaults: VideoProps = {
  audio: audioDefaults as AudioSettings,
  subtitles: true,
  reducedMotion: false,
  timing: {},
  speakerNames: {},
  subtitleOverrides: {},
  selection: [],
  fullTimeline: false,
  assetSeconds: {},
};

export type TimedScene = {scene: Scene; from: number; length: number; scale: number};
export type Placeholder = {id: string; title: string; seconds: number};
export const afterTechnical: Placeholder[] = [
  {id: 'D01', title: 'Registration, profile analysis, and confirmation', seconds: 30},
  {id: 'D02', title: 'Request review, matching, and invitations', seconds: 35},
  {id: 'D03', title: 'Responses, Collective Wisdom, and resolution', seconds: 29.2},
  {id: 'D04', title: 'Team flow and Connections', seconds: 15.3},
];
const leadScenes = [openingReveal, ...questionProblemScenes, ...introductionScenes];
const baseById = new Map([...leadScenes, ...socialImpactScenes, ...liveDemoScenes, ...scenes, ...featureScenes, ...chapterScenes].map((scene) => [scene.id, scene]));
const naturalById = new Map<string, Scene>(naturalScenes.map((scene) => [scene.id, scene]));
const questionsById = new Map<string, Scene>(questionScenes.map((scene) => [scene.id, scene]));
const chapterStoryById = new Map<string, Scene>(chapterStoryScenes.map((scene) => [scene.id, scene]));

export function getTimeline(props: VideoProps) {
  const resolvePlaceholder = (item: Placeholder) => {
    const seconds = props.timing[item.id] ?? item.seconds;
    if (!Number.isFinite(seconds) || frames(seconds) < 1) throw new Error(`Invalid duration for ${item.id}`);
    return {...item, seconds};
  };
  let from = 0;
  const selected = props.selection.length
    ? props.selection.map((id) => {
        const edition = props.questionTransitions ? questionsById : props.naturalPace ? naturalById : baseById;
        const scene = (props.chapterStory ? chapterStoryById.get(id) : undefined) ?? edition.get(id) ?? baseById.get(id);
        if (!scene) throw new Error(`Unknown scene ${id}`);
        return scene;
      })
    : scenes;
  const addScene = (scene: Scene): TimedScene => {
    const duration = props.timing[scene.id] ?? scene.duration;
    if (!Number.isFinite(duration) || duration < scene.duration + scene.adjust[0] || duration > scene.duration + scene.adjust[1]) {
      throw new Error(`${scene.id} duration is outside its adjustment window`);
    }
    const length = props.questionOnly && scene.question ? scene.question.endFrame : frames(duration);
    if (introductionSelection.includes(scene.id) && props.audio.narrationSource === 'ai'
      && scene.beats?.some(({end}) => end > length / FPS)) {
      throw new Error(`${scene.id} needs more time for its original-speed AI narration`);
    }
    const cues = props.subtitleOverrides[scene.id];
    if (cues?.some(([time, text], index) => !Number.isFinite(time) || time < 0 || time >= length / FPS
      || (index > 0 && time <= cues[index - 1][0]) || !text.trim())) {
      throw new Error(`${scene.id} subtitle cues must be ordered, nonempty, and within the scene`);
    }
    const entry = {scene, from, length, scale: props.questionOnly ? 1 : length / frames(scene.duration)};
    from += length;
    return entry;
  };
  const entries: TimedScene[] = [];
  const planned: (Placeholder & {from: number})[] = [];
  const impactReview = props.fullTimeline && props.impactReview;
  const appendDemonstrations = () => {
    for (const item of afterTechnical.map(resolvePlaceholder)) {
      planned.push({...item, from});
      from += frames(item.seconds);
    }
  };
  if (props.fullTimeline) entries.push(...leadScenes.map(addScene));
  if (impactReview) {
    entries.push(...socialImpactScenes.map(addScene));
    if (liveDemoScenes.length) entries.push(...liveDemoScenes.map(addScene));
    else appendDemonstrations();
  }
  entries.push(...selected.filter(scene => !props.fullTimeline || !leadScenes.includes(scene) && !socialImpactScenes.includes(scene) && !liveDemoScenes.includes(scene)).map(addScene));
  if (props.fullTimeline) {
    if (!impactReview) appendDemonstrations();
    entries.push(...(props.chapterStory ? chapterStoryScenes : chapterScenes).map(addScene));
    if (!impactReview && from > frames(420)) console.warn(`[UMate] Master timeline is ${(from / FPS).toFixed(1)}s, over the 7:00 submission limit. Cut before the final render.`);
  }
  return {entries, planned, durationInFrames: from};
}
