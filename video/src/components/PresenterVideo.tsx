import {OffthreadVideo, Sequence, staticFile} from 'remotion';
import {frames, type TimedScene, type VideoProps} from '../timeline/timing';

export type PresenterSettings = {
  visible: boolean;
  audioEnabled: boolean;
  path: string;
  start: number;
  end: number | null;
  sourceStart: number;
  left: number;
  top: number;
  width: number;
  height: number;
  fit: 'cover' | 'contain';
  crop: string;
  border: boolean;
};

export const presenterDefaults: PresenterSettings = {
  visible: false, audioEnabled: false, path: 'presenter/question.mp4',
  start: 0.3, end: null, sourceStart: 0,
  left: 1338, top: 742, width: 436, height: 246,
  fit: 'cover', crop: '50% 40%', border: true,
};

export const presenterSettings = (props: VideoProps) => ({...presenterDefaults, ...props.presenter});

export function presenterPlacement(entries: TimedScene[], settings: PresenterSettings, seconds: number, picture: boolean) {
  const eligible = entries.filter(({scene}) => /^Q0[1-4]$/.test(scene.id) && (!picture || scene.id !== 'Q04'));
  if (!eligible.length || !(seconds > 0)) return null;
  const first = eligible[0];
  const last = eligible.at(-1)!;
  const origin = first.from - first.scene.startFrame;
  const starts = origin + Math.max(0, frames(settings.start));
  const from = Math.max(first.from, starts);
  const trimBefore = Math.max(0, frames(settings.sourceStart)) + from - starts;
  const end = Math.min(last.from + last.length, settings.end === null ? Infinity : origin + frames(settings.end));
  const duration = Math.min(end - from, frames(seconds) - trimBefore);
  return duration > 0 ? {from, duration, trimBefore} : null;
}

export function PresenterVideo({entries, props}: {entries: TimedScene[]; props: VideoProps}) {
  const settings = presenterSettings(props);
  const guide = Boolean(props.presenterGuide);
  if (!settings.visible && !guide) return null;
  const placement = presenterPlacement(entries, settings, guide ? Infinity : props.assetSeconds[settings.path], true);
  if (!placement) return null;
  // The lower-right column stays clear in Q01–Q03 even with the largest permitted video.
  const width = Math.min(500, Math.max(1, settings.width));
  const height = Math.min(270, Math.max(1, settings.height));
  const left = Math.max(1250, Math.min(settings.left, 1834 - width));
  const top = Math.max(717, Math.min(settings.top, 1007 - height));
  return <Sequence from={placement.from} durationInFrames={placement.duration} name="Presenter video">
    <div style={{
      position: 'absolute', left, top, width, height, overflow: 'hidden',
      border: guide ? '3px dashed var(--brand-dark)' : settings.border ? '3px solid var(--ink)' : undefined,
      borderRadius: 12, backgroundColor: guide ? 'var(--brand-tint)' : 'var(--ink)',
    }}>
      {guide
        ? <div style={{display: 'grid', height: '100%', placeItems: 'center', font: '700 24px var(--font)', color: 'var(--brand-dark)'}}>Presenter video · layout guide</div>
        : <OffthreadVideo src={staticFile(settings.path)} trimBefore={placement.trimBefore} muted
          style={{display: 'block', width: '100%', height: '100%', objectFit: settings.fit, objectPosition: settings.crop}} />}
    </div>
  </Sequence>;
}
