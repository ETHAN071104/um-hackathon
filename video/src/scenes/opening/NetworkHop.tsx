import {AbsoluteFill} from 'remotion';
import {armPose, armRest, type Arm, FrameMati, FrameUmi, mixArm} from '../../components/FrameMascot';
import {easeMove, ramp} from '../../components/Motion';
import {MATI_FEET, S_H, UMI_FEET, W_MATI, W_UMI} from './MascotIntro';

/* After the high-five the pair hop across the screen. Each jump draws a curved line behind it, and the line fades
 * almost as soon as they land, leaving only the hop. One character leaves, then the camera dives into Umi's face.
 * Each landing spot is a plain person icon that lights up when Umi or Mati reaches it: they are looking for people.
 * Frames count from the end of MascotIntro (30 fps): 14-88 hops, 90-120 push-in on Umi's face. */
export const NETWORK_FRAMES = 126;
export const ZOOM_START = 90;
export const ZOOM_END = 120;
export const ZOOM_WIDTH = 1700;     // Umi's width on screen at the deepest point of the push-in

interface P {x: number; y: number}
interface Hop {to: P; start: number; fly: number; bend: number}
const FINAL: P = {x: 960, y: 730};
const umiHops: Hop[] = [
  {to: {x: 260, y: 720}, start: 14, fly: 14, bend: 0.3},
  {to: {x: 700, y: 420}, start: 34, fly: 14, bend: -0.3},
  {to: {x: 1280, y: 560}, start: 54, fly: 14, bend: 0.3},
  {to: FINAL, start: 74, fly: 14, bend: -0.3},
];
const matiHops: Hop[] = [
  {to: {x: 1660, y: 660}, start: 20, fly: 14, bend: -0.3},
  {to: {x: 1400, y: 390}, start: 40, fly: 14, bend: 0.3},
  {to: {x: 2060, y: 140}, start: 60, fly: 18, bend: -0.3},
];

const umiH = W_UMI * 565.4 / 501.6, matiH = W_MATI * 585.9 / 548.1;
export const UMI_FACE = {x: FINAL.x, y: FINAL.y - umiH * S_H * (1 - 0.414)};
const ZOOM = ZOOM_WIDTH / (W_UMI * S_H);
const ARC = 150;

/** Control point of the curve for one jump: the midpoint pushed sideways by a share of the distance. */
function control(from: P, hop: Hop): P {
  const dx = hop.to.x - from.x, dy = hop.to.y - from.y;
  return {x: (from.x + hop.to.x) / 2 - dy * hop.bend, y: (from.y + hop.to.y) / 2 + dx * hop.bend};
}
const along = (from: P, ctrl: P, to: P, t: number): P => ({
  x: (1 - t) ** 2 * from.x + 2 * (1 - t) * t * ctrl.x + t ** 2 * to.x,
  y: (1 - t) ** 2 * from.y + 2 * (1 - t) * t * ctrl.y + t ** 2 * to.y,
});

function track(frame: number, origin: P, hops: Hop[]) {
  let pos = origin, from = origin;
  let air = 0, landed = -999, dx = 0;
  for (const hop of hops) {
    if (frame >= hop.start) {
      const t = Math.min(1, (frame - hop.start) / hop.fly);
      const e = t * t * (3 - 2 * t);
      const spot = along(from, control(from, hop), hop.to, e);
      pos = {x: spot.x, y: spot.y - Math.sin(Math.PI * t) * ARC};
      air = t < 1 ? Math.sin(Math.PI * t) : 0;
      if (t >= 1) landed = hop.start + hop.fly;
      dx = hop.to.x - from.x;
    }
    from = hop.to;
  }
  const bump = Math.max(0, 1 - (frame - landed) / 6);
  // Anticipation: crouch for four frames before each take-off.
  const crouch = Math.max(0, ...hops.map((hop) => frame >= hop.start - 4 && frame < hop.start ? ramp(frame, hop.start - 4, hop.start) : 0));
  const since = frame - landed;
  const wiggle = landed >= 0 && since >= 0 ? Math.exp(-since / 9) * Math.cos(since * 0.8) * 16 : -6 * air;
  const flap = air * 0.9 + bump * 0.6;
  return {pos, air, dx, wiggle, flap, sx: 1 + 0.1 * bump + 0.12 * crouch - 0.04 * air, sy: 1 - 0.16 * bump - 0.22 * crouch + 0.08 * air};
}

/** A plain person icon (not a real student): the character lands on it, and it lights up when someone is found. */
function Person({x, y, lit, pulse, opacity}: {x: number; y: number; lit: boolean; pulse: number; opacity: number}) {
  const fill = lit ? '#F4C3A7' : '#EBDDD2', stroke = lit ? '#C2502F' : '#CDBBAE';
  return <g opacity={opacity}>
    {lit && <circle cx={x} cy={y + 46} r={44 + pulse * 26} fill="none" stroke="#C2502F" strokeWidth="5" opacity={0.25 + pulse * 0.5} />}
    <circle cx={x} cy={y + 30} r="14" fill={fill} stroke={stroke} strokeWidth="4" />
    <path d={`M${x - 26} ${y + 74} Q${x - 26} ${y + 50} ${x} ${y + 50} Q${x + 26} ${y + 50} ${x + 26} ${y + 74} Z`} fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
  </g>;
}

/** Each hop leaves a curve that draws as the character flies and fades just after the landing. The person icon at the
 * landing spot appears before the jump, lights up on landing, and fades a little later (Umi's last one stays). */
function Trails({frame, origin, hops, keepLast = false}: {frame: number; origin: P; hops: Hop[]; keepLast?: boolean}) {
  let from = origin;
  return <>{hops.map((hop, index) => {
    const start = from;
    from = hop.to;
    if (frame < hop.start - 10) return null;
    const ctrl = control(start, hop);
    const draw = ramp(frame, hop.start, hop.start + hop.fly);
    const land = hop.start + hop.fly;
    const line = frame < hop.start ? 0 : 1 - ramp(frame, land + 1, land + 9);
    const last = keepLast && index === hops.length - 1;
    const icon = ramp(frame, hop.start - 10, hop.start - 3) * (last ? 1 : 1 - ramp(frame, land + 14, land + 24));
    if (line <= 0 && icon <= 0) return null;
    const pulse = frame >= land ? Math.max(0, 1 - (frame - land) / 10) : 0;
    return <g key={index}>
      {line > 0 && <path d={`M${start.x} ${start.y} Q${ctrl.x} ${ctrl.y} ${hop.to.x} ${hop.to.y}`} pathLength={1} fill="none" stroke="#C2502F" strokeWidth="7"
        strokeLinecap="round" strokeDasharray="1" strokeDashoffset={1 - draw} opacity={line} />}
      <Person x={hop.to.x} y={hop.to.y + 12} lit={frame >= land} pulse={pulse} opacity={icon} />
    </g>;
  })}</>;
}

export function NetworkHop({frame}: {frame: number}) {
  const zoomK = ramp(frame, ZOOM_START, ZOOM_END, easeMove);
  const zoom = Math.exp(Math.log(ZOOM) * zoomK);
  const settle = ramp(frame, 0, 10);

  const umi = track(frame, UMI_FEET, umiHops);
  const mati = track(frame, MATI_FEET, matiHops);
  const matiGone = frame > 80;

  // Arms swing up in the air and on landing; the sprout whips after each landing.
  const swing = (flap: number, side: 1 | -1, base: Arm = armRest): Arm => ({x: base.x + 5 * flap * side, y: base.y - 16 * flap, r: base.r - 14 * flap * side});
  const umiArmL = swing(umi.flap, -1);
  const umiArmR = swing(umi.flap, 1, mixArm(armPose.raiseUmiR, armRest, settle));
  const matiArmL = swing(mati.flap, -1, mixArm(armPose.raiseMatiL, armRest, settle));
  const matiArmR = swing(mati.flap, 1);
  const place = (feet: P, width: number, height: number) => ({position: 'absolute' as const, left: feet.x - width / 2, top: feet.y - height, transformOrigin: '50% 100%'});

  return <AbsoluteFill>
    <div style={{position: 'absolute', inset: 0, transformOrigin: `${UMI_FACE.x}px ${UMI_FACE.y}px`,
      transform: `translate(${960 - UMI_FACE.x}px, ${540 - UMI_FACE.y}px) scale(${zoom})`}}>
      <svg viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', opacity: 1 - ramp(frame, ZOOM_START, ZOOM_START + 12)}} aria-hidden="true">
        <Trails frame={frame} origin={UMI_FEET} hops={umiHops} keepLast />
        <Trails frame={frame} origin={MATI_FEET} hops={matiHops} />
      </svg>
      <div style={{...place(umi.pos, W_UMI, umiH), transform: `scale(${S_H * umi.sx}, ${S_H * umi.sy})`}}>
        <FrameUmi width={W_UMI} pose={{lookX: Math.sign(umi.dx) * 0.6 * umi.air, lookY: -0.2 * umi.air, joy: Math.max(0, 1 - (frame - 88) / 12) * ramp(frame, 86, 88), armL: umiArmL, armR: umiArmR, sprout: umi.wiggle}} />
      </div>
      {!matiGone && <div style={{...place(mati.pos, W_MATI, matiH), transform: `scale(${S_H * mati.sx}, ${S_H * mati.sy})`}}>
        <FrameMati width={W_MATI} pose={{armL: matiArmL, armR: matiArmR}} />
      </div>}
    </div>
  </AbsoluteFill>;
}
