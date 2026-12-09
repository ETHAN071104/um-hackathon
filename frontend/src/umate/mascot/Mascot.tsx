import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { clamp, rand, usePrefersReducedMotion } from '../motion';
import { matiRig, umiRig, type CharacterRig, type RigLayer } from './rig';
import './mascot.css';

/*
 * Umi and Mati are the original supplied mascots, split into layers from their own pixels
 * (see tools/build_mascot_rig.py). Nothing is redrawn except three small expression stand-ins that
 * the artwork does not include yet: closed happy eyes, closed resting eyes and a small "o" mouth.
 * They are listed in docs/frontend-redesign.md so proper artwork can replace them.
 */

export type GazeMode = 'pointer' | 'down' | 'off';
export type Part = 'all' | 'back' | 'front';
export type Expression = 'idle' | 'attentive' | 'joy' | 'sleep';
export type Arms = 'rest' | 'edge' | 'hold' | 'raise' | 'cheer';

interface RigProps {
  width: number | string;
  expression?: Expression;
  arms?: Arms;
  part?: Part;
  gaze?: GazeMode;
  /** Accessible name. Mascots are decorative unless a label is given. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

const place = (rig: CharacterRig, layer: RigLayer): CSSProperties => ({
  left: `${(layer.x / rig.w) * 100}%`, top: `${(layer.y / rig.h) * 100}%`,
  width: `${(layer.w / rig.w) * 100}%`, height: `${(layer.h / rig.h) * 100}%`,
});

/** Shoulder pivot, in canvas coordinates of the rig, expressed as a transform-origin inside the arm layer. */
const pivot = (layer: RigLayer, px: number, py: number): CSSProperties => ({
  transformOrigin: `${((px - layer.x) / layer.w) * 100}% ${((py - layer.y) / layer.h) * 100}%`,
});

function useGaze(root: RefObject<HTMLDivElement | null>, mode: GazeMode, enabled: boolean) {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const set = (x: number, y: number) => {
      element.style.setProperty('--gx', x.toFixed(3));
      element.style.setProperty('--gy', y.toFixed(3));
    };
    if (!enabled || mode === 'off') { set(0, 0); return; }
    if (mode === 'down') { set(0.1, 0.95); return; }

    let frame = 0, glanceTimer = 0, returnTimer = 0, lastMove = performance.now();
    const look = (event: PointerEvent) => {
      lastMove = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = element.getBoundingClientRect();
        const reach = Math.max(box.width, 160) * 2.2;
        set(clamp((event.clientX - (box.left + box.width / 2)) / reach, -1, 1),
          clamp((event.clientY - (box.top + box.height * 0.42)) / reach, -1, 1));
      });
    };
    // If nobody is moving a pointer, Umi occasionally glances around on its own.
    const glance = () => {
      if (performance.now() - lastMove > 3500 && document.visibilityState === 'visible') {
        set(rand(-0.7, 0.7), rand(-0.3, 0.4));
        returnTimer = window.setTimeout(() => set(0, 0), 900);
      }
      glanceTimer = window.setTimeout(glance, rand(3500, 7500));
    };
    window.addEventListener('pointermove', look, { passive: true });
    window.addEventListener('pointerdown', look, { passive: true });
    glanceTimer = window.setTimeout(glance, 3500);
    return () => {
      window.removeEventListener('pointermove', look);
      window.removeEventListener('pointerdown', look);
      cancelAnimationFrame(frame);
      window.clearTimeout(glanceTimer);
      window.clearTimeout(returnTimer);
      set(0, 0);
    };
  }, [root, mode, enabled]);
}

function useBlink(root: RefObject<HTMLDivElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = root.current;
    if (!element || !enabled) return;
    let timer = 0;
    let alive = true;
    const close = (again: boolean) => {
      element.dataset.blink = '1';
      window.setTimeout(() => {
        element.dataset.blink = '0';
        if (again) window.setTimeout(() => close(false), 110);
      }, 120);
    };
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!alive) return;
        if (document.visibilityState === 'visible') close(Math.random() < 0.18);
        schedule();
      }, rand(2400, 5800));
    };
    schedule();
    return () => { alive = false; window.clearTimeout(timer); element.dataset.blink = '0'; };
  }, [root, enabled]);
}

const INK = '#2a1d19';

/** Umi: cream mochi with a sprout. Listens, receives questions and delivers them. */
export function Umi({ width, expression = 'idle', arms = 'rest', part = 'all', gaze = 'pointer', label, className = '', style, children }: RigProps) {
  const rig = umiRig;
  const { eye_l, eye_r, mouth, sprout, arm_l, arm_r, body } = rig.layers;
  const root = useRef<HTMLDivElement>(null);
  const calm = usePrefersReducedMotion();
  const face = part !== 'front';
  const closed = expression === 'joy' || expression === 'sleep';
  useGaze(root, gaze, face && !calm && !closed);
  useBlink(root, face && !calm && !closed);
  const centre = (layer: RigLayer) => ({ cx: layer.x + layer.w / 2, cy: layer.y + layer.h / 2 });
  const l = centre(eye_l), r = centre(eye_r), m = centre(mouth);

  return <div ref={root} className={`rig rig-umi ${className}`} data-expression={expression} data-arms={arms} data-part={part}
    style={{ width, aspectRatio: `${rig.w} / ${rig.h}`, ...style }}
    role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <div className="rig-lean"><div className="rig-breathe">
      {face && <>
        <img className="ly body" src={body.src} alt="" draggable={false} style={place(rig, body)} />
        <img className="ly sprout" src={sprout.src} alt="" draggable={false} style={place(rig, sprout)} />
      </>}
      {part !== 'back' && <>
        <img className="ly arm arm-l" src={arm_l.src} alt="" draggable={false} style={{ ...place(rig, arm_l), ...pivot(arm_l, 78, 282) }} />
        <img className="ly arm arm-r" src={arm_r.src} alt="" draggable={false} style={{ ...place(rig, arm_r), ...pivot(arm_r, 424, 282) }} />
      </>}
      {face && <>
        <img className="ly mouth-smile" src={mouth.src} alt="" draggable={false} style={place(rig, mouth)} />
        <div className="ly eye eye-l" style={place(rig, eye_l)}><img src={eye_l.src} alt="" draggable={false} /></div>
        <div className="ly eye eye-r" style={place(rig, eye_r)}><img src={eye_r.src} alt="" draggable={false} /></div>
        <svg className="ly face-svg" viewBox={`0 0 ${rig.w} ${rig.h}`} aria-hidden="true">
          <g className="eyes-joy" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round">
            <path d={`M${l.cx - 26} ${l.cy + 10} Q${l.cx} ${l.cy - 28} ${l.cx + 26} ${l.cy + 10}`} />
            <path d={`M${r.cx - 26} ${r.cy + 10} Q${r.cx} ${r.cy - 28} ${r.cx + 26} ${r.cy + 10}`} />
          </g>
          <g className="eyes-sleep" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round">
            <path d={`M${l.cx - 24} ${l.cy - 2} Q${l.cx} ${l.cy + 18} ${l.cx + 24} ${l.cy - 2}`} />
            <path d={`M${r.cx - 24} ${r.cy - 2} Q${r.cx} ${r.cy + 18} ${r.cx + 24} ${r.cy - 2}`} />
          </g>
          <ellipse className="mouth-o" cx={m.cx} cy={m.cy + 2} rx="9" ry="11" fill={INK} />
        </svg>
      </>}
      {children}
    </div></div>
  </div>;
}

/** Mati: peach mochi with a flower. Brings answers back and celebrates. */
export function Mati({ width, expression = 'idle', arms = 'rest', part = 'all', label, className = '', style, children }: Omit<RigProps, 'gaze'>) {
  const rig = matiRig;
  const { arm_l, arm_r, body } = rig.layers;
  return <div className={`rig rig-mati ${className}`} data-expression={expression} data-arms={arms} data-part={part}
    style={{ width, aspectRatio: `${rig.w} / ${rig.h}`, ...style }}
    role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <div className="rig-lean"><div className="rig-breathe">
      {part !== 'front' && <img className="ly body" src={body.src} alt="" draggable={false} style={place(rig, body)} />}
      {part !== 'back' && <>
        <img className="ly arm arm-l" src={arm_l.src} alt="" draggable={false} style={{ ...place(rig, arm_l), ...pivot(arm_l, 84, 292) }} />
        <img className="ly arm arm-r" src={arm_r.src} alt="" draggable={false} style={{ ...place(rig, arm_r), ...pivot(arm_r, 466, 292) }} />
      </>}
      {children}
    </div></div>
  </div>;
}

/** A small paper envelope. A prop, not a character: it stands for one real question. */
export function Envelope({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <svg className={`envelope ${className}`} style={style} viewBox="0 0 64 46" aria-hidden="true">
    <rect x="2" y="3" width="60" height="40" rx="7" fill="#FFF9EF" stroke="#26201C" strokeWidth="2.4" />
    <path d="M4 8 L32 29 L60 8" fill="none" stroke="#26201C" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
    <circle cx="32" cy="29" r="5.5" fill="#C2502F" />
  </svg>;
}

/** The little blanket Umi sleeps under while Do not disturb is on. */
export function Blanket({ className = '' }: { className?: string }) {
  return <svg className={`blanket ${className}`} viewBox="0 0 200 110" aria-hidden="true" preserveAspectRatio="none">
    <path d="M0 18 Q12 4 25 14 Q38 4 50 14 Q63 4 75 14 Q88 4 100 14 Q113 4 125 14 Q138 4 150 14 Q163 4 175 14 Q188 4 200 18 L200 110 L0 110 Z"
      fill="#F4C3A7" stroke="#26201C" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M10 44 H190 M10 70 H190" stroke="#C2502F" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" />
  </svg>;
}
