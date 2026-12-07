import {createContext, useContext, type ReactNode} from 'react';
import {Easing, interpolate} from 'remotion';

const MotionContext = createContext(false);
export const MotionPreference = MotionContext.Provider;
export const useReducedMotion = () => useContext(MotionContext);
export const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
export const easeMove = Easing.bezier(0.77, 0, 0.175, 1);
export const ramp = (time: number, start: number, end: number, easing = easeOut) =>
  interpolate(time, [start, end], [0, 1], {easing, extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

export function Reveal({time, at = 0, children}: {time: number; at?: number; children: ReactNode}) {
  const reduced = useReducedMotion();
  const inView = ramp(time, at, at + 0.42);
  return <div style={{opacity: inView, transform: reduced ? undefined : `translateY(${(1 - inView) * 10}px)`}}>{children}</div>;
}
