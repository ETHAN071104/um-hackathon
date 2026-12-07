import type {ReactNode} from 'react';
import {ProgressiveCodeReveal, type CodeRevealStep} from '../../components/ProgressiveCodeReveal';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';

type Instruction = CodeRevealStep & {actionAt: number};

const handoff: Instruction = {at: 5.57, lines: [73, 74], typing: {text: 'requests.submit', duration: 0.27}, actionAt: 6.04};
const validate: Instruction = {at: 7.05, lines: [55], typing: {text: 'form.validate(true)', duration: 0.30}, actionAt: 7.53};
const intake = [handoff, validate];

const submission: Instruction[] = [
  {at: 9.28, lines: [67], typing: {text: 'HelpRequest.create', duration: 0.27}, actionAt: 9.79},
  {at: 10.82, lines: [69], typing: {text: 'matching.match', duration: 0.27}, actionAt: 11.34},
  {at: 11.73, lines: [71, 72], typing: {text: 'lifecycle.createInvitations', duration: 0.30}, actionAt: 12.24},
  {at: 12.52, lines: [73], typing: {text: 'new CommittedRequest', duration: 0.24}, actionAt: 12.90},
  {at: 13.00, lines: [76, 77], typing: {text: 'store.save(proposed)', duration: 0.31}, actionAt: 13.55},
];

function ObjectEntrance({time, at, children, className}: {
  time: number; at: number; children: ReactNode; className: string;
}) {
  const reduced = useReducedMotion();
  if (time < at) return <div aria-hidden />;
  const progress = ramp(time, at, at + 0.30);
  return <div className={className} style={{
    opacity: progress, transform: reduced ? undefined : `translateX(${(1 - progress) * -22}px)`,
  }}>{children}</div>;
}

function Intake({time, focus}: {time: number; focus?: Instruction}) {
  const reduced = useReducedMotion();
  const afterAction = focus ? ramp(time, focus.actionAt, focus.actionAt + 0.28) : 1;
  const delivery = ramp(time, handoff.actionAt, handoff.actionAt + 0.40, easeMove);
  return <div className="t01-proof t01-intake">
    <h1>From React to Java</h1>
    <div className="t01-handoff" style={{opacity: 0.63 + afterAction * 0.37}}>
      <div className="t01-react"><strong>React</strong><span>Screen input</span></div>
      <ObjectEntrance time={time} at={handoff.actionAt} className="t01-handoff-arrow">
        <div className="t01-packet" aria-hidden style={{
          opacity: 1 - delivery, transform: reduced ? undefined : `translateX(${delivery * 110}px)`,
        }} />
        →
      </ObjectEntrance>
      <ObjectEntrance time={time} at={handoff.actionAt} className="t01-java">
        <strong>Java</strong><span>Accounts and requests</span>
        <ObjectEntrance time={time} at={validate.actionAt} className="t01-validated">✓ Validated input</ObjectEntrance>
      </ObjectEntrance>
    </div>
    <div className="t01-proof-code" style={{opacity: 1 - afterAction * 0.34}}>
      {time < validate.at
        ? <ProgressiveCodeReveal id="endpoint" steps={[handoff]} time={time} />
        : <ProgressiveCodeReveal id="proofRequestService" steps={[validate]} time={time} />}
    </div>
  </div>;
}

const outputs = [
  {kind: 'request', at: submission[0].actionAt, title: 'HelpRequest', detail: 'Request created'},
  {kind: 'match', at: submission[1].actionAt, title: 'Helpers selected', detail: 'MatchResult'},
  {kind: 'invitations', at: submission[2].actionAt, title: 'Invitations prepared', detail: 'Selected helpers'},
  {kind: 'saved', at: submission[4].actionAt, title: 'Request saved', detail: 'Request, matches, and invitations'},
] as const;

function EventObject({kind, elapsed}: {kind: typeof outputs[number]['kind']; elapsed: number}) {
  const reduced = useReducedMotion();
  if (kind === 'request' || kind === 'saved') return <div className="t01-record-mark" aria-hidden>
    {kind === 'saved' ? '✓' : <i />}
  </div>;
  if (kind === 'match') return <div className="t01-objects" aria-hidden>
    {[0, 1, 2].map((index) => {
      const selection = ramp(elapsed, 0.15 + index * 0.12, 0.32 + index * 0.12);
      const selected = index !== 1;
      return <i key={index} className={selected ? 't01-candidate selected' : 't01-candidate'}
        style={{opacity: selected ? 0.5 + 0.5 * selection : 0.74 - 0.34 * selection}} />;
    })}
  </div>;
  return <div className="t01-objects" aria-hidden>
    {[0, 1].map((index) => {
      const dispatch = ramp(elapsed, 0.05 + 0.13 * index, 0.29 + 0.13 * index);
      return <i key={index} className="t01-envelope" style={{
        opacity: dispatch, transform: reduced ? undefined : `translateY(${(1 - dispatch) * 16}px)`,
      }} />;
    })}
  </div>;
}

function RequestFlow({time, focus}: {time: number; focus?: Instruction}) {
  const afterAction = focus ? ramp(time, focus.actionAt, focus.actionAt + 0.25) : 1;
  const saved = ramp(time, outputs[3].at, outputs[3].at + 0.35);
  const emphasized = outputs.findLastIndex(({at}) => at <= time);
  return <div className="t01-proof t01-submission">
    <h1>A request takes shape</h1>
    <div className="t01-proof-code" style={{opacity: (1 - 0.23 * afterAction) * (1 - 0.70 * saved)}}>
      <ProgressiveCodeReveal id="proofRequestService" time={time} steps={submission} keep={2} />
    </div>
    <div className="t01-evidence-flow" aria-label="Illustrative request lifecycle">
      {outputs.map(({at, title, detail, kind}, index) => <ObjectEntrance key={kind} time={time} at={at} className="t01-flow-entry">
        <div className={`t01-object${kind === 'saved' ? ' t01-object-saved' : ''}`}
          style={{opacity: emphasized === index ? 0.56 + 0.44 * afterAction : 0.48}}>
          {index > 0 && <span className="t01-flow-arrow" aria-hidden>→</span>}
          <EventObject kind={kind} elapsed={time - at} />
          <strong>{title}</strong>
          <span>{detail}</span>
        </div>
      </ObjectEntrance>)}
    </div>
  </div>;
}

export function T01VisualProof({time, flowStarts}: {time: number; flowStarts: number}) {
  const submitting = time >= flowStarts;
  const instructions = submitting ? submission : intake;
  const focus = instructions.findLast(({at}) => time >= at);
  return submitting ? <RequestFlow time={time} focus={focus} /> : <Intake time={time} focus={focus} />;
}
