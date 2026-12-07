import { useEffect, useRef, useState } from 'react';
import type { RequestLifecycle } from '../services/lifecycle';
import type { SavedRequest } from '../services/matching';
import { Envelope, Mati, Umi, type Arms, type Expression } from './mascot/Mascot';
import { reducedMotionNow, wait } from './motion';

/* Every moment here is driven by something the backend really reported: a saved request, the
 * committed invitation count, a new response, a RESOLVED status. Nothing is simulated, and the
 * motion never delays a real operation: it only plays after the data has arrived. */

const safe = {
  get: (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } },
  set: (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* ignore */ } },
  del: (key: string) => { try { sessionStorage.removeItem(key); } catch { /* ignore */ } },
};

const fly = (element: Element | null, keyframes: Keyframe[], options: KeyframeAnimationOptions, signal: AbortSignal) => {
  if (!element) return Promise.resolve();
  const animation = element.animate(keyframes, { fill: 'forwards', ...options });
  signal.addEventListener('abort', () => animation.finish());
  return animation.finished.then(() => undefined, () => undefined);
};

/** Umi receives the saved request as an envelope and hands it to the students who really received an invitation. */
export function DeliveryStage({ item, state, onDone }: { item: SavedRequest; state: RequestLifecycle; onDone: () => void }) {
  const sent = state.invitationCount;
  const peers = Math.min(sent, 6);
  const [arms, setArms] = useState<Arms>('rest');
  const [expression, setExpression] = useState<Expression>('idle');
  const [phase, setPhase] = useState<'receive' | 'deliver' | 'done'>('receive');
  const track = useRef<HTMLDivElement>(null);
  const control = useRef(new AbortController());
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    control.current.abort();
    safe.del(`umate.delivery.${item.id}`);
    onDone();
  };

  useEffect(() => {
    const { signal } = control.current;
    const root = track.current;
    if (!root) return;
    const still = reducedMotionNow() || sent === 0;
    const peerNodes = Array.from(root.querySelectorAll<HTMLElement>('.peer'));
    const show = () => { peerNodes.forEach((node) => { node.style.opacity = '1'; }); setPhase('done'); setExpression('joy'); };
    if (still) { show(); const t = window.setTimeout(finish, sent === 0 ? 6000 : 2500); return () => window.clearTimeout(t); }

    void (async () => {
      const box = root.getBoundingClientRect();
      const mail = root.querySelector('.env-main');
      setArms('hold');
      await fly(mail, [{ transform: 'translate(0,-70px) rotate(-14deg)', opacity: 0 }, { transform: 'translate(0,0) rotate(0)', opacity: 1 }],
        { duration: 520, easing: 'cubic-bezier(.3,1.3,.5,1)' }, signal);
      if (signal.aborted) return;
      setPhase('deliver');
      await wait(160, signal);
      const origin = (root.querySelector('.env-main') as HTMLElement).getBoundingClientRect();
      await Promise.all(peerNodes.map(async (node, index) => {
        await wait(index * 150, signal);
        const target = node.getBoundingClientRect();
        const dx = target.left - origin.left, dy = target.top - origin.top;
        const clone = root.querySelectorAll('.env-fly')[index];
        await fly(clone, [{ transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 26}px) scale(.8)`, opacity: 1 },
          { transform: `translate(${dx}px,${dy}px) scale(.45)`, opacity: 0 }], { duration: 640, easing: 'ease-in-out' }, signal);
        await fly(node, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.15)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: 260 }, signal);
      }));
      if (signal.aborted) return;
      void box;
      setArms('rest'); setExpression('joy'); setPhase('done');
      await wait(1900, signal);
      finish();
    })();
    return () => control.current.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') finish(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const m = item.match;
  return <section className="stage" aria-label="Request delivery" data-phase={phase}>
    <div className="stage-top">
      <strong>{sent > 0 ? `${sent} ${sent === 1 ? 'invitation' : 'invitations'} sent` : 'No invitations were created'}</strong>
      <button className="btn-txt skip" type="button" onClick={finish}>Skip</button>
    </div>
    <div className="stage-track" ref={track}>
      <Umi width={74} arms={arms} expression={expression} gaze="off" style={{ left: 8, bottom: 0 }}>
        <Envelope className="env-main" style={{ left: '39%', top: '58%', opacity: sent > 0 ? undefined : 0 }} />
      </Umi>
      {Array.from({ length: peers }, (_, index) => <Envelope key={`f${index}`} className="env-fly"
        style={{ left: 8 + 74 * 0.39, top: 96 - 74 * 1.127 * 0.42, width: 22, opacity: 0 }} />)}
      {Array.from({ length: peers }, (_, index) => <span key={index} className="peer" aria-hidden="true"
        style={{ left: `calc(30% + ${index * 11}%)`, top: 18 + (index % 2) * 34 }}>?</span>)}
      {sent > peers && <span className="small muted" style={{ position: 'absolute', right: 0, bottom: 4 }}>+{sent - peers} more</span>}
    </div>
    {sent > 0
      ? <p className="small">{m.outcome === 'PARTIAL' ? `Only ${m.selectedCount} students fit so far. ` : ''}
        {m.consideredCount} students considered, {m.eligibleCount} eligible. Names stay private.</p>
      : <p className="small">{m.explanation} Edit the request or try again later; nothing was sent.</p>}
  </section>;
}

/** Real progress of the request, from the owner's own lifecycle counts. */
export function JourneyStrip({ state, companion }: { state: RequestLifecycle; companion: boolean }) {
  const steps: [string, number][] = [['Sent', state.invitationCount], ['Said yes', state.acceptedCount],
    [companion ? 'Teammates joined' : 'Replied', companion ? state.connectionCount : state.responseCount]];
  return <ol className="journey" aria-label="Request progress">
    {steps.map(([label, count]) => <li key={label} className={count > 0 ? 'done' : undefined}>{label} {count}</li>)}
  </ol>;
}

/** Mati brings an envelope when the owner has responses they have not seen yet. */
export function useNewResponses(id: string, count: number | undefined) {
  const [fresh, setFresh] = useState(0);
  const key = `umate.seen.${id}`;
  useEffect(() => {
    if (count === undefined) return;
    const stored = safe.get(key);
    const seen = stored === null ? 0 : Number(stored);
    if (count > seen) setFresh(count - seen);
    safe.set(key, String(count));
  }, [count, key]);
  return { fresh, clear: () => setFresh(0) };
}

export function MatiArrival({ count, onDone }: { count: number; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [arms, setArms] = useState<Arms>('hold');
  useEffect(() => {
    const control = new AbortController();
    const still = reducedMotionNow();
    void (async () => {
      if (!still) {
        await fly(box.current, [{ transform: 'translateX(120px)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }],
          { duration: 520, easing: 'cubic-bezier(.3,1.2,.5,1)' }, control.signal);
      }
      await wait(1600, control.signal);
      setArms('rest');
      await wait(250, control.signal);
      onDone();
    })();
    return () => control.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className="arrival" role="status">
    <div ref={box} className="mati-note" style={{ position: 'absolute', right: 0, top: -64 }}>
      <span className="small"><strong>{count === 1 ? 'New response' : `${count} new responses`}</strong></span>
      <Mati width={58} arms={arms}><Envelope style={{ left: '38%', top: '58%', width: '24%' }} /></Mati>
    </div>
  </div>;
}

/** Umi and Mati run together and high-five. Played once, when this page sees the request become resolved. */
export function HighFive({ onDone }: { onDone: () => void }) {
  const umi = useRef<HTMLDivElement>(null);
  const mati = useRef<HTMLDivElement>(null);
  const burst = useRef<HTMLDivElement>(null);
  const [arms, setArms] = useState<Arms>('rest');
  const [joy, setJoy] = useState(false);
  const control = useRef(new AbortController());

  useEffect(() => {
    const { signal } = control.current;
    if (reducedMotionNow()) { setArms('raise'); setJoy(true); const t = window.setTimeout(onDone, 1800); return () => window.clearTimeout(t); }
    void (async () => {
      const travel = 50; // bodies start 108px apart and stop 8px apart, arms meeting in the middle
      await Promise.all([ // anticipation: both crouch a little
        fly(umi.current, [{ transform: 'translateX(0) scaleY(1)' }, { transform: 'translateX(-6px) scaleY(.92)' }], { duration: 220, easing: 'ease-out' }, signal),
        fly(mati.current, [{ transform: 'translateX(0) scaleY(1)' }, { transform: 'translateX(6px) scaleY(.92)' }], { duration: 220, easing: 'ease-out' }, signal)]);
      setArms('raise');
      const hop = (sign: number) => [{ transform: `translate(${-sign * 6}px,0) scaleY(.92)` },
        { transform: `translate(${sign * travel * 0.5}px,-34px) scaleY(1.04)`, offset: 0.5 },
        { transform: `translate(${sign * travel}px,0) scaleY(.96)` }];
      await Promise.all([fly(umi.current, hop(1), { duration: 460, easing: 'ease-in-out' }, signal),
        fly(mati.current, hop(-1), { duration: 460, easing: 'ease-in-out' }, signal)]);
      setJoy(true);
      void fly(burst.current, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.2)' }, { opacity: 0, transform: 'scale(1.6)' }],
        { duration: 620, easing: 'ease-out' }, signal);
      await Promise.all([ // small joyful bounce together
        fly(umi.current, [{ transform: `translate(${travel}px,0)` }, { transform: `translate(${travel}px,-16px)` }, { transform: `translate(${travel}px,0)` }], { duration: 420 }, signal),
        fly(mati.current, [{ transform: `translate(${-travel}px,0)` }, { transform: `translate(${-travel}px,-16px)` }, { transform: `translate(${-travel}px,0)` }], { duration: 420 }, signal)]);
      await wait(900, signal);
      onDone();
    })();
    return () => control.current.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="celebrate" aria-hidden="true">
    <div ref={umi} style={{ position: 'absolute', bottom: 0, left: 'calc(50% - 150px)' }}>
      <Umi width={96} arms={arms} expression={joy ? 'joy' : 'idle'} gaze="off" />
    </div>
    <div ref={mati} style={{ position: 'absolute', bottom: 0, left: 'calc(50% + 54px)' }}>
      <Mati width={100} arms={arms} />
    </div>
    <div ref={burst} className="spark" style={{ left: 'calc(50% - 4px)', bottom: 82, opacity: 0 }}>
      <svg width="46" height="30" viewBox="0 0 46 30"><g stroke="#C2502F" strokeWidth="3" strokeLinecap="round">
        <path d="M23 2v7M6 8l5 4M40 8l-5 4M2 22l8-2M44 22l-8-2" /></g></svg>
    </div>
  </div>;
}
