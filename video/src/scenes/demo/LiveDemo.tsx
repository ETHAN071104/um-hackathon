import {AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from '../../components/Captions';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';
import {FPS, type TimedScene, type VideoProps} from '../../timeline/timing';
import cuts from '../../timeline/live-demo-shots.json';
import titleData from '../../timeline/live-demo-titles.json';
import './live-demo.css';

type Framing = {asset: string; zoom: number; origin: string};
type Shot = Framing & {
  evidence: string;
  from: number;
  length: number;
  perspective?: string;
  context?: string;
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

function framing({zoom, origin}: Framing) {
  return {transform: `scale(${zoom})`, transformOrigin: origin};
}

function Recording({shot, allowTransition, title}: {shot: Shot; allowTransition: boolean; title?: Title}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const transition = reduced || !allowTransition ? undefined : shot.transition;
  const dissolving = transition && frame < transition.frames;
  const labelOpacity = title && !reduced ? Number(frame >= title.exit)
    : transition ? ramp(frame, transition.frames / 2, transition.frames) : 1;
  return <AbsoluteFill>
    <Freeze frame={shot.length - 1} active={frame >= shot.length}>
      <OffthreadVideo src={staticFile(shot.asset)} muted playbackRate={1} className="demo-recording" style={framing(shot)} />
    </Freeze>
    {dissolving && <AbsoluteFill style={{opacity: 1 - ramp(frame, 0, transition.frames, value => value)}}>
      <Img src={staticFile(transition.asset)} className="demo-recording" style={framing(transition)} />
    </AbsoluteFill>}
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
      const allowTransition = !title && (index > 0 || props.impactReview || props.selection[0] !== id);
      return <Sequence key={shot.asset} from={from} durationInFrames={to - from} name={shot.perspective ?? 'UMate recording'}>
        <Recording shot={shot} allowTransition={allowTransition} title={title} />
      </Sequence>;
    })}
    <Captions scene={entry.scene} time={frame / FPS} scale={entry.scale} props={props} />
    {active && <SceneTitle title={active.title} offset={frame - active.at} />}
  </AbsoluteFill>;
}
