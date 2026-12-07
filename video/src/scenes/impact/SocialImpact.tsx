import type {ReactNode} from 'react';
import {AbsoluteFill, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import {ramp, useReducedMotion} from '../../components/Motion';
import {FPS, frames, type TimedScene} from '../../timeline/timing';
import './social-impact.css';

const students = [
  {x: 1130, y: 450, size: 53, core: true},
  {x: 1468, y: 689, size: 53, core: true},
  {x: 918, y: 365, size: 24},
  {x: 1085, y: 236, size: 28},
  {x: 1289, y: 272, size: 31},
  {x: 1015, y: 676, size: 25},
  {x: 1670, y: 518, size: 29},
  {x: 1632, y: 824, size: 28},
] as const;
const existingLinks = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 6], [1, 7]];
const connectedOffsets = [[20, 5], [-18, -11], [0, 0], [0, 0], [11, 13], [0, 0], [-23, -6], [0, 0]];
const hub = {x: 1379, y: 469};
const newLinks = [
  {to: 0, bend: {x: 1248, y: 424}},
  {to: 1, bend: {x: 1467, y: 545}},
  {to: 4, bend: {x: 1416, y: 342}},
  {to: 6, bend: {x: 1510, y: 417}},
];

function TextLine({children, at, time}: {children: ReactNode; at: number; time: number}) {
  const reduced = useReducedMotion();
  const show = ramp(time, at, at + 0.35);
  return <span className="impact-mask">
    <span style={{opacity: show, transform: reduced ? undefined : `translateY(${(1 - show) * 70}%)`}}>{children}</span>
  </span>;
}

function CampusNetwork({time, connect, cues}: {time: number; connect: boolean; cues: number[]}) {
  const reduced = useReducedMotion();
  const paths = connect ? ramp(time, cues[2], cues[4], Easing.inOut(Easing.cubic)) : 0;
  const hubAppear = connect ? ramp(time, cues[1], cues[1] + 0.6) : 0;
  const newLabels = connect ? ramp(time, cues[3], cues[3] + 0.65) : 0;
  const positions = students.map((node, index) => ({
    ...node,
    x: node.x + (reduced ? 0 : connectedOffsets[index][0] * paths),
    y: node.y + (reduced ? 0 : connectedOffsets[index][1] * paths),
  }));
  return <AbsoluteFill className="impact-campus">
    <div className="impact-campus-heading">
      {connect ? <h1 className="impact-campus-connect">
        <TextLine time={time} at={0.08}>CONNECTING</TextLine>
        <TextLine time={time} at={0.28}>THE CAMPUS.</TextLine>
      </h1> : <h1>
        <TextLine time={time} at={0.1}>SAME CAMPUS.</TextLine>
        <TextLine time={time} at={0.38}>DIFFERENT<br />CONNECTIONS.</TextLine>
      </h1>}
      <p className="impact-scenario" style={{opacity: connect ? 1 : ramp(time, 0.7, 1.1)}}>Illustrative campus network</p>
    </div>
    <svg className="impact-network" viewBox="0 0 1920 1080" aria-label={connect
      ? 'The same students with a few new paths across their two existing groups'
      : 'Two students with different numbers of existing connections'}>
      {existingLinks.map(([from, to], index) => {
        const a = positions[from], b = positions[to];
        const show = connect ? 1 : ramp(time, 0.42 + index * 0.13, 0.78 + index * 0.13);
        return <line key={to} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--brand)" strokeWidth="3"
          strokeDasharray="1" pathLength="1" strokeDashoffset={reduced ? 0 : 1 - show} opacity={show * 0.57} />;
      })}
      {newLinks.map(({to, bend}, index) => {
        const node = positions[to];
        const progress = ramp(paths, index * 0.12, 0.62 + index * 0.10);
        return <path key={to} d={`M${hub.x} ${hub.y} Q${bend.x} ${bend.y} ${node.x} ${node.y}`}
          fill="none" pathLength="1" stroke="var(--mint-ink)" strokeWidth="7" strokeLinecap="round"
          strokeDasharray="1" strokeDashoffset={reduced ? 0 : 1 - progress} opacity={reduced ? progress : hubAppear} />;
      })}
      {positions.map((node, index) => {
        const core = 'core' in node;
        const appear = connect ? 1 : ramp(time, core ? 0.08 : 0.52 + index * 0.12, core ? 0.5 : 0.88 + index * 0.12);
        return <circle key={index} cx={node.x} cy={node.y} r={node.size * (reduced ? 1 : 0.92 + 0.08 * appear)}
          fill={core ? 'var(--brand-soft)' : 'var(--bg)'} stroke="var(--brand)" strokeWidth={core ? 6 : 4} opacity={appear} />;
      })}
      {connect && <g opacity={hubAppear}>
        <circle cx={hub.x} cy={hub.y} r="73" fill="var(--mint)" stroke="var(--mint-ink)" strokeWidth="4" />
        <text x={hub.x} y={hub.y + 14} textAnchor="middle" className="impact-network-brand">UMate</text>
      </g>}
      {connect && <g opacity={newLabels} className="impact-peer-label">
        <text x={positions[4].x} y={positions[4].y - 64} textAnchor="middle">Knowledge</text>
        <text x={positions[6].x} y={positions[6].y - 64} textAnchor="middle">Experience</text>
      </g>}
    </svg>
  </AbsoluteFill>;
}

function ClosingStatement({time, cues}: {time: number; cues: number[]}) {
  return <AbsoluteFill className="impact-statement">
    <h1>
      <TextLine time={time} at={cues[1]}>BETTER CONNECTIONS.</TextLine>
      <TextLine time={time} at={cues[2]}>MORE OPPORTUNITIES.</TextLine>
    </h1>
  </AbsoluteFill>;
}

const goals = [
  'No Poverty', 'Zero Hunger', 'Good Health and Well-being', 'Quality Education', 'Gender Equality',
  'Clean Water and Sanitation', 'Affordable and Clean Energy', 'Decent Work and Economic Growth',
  'Industry, Innovation and Infrastructure', 'Reduced Inequalities', 'Sustainable Cities and Communities',
  'Responsible Consumption and Production', 'Climate Action', 'Life Below Water', 'Life on Land',
  'Peace, Justice and Strong Institutions', 'Partnerships for the Goals',
];
const tile = 217;
const pitch = tile + 20;
const gridLeft = (1920 - (6 * tile + 5 * 20)) / 2;
const gridTop = 150;
const centerX = gridLeft + 3 * pitch + tile / 2;
const centerY = gridTop + tile / 2 + pitch / 2;
const notice = 'The content of this publication has not been approved by the United Nations and does not reflect the views of the United Nations or its officials or Member States.';

function GoalWorld({progress, education, inequalities, focusShift}: {
  progress: number; education: number; inequalities: number; focusShift: number;
}) {
  const scale = 1 + progress * 0.62;
  const dx = centerX + (752 - centerX) * progress - centerX * scale;
  const dy = centerY + (519 - centerY) * progress - centerY * scale;
  const edge = progress * 751;
  const focus = ramp(progress, 0.56, 0.95);
  return <AbsoluteFill className="impact-goals">
    <h1 className="impact-goals-title">Sustainable Development Goals</h1>
    <div className="impact-goals-viewport" style={{clipPath: `inset(126px ${edge}px 130px 0)`}}>
      <div className="impact-goals-world" style={{transform: `translate(${dx}px, ${dy}px) scale(${scale})`}}>
        {goals.map((title, index) => {
          const number = index + 1;
          const left = gridLeft + index % 6 * pitch + (index >= 12 ? pitch / 2 : 0);
          const top = gridTop + Math.floor(index / 6) * pitch;
          const strength = number === 4 ? 1 - 0.63 * focusShift : number === 10 ? 0.37 + 0.63 * focusShift : 0;
          return <div className="impact-goal-tile" data-goal={number} key={title} style={{left, top, width: tile, height: tile}}>
            <Img alt={`SDG ${number} — ${title}`} src={staticFile(`assets/sdg/${String(number).padStart(2, '0')}.jpg`)} />
            {strength > 0 && <span className="impact-goal-border" style={{opacity: focus * strength}} />}
          </div>;
        })}
      </div>
    </div>
    <p className="impact-contributions" style={{opacity: education}}>Intended contributions</p>
    <div className="impact-goal-note" style={{top: 220, opacity: education * (1 - 0.37 * focusShift)}}>
      <h2>SDG 4 — Quality Education</h2><p>Making peer learning more accessible.</p>
    </div>
    <div className="impact-goal-note" style={{top: 610, opacity: inequalities}}>
      <h2>SDG 10 — Reduced Inequalities</h2><p>Reducing barriers to campus support.</p>
    </div>
    <footer className="impact-un-credit">
      <strong>United Nations Sustainable Development Goals · www.un.org/sustainabledevelopment</strong>
      <span>{notice}</span>
    </footer>
  </AbsoluteFill>;
}

export function SocialImpact({entry}: {entry: TimedScene}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const {scene} = entry;
  const time = frame / FPS;
  const cues = scene.visualCues;
  if (scene.id === 'S01' || scene.id === 'S02') return <CampusNetwork time={time} connect={scene.id === 'S02'} cues={cues} />;
  if (scene.id === 'S08') return <ClosingStatement time={time} cues={cues} />;
  if (scene.id === 'S04') return <GoalWorld progress={0} education={0} inequalities={0} focusShift={0} />;
  if (scene.id === 'S07') {
    const shift = ramp(time, cues[1] - 0.2, cues[1] + 0.35);
    return <GoalWorld progress={1} education={1} inequalities={shift} focusShift={shift} />;
  }
  const zoomEnd = frames(cues[3]) - 1;
  const progress = reduced ? Number(frame >= zoomEnd / 2) : ramp(frame, 0, zoomEnd, Easing.inOut(Easing.cubic));
  return <GoalWorld progress={progress} education={ramp(time, cues[2], cues[2] + 0.42)} inequalities={0} focusShift={0} />;
}
