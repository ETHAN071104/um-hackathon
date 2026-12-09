import type {ReactNode} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {FrameMati, FrameUmi, armPose, armRest, mixArm} from '../../components/FrameMascot';
import {ramp, useReducedMotion} from '../../components/Motion';
import info from '../../timeline/introduction-script.json';
import {frames, type TimedScene, type VideoProps} from '../../timeline/timing';
import {Envelope, QuestionUmi} from './QuestionProblem';
import './introduction.css';

function Line({frame, start, className, children}: {frame: number; start: number; className: string; children: ReactNode}) {
  const reduced = useReducedMotion();
  const progress = ramp(frame, start, start + 15);
  return <span className={`intro-line ${className}`}>
    <span style={{opacity: progress, transform: reduced ? undefined : `translateY(${(1 - progress) * 69}%)`}}>{children}</span>
  </span>;
}

/* I01: Mati (the right person) lights up, hops across to Umi (you) and hands over the envelope that went nowhere in Q02. */
const MW = 260, BASE = 760, UMI_X = 230, MATI_START = 1760;
const hops = [{s: 20, x0: MATI_START, x1: 1330}, {s: 40, x0: 1330, x1: 900}, {s: 60, x0: 900, x1: 520}];
const HOP = 16, THROW = 78, CATCH = 92;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

function Sticker({frame, at, left, top, tilt, children}: {frame: number; at: number; left: number; top: number; tilt: number; children: ReactNode}) {
  const p = ramp(frame, at, at + 9);
  return <div style={{position: 'absolute', left, top, padding: '8px 26px 12px', border: '4px solid var(--ink)', boxShadow: '7px 7px 0 var(--ink)', background: 'var(--bg)',
    font: '800 46px/1.1 var(--display)', letterSpacing: '-0.03em', color: 'var(--ink)', whiteSpace: 'nowrap', opacity: p,
    transform: `rotate(${tilt}deg) scale(${0.7 + 0.3 * p})`}}>{children}</div>;
}

function Handover({frame, marks}: {frame: number; marks: number[]}) {
  const reduced = useReducedMotion();
  const lit = ramp(frame, 3, 13);
  let x = MATI_START, arc = 0, sy = 1;
  for (const {s, x0, x1} of hops) {
    if (frame >= s) { const t = Math.min(1, (frame - s) / HOP); x = lerp(x0, x1, smooth(t)); arc = t < 1 ? Math.sin(Math.PI * t) * 100 : 0; }
    if (frame >= s - 4 && frame < s) sy = 1 - 0.08 * ramp(frame, s - 4, s);
    const land = frame - (s + HOP);
    if (land >= 0 && land < 6) sy = 1 - 0.1 * (1 - land / 6);
  }
  if (reduced) arc = 0;
  const matiTop = BASE - arc;
  const flash = Math.max(0, 1 - Math.abs(frame - 8) / 5);
  const celebrate = ramp(frame, CATCH + 6, CATCH + 12);
  const bob = reduced ? 0 : celebrate * Math.sin((frame - CATCH) * 0.35) * 8;
  const throwT = ramp(frame, THROW, THROW + 14);
  const handFrom = {x: 520 - 120, y: BASE + 130};
  const handTo = {x: UMI_X + 120, y: BASE + 125};
  let ex = x - 120, ey = matiTop + 130, spin = Math.sin(frame * 0.4) * 5 - 12;
  if (frame >= THROW) {
    const e = smooth(throwT);
    ex = lerp(handFrom.x, handTo.x, e); ey = lerp(handFrom.y, handTo.y, e) - Math.sin(Math.PI * throwT) * 110; spin = lerp(-12, 10, e);
  }
  const envOpacity = ramp(frame, 5, 11) * (1 - ramp(frame, CATCH, CATCH + 4));
  const check = ramp(frame, CATCH, CATCH + 10);
  return <>
    <QuestionUmi frame={frame} enterAt={8} spot={{left: UMI_X - MW / 2, top: BASE, width: MW}} gaze={frame < hops[0].s ? [0.3, -0.5] : [1, 0.05]}
      joy={ramp(frame, CATCH - 2, CATCH + 6)} sink={-(reduced ? 0 : Math.sin(Math.PI * ramp(frame, CATCH, CATCH + 12)) * 40) - bob} />
    <div style={{position: 'absolute', left: x - MW / 2, top: matiTop - bob * (frame > CATCH ? 1 : 0), width: MW, transformOrigin: '50% 100%', transform: `scale(${1 + flash * 0.06}, ${sy + flash * 0.06})`,
      filter: `brightness(${0.1 + 0.9 * lit}) drop-shadow(0 0 ${flash * 28}px #fff)`, opacity: 0.3 + 0.7 * lit}}>
      <FrameMati width={MW} pose={{blink: frame % 90 > 86 ? 1 : 0, armL: mixArm(armRest, armPose.raiseMatiL, frame < THROW ? 0.45 : frame < CATCH ? 0.2 : 1)}} />
    </div>
    <Envelope x={ex} y={ey} spin={spin} opacity={envOpacity} />
    {check > 0 && <div aria-hidden="true" style={{position: 'absolute', left: UMI_X - 45, top: BASE - 70 - bob, width: 90, height: 90, borderRadius: '50%', background: 'var(--mint)',
      border: '4px solid var(--ink)', display: 'grid', placeItems: 'center', font: '900 54px/1 var(--display)', color: 'var(--ink)', transform: `scale(${check})`}}>✓</div>}
    <Sticker frame={frame} at={marks[4] + 14} left={640} top={730} tilt={-3}>AI-assisted</Sticker>
    <Sticker frame={frame} at={102} left={640} top={820} tilt={-2}>FCSIT students</Sticker>
    <Sticker frame={frame} at={141} left={1010} top={820} tilt={2}>right people on campus</Sticker>
  </>;
}

/* I02: four cards, one per person, popping in on the narration. Photos are cut out and placed on white. */
const people = [
  {file: 'lim', name: 'Lim Hui Xuan', says: 'I designed the interface you see.', role: 'Frontend & UI/UX Developer', tone: 'var(--brand-soft)', tilt: -1.4},
  {file: 'ethan', name: 'Ethan Lim', says: 'I built the matching backend.', role: 'Backend Developer', tone: 'var(--mint)', tilt: 1},
  {file: 'imran', name: 'Imran Zairossani', says: 'I added the AI assistance.', role: 'AI Developer', tone: 'var(--brand-soft)', tilt: -1},
  {file: 'pang', name: 'Pang Zi Jian', says: 'I tested it until it was reliable.', role: 'Quality Assurance Engineer', tone: 'var(--mint)', tilt: 1.4},
];
const CARD_W = 380, PHOTO_H = 380, CARD_GAP = 50;
const SLOT = 78, FIRST = 78, ALL_DONE = FIRST + 4 * SLOT;
const easeOutBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

function TeamCards({frame, name}: {frame: number; name: string}) {
  const reduced = useReducedMotion();
  const left0 = (1920 - (4 * CARD_W + 3 * CARD_GAP)) / 2;
  const cheer = ramp(frame, ALL_DONE + 2, ALL_DONE + 10);
  const wave = reduced ? 0 : cheer * (0.5 + 0.5 * Math.sin((frame - ALL_DONE) * 0.5));
  const rise = ramp(frame, 30, 46);
  return <>
    {people.map((person, i) => {
      const at = 14 + i * 8;
      const t = ramp(frame, at, at + 12);
      const slot = (frame - FIRST) / SLOT - i;
      const spoken = slot >= 0 ? 1 : 0;
      const active = slot >= 0 && slot < 1 ? 1 : 0;
      const lift = reduced ? 0 : active * 16;
      const says = ramp(frame, FIRST + i * SLOT, FIRST + i * SLOT + 8);
      if (t <= 0) return null;
      const pop = reduced ? t : 0.55 + 0.45 * easeOutBack(t);
      const jump = (reduced ? 0 : Math.sin(Math.PI * ramp(frame, ALL_DONE + 6 + i * 3, ALL_DONE + 18 + i * 3)) * 20) + lift;
      return <div key={person.file} style={{position: 'absolute', left: left0 + i * (CARD_W + CARD_GAP), top: 270 - jump, width: CARD_W, background: 'var(--bg)',
        border: '5px solid var(--ink)', boxShadow: active ? '16px 16px 0 var(--brand-dark)' : '11px 11px 0 var(--ink)', boxSizing: 'border-box', opacity: Math.min(1, t * 2.5),
        transform: `translateY(${(1 - t) * 70}px) rotate(${person.tilt * t}deg) scale(${pop})`, transformOrigin: '50% 100%'}}>
        <div style={{height: PHOTO_H, background: '#fff', borderBottom: '5px solid var(--ink)', overflow: 'hidden'}}>
          <Img src={staticFile(`assets/team/${person.file}.png`)} alt={person.name} style={{display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center'}} />
        </div>
        <div style={{padding: '14px 18px 20px', background: '#fff'}}>
          <div style={{font: '820 40px/1.1 var(--display)', letterSpacing: '-0.04em'}}>{person.name}</div>
          <div style={{marginTop: 10, display: 'inline-block', padding: '5px 14px 7px', background: person.tone, border: '3px solid var(--ink)', font: '760 22px/1.15 var(--font)'}}>{person.role}</div>
          <div style={{marginTop: 14, minHeight: 66, font: '700 27px/1.2 var(--font)', color: 'var(--ink)', opacity: says * (spoken ? 1 : 0), transform: `translateY(${(1 - says) * 10}px)`}}>“{person.says}”</div>
        </div>
      </div>;
    })}
    <div style={{position: 'absolute', left: 0, right: 0, top: 905, textAlign: 'center', font: '820 46px/1 var(--display)', letterSpacing: '-0.04em', color: 'var(--brand-dark)',
      opacity: ramp(frame, ALL_DONE + 2, ALL_DONE + 14)}}>Group {name}</div>
    <div style={{position: 'absolute', left: 10, top: 860 + (1 - rise) * 260, width: 210, transformOrigin: '50% 100%', transform: 'rotate(8deg)'}}>
      <FrameUmi width={210} pose={{lookX: 0.8, lookY: -0.3, joy: 1, mouthO: 0, blink: frame % 80 > 76 ? 1 : 0, armR: mixArm(armRest, armPose.raiseUmiR, 0.4 + 0.6 * wave)}} />
    </div>
    <div style={{position: 'absolute', left: 1700, top: 860 + (1 - rise) * 260, width: 210, transformOrigin: '50% 100%', transform: 'rotate(-8deg)'}}>
      <FrameMati width={210} pose={{blink: frame % 90 > 86 ? 1 : 0, armL: mixArm(armRest, armPose.raiseMatiL, 0.4 + 0.6 * wave)}} />
    </div>
  </>;
}

/* I03: Mati pushes the square "02" block in from off-screen left. It rolls over its corner four times and lands facing front.
 * The track name then drops in word by word. */
const easeOutBounce = (t: number) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
const SIDE = 220, GROUND = 800, ROLLS = 3, FINAL_LEFT = 250, START_LEFT = FINAL_LEFT - ROLLS * SIDE, ROLL_LEN = 9, ROLL_STARTS = [4, 15, 26], TRACK_MW = 220, MATI_H = 240;
const WORDS_LEFT = 600, WORDS_TOP = 372, WORDS_SIZE = 170;
const [trackA, trackB] = info.track.name.split(' & ');
const trackWords = [trackA, `& ${trackB.split(' ')[0]}`, `${trackB.split(' ').slice(1).join(' ')}.`];
const wordStarts = [44, 52, 60];
const WORD_DROP = 16;

/* Generic campus backdrop for I03: a pale skyline (no real landmarks), a ground band and a few floating campus-life icons. */
const skyline: [number, number, number][] = [[0, 170, 120], [170, 120, 210], [290, 200, 150], [490, 110, 260], [600, 180, 130], [780, 150, 200], [930, 210, 110], [1140, 130, 240], [1270, 190, 160], [1460, 100, 300], [1560, 220, 140], [1780, 140, 230]];
const trees = [120, 545, 905, 1250, 1745], lamps = [440, 1100, 1700];
const icons: {d: string; x: number; y: number; r: number}[] = [
  {d: 'M2 9l10-5 10 5-10 5z M6 11.5v4c0 1.5 3 3 6 3s6-1.5 6-3v-4 M22 9v6', x: 1230, y: 96, r: -8},
  {d: 'M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z M17 10h2a2 2 0 0 1 0 4h-2 M8 3v2 M12 3v2', x: 1500, y: 190, r: 7},
  {d: 'M5 6h14v9H5z M2 18h20l-2 2H4z', x: 1710, y: 96, r: -5},
  {d: 'M4 5h16v10H10l-4 4v-4H4z', x: 1640, y: 360, r: 6},
  {d: 'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z M12 6v14', x: 1560, y: 520, r: -6},
  {d: 'M8 7a4 4 0 0 1 8 0 M6 9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v11H6z M9 14h6v4H9z', x: 150, y: 400, r: -7},
];

function TrackBackdrop({frame}: {frame: number}) {
  const reduced = useReducedMotion();
  const rise = (i: number) => reduced ? 1 : ramp(frame, 2 + i * 2, 18 + i * 2);
  return <svg viewBox="0 0 1920 1080" style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080}} aria-hidden="true">
    {icons.map((icon, i) => {
      const p = reduced ? 1 : ramp(frame, 24 + i * 5, 38 + i * 5);
      const bob = reduced ? 0 : Math.sin(frame * 0.05 + i * 1.3) * 9;
      return <g key={i} opacity={0.42 * p} transform={`translate(${icon.x} ${icon.y + bob}) rotate(${icon.r + (reduced ? 0 : Math.sin(frame * 0.04 + i) * 3)} 55 55) scale(${(0.7 + 0.3 * p) * 4.6})`}>
        <path d={icon.d} fill="none" stroke="var(--brand)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>;
    })}
    {skyline.map(([x, w, h], i) => <g key={x} transform={`translate(0 ${(1 - rise(i)) * 70})`} opacity={i % 2 ? 0.5 : 0.7}>
      <rect x={x} y={GROUND - h} width={w} height={h} fill="var(--brand-soft)" />
      {i === 3 && <><path d={`M${x - 8} ${GROUND - h} L${x + w / 2} ${GROUND - h - 70} L${x + w + 8} ${GROUND - h}z`} fill="var(--brand-soft)" /><circle cx={x + w / 2} cy={GROUND - h + 50} r="26" fill="var(--bg)" /></>}
      {[0, 1, 2].map((row) => Array.from({length: Math.max(1, Math.floor(w / 60))}, (_, col) => (row + 1) * 55 < h - 20
        ? <rect key={`${row}-${col}`} x={x + 18 + col * 52} y={GROUND - h + 24 + row * 55} width="22" height="30" fill="var(--bg)" opacity="0.8" /> : null))}
    </g>)}
    {trees.map((x, i) => <g key={x} transform={`translate(0 ${(1 - rise(i + 4)) * 60})`} opacity="0.75">
      <rect x={x - 6} y={GROUND - 70} width="12" height="70" fill="var(--brand-soft)" />
      <circle cx={x} cy={GROUND - 100} r="46" fill="var(--mint)" opacity="0.75" />
    </g>)}
    {lamps.map((x) => <g key={x} opacity="0.7"><rect x={x - 3} y={GROUND - 170} width="6" height="170" fill="var(--brand-soft)" /><circle cx={x} cy={GROUND - 176} r="12" fill="var(--bg)" stroke="var(--brand-soft)" strokeWidth="5" /></g>)}
    <rect x="0" y={GROUND} width="1920" height={1080 - GROUND} fill="var(--brand-soft)" opacity="0.85" />
  </svg>;
}

function TrackStage({frame, number}: {frame: number; number: string}) {
  const reduced = useReducedMotion();
  // which roll are we in, and how far along it?
  let k = 0, t = 0;
  ROLL_STARTS.forEach((start, index) => {
    if (frame >= start) { k = index; t = Math.min(1, (frame - start) / ROLL_LEN); }
  });
  const rolling = frame >= ROLL_STARTS[0] && !(k === ROLLS - 1 && t >= 1);
  const eased = reduced ? Number(t >= 0.5) : t * t * (3 - 2 * t);
  const turns = frame < ROLL_STARTS[0] ? 0 : k + (t >= 1 ? 1 : 0);
  const rolledLeft = START_LEFT + k * SIDE;
  const angle = frame < ROLL_STARTS[0] ? 0 : (t >= 1 ? 0 : 90 * eased);
  const left = START_LEFT + (t >= 1 ? k + 1 : k) * SIDE;
  const landing = k * 0 + (frame >= ROLL_STARTS[0] ? frame - (ROLL_STARTS[k] + ROLL_LEN) : -1);
  const squash = !reduced && landing >= 0 && landing < 6 ? 1 - 0.1 * Math.sin(Math.PI * landing / 6) : 1;
  const atRest = t >= 1 || frame < ROLL_STARTS[0];
  // Mati stays behind the block, pushing it a step at a time.
  const centre = START_LEFT + (frame < ROLL_STARTS[0] ? 0 : k * SIDE + SIDE * eased);
  const matiX = centre - 100;
  const stepBob = reduced || !rolling ? 0 : Math.abs(Math.sin(Math.PI * t)) * 14;
  const lastLand = wordStarts[2] + WORD_DROP;
  const wave = reduced ? 0 : ramp(frame, lastLand, lastLand + 8) * (0.5 + 0.5 * Math.sin((frame - lastLand) * 0.5));
  const joy = ramp(frame, ROLL_STARTS[ROLLS - 1] + ROLL_LEN, ROLL_STARTS[ROLLS - 1] + ROLL_LEN + 6);
  const done = frame >= ROLL_STARTS[ROLLS - 1] + ROLL_LEN;
  return <>
    <TrackBackdrop frame={frame} />
    <svg viewBox="0 0 1920 1080" style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, overflow: 'visible'}} aria-hidden="true">
      <ellipse cx={left + SIDE / 2 + (rolling ? SIDE * eased : 0) * (atRest ? 0 : 1)} cy={GROUND + 8} rx="130" ry="10" fill="#26201C" opacity="0.18" />
    </svg>
    <div style={{position: 'absolute', left: rolledLeft, top: GROUND - SIDE, width: SIDE, height: SIDE, boxSizing: 'border-box', background: 'var(--brand)', border: '6px solid var(--ink)',
      borderRadius: 10, boxShadow: atRest ? '12px 12px 0 var(--ink)' : '0 0 0 var(--ink)', display: 'grid', placeItems: 'center', color: 'var(--bg)',
      transformOrigin: '100% 100%', transform: atRest ? `translateX(${left - rolledLeft}px) scale(${1 + (1 - squash) * 0.6}, ${squash})` : `rotate(${angle}deg)`}}>
      <span style={{display: 'block', font: '900 135px/1 var(--display)', letterSpacing: '-.06em', paddingRight: '.06em', transform: `rotate(${((turns + 1) % 4) * 90}deg)`}}>{number}</span>
    </div>
    {trackWords.map((word, i) => {
      const tw = ramp(frame, wordStarts[i], wordStarts[i] + WORD_DROP);
      if (tw <= 0) return null;
      const y = reduced ? 0 : (1 - easeOutBounce(tw)) * -(520 + i * 40);
      return <span key={word} style={{position: 'absolute', left: WORDS_LEFT, top: WORDS_TOP + i * WORDS_SIZE * 0.99, width: 'max-content', textTransform: 'uppercase', font: `830 ${WORDS_SIZE}px/.99 var(--display)`,
        letterSpacing: '-.045em', paddingRight: '.08em', opacity: Math.min(1, tw * 6), transform: `translateY(${y}px)`}}>{word}</span>;
    })}
    <div style={{position: 'absolute', left: matiX - TRACK_MW / 2, top: GROUND - MATI_H - stepBob, width: TRACK_MW, transformOrigin: '50% 100%', transform: `rotate(${rolling ? 6 : 0}deg)`}}>
      <FrameMati width={TRACK_MW} pose={{blink: frame % 90 > 86 ? 1 : 0, armR: mixArm(armRest, armPose.cheerR, rolling ? 0.55 : 0.15), armL: mixArm(armRest, armPose.raiseMatiL, rolling ? 0.4 : done ? 0.3 + 0.7 * (joy > 0 ? wave : 0) : 0)}} />
    </div>
  </>;
}

export function Introduction({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const {scene, length} = entry;
  const marks = scene.visualCues.map(frames);
  if (scene.id === 'I01') {
    return <AbsoluteFill className="intro-frame intro-answer">
      <h1 className="intro-answer-title">
        <Line frame={frame} start={marks[1]} className="intro-answer-why">THAT’S WHY</Line>
        <Line frame={frame} start={marks[2]} className="intro-answer-built">WE BUILT</Line>
        <Line frame={frame} start={marks[3]} className="intro-answer-brand">{info.project}<span>.</span></Line>
      </h1>
      <Handover frame={frame} marks={marks} />
    </AbsoluteFill>;
  }
  if (scene.id === 'I02') {
    const team = {...info.team, ...props.team};
    const identity = ramp(frame, marks[4] + 10, marks[4] + 27);
    return <AbsoluteFill className={`intro-frame intro-team${props.teamOverlay ? ' intro-team-alpha' : ''}`}>
      {props.teamOverlay ? <>
      <p className="intro-team-kicker" style={{opacity: ramp(frame, marks[1], marks[1] + 14)}}>THE PEOPLE BEHIND UMATE</p>
      <h1 className="intro-team-title">
        <Line frame={frame} start={marks[2]} className="intro-team-meet">MEET</Line>
        <Line frame={frame} start={marks[3]} className="intro-team-the">THE</Line>
        <Line frame={frame} start={marks[4]} className="intro-team-team"><b>TEAM.</b></Line>
      </h1></> : <>
      <h1 className="intro-team-row">
        <Line frame={frame} start={marks[1]} className="intro-team-row-meet">MEET THE</Line>
        <Line frame={frame} start={marks[2]} className="intro-team-row-team"><b>TEAM.</b></Line>
      </h1>
      <TeamCards frame={frame} name={team.name.trim() || 'Credits Habis'} /></>}
      {props.teamOverlay && (team.name.trim() || team.groupNumber.trim()) && <div className="intro-team-identity" style={{opacity: identity}}>
        {team.name.trim() && <strong>{team.name}</strong>}
        {team.groupNumber.trim() && <span>Group {team.groupNumber}</span>}
      </div>}
    </AbsoluteFill>;
  }
  return <AbsoluteFill className="intro-frame intro-track" aria-label={`Track ${info.track.number} — ${info.track.name}`}>
    <p className="intro-competition" style={{opacity: ramp(frame, 0, 13)}}>{info.competition}</p>
    <h1 className="intro-track-title">
      <Line frame={frame} start={marks[1]} className="intro-track-label">TRACK</Line>
      <TrackStage frame={frame} number={String(info.track.number).padStart(2, '0')} />
    </h1>
  </AbsoluteFill>;
}
