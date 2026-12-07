import type {CSSProperties} from 'react';
import {AbsoluteFill} from 'remotion';
import {ramp, useReducedMotion} from './Motion';

type Line = {
  text: string;
  x: number;
  y: number;
  size: number;
  weight: number;
  align?: string;
  enter: string;
  emphasis?: string;
  entranceFrame?: number;
};

type QuestionDesign = {
  question: string;
  lines: Line[];
  background: string;
  foreground: string;
  entranceFrames?: number;
  exitFrames?: number;
  label?: string;
};

export type QuestionTiming = {
  endFrame: number;
  spokenStartFrame: number;
  spokenEndFrame: number;
  holdFrames: number;
};

export function FullscreenQuestionTransition({design, timing, frame}: {
  design: QuestionDesign;
  timing: QuestionTiming;
  frame: number;
}) {
  const reduced = useReducedMotion();
  const emergence = design.entranceFrames ?? 12;
  const exitFrames = design.exitFrames ?? 0;
  const preserveThrough = timing.spokenEndFrame + timing.holdFrames;
  const departure = Math.max(preserveThrough, timing.endFrame - exitFrames);
  const exit = exitFrames > 0 && departure < timing.endFrame ? ramp(frame, departure, timing.endFrame) : 0;
  return <AbsoluteFill style={{backgroundColor: `var(--${design.background})`, color: `var(--${design.foreground})`}}>
    {design.label && <div style={{position: 'absolute', top: 60, right: 95, font: '700 24px var(--font)'}}>{design.label}</div>}
    <h1 aria-label={design.question} style={{fontFamily: 'var(--display)', fontOpticalSizing: 'auto'}}>
      {design.lines.map((line, index) => {
        const begins = line.entranceFrame ?? Math.max(1, timing.spokenStartFrame - 6) + index * 3;
        const enter = ramp(frame, begins, begins + emergence);
        const anchor = line.align === 'right' ? '-100%' : line.align === 'center' ? '-50%' : undefined;
        const x = (line.enter === 'right' ? 1 : line.enter === 'left' ? -1 : 0) * (1 - enter) * 85;
        const y = line.enter === 'up' ? (1 - enter) * 0.80 * line.size : 0;
        const lineStyle: CSSProperties = {
          position: 'absolute', top: line.y, left: line.x, width: 'max-content', height: line.size * 1.19,
          transform: anchor ? `translateX(${anchor})` : undefined,
          overflow: 'clip', whiteSpace: 'pre', fontSize: line.size, fontWeight: line.weight,
          letterSpacing: '-.057em', lineHeight: 1.08,
        };
        const indexOfFocus = line.emphasis ? line.text.indexOf(line.emphasis) : -1;
        return <span key={line.text} aria-hidden style={lineStyle}>
          <span style={{
            display: 'block', opacity: enter * (1 - exit),
            transform: reduced ? undefined : `translate(${x - exit * 48}px, ${y}px)`,
          }}>
            {line.emphasis && indexOfFocus >= 0 ? <>
              {line.text.slice(0, indexOfFocus)}
              <strong style={{fontWeight: 900}}>{line.emphasis}</strong>
              {line.text.slice(indexOfFocus + line.emphasis.length)}
            </> : line.text}
          </span>
        </span>;
      })}
    </h1>
  </AbsoluteFill>;
}
