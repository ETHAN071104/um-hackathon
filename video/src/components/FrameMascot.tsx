import type {CSSProperties, ReactNode} from 'react';
import {Img, staticFile} from 'remotion';

/* Frame-driven Umi and Mati. Layer geometry is copied from frontend/src/umate/mascot/rig.ts (the original
 * artwork, cut into layers). Remotion renders frame by frame, so nothing here uses CSS transitions or timers:
 * every pose value is passed in and applied directly. */

interface Layer {file: string; x: number; y: number; w: number; h: number}
interface Rig {w: number; h: number; layers: Record<string, Layer>}

const umiRig: Rig = {w: 501.6, h: 565.4, layers: {
  eye_l: {file: 'umi-eye_l', x: 148.8, y: 204.6, w: 59, h: 61},
  eye_r: {file: 'umi-eye_r', x: 316.2, y: 203.4, w: 56, h: 61},
  mouth: {file: 'umi-mouth', x: 230.6, y: 242.4, w: 63, h: 28},
  sprout: {file: 'umi-sprout', x: 213.9, y: 0, w: 111, h: 76},
  arm_l: {file: 'umi-arm_l', x: 0, y: 248.6, w: 108, h: 221},
  arm_r: {file: 'umi-arm_r', x: 386.9, y: 249.9, w: 115, h: 219},
  body: {file: 'umi-body', x: 0, y: 0, w: 502, h: 565},
}};
const matiRig: Rig = {w: 548.1, h: 585.9, layers: {
  arm_l: {file: 'mati-arm_l', x: 0, y: 261, w: 113, h: 213},
  arm_r: {file: 'mati-arm_r', x: 427.8, y: 258.5, w: 120, h: 216},
  body: {file: 'mati-body', x: 0, y: 0, w: 548, h: 586},
}};

/** Eye centres in rig coordinates, used for the dark-room reveal mask. */
export const eyeCentres = {
  umi: [[178.3, 235.1], [344.2, 233.9]],
  mati: [[184.3, 226.6], [376.3, 239.6]],
} as const;

export interface Arm {x: number; y: number; r: number}
export const armRest: Arm = {x: 0, y: 0, r: 0};
/** Percent translate plus rotation. The lobes are short and the body image has the original arms cut out, so the lift
 * stays small: a lobe that rises too far uncovers the cut edge on the body. */
export const armPose = {
  edgeL: {x: 14, y: -10, r: -18}, edgeR: {x: -14, y: -10, r: 18},
  cheerL: {x: -6, y: -24, r: 14}, cheerR: {x: 6, y: -24, r: -14},
  raiseUmiR: {x: 5, y: -26, r: -14}, raiseMatiL: {x: -5, y: -26, r: 14},
} satisfies Record<string, Arm>;
export const mixArm = (a: Arm, b: Arm, t: number): Arm => ({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r: a.r + (b.r - a.r) * t});

export interface MascotPose {
  lookX?: number; lookY?: number;   // -1..1, Umi only
  blink?: number;                   // 0 open .. 1 closed
  joy?: number;                     // 0..1, Umi's closed happy eyes
  glow?: number;                    // 0..1, soft light around the eyes in the dark
  glint?: number;                   // 0..1, a small highlight on each eye
  mouthO?: number;                  // 0..1, Umi's small round "oh" mouth (puzzled)
  armL?: Arm; armR?: Arm;
  sprout?: number;                  // degrees
  /** Radius (screen px) of the spotlights that show only the eyes. Omit to show the whole character. */
  darkRadius?: number;
  darkOpacity?: number;
}

const pct = (value: number, total: number) => `${(value / total) * 100}%`;
const place = (rig: Rig, layer: Layer): CSSProperties => ({
  left: pct(layer.x, rig.w), top: pct(layer.y, rig.h), width: pct(layer.w, rig.w), height: pct(layer.h, rig.h),
});
const pivot = (layer: Layer, px: number, py: number): CSSProperties => ({
  transformOrigin: `${((px - layer.x) / layer.w) * 100}% ${((py - layer.y) / layer.h) * 100}%`,
});
const arm = (value: Arm | undefined) => {
  const {x, y, r} = value ?? armRest;
  return `translate(${x}%, ${y}%) rotate(${r}deg)`;
};
const src = (file: string) => staticFile(`assets/mascot/${file}.webp`);

/** Each arm layer is a rounded lobe plus thin tails that blend into the body at rest. Once the arm moves away from
 * its rest position those tails show as slivers, so they fade out as the pose leaves rest. [first, last] is the
 * lobe's share of the layer height. */
const lobes: Record<string, [number, number]> = {
  'umi-arm_l': [27.6, 79.5], 'umi-arm_r': [27.6, 80.3], 'mati-arm_l': [9.5, 54], 'mati-arm_r': [29, 74.6],
};
function ArmImg({layer, rig, px, py, value}: {layer: Layer; rig: Rig; px: number; py: number; value?: Arm}) {
  const [from, to] = lobes[layer.file];
  const moved = Math.min(1, (Math.abs(value?.y ?? 0) + Math.abs(value?.x ?? 0) * 0.5 + Math.abs(value?.r ?? 0) * 0.4) / 8);
  const tail = 1 - moved;
  const mask = `linear-gradient(to bottom, rgba(0,0,0,${tail}) 0%, rgba(0,0,0,${tail}) ${from - 3}%, #000 ${from + 3}%, #000 ${to - 3}%, rgba(0,0,0,${tail}) ${to + 3}%, rgba(0,0,0,${tail}) 100%)`;
  return <Img src={src(layer.file)} style={{position: 'absolute', ...place(rig, layer), ...pivot(layer, px, py), transform: arm(value),
    WebkitMaskImage: mask, maskImage: mask}} />;
}

const INK = '#2a1d19';

function darkMask(rig: Rig, eyes: readonly (readonly [number, number])[], radius: number) {
  const scale = 1; // radius is in screen pixels
  return eyes.map(([x, y]) => `radial-gradient(circle at ${pct(x, rig.w)} ${pct(y, rig.h)}, #000 ${radius * 0.55 * scale}px, transparent ${radius * scale}px)`).join(', ');
}


function EyeGlow({rig, eyes, width, amount}: {rig: Rig; eyes: readonly (readonly [number, number])[]; width: number; amount: number}) {
  if (amount <= 0) return null;
  return <>{eyes.map(([x, y], index) => <div key={index} style={{position: 'absolute', left: pct(x, rig.w), top: pct(y, rig.h), width: width * 0.62, height: width * 0.62,
    transform: 'translate(-50%, -50%)', borderRadius: '50%', opacity: amount,
    background: 'radial-gradient(circle, rgba(255,243,222,0.85) 0%, rgba(255,226,190,0.32) 42%, rgba(255,226,190,0) 70%)'}} />)}</>;
}

export function FrameUmi({width, pose = {}, style, children}: {width: number; pose?: MascotPose; style?: CSSProperties; children?: ReactNode}) {
  const rig = umiRig;
  const {eye_l, eye_r, mouth, sprout, arm_l, arm_r, body} = rig.layers;
  const {lookX = 0, lookY = 0, blink = 0, joy = 0, mouthO = 0, glow = 0, glint = 0, armL, armR, sprout: sway = 0, darkRadius, darkOpacity = 1} = pose;
  const dark = darkRadius !== undefined;
  const mask = dark ? darkMask(rig, eyeCentres.umi, darkRadius) : undefined;
  const eye = (layer: Layer) => <div style={{position: 'absolute', ...place(rig, layer), opacity: 1 - joy,
    transform: `translate(${lookX * 20}%, ${lookY * 15}%)`}}>
    <Img src={src(layer.file)} style={{display: 'block', width: '100%', height: '100%', transform: `scaleY(${1 - blink * 0.9})`, transformOrigin: '50% 55%'}} />
    <span style={{position: 'absolute', left: '56%', top: '16%', width: '22%', height: '20%', borderRadius: '50%', background: '#fff', opacity: glint * (1 - blink)}} />
  </div>;
  const centre = (layer: Layer) => ({cx: layer.x + layer.w / 2, cy: layer.y + layer.h / 2});
  const l = centre(eye_l), r = centre(eye_r);
  return <div style={{position: 'relative', width, aspectRatio: `${rig.w} / ${rig.h}`, ...style}}>
    <EyeGlow rig={rig} eyes={eyeCentres.umi} width={width} amount={glow * darkOpacity} />
    <div style={{position: 'absolute', inset: 0, opacity: darkOpacity, WebkitMaskImage: mask, maskImage: mask}}>
      <Img src={src(body.file)} style={{position: 'absolute', ...place(rig, body)}} />
      <Img src={src(sprout.file)} style={{position: 'absolute', ...place(rig, sprout), transformOrigin: '50% 95%', transform: `rotate(${sway}deg)`}} />
      <ArmImg layer={arm_l} rig={rig} px={78} py={282} value={armL} />
      <ArmImg layer={arm_r} rig={rig} px={424} py={282} value={armR} />
      <Img src={src(mouth.file)} style={{position: 'absolute', ...place(rig, mouth), opacity: 1 - mouthO}} />
      <svg viewBox={`0 0 ${rig.w} ${rig.h}`} style={{position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', overflow: 'visible', opacity: mouthO}} aria-hidden="true">
        <ellipse cx={mouth.x + mouth.w / 2} cy={mouth.y + mouth.h / 2 + 2} rx="9" ry="11" fill={INK} />
      </svg>
      {eye(eye_l)}{eye(eye_r)}
      <svg viewBox={`0 0 ${rig.w} ${rig.h}`} style={{position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', overflow: 'visible', opacity: joy}} aria-hidden="true">
        <g fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round">
          <path d={`M${l.cx - 26} ${l.cy + 10} Q${l.cx} ${l.cy - 28} ${l.cx + 26} ${l.cy + 10}`} />
          <path d={`M${r.cx - 26} ${r.cy + 10} Q${r.cx} ${r.cy - 28} ${r.cx + 26} ${r.cy + 10}`} />
        </g>
      </svg>
    </div>
    {children}
  </div>;
}

export function FrameMati({width, pose = {}, style, children}: {width: number; pose?: MascotPose; style?: CSSProperties; children?: ReactNode}) {
  const rig = matiRig;
  const {arm_l, arm_r, body} = rig.layers;
  const {blink = 0, glow = 0, glint = 0, armL, armR, darkRadius, darkOpacity = 1} = pose;
  const dark = darkRadius !== undefined;
  const mask = dark ? darkMask(rig, eyeCentres.mati, darkRadius) : undefined;
  return <div style={{position: 'relative', width, aspectRatio: `${rig.w} / ${rig.h}`, ...style}}>
    <EyeGlow rig={rig} eyes={eyeCentres.mati} width={width} amount={glow * darkOpacity} />
    <div style={{position: 'absolute', inset: 0, opacity: darkOpacity, WebkitMaskImage: mask, maskImage: mask,
      transform: `scaleY(${1 - blink * 0.12})`, transformOrigin: '50% 40%'}}>
      <Img src={src(body.file)} style={{position: 'absolute', ...place(rig, body)}} />
      <ArmImg layer={arm_l} rig={rig} px={84} py={292} value={armL} />
      <ArmImg layer={arm_r} rig={rig} px={466} py={292} value={armR} />
      {eyeCentres.mati.map(([x, y], index) => <span key={index} style={{position: 'absolute', left: pct(x + 14, rig.w), top: pct(y - 16, rig.h), width: width * 0.034, height: width * 0.034,
        borderRadius: '50%', background: '#fff', opacity: glint * (1 - blink), transform: 'translate(-50%, -50%)'}} />)}
    </div>
    {children}
  </div>;
}
