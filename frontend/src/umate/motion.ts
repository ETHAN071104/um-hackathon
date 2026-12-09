import { useSyncExternalStore } from 'react';

const query = window.matchMedia('(prefers-reduced-motion: reduce)');

function subscribe(listener: () => void) {
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/** True when the student asked the OS for less motion. Mascots then hold still poses instead of moving. */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribe, () => query.matches);
}

export const reducedMotionNow = () => query.matches;

export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Resolve after `ms`, or immediately when `signal` aborts (used to cancel choreography on skip). */
export function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = window.setTimeout(done, ms);
    function done() {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    }
    signal?.addEventListener('abort', done);
  });
}
