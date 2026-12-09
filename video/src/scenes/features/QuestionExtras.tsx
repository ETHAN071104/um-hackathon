import {AbsoluteFill} from 'remotion';
import {FrameMati, FrameUmi, armPose, armRest, mixArm} from '../../components/FrameMascot';
import {ramp, useReducedMotion} from '../../components/Motion';

/* Playful layer on top of the full-screen question pages: a "Question n / 6" sticker, Umi (and Mati when the
 * question is about finding the right person), floating shapes. Frame-driven; no timers or CSS transitions. */

const spots = [
  {x: 1090, y: 150, r: 150, c: 'var(--brand)'}, {x: 1500, y: 90, r: 70, c: 'var(--mint)'},
  {x: 1640, y: 430, r: 105, c: 'var(--brand-soft)'}, {x: 1110, y: 600, r: 52, c: 'var(--mint)'},
];

export function QuestionExtras({id, frame, badge, compact = false}: {id: string; frame: number; badge?: string; compact?: boolean}) {
  const reduced = useReducedMotion();
  const n = Number(id.slice(1));
  const enter = ramp(frame, 4, 26);
  const bob = reduced ? 0 : Math.sin(frame * 0.09) * 12;
  const blink = reduced ? 0 : Math.max(0, 1 - Math.abs(((frame + 20) % 96) - 3) / 3);
  const waving = reduced ? 0 : ramp(frame, 24, 34) * (0.5 + 0.5 * Math.sin(frame * 0.5));
  const withMati = id === 'T04';
  const badgeIn = ramp(frame, 0, 14);
  return <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
    {spots.slice(0, compact ? 2 : spots.length).map((s, i) => {
      const t = ramp(frame, 2 + i * 3, 20 + i * 3);
      return <div key={i} style={{position: 'absolute', left: s.x, top: s.y + (reduced ? 0 : Math.sin(frame * 0.05 + i * 1.7) * 10), width: s.r, height: s.r,
        borderRadius: '50%', background: s.c, opacity: 0.9 * t, transform: `scale(${0.5 + 0.5 * t})`, border: '4px solid var(--ink)', boxShadow: '6px 6px 0 var(--ink)'}} />;
    })}
    {!compact && <div style={{position: 'absolute', right: 120, top: 120, font: '900 520px/1 var(--display)', color: id === 'T04' ? 'var(--brand)' : 'var(--bg)', opacity: (id === 'T04' ? 0.12 : 0.16) * enter}} aria-hidden>?</div>}
    <div style={{position: 'absolute', left: 124, top: 56, padding: '10px 26px 12px', background: 'var(--bg)', color: 'var(--ink)', border: '4px solid var(--ink)',
      borderRadius: 99, boxShadow: '7px 7px 0 var(--brand)', font: '860 32px/1 var(--display)', letterSpacing: '-.02em', textTransform: 'uppercase',
      opacity: badgeIn, transform: reduced ? undefined : `rotate(-2deg) scale(${0.8 + 0.2 * badgeIn})`}}>
      {badge ?? `Question ${n} / 6`}
    </div>
    <div style={{position: 'absolute', left: compact ? 1450 : withMati ? 1050 : 1180, top: 1080 - (compact ? 400 : 560) * enter + bob, width: compact ? 400 : 520}}>
      <FrameUmi width={compact ? 400 : 520} pose={{blink, armR: mixArm(armRest, armPose.raiseUmiR, 0.2 + 0.8 * waving), sprout: reduced ? 0 : Math.sin(frame * 0.12) * 5}} />
    </div>
    {withMati && <div style={{position: 'absolute', left: 1530, top: 1080 - 520 * ramp(frame, 18, 42) - bob, width: 380}}>
      <FrameMati width={380} pose={{blink, armL: mixArm(armRest, armPose.raiseMatiL, 0.2 + 0.8 * waving)}} />
    </div>}
  </AbsoluteFill>;
}
