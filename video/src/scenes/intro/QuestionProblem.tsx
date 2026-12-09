import type {ReactNode} from 'react';
import {AbsoluteFill, Freeze, Img, staticFile, useCurrentFrame} from 'remotion';
import {FrameMati, FrameUmi, armPose, armRest, mixArm} from '../../components/FrameMascot';
import {FullscreenQuestionTransition} from '../../components/FullscreenQuestionTransition';
import {ramp, useReducedMotion} from '../../components/Motion';
import {FPS, frames, openingReveal, type TimedScene, type VideoProps} from '../../timeline/timing';
import {OpeningReveal} from '../opening/OpeningReveal';
import './question-problem.css';

const question = 'Why does my nested loop skip the last row?';
const channels = [
  {title: 'Ask a senior.', window: 'Direct message', room: 'Senior student', label: 'PRIVATE CHAT', response: 'Try checking the loop condition first.'},
  {title: 'Group chats.', window: 'Student group', room: 'Programming study group', label: 'GROUP CHAT', response: 'Which exercise are you on?'},
  {title: 'Online forums.', window: 'Programming forum', room: 'Programming questions', label: 'DISCUSSION THREAD', response: 'One reply · Check the inner loop bounds.'},
];
const desktop = {left: 82, top: 190, scale: 0.46};
const phone = {left: 686, top: 536};
const desktopMove = (frame: number) => ramp(frame, 0, 38);

function OpeningDevices({frame, reduced}: {frame: number; reduced: boolean}) {
  const progress = desktopMove(frame);
  const bezel = ramp(frame, 8, 46);
  const mobile = ramp(frame, 26, 58);
  const desktopPose = reduced ? 1 : progress;
  const dissolve = ramp(frame, 0, 26);
  return <>
    {reduced && dissolve < 1 && <AbsoluteFill style={{opacity: 1 - dissolve}}>
      <Freeze frame={openingReveal.duration * FPS - 1}><OpeningReveal /></Freeze>
    </AbsoluteFill>}
    <div className="qp-web-shell" style={{
      transform: `translate(${desktop.left * desktopPose}px, ${desktop.top * desktopPose}px) scale(${1 + (desktop.scale - 1) * desktopPose})`,
      borderRadius: 33 * bezel,
      opacity: reduced ? dissolve : 1,
    }}>
      <Freeze frame={openingReveal.duration * FPS - 1}><OpeningReveal /></Freeze>
      <div className="qp-web-outline" style={{opacity: bezel}} />
    </div>
    {mobile > 0 && <div className="qp-phone" style={{...phone, opacity: mobile, transform: reduced ? undefined : `translateY(${(1 - mobile) * 35}px)`}}>
      <Img src={staticFile('assets/feature-home-mobile.png')} alt="UMate mobile Home" />
    </div>}
  </>;
}

function DemoInterface({channel, mobile = false, compact = false}: {channel: number; mobile?: boolean; compact?: boolean}) {
  const {window, room, label, response} = channels[channel];
  return <div className={`qp-interface qp-channel-${channel} ${compact ? 'qp-interface-compact' : ''}`}>
    <div className="qp-window-bar"><strong>{window}</strong><span>Fictional example</span></div>
    <div className="qp-interface-body">
      {!mobile && !compact && <div className="qp-side-menu"><b>{window}</b><span>{room}</span></div>}
      <div className="qp-conversation">
        <div className="qp-thread-title"><small>{label}</small><strong>{room}</strong></div>
        <div className="qp-message"><small>You</small><p>{question}</p></div>
        <div className="qp-reply"><small>{channel === 0 ? 'Senior student' : 'Student reply'}</small><p>{response}</p></div>
      </div>
    </div>
  </div>;
}

function ChannelDevices({channel, opacity = 1, phoneOffset = 0}: {channel: number; opacity?: number; phoneOffset?: number}) {
  return <div style={{opacity}}>
    <div className="qp-desktop" style={{left: desktop.left, top: desktop.top}}><DemoInterface channel={channel} /></div>
    <div className="qp-phone qp-phone-demo" style={{...phone, left: phone.left + phoneOffset}}><DemoInterface channel={channel} mobile /></div>
  </div>;
}


/* Umi stands for "you". It sits below the laptop, puzzled, and looks at whatever the narration is talking about. */
const UMI_SPOT = {left: 140, top: 650, width: 280};
export function QuestionUmi({frame, enterAt = 0, gaze, tilt = 0, popAt = [], joy = 0, droop = 0, sink = 0, spot = UMI_SPOT, dx = 0}: {
  frame: number; enterAt?: number; gaze: [number, number]; tilt?: number; popAt?: number[]; joy?: number; droop?: number; sink?: number; spot?: typeof UMI_SPOT; dx?: number;
}) {
  const reduced = useReducedMotion();
  const rise = ramp(frame, enterAt, enterAt + 16);
  const squash = reduced ? 0 : Math.sin(Math.PI * ramp(frame, enterAt, enterAt + 22)) * 0.07;
  const sway = reduced ? 0 : Math.sin(frame * 0.25) * 4;
  const markShown = popAt.length > 0 && frame >= popAt[0];
  const pulse = popAt.reduce((strongest, at) => frame >= at ? Math.max(strongest, Math.max(0, 1 - (frame - at) / 10)) : strongest, 0);
  return <>
    <div style={{position: 'absolute', left: spot.left + dx, top: spot.top + (1 - rise) * 330 + sink, width: spot.width,
      transformOrigin: '50% 100%', transform: `rotate(${tilt + (reduced ? 0 : Math.sin(frame * 0.12) * 1.2)}deg) scale(${1 + squash}, ${1 - squash})`, opacity: rise}}>
      <FrameUmi width={spot.width} pose={{lookX: gaze[0], lookY: gaze[1], mouthO: 1 - joy, joy, sprout: sway + droop, blink: frame % 70 > 66 ? 1 : 0}} />
    </div>
    {markShown && <span aria-hidden="true" style={{position: 'absolute', left: spot.left + dx + spot.width * 0.62, top: spot.top - 96,
      font: '900 120px/1 var(--display)', color: 'var(--brand-dark)', opacity: rise,
      transform: `rotate(${12 + (reduced ? 0 : Math.sin(frame * 0.2) * 6)}deg) scale(${1 + pulse * 0.4})`}}>?</span>}
  </>;
}

/** Q03: Umi tries to follow every platform at once and gets dizzy. */
const DIZZY_SPOT = {left: 1380, top: 640, width: 300};
function DizzyUmi({frame, marks}: {frame: number; marks: number[]}) {
  const reduced = useReducedMotion();
  const start = marks[1], N = 60;
  const f = Math.max(0, frame - start);
  const d = 0.35 + 0.65 * ramp(frame, start, marks[4]);
  const theta = f <= N ? 0.15 * f + 0.4 * f * f / (2 * N) : 0.15 * N + 0.2 * N + 0.5 * (f - N);
  const gaze: [number, number] = [Math.cos(theta), Math.sin(theta) * 0.8];
  const wob = reduced ? 0 : d;
  const cx = DIZZY_SPOT.left + DIZZY_SPOT.width / 2 + Math.sin(frame * 0.18 + 1) * 18 * wob;
  const cy = DIZZY_SPOT.top + DIZZY_SPOT.width * 0.04;
  const rx = DIZZY_SPOT.width * 0.5, ry = DIZZY_SPOT.width * 0.13;
  const glyphs = ['?', '✦', '?', '✦'];
  return <>
    <QuestionUmi frame={frame} enterAt={0} spot={DIZZY_SPOT} gaze={gaze} dx={Math.sin(frame * 0.18 + 1) * 18 * wob}
      tilt={Math.sin(frame * 0.18) * 7 * wob} droop={Math.sin(frame * 0.55) * 14 * wob} joy={0}
      sink={ramp(frame, marks[4], marks[4] + 14) * 26} />
    {glyphs.map((g, k) => {
      const ang = frame * 0.2 * (0.6 + d) + k * (Math.PI / 2);
      const front = Math.sin(ang) > 0;
      return <span key={k} aria-hidden="true" style={{position: 'absolute', left: cx + Math.cos(ang) * rx - 30, top: cy + Math.sin(ang) * ry - 40 + ramp(frame, marks[4], marks[4] + 14) * 26,
        width: 60, textAlign: 'center', font: '900 74px/1 var(--display)', color: k % 2 ? 'var(--ink)' : 'var(--brand-dark)',
        opacity: ramp(frame, 0, 10) * (front ? 1 : 0.45), transform: `scale(${front ? 1.15 : 0.8})`, zIndex: front ? 3 : 0}}>{g}</span>;
    })}
  </>;
}

/** Q04: Umi dares to hope while the question types out. At "campus" a faceless silhouette of Mati rises at the edge:
 * somebody is here, but you don't know who yet. The next scene turns the lights on. */
const HOPE_SPOT = {left: 1230, top: 900, width: 270};
const SILHOUETTE = {left: 1630, top: 740, width: 260};
function HopeMascots({frame, marks}: {frame: number; marks: number[]}) {
  const reduced = useReducedMotion();
  const m4 = marks[4];
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const g = (from: [number, number], to: [number, number], t: number): [number, number] => [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
  const stage = frame < marks[3] ? g([0.1, -0.9], [0.45, -0.8], ramp(frame, marks[2], marks[2] + 10))
    : frame < m4 ? g([0.45, -0.8], [0.7, -0.5], ramp(frame, marks[3], marks[3] + 10))
    : g([0.7, -0.5], [1, -0.25], ramp(frame, m4 + 6, m4 + 16));
  const arrive = ramp(frame, m4 + 4, m4 + 18);
  const waving = ramp(frame, m4 + 20, m4 + 26);
  const wave = reduced ? 0 : waving * (0.5 + 0.5 * Math.sin((frame - m4) * 0.45));
  const hop = reduced ? 0 : Math.sin(Math.PI * ramp(frame, m4 + 14, m4 + 28)) * 46;
  return <>
    <QuestionUmi frame={frame} enterAt={marks[1]} spot={HOPE_SPOT} gaze={stage} joy={ramp(frame, m4 + 12, m4 + 22)} sink={-hop} />
    {arrive > 0 && <>
      <div style={{position: 'absolute', left: SILHOUETTE.left, top: SILHOUETTE.top + (1 - arrive) * 320, width: SILHOUETTE.width,
        opacity: 0.3 * arrive, filter: 'brightness(0)'}}>
        <FrameMati width={SILHOUETTE.width} pose={{armL: mixArm(armRest, armPose.raiseMatiL, 0.3 + 0.7 * wave)}} />
      </div>
      <span aria-hidden="true" style={{position: 'absolute', left: SILHOUETTE.left + SILHOUETTE.width / 2 - 40, top: SILHOUETTE.top - 112 + (1 - arrive) * 320,
        width: 80, textAlign: 'center', font: '900 110px/1 var(--display)', color: 'var(--mint-deep)', opacity: 0.55 * arrive}}>?</span>
    </>}
  </>;
}

/* The "fail" gags for Q02. Umi throws an envelope (the one from the app) into each channel and it goes nowhere.
 * Every window is a labelled fictional example; nothing here is a real message or person. */
const throwFrom = {x: UMI_SPOT.left + UMI_SPOT.width * 0.86, y: UMI_SPOT.top + 150};
const landAt = {x: 330, y: 470};
const FLY = 14;
const sticker = {border: '4px solid var(--ink)', boxShadow: '8px 8px 0 var(--ink)'} as const;
const flood = ['lol', "who's free?", 'ok', 'same', 'haha', 'anyone?', 'wait what', 'brb', 'noted', 'same here'];
const stripColors = ['var(--brand)', 'var(--mint)', 'var(--brand-soft)', 'var(--surface)'];
const ago = ['5 min ago', '2 hours ago', '1 day ago', '3 days ago'];
const noise = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export function Envelope({x, y, spin, opacity}: {x: number; y: number; spin: number; opacity: number}) {
  return <svg viewBox="0 0 64 46" style={{position: 'absolute', left: x - 48, top: y - 35, width: 96, opacity, transform: `rotate(${spin}deg)`}} aria-hidden="true">
    <rect x="2" y="3" width="60" height="40" rx="7" fill="#FFF9EF" stroke="#26201C" strokeWidth="2.4" />
    <path d="M4 8 L32 29 L60 8" fill="none" stroke="#26201C" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
    <circle cx="32" cy="29" r="5.5" fill="#C2502F" />
  </svg>;
}

/** Whatever the channel does with the envelope grows until it fills the whole screen. */
function Overflow({channel, L, out, W, H}: {channel: number; L: number; out: number; W: number; H: number}) {
  if (channel === 0) {
    // "Seen" again and again, in strips that run off every edge.
    return <div style={{position: 'absolute', inset: 0, overflow: 'hidden', opacity: 1 - out}}>{Array.from({length: Math.ceil(H / 136) + 1}, (_, row) => {
      const start = 3 + row * 2, p = ramp(L, start, start + 5);
      const side = row % 2 ? 1 : -1;
      return <div key={row} style={{...sticker, position: 'absolute', left: -90, width: W + 400, top: row * 136 - 4, height: 128, background: stripColors[row % 4],
        color: row % 4 === 0 ? 'var(--bg)' : 'var(--ink)', font: '850 100px/1.2 var(--display)', letterSpacing: '-0.03em', whiteSpace: 'nowrap', paddingLeft: 40 + (row % 3) * 70,
        transform: `translateX(${side * (1 - p) * 1500}px) rotate(${side * 1.5}deg)`}}>✓✓ SEEN &nbsp;&nbsp; ✓✓ SEEN &nbsp;&nbsp; ✓✓ SEEN</div>;
    })}</div>;
  }
  if (channel === 1) {
    // A wall of other people's messages, over a veil so the window behind it stays out of the way.
    return <div style={{position: 'absolute', inset: 0, overflow: 'hidden', opacity: 1 - out}}>
      <div style={{position: 'absolute', inset: 0, background: 'var(--bg)', opacity: ramp(L, 0, 6) * 0.94}} />
      {Array.from({length: Math.max(18, Math.round(54 * W * H / (1920 * 1080)))}, (_, k) => {
      const start = 2 + k * 0.5, p = ramp(L, start, start + 4);
      if (L < start) return null;
      return <div key={k} style={{...sticker, boxShadow: '5px 5px 0 var(--ink)', borderWidth: 3, position: 'absolute', left: noise(k) * (W - 150) - 20, top: noise(k + 90) * (H - 80) - 10,
        padding: '8px 22px', font: '700 52px/1.1 var(--font)', background: stripColors[(k + 1) % 4], color: 'var(--ink)', whiteSpace: 'nowrap',
        transform: `scale(${0.4 + 0.6 * p}) rotate(${(noise(k + 40) - 0.5) * 12}deg)`, opacity: p}}>{flood[k % flood.length]}</div>;
    })}
    </div>;
  }
  const age = ago[Math.min(3, Math.max(0, Math.floor((L - 14) / 7)))];
  const radius = ramp(L, 2, 14) * Math.hypot(W, H);
  return <div style={{position: 'absolute', inset: 0, background: 'var(--mint)', clipPath: `circle(${radius}px at 50% 46%)`, display: 'grid', placeContent: 'center', textAlign: 'center'}}>
    <div style={{font: `900 ${Math.min(330, W / 5.6)}px/0.9 var(--display)`, letterSpacing: '-0.06em', color: 'var(--mint-deep)', whiteSpace: 'nowrap'}}>0 REPLIES</div>
    <div style={{marginTop: 26, font: `700 ${Math.min(84, W / 22)}px/1 var(--font)`, color: 'var(--ink)'}}>Posted {L >= 14 ? age : 'just now'}</div>
  </div>;
}

/** The overflow only fills the two example windows (laptop and phone), never the whole frame. */
function DeviceFill({left, top, width, height, border, radius, shadow, W, children}: {left: number; top: number; width: number; height: number; border: number; radius: number; shadow?: string; W: number; children: (size: {W: number; H: number}) => ReactNode}) {
  const scale = (width - border * 2) / W;
  const H = (height - border * 2) / scale;
  return <div style={{position: 'absolute', left, top, width, height, border: `${border}px solid var(--ink)`, borderRadius: radius, boxShadow: shadow, overflow: 'hidden', boxSizing: 'border-box'}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: 'top left', transform: `scale(${scale})`}}>{children({W, H})}</div>
  </div>;
}

function ChannelGags({frame, marks}: {frame: number; marks: number[]}) {
  const beats = marks.slice(1);
  return <>{beats.map((mark, channel) => {
    const land = mark + FLY;
    const L = frame - land;
    const next = beats[channel + 1];
    const clearAt = next === undefined ? Infinity : next - land - 7;
    const out = Number.isFinite(clearAt) ? ramp(L, clearAt, clearAt + 5) : 0;
    if (frame < mark || out >= 1) return null;
    const t = Math.min(1, (frame - mark) / FLY);
    const e = t * t * (3 - 2 * t);
    const arc = Math.sin(Math.PI * t) * 150;
    const x = throwFrom.x + (landAt.x - throwFrom.x) * e, y = throwFrom.y + (landAt.y - throwFrom.y) * e - arc;
    return <div key={channel}>
      <Envelope x={x} y={y} spin={-25 + 25 * e + Math.sin(frame) * (t < 1 ? 4 : 0)} opacity={t < 1 ? 1 : 1 - ramp(L, 0, 3)} />
      {L >= 0 && <>
        <DeviceFill left={desktop.left} top={desktop.top} width={883.2} height={496.8} border={4} radius={15} W={1920}>
          {({W, H}) => <Overflow channel={channel} L={L} out={out} W={W} H={H} />}
        </DeviceFill>
        <DeviceFill left={phone.left} top={phone.top} width={230} height={444} border={6} radius={27} shadow="7px 7px 0 var(--ink)" W={500}>
          {({W, H}) => <Overflow channel={channel} L={L} out={out} W={W} H={H} />}
        </DeviceFill>
      </>}
    </div>;
  })}</>;
}

/** Umi's mood across Q02: hopeful just before each throw, let down after it lands. */
function throwMood(frame: number, marks: number[]) {
  const beats = marks.slice(1);
  let joy = 0, droop = 0;
  beats.forEach((mark, i) => {
    joy = Math.max(joy, ramp(frame, mark - 8, mark - 4) * (1 - ramp(frame, mark + 2, mark + 6)));
    const next = beats[i + 1];
    droop = Math.max(droop, ramp(frame, mark + FLY + 4, mark + FLY + 12) * (next === undefined ? 1 : 1 - ramp(frame, next - 10, next - 6)));
  });
  const last = beats[beats.length - 1];
  return {joy, droop: droop * 30, sink: 26 * ramp(frame, last + FLY + 8, last + FLY + 22)};
}

function Situation({frame, marks, length, reduced}: {frame: number; marks: number[]; length: number; reduced: boolean}) {
  const desktopRight = 1920 + (desktop.left + desktop.scale * 1920 - 1920) * desktopMove(frame);
  const titleShift = Math.max(0, desktopRight + 24 - 1000);
  return <>
    <OpeningDevices frame={frame} reduced={reduced} />
    <h1 className="qp-situation" aria-label="Imagine you need help." style={{
      opacity: 1 - ramp(frame, length - 9, length - 1),
      transform: reduced ? undefined : `translateX(${titleShift}px)`,
    }}>
      {['IMAGINE', 'YOU NEED', 'HELP.'].map((word, index) => {
        const appear = ramp(frame, marks[index + 1], marks[index + 1] + 13);
        return <span key={word} aria-hidden="true" style={{opacity: appear,
          transform: reduced ? undefined : `translateY(${(1 - appear) * 32}px)`}}>{word}</span>;
      })}
    </h1>
  </>;
}

function Channels({frame, marks, reduced}: {frame: number; marks: number[]; reduced: boolean}) {
  const available = marks.slice(1);
  const active = available.findLastIndex(mark => frame >= mark);
  const progress = ramp(frame, available[0], available[0] + 10);
  return <>
    {progress < 1 && <OpeningDevices frame={70} reduced={reduced} />}
    {active >= 0 && <ChannelDevices channel={active} opacity={progress} />}
    <div className="qp-labels">
      {channels.map(({title}, index) => {
        const appear = ramp(frame, available[index], available[index] + 13);
        const tilt = [-1.15, 0.75, -0.68][index];
        return <div key={title} className={`qp-label qp-label-${index}`} style={{
          opacity: appear, transform: reduced ? undefined : `translateX(${18 * (1 - appear)}px) rotate(${tilt}deg)`,
        }}>{title}</div>;
      })}
    </div>
  </>;
}

function Switching({frame, marks, length, reduced}: {frame: number; marks: number[]; length: number; reduced: boolean}) {
  const active = frame < marks[1] ? 2 : frame < marks[3] ? 0 : 1;
  const exit = ramp(frame, length - 11, length - 1);
  return <div style={{opacity: 1 - exit, transform: reduced ? undefined : `translateX(${-16 * exit}px)`}}>
    <ChannelDevices channel={active} phoneOffset={reduced ? 163 : 163 * ramp(frame, 0, 43)} />
    <div className="qp-stack">
      {[2, 0, 1].map((channel, index) => {
        const appear = ramp(frame, marks[index + 1], marks[index + 1] + 15);
        return <div key={channel} className="qp-stack-item" style={{
          left: index * 74, top: index * 95, opacity: appear,
          transform: reduced ? undefined : `translate(${-28 * (1 - appear)}px, ${-16 * (1 - appear)}px)`,
        }}><DemoInterface channel={channel} compact /></div>;
      })}
    </div>
    <h1 className="qp-switch">
      <span style={{opacity: ramp(frame, marks[1], marks[1] + 15)}}>TOO MANY<br />PLATFORMS.</span>
      <em style={{opacity: ramp(frame, marks[4], marks[4] + 16)}}>STILL SEARCHING.</em>
    </h1>
  </div>;
}

export function QuestionProblem({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const {scene, length} = entry;
  const marks = scene.visualCues.map(frames);
  if (scene.id === 'Q04') {
    const spokenEndFrame = Math.ceil(scene.beats![0].end * FPS);
    return <><FullscreenQuestionTransition frame={frame} timing={{
      endFrame: length, spokenStartFrame: marks[1], spokenEndFrame, holdFrames: length - spokenEndFrame,
    }} design={{
      question: 'What if the right person is already on campus?',
      background: 'mint', foreground: 'mint-deep', entranceFrames: 13,
      lines: [
        {text: 'WHAT IF', x: 122, y: 102, size: 126, weight: 755, enter: 'up', entranceFrame: marks[1]},
        {text: 'THE RIGHT PERSON', x: 122, y: 224, size: 173, weight: 850, enter: 'up', entranceFrame: marks[2]},
        {text: 'IS ALREADY', x: 122, y: 421, size: 130, weight: 755, enter: 'up', entranceFrame: marks[3]},
        {text: 'ON CAMPUS?', x: 122, y: 555, size: 238, weight: 900, enter: 'up', entranceFrame: marks[4]},
      ],
    }} /><AbsoluteFill style={{overflow: 'hidden'}}><HopeMascots frame={frame} marks={marks} /></AbsoluteFill></>;
  }
  const time = frame / FPS;
  const override = props.subtitleOverrides[scene.id];
  const cue = (override ?? scene.subtitles).findLastIndex(([start]) => time >= start);
  const caption = cue >= 0 && (override || time < (scene.beats?.[cue]?.end ?? Infinity))
    ? (override ?? scene.subtitles)[cue][1] : '';
  return <AbsoluteFill className="qp-frame">
    {scene.id === 'Q01' && <Situation frame={frame} marks={marks} length={length} reduced={reduced} />}
    {scene.id === 'Q01' && <QuestionUmi frame={frame} enterAt={36} gaze={[0.55, -0.65]} popAt={[64]} />}
    {scene.id === 'Q02' && <Channels frame={frame} marks={marks} reduced={reduced} />}
    {scene.id === 'Q02' && <ChannelGags frame={frame} marks={marks} />}
    {scene.id === 'Q02' && <QuestionUmi frame={frame} {...throwMood(frame, marks)} gaze={[0.9, [-0.8, -0.6, -0.4][Math.max(0, marks.slice(1).findLastIndex((mark) => frame >= mark))]]}
      tilt={[-4, 4, -4][Math.max(0, marks.slice(1).findLastIndex((mark) => frame >= mark))]} popAt={marks.slice(1)} />}
    {scene.id === 'Q03' && <Switching frame={frame} marks={marks} length={length} reduced={reduced} />}
    {scene.id === 'Q03' && <DizzyUmi frame={frame} marks={marks} />}
    {props.subtitles && caption && <p className="qp-caption">{caption}</p>}
  </AbsoluteFill>;
}
