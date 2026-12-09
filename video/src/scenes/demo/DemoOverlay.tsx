import {useCurrentFrame} from 'remotion';
import {FrameMati, FrameUmi, armPose, armRest, mixArm} from '../../components/FrameMascot';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';
import helperData from '../../timeline/live-demo-helpers.json';

/* Live demo frame: the real recording sits inside a bordered window, and everything UMate adds
 * (step list, topic title, helper roster, mascot) lives in the rail beside it, so the product and the video design never mix. */
export const WINDOW = {left: 360, top: 62, width: 1510, height: 849};
export const STEPS = ['Profile', 'Ask', 'Match', 'Reply', 'Summary', 'Team'] as const;

type Moment = {step: number; mascot: 'umi' | 'mati'; big?: [string, string]; helper?: number};
const profile: Moment = {step: 0, mascot: 'umi'};
const ask: Moment = {step: 1, mascot: 'umi'};
const match: Moment = {step: 2, mascot: 'mati'};
const reply = (helper: number): Moment => ({step: 3, mascot: 'mati', helper});
const summary: Moment = {step: 4, mascot: 'umi'};
const team: Moment = {step: 5, mascot: 'mati'};
const moments: Record<string, Moment> = {
  home: profile, registration: profile, experience: profile, analyzing: profile, ai_profile: profile,
  profile_review: profile, manual: profile, availability_paused: profile,
  cat_tech: {...ask, big: ['TECH', 'Java debugging']}, cat_academic: {...ask, big: ['ACADEMIC', 'Course revision']},
  cat_career: {...ask, big: ['CAREER', 'Internship interviews']},
  question: ask, interpreting: ask, classification: ask, review: ask,
  delivery: match, matching: match,
  invite1: reply(1), accepted1: reply(1), reply2: reply(2), reply3: reply(3),
  arrival: reply(0), responses: reply(0), meet_form: reply(1), meet_sent: reply(1), chat_open: reply(1), chat_sent: reply(1),
  summary_button: summary, summarizing: summary, summary, resolve_action: summary, highfive: summary,
  team_form: team, team_roles: team, hackathon_match: team, hackathon_interest: team, hackathon_consent: team, connections: team,
};
export const momentFor = (evidence: string): Moment => moments[evidence] ?? moments.home;

/* The two skills this request asked for; a helper's matching tag glows because it is why they were found. */
const WANTED = ['Internships', 'FYP guidance'];
type Helper = {index: number; skills: string[]; highlight: string};
const helpers: Helper[] = helperData;

function Roster({evidence, previous}: {evidence: string; previous?: string}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const now = momentFor(evidence).helper;
  const before = previous ? momentFor(previous).helper : undefined;
  const level = (active: number | undefined, index: number) => active === undefined ? 0 : active === 0 || active === index ? 1 : 0.28;
  const progress = reduced ? 1 : ramp(frame, 0, 14, easeMove);
  const glow = reduced ? 0.6 : 0.55 + 0.45 * Math.sin(frame * 0.2);
  return <div style={{position: 'absolute', left: 30, top: 468, width: 268}}>
    <div style={{font: '700 16px/1 var(--font)', color: 'var(--muted)', margin: '0 0 10px 4px'}}>Matched by skills</div>
    {helpers.map((helper) => {
      const from = level(before, helper.index), to = level(now, helper.index);
      const shown = from + (to - from) * progress;
      const lit = to === 1 && now !== 0;
      return <div key={helper.index} style={{height: 156, marginBottom: 10, boxSizing: 'border-box', padding: '12px 14px', borderRadius: 18,
        border: '3.5px solid var(--ink)', background: lit ? 'var(--bg)' : 'rgba(255,255,255,.4)', opacity: Math.max(0.28, shown),
        boxShadow: lit ? '6px 6px 0 var(--ink)' : '3px 3px 0 var(--ink)', transform: `scale(${0.94 + 0.06 * shown})`, transformOrigin: 'left center'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <div style={{width: 44, height: 44, borderRadius: 99, border: '3.5px solid var(--ink)', boxSizing: 'border-box', display: 'grid', placeItems: 'center',
            background: lit ? 'var(--brand)' : 'var(--mint)', color: lit ? '#fff' : 'var(--ink)', font: '820 20px/1 var(--display)'}}>H{helper.index}</div>
          <div style={{font: '820 26px/1 var(--display)', letterSpacing: '-.02em'}}>Helper 0{helper.index}</div>
        </div>
        <div style={{display: 'flex', gap: 5, marginTop: 10, flexWrap: 'nowrap', overflow: 'visible'}}>
          {helper.skills.filter((skill) => WANTED.includes(skill)).slice(0, 2).map((skill) => {
            const wanted = true;
            return <span key={skill} style={{padding: '2px 7px', borderRadius: 99, border: '2px solid var(--ink)', whiteSpace: 'nowrap',
              font: '700 13px/1.1 var(--font)', background: wanted ? 'var(--mint)' : 'transparent', color: wanted ? 'var(--mint-ink)' : 'var(--muted)',}}>✓ {skill}</span>;
          })}
        </div>
        <div style={{marginTop: 8, font: '640 15px/1 var(--font)', color: 'var(--muted)'}}>Answered</div>
        <div style={{marginTop: 4, font: '820 24px/1.05 var(--display)', letterSpacing: '-.02em', color: 'var(--brand-dark)',
          textShadow: lit ? `0 0 ${10 + 12 * glow}px rgba(212,106,74,${0.45 + 0.3 * glow})` : undefined}}>{helper.highlight}</div>
      </div>;
    })}
  </div>;
}

function BigTitle({text, sub}: {text: string; sub: string}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const enter = reduced ? 1 : ramp(frame, 0, 12, easeMove);
  return <div style={{position: 'absolute', left: 36, top: 520, width: 280, opacity: enter, transform: `translateY(${(1 - enter) * 18}px)`}}>
    <div style={{font: '860 60px/0.95 var(--display)', letterSpacing: '-.03em', color: 'var(--ink)'}}>{text}</div>
    <div style={{marginTop: 12, height: 6, width: 96, borderRadius: 99, background: 'var(--brand)'}} />
    <div style={{marginTop: 14, font: '700 26px/1.15 var(--display)', color: 'var(--brand-dark)'}}>{sub}</div>
  </div>;
}

export function Rail({evidence, previous}: {evidence: string; previous?: string; popWord?: boolean}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const {step, mascot, big, helper} = momentFor(evidence);
  const bob = reduced ? 0 : Math.sin(frame * 0.12) * 6;
  const glow = reduced ? 0.6 : 0.55 + 0.45 * Math.sin(frame * 0.2);
  const wave = reduced ? 0 : 0.5 + 0.5 * Math.sin(frame * 0.4);
  return <div style={{position: 'absolute', left: 0, top: 0, width: WINDOW.left - 30, height: 1080}}>
    <div style={{position: 'absolute', left: 46, top: 74, font: '780 22px/1 var(--font)', letterSpacing: '.14em', color: 'var(--muted)'}}>LIVE DEMO</div>
    <div style={{position: 'absolute', left: 52, top: 140}}>
      {STEPS.map((name, index) => {
        const on = index === step, done = index < step;
        return <div key={name} style={{display: 'flex', alignItems: 'center', gap: 16, height: 52, opacity: on ? 1 : done ? 0.85 : 0.5}}>
          <div style={{width: 26, height: 26, borderRadius: 99, border: '3.5px solid var(--ink)', boxSizing: 'border-box',
            background: on ? 'var(--brand)' : done ? 'var(--mint)' : 'transparent', transform: `scale(${on ? 1.25 : 1})`,
            boxShadow: on ? `0 0 ${10 + 14 * glow}px ${2 + 4 * glow}px rgba(212,106,74,${0.45 + 0.3 * glow})` : undefined}} />
          <div style={{font: `${on ? 820 : 640} ${on ? 32 : 28}px/1 var(--display)`, letterSpacing: '-.02em', color: on ? 'var(--ink)' : 'var(--muted)',
            textShadow: on ? `0 0 ${12 + 14 * glow}px rgba(212,106,74,${0.4 + 0.3 * glow})` : undefined}}>{name}</div>
        </div>;
      })}
    </div>
    {big && <BigTitle text={big[0]} sub={big[1]} />}
    {helper !== undefined && <Roster evidence={evidence} previous={previous} />}
    {!big && helper === undefined && <div style={{position: 'absolute', left: 36, top: 700 + bob, width: 250}}>
      {mascot === 'umi'
        ? <FrameUmi width={250} pose={{lookX: 0.7, lookY: -0.1, joy: 1, mouthO: 0, blink: frame % 90 > 86 ? 1 : 0}} />
        : <FrameMati width={250} pose={{blink: frame % 100 > 96 ? 1 : 0, armL: mixArm(armRest, armPose.raiseMatiL, 0.35 + 0.65 * wave)}} />}
    </div>}
  </div>;
}
