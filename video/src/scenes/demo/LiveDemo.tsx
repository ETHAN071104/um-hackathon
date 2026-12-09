import type {ReactNode} from 'react';
import {AbsoluteFill, Freeze, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from '../../components/Captions';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';
import {FPS, type TimedScene, type VideoProps} from '../../timeline/timing';
import cuts from '../../timeline/live-demo-shots.json';
import titleData from '../../timeline/live-demo-titles.json';
import {Rail, WINDOW} from './DemoOverlay';
import './live-demo.css';

type Framing = {asset: string; zoom: number; origin: string};
type Shot = Framing & {
  evidence: string;
  from: number;
  length: number;
  perspective?: string;
  context?: string;
  focus?: {x: number; y: number; w: number; h: number};
  content?: {x: number; y: number; w: number; h: number};
  focusAt?: number;
  transition?: Framing & {frames: number};
};

type Title = {lead: number; exit: number} & ({role: string; prefix?: string} | {lines: string[]});
const titles: Record<string, Title> = titleData;
const shotsByScene: Record<string, Shot[]> = cuts;

function SceneTitle({title, offset}: {title: Title; offset: number}) {
  const reduced = useReducedMotion();
  if (reduced && offset >= 0) return null;
  const progress = ramp(offset, 0, title.exit, 'role' in title ? easeMove : undefined);
  if ('lines' in title) {
    return <AbsoluteFill className="demo-topic-title" style={{opacity: 1 - progress}}>
      <h1>{title.lines.map(line => <span key={line}>{line}</span>)}</h1>
    </AbsoluteFill>;
  }
  const scale = 1 + 5.7 * (1 - progress);
  const x = -54 * (1 - progress);
  const y = 345 * (1 - progress);
  return <AbsoluteFill>
    <AbsoluteFill className="demo-role-title-surface" style={{opacity: 1 - progress}} />
    {title.prefix && <div className="demo-role-title-prefix" style={{opacity: 1 - progress}}>{title.prefix}</div>}
    <div className="demo-perspective demo-role-title" style={{
      borderColor: offset < 0 ? 'transparent' : undefined,
      transform: `translate(${x}px, ${y}px) scale(${scale})`,
    }}>{title.role}</div>
  </AbsoluteFill>;
}

const OVERLAP = 9;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/* Page-fit zoom snaps to three sizes so neighbouring shots never differ by a few odd percent. */
const snap = (raw: number, cap = 1.5) => Math.min(cap, raw < 1.12 ? 1 : raw < 1.37 ? 1.25 : 1.5);

function Layer({fade, children}: {fade: boolean; children: ReactNode}) {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{opacity: fade ? ramp(frame, 0, OVERLAP, easeMove) : 1}}>{children}</AbsoluteFill>;
}

function Recording({shot, title}: {shot: Shot; title?: Title}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const labelOpacity = title && !reduced ? Number(frame >= title.exit) : 1;
  /* Steady framing: one still zoom per shot, chosen from where the page content sits, plus a single slow push-in on the element
   * the narration is about. It never zooms back out; cuts are cross-faded by the caller instead of jumping. */
  let tx = 0, ty = 0, scale = 1;
  if (!reduced) {
    if (shot.focus) {
      const {x, y, w, h} = shot.focus;
      const fit = clamp(Math.min(1920 / w, 1080 / h), 1.25, 1.7);
      const start = Math.max(15, shot.focusAt ?? 0);
      const amount = ramp(frame, start, start + 40, easeMove);
      tx = clamp(960 - (x + w / 2) * fit, 1920 * (1 - fit), 0) * amount;
      ty = clamp(540 - (y + h / 2) * fit, 1080 * (1 - fit), 0) * amount;
      scale = 1 + (fit - 1) * amount;
    } else if (shot.content) {
      const {x, y, w, h} = shot.content;
      const fit = snap(Math.min(1.5, 1920 / (w + 160), 1020 / (h + 40)), (shot.perspective ?? '').startsWith('Helper') ? 1.25 : 1.5);
      if (fit > 1) {
        scale = fit;
        tx = clamp(960 - (x + w / 2) * fit, 1920 * (1 - fit), 0);
        ty = clamp(540 - (y + h / 2) * fit, 1080 * (1 - fit), 0);
      }
    }
  }
  return <AbsoluteFill>
    <AbsoluteFill style={{transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${scale})`}}>
      <Freeze frame={shot.length - 1} active={frame >= shot.length}>
        <OffthreadVideo src={staticFile(shot.asset)} muted playbackRate={1} className="demo-recording" />
      </Freeze>
    </AbsoluteFill>
    {shot.perspective && <div className="demo-perspective" style={{opacity: labelOpacity}}>{shot.perspective}</div>}
    {shot.context && <div className="demo-context" style={{opacity: labelOpacity}}>{shot.context}</div>}
  </AbsoluteFill>;
}

export function LiveDemo({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const frame = useCurrentFrame();
  const id = entry.scene.id;
  const shots = shotsByScene[id];
  const ids = Object.keys(shotsByScene);
  const nextId = ids[ids.indexOf(id) + 1];
  const continuous = (candidate: string) => props.impactReview || props.selection.includes(candidate);
  const titleFor = (shot: Shot, index: number) => index > 0 || props.selection[0] !== id || props.impactReview
    ? titles[shot.evidence]
    : undefined;
  const events = shots.flatMap((shot, index) => {
    const title = titleFor(shot, index);
    return title ? [{title, at: Math.round(shot.from * entry.scale)}] : [];
  });
  if (nextId && continuous(nextId)) {
    const nextTitle = titles[shotsByScene[nextId][0].evidence];
    if (nextTitle) events.push({title: nextTitle, at: entry.length});
  }
  const active = events.find(({title, at}) => frame >= at - title.lead && frame < at + title.exit);
  return <AbsoluteFill className="demo-frame">
    {shots.map((shot, index) => {
      const from = Math.round(shot.from * entry.scale);
      const next = shots[index + 1];
      const to = next ? Math.round(next.from * entry.scale) : entry.length;
      const title = titleFor(shot, index);
      return <Sequence key={shot.asset} from={from} durationInFrames={to - from + (next ? OVERLAP : 0)} name={shot.perspective ?? 'UMate recording'}>
        <Layer fade={index > 0}>
          <div style={{position: 'absolute', left: WINDOW.left, top: WINDOW.top, width: WINDOW.width, height: WINDOW.height, overflow: 'hidden',
            border: '5px solid var(--ink)', borderRadius: 18, boxSizing: 'border-box', boxShadow: '12px 12px 0 var(--ink)', background: 'var(--bg)'}}>
            <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transformOrigin: '0 0', transform: `scale(${(WINDOW.width - 10) / 1920})`}}>
              <Recording shot={shot} title={title} />
            </div>
          </div>
          <Rail evidence={shot.evidence} previous={index > 0 ? shots[index - 1].evidence : undefined} />
        </Layer>
      </Sequence>;
    })}
    <Captions scene={entry.scene} time={frame / FPS} scale={entry.scale} props={props} />
    {active && <SceneTitle title={active.title} offset={frame - active.at} />}
  </AbsoluteFill>;
}
