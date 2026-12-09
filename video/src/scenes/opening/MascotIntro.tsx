import {AbsoluteFill} from 'remotion';
import {armPose, armRest, FrameMati, FrameUmi, mixArm} from '../../components/FrameMascot';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';

/* The mascot solo that opens the film. 30 fps, 135 frames (4.5 s), designed on a 162-frame plan:
 *   0.5 s  two pairs of eyes light up in a dark room, blink, look away, then toward each other
 *   3.2 s  the lights come on: both characters grip the frame edge
 *   3.7 s  both cheer, then 4.4 s they high-five and a burst of paper squares goes off
 *   4.1 s  the pair shrinks to hopping size, and NetworkHop takes over from the same spots. */
export const MASCOT_INTRO_FRAMES = 135;     // 4.5 s on screen
const DESIGN_FRAMES = 162;                  // the beats below are timed on a 162-frame plan and played at 135/162 speed

const W = 360;                      // character width on the 1920 x 1080 canvas
const BASE_Y = 330;                 // top of both characters
const UMI_X = 520, MATI_X = 1040;   // left edges before the high-five
/** Characters shrink to this scale and keep their feet where they stand; NetworkHop starts from these spots. */
export const S_H = 0.62;
export const W_UMI = W;
export const W_MATI = W * 1.09;
const GATHER = 90;
export const UMI_FEET = {x: UMI_X + GATHER + W / 2, y: BASE_Y + W * 565.4 / 501.6};
export const MATI_FEET = {x: MATI_X - GATHER + (W * 1.09) / 2, y: BASE_Y + W * 1.09 * 585.9 / 548.1};
const CONFETTI = ['#C2502F', '#F4C3A7', '#8FD0B0', '#FFD66B', '#FFF4E8'];

// Deterministic pseudo-random numbers so every render draws the same burst.
const noise = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const bob = (frame: number, start: number, beats: number, beat: number, height: number) => {
  const t = (frame - start) / beat;
  return t < 0 || t > beats ? 0 : -Math.abs(Math.sin(t * Math.PI)) * height;
};

export function MascotIntro({frame: actual}: {frame: number}) {
  const frame = actual * (DESIGN_FRAMES / MASCOT_INTRO_FRAMES);
  const reduced = useReducedMotion();
  // Dark room until the lights come on at frame 96.
  const lights = ramp(frame, 96, 100);
  const eyesIn = ramp(frame, 15, 22);
  const darkRadius = 78;
  const dark = frame < 96;
  const flash = frame >= 96 ? 1 - ramp(frame, 96, 108) : 0;

  // Blink in the dark, then looking away and toward each other.
  const blink = frame >= 33 && frame <= 38 ? 1 - Math.abs(frame - 35.5) / 2.5 : frame >= 104 && frame <= 109 ? 1 - Math.abs(frame - 106.5) / 2.5 : 0;
  const away = ramp(frame, 40, 52) * (1 - ramp(frame, 60, 66));
  const toward = ramp(frame, 62, 84);
  const umiLookX = -0.85 * away + 0.9 * toward * (frame < 96 ? 1 : 1 - ramp(frame, 100, 110));
  const umiLookY = -0.35 * away;
  const matiShift = (14 * away - 16 * toward) * (frame < 96 ? 1 : 1 - ramp(frame, 96, 100));
  const matiTilt = (3 * away - 3 * toward) * (frame < 96 ? 1 : 1 - ramp(frame, 96, 100));

  // Lights on: a small squash-and-pop, hands gripping the edge.
  const pop = ramp(frame, 96, 104);
  const popScale = reduced ? 1 : 1 + 0.07 * Math.sin(pop * Math.PI);
  const edgeIn = ramp(frame, 98, 108);

  // Cheer, then high-five.
  const cheer = ramp(frame, 112, 120) * (1 - ramp(frame, 130, 136));
  const meet = ramp(frame, 130, 140, easeMove);
  const five = ramp(frame, 134, 140);
  const hop = reduced ? 0 : bob(frame, 112, 2, 9, 26);
  const sway = Math.sin(frame * 0.9) * 7 * ramp(frame, 110, 114) * (1 - ramp(frame, 134, 140));

  const umiArmL = mixArm(mixArm(armRest, armPose.edgeL, edgeIn * (1 - cheer) * (1 - five)), armPose.cheerL, cheer);
  const umiArmR = mixArm(mixArm(mixArm(armRest, armPose.edgeR, edgeIn * (1 - cheer) * (1 - five)), armPose.cheerR, cheer), armPose.raiseUmiR, five);
  const matiArmL = mixArm(mixArm(mixArm(armRest, armPose.edgeL, edgeIn * (1 - cheer) * (1 - five)), armPose.cheerL, cheer), armPose.raiseMatiL, five);
  const matiArmR = mixArm(mixArm(armRest, armPose.edgeR, edgeIn * (1 - cheer) * (1 - five)), armPose.cheerR, cheer);

  // Shrink into the dot.
  const shrink = ramp(frame, 142, 162, easeMove);
  const gather = GATHER * meet;                                        // how far each side walks toward the middle
  const charScale = 1 - (1 - S_H) * shrink;

  // A short screen punch when the lights come on and again on the high-five.
  const hit = (at: number) => frame >= at ? Math.max(0, 1 - (frame - at) / 6) : 0;
  const punch = reduced ? 0 : Math.max(hit(96), hit(136) * 0.8);
  const shake = Math.sin(frame * 2.4) * punch * 6;
  const stage = {position: 'absolute' as const, left: 0, top: 0, width: 1920, height: 1080,
    transformOrigin: '960px 540px', transform: `translate(${shake}px, ${-shake * 0.6}px) scale(${1 + 0.045 * punch})`};

  const burst = frame - 136;
  const pieces = burst >= 0 && burst < 26 ? Array.from({length: 30}, (_, i) => {
    const angle = noise(i) * Math.PI * 2, speed = 120 + noise(i + 40) * 260, t = burst / 25;
    const x = Math.cos(angle) * speed * t, y = Math.sin(angle) * speed * t + 220 * t * t;
    return {i, x, y, spin: noise(i + 90) * 540 * t, size: 12 + noise(i + 7) * 14, color: CONFETTI[i % CONFETTI.length], opacity: 1 - ramp(burst, 16, 25)};
  }) : [];

  const umiLeft = UMI_X + gather, matiLeft = MATI_X - gather;
  const common = {darkRadius: dark ? darkRadius : undefined, darkOpacity: dark ? eyesIn : 1,
    glow: dark ? 1 : 0, glint: dark ? 1 : 1 - ramp(frame, 96, 110)};

  return <AbsoluteFill style={{background: dark ? '#120e0c' : 'var(--bg)', }}>
    <div style={{position: 'absolute', inset: 0, background: 'var(--bg)', opacity: lights}} />
    <div style={stage}>
      <div style={{position: 'absolute', left: umiLeft, top: BASE_Y + hop, transform: `scale(${popScale * charScale})`, transformOrigin: '50% 100%'}}>
        <FrameUmi width={W} pose={{...common, lookX: umiLookX, lookY: umiLookY, blink, joy: cheer, armL: umiArmL, armR: umiArmR, sprout: sway}} />
      </div>
      <div style={{position: 'absolute', left: matiLeft + matiShift, top: BASE_Y + hop, transform: `rotate(${matiTilt}deg) scale(${popScale * charScale})`, transformOrigin: '50% 100%'}}>
        <FrameMati width={W * 1.09} pose={{...common, blink, armL: matiArmL, armR: matiArmR}} />
      </div>
      {pieces.map((piece) => <span key={piece.i} style={{position: 'absolute', left: (UMI_X + MATI_X + W) / 2 + piece.x - piece.size / 2, top: BASE_Y + 170 + piece.y,
        width: piece.size, height: piece.size, borderRadius: 3, background: piece.color, opacity: piece.opacity, transform: `rotate(${piece.spin}deg)`}} />)}
    </div>
    <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash * 0.85, pointerEvents: 'none'}} />
  </AbsoluteFill>;
}
