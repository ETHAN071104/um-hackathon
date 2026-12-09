import type {ReactNode} from 'react';
import {AbsoluteFill, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import {FrameMati, FrameUmi, armPose, armRest, mixArm} from '../../components/FrameMascot';
import {ramp, useReducedMotion} from '../../components/Motion';
import {Envelope} from '../intro/QuestionProblem';
import {FPS, frames, type TimedScene} from '../../timeline/timing';
import './social-impact.css';

function TextLine({children, at, time}: {children: ReactNode; at: number; time: number}) {
  const reduced = useReducedMotion();
  const show = ramp(time, at, at + 0.35);
  return <span className="impact-mask">
    <span style={{opacity: show, transform: reduced ? undefined : `translateY(${(1 - show) * 70}%)`}}>{children}</span>
  </span>;
}

/* S01/S02: one continuous story. Umi and three people with relevant experience (Mati and two others) sit in separate student circles on the same campus.
 * Umi's question becomes an envelope, green connections grow across the gap to all three and the UMate wordmark appears. */
const UC = {x: 390, y: 700}, MC = {x: 1530, y: 700};
const BC = {x: 1110, y: 540}, CC = {x: 1110, y: 900};
const umiNodes = [[-250, -40], [-170, 140], [-215, -215], [200, -140], [150, 150]] as const;
const matiNodes = [[250, -90], [170, 140], [30, -200], [-200, -140], [-150, 150]] as const;
const miniUp = [[-85, -45], [75, -75], [85, 55]] as const;
const miniDown = [[-85, 45], [75, 75], [85, -55]] as const;
const P0 = {x: UC.x + 135, y: UC.y};
// Three connections leave Umi's circle: to Mati (main), to the upper helper and to the lower helper.
const curves = [
  {to: {x: MC.x - 115, y: MC.y}, via: {x: 960, y: 700}, delay: 0},
  {to: {x: BC.x - 85, y: BC.y - 45}, via: {x: 790, y: 470}, delay: 0.08},
  {to: {x: CC.x - 85, y: CC.y + 45}, via: {x: 790, y: 930}, delay: 0.16},
];
const bez = (c: {to: {x: number; y: number}; via: {x: number; y: number}}, p: number) => ({
  x: (1 - p) ** 2 * P0.x + 2 * (1 - p) * p * c.via.x + p * p * c.to.x,
  y: (1 - p) ** 2 * P0.y + 2 * (1 - p) * p * c.via.y + p * p * c.to.y,
});
const T = {bubbleToEnv: [0.2, 0.6], grow: [0.75, 2.0], cross: [2.35, 3.0], wordmark: [2.95, 3.65]} as const;
const smoothStep = (t: number) => t * t * (3 - 2 * t);

function Avatar({x, y, tone, pop, r = 32}: {x: number; y: number; tone: 'brand' | 'mint'; pop: number; r?: number}) {
  const fill = tone === 'brand' ? 'var(--brand-soft)' : 'var(--mint)';
  const stroke = tone === 'brand' ? 'var(--brand)' : 'var(--mint-ink)';
  const k = r / 32;
  return <g transform={`translate(${x} ${y}) scale(${(0.7 + 0.3 * pop) * k})`} opacity={pop}>
    <circle r="32" fill={fill} stroke={stroke} strokeWidth="3.5" />
    <circle cx="0" cy="-8" r="9" fill="none" stroke={stroke} strokeWidth="3" />
    <path d="M-15 17 Q0 2 15 17" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
  </g>;
}

function Tag({x, y, children, tone, show, small = false}: {x: number; y: number; children: ReactNode; tone: 'bg' | 'mint'; show: number; small?: boolean}) {
  return <div style={{position: 'absolute', left: x, top: y - 12 * (1 - show), transform: 'translateX(-50%)', opacity: show, padding: small ? '5px 16px 7px' : '8px 22px 11px', borderRadius: 16,
    border: '3.5px solid var(--ink)', background: tone === 'bg' ? 'var(--bg)' : 'var(--mint)', font: `780 ${small ? 24 : 32}px/1.1 var(--display)`, letterSpacing: '-.03em', whiteSpace: 'nowrap', color: 'var(--ink)'}}>{children}</div>;
}

function CampusNetwork({time, connect, cues}: {time: number; connect: boolean; cues: number[]}) {
  const reduced = useReducedMotion();
  const frame = Math.round(time * FPS);
  void cues;
  const popU = (i: number) => connect || reduced ? 1 : ramp(time, 0.35 + i * 0.1, 0.7 + i * 0.1);
  const popM = (i: number) => connect || reduced ? 1 : ramp(time, 0.55 + i * 0.1, 0.9 + i * 0.1);
  const popB = (i: number) => connect || reduced ? 1 : ramp(time, 0.75 + i * 0.1, 1.1 + i * 0.1);
  const popC = (i: number) => connect || reduced ? 1 : ramp(time, 0.85 + i * 0.1, 1.2 + i * 0.1);
  const umiIn = connect || reduced ? 1 : ramp(time, 0.3, 0.8);
  const matiIn = connect || reduced ? 1 : ramp(time, 0.5, 1.0);
  const bubble = connect ? 1 - ramp(time, T.bubbleToEnv[0], T.bubbleToEnv[1]) : ramp(time, 1.4, 1.8);
  const badge = connect ? 1 : ramp(time, 1.9, 2.3);
  const envelopeStage = connect ? ramp(time, T.bubbleToEnv[0], T.bubbleToEnv[1]) : 0;
  const grows = curves.map((c) => connect ? smoothStep(ramp(time, T.grow[0] + c.delay, T.grow[1] + c.delay)) : 0);
  const arrivals = curves.map((c) => connect ? ramp(time, T.grow[1] + c.delay - 0.05, T.grow[1] + c.delay + 0.25) : 0);
  const react = connect ? ramp(time, T.grow[1], T.grow[1] + 0.5) : 0;
      const wave = reduced ? 0 : react * (0.5 + 0.5 * Math.sin(frame * 0.35));
  const startSpot = {x: UC.x + 70, y: UC.y - 255};
  const matiLift = reduced ? 0 : Math.sin(Math.PI * ramp(time, T.grow[1], T.grow[1] + 0.6)) * 16;
  const pulse = (a: number) => 1 + (reduced ? 0 : Math.sin(Math.PI * a) * 0.12);
  const pathD = (c: typeof curves[number]) => `M${P0.x} ${P0.y} Q${c.via.x} ${c.via.y} ${c.to.x} ${c.to.y}`;
  const mini = (center: {x: number; y: number}, nodes: readonly (readonly [number, number])[], pop: (i: number) => number, arrive: number) => <g>
    {nodes.map(([dx, dy], i) => <line key={`l${i}`} x1={center.x} y1={center.y} x2={center.x + dx} y2={center.y + dy} stroke="var(--mint-ink)" strokeWidth="3" opacity={0.45 * pop(i)} />)}
    {nodes.map(([dx, dy], i) => <Avatar key={`a${i}`} x={center.x + dx} y={center.y + dy} tone="mint" pop={pop(i)} r={26} />)}
    <g transform={`translate(${center.x} ${center.y}) scale(${pulse(arrive)}) translate(${-center.x} ${-center.y})`}><Avatar x={center.x} y={center.y} tone="mint" pop={pop(0)} r={38} /></g>
  </g>;
  return <AbsoluteFill className="impact-campus">
    <div className="impact-campus-heading" style={{top: 110}}>
      {connect ? <h1 className="impact-campus-connect">
        <TextLine time={time} at={0.08}>ONE CAMPUS.</TextLine>
        <TextLine time={time} at={0.28}>CONNECTED BY UMATE.</TextLine>
      </h1> : <h1>
        <TextLine time={time} at={0.1}>SAME CAMPUS.</TextLine>
        <TextLine time={time} at={0.38}>SEPARATE CIRCLES.</TextLine>
      </h1>}
    </div>
    <svg className="impact-network" viewBox="0 0 1920 1080" aria-label="Umi sits in one student circle; Mati and two other students with relevant experience sit in separate circles; UMate connects them">
      {umiNodes.map(([dx, dy], i) => <line key={`u${i}`} x1={UC.x} y1={UC.y} x2={UC.x + dx} y2={UC.y + dy} stroke="var(--brand)" strokeWidth="3" opacity={0.45 * popU(i)} />)}
      {[[0, 2], [1, 4], [2, 3]].map(([a, b], i) => <line key={`uu${i}`} x1={UC.x + umiNodes[a][0]} y1={UC.y + umiNodes[a][1]} x2={UC.x + umiNodes[b][0]} y2={UC.y + umiNodes[b][1]} stroke="var(--brand)" strokeWidth="3" opacity={0.3 * popU(i)} />)}
      {matiNodes.map(([dx, dy], i) => <line key={`m${i}`} x1={MC.x} y1={MC.y} x2={MC.x + dx} y2={MC.y + dy} stroke="var(--mint-ink)" strokeWidth="3" opacity={0.45 * popM(i)} />)}
      {[[0, 2], [1, 4], [2, 3]].map(([a, b], i) => <line key={`mm${i}`} x1={MC.x + matiNodes[a][0]} y1={MC.y + matiNodes[a][1]} x2={MC.x + matiNodes[b][0]} y2={MC.y + matiNodes[b][1]} stroke="var(--mint-ink)" strokeWidth="3" opacity={0.3 * popM(i)} />)}
      {umiNodes.map(([dx, dy], i) => <Avatar key={`ua${i}`} x={UC.x + dx} y={UC.y + dy} tone="brand" pop={popU(i)} />)}
      {matiNodes.map(([dx, dy], i) => <Avatar key={`ma${i}`} x={MC.x + dx} y={MC.y + dy} tone="mint" pop={popM(i)} />)}
      {mini(BC, miniUp, popB, arrivals[1])}
      {mini(CC, miniDown, popC, arrivals[2])}
      {connect && <>
        {curves.map((c, i) => <path key={i} d={pathD(c)} fill="none" stroke="var(--mint-ink)" strokeWidth="8" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - grows[i]} />)}
      </>}
    </svg>
    <div style={{position: 'absolute', left: UC.x - 105, top: UC.y - 200 + (1 - umiIn) * 40, width: 210, opacity: umiIn}}>
      <FrameUmi width={210} pose={{lookX: 0.9, lookY: -0.3, joy: connect ? ramp(time, T.grow[1], T.grow[1] + 0.3) : 0, mouthO: connect ? 1 - ramp(time, T.grow[1], T.grow[1] + 0.3) : 0.25,
        sprout: connect ? 0 : 8, blink: frame % 90 > 86 ? 1 : 0}} />
    </div>
    <div style={{position: 'absolute', left: MC.x - 105, top: MC.y - 200 - matiLift + (1 - matiIn) * 40, width: 210, opacity: matiIn, transformOrigin: '50% 100%', transform: `rotate(${-3 * react}deg)`}}>
      <FrameMati width={210} pose={{blink: frame % 100 > 96 ? 1 : 0, armL: mixArm(armRest, armPose.raiseMatiL, 0.5 * react + 0.5 * wave * react)}} />
    </div>
    <Tag x={UC.x + 70} y={UC.y - 300} tone="bg" show={bubble}>Internship prep?</Tag>
    <Tag x={MC.x} y={MC.y - 300} tone="mint" show={badge}>Internship experience</Tag>
    <Tag x={BC.x} y={BC.y - 140} tone="mint" show={badge} small>Experience</Tag>
    <Tag x={CC.x} y={CC.y + 100} tone="mint" show={badge} small>Experience</Tag>
    {connect && curves.map((c, i) => {
      const e = bez(c, grows[i]);
      const flying = grows[i] > 0 ? 1 : 0;
      const x = flying ? e.x : startSpot.x + (P0.x - startSpot.x) * smoothStep(envelopeStage);
      const y = flying ? e.y - 6 : startSpot.y + (P0.y - startSpot.y) * smoothStep(envelopeStage);
      const opacity = (i === 0 ? envelopeStage : envelopeStage * (grows[0] > 0 ? 1 : 0)) * (1 - arrivals[i]);
      return opacity > 0.01 ? <Envelope key={i} x={x} y={y} spin={(reduced ? 0 : (grows[i] > 0 && grows[i] < 1 ? -12 + 24 * grows[i] : 0)) - 6} opacity={opacity} /> : null;
    })}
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
