import type {ReactNode} from 'react';
import type {EvidenceId} from '../../components/Code';
import {ProgressiveCodeReveal, type CodeRevealStep} from '../../components/ProgressiveCodeReveal';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';
import {T01VisualProof} from './T01VisualProof';

type Source = {id: EvidenceId; steps: CodeRevealStep[]};
type Beat = {title: string; action: number; sources: Source[]; visual: (time: number, reduced: boolean) => ReactNode};

const line = (at: number, lines: number[], text?: string): CodeRevealStep =>
  ({at, lines, typing: text ? {text, duration: 0.52} : undefined});
const source = (id: EvidenceId, ...steps: CodeRevealStep[]): Source => ({id, steps});

function Card({title, detail, active = false}: {title: string; detail?: string; active?: boolean}) {
  return <div className={`natural-card${active ? ' active' : ''}`}>
    <strong>{title}</strong>{detail && <span>{detail}</span>}
  </div>;
}

function Path({children}: {children: ReactNode[]}) {
  return <div className="natural-path">{children.map((child, index) => child &&
    <div className="natural-path-step" key={index}>
      {index > 0 && <span className="natural-arrow" aria-hidden>→</span>}{child}
    </div>)}</div>;
}

function ArrayMove({time, reduced}: {time: number; reduced: boolean}) {
  const inserted = time >= 2.4;
  const count = time >= 3.4 ? 2 : 1;
  const motion = ramp(time, 1.8, 2.4, easeMove);
  return <div className="natural-array">
    <div className="natural-array-head"><b>Student[]</b><span>Request storage also uses fixed arrays.</span>
      <strong className="natural-count">count = {count}</strong></div>
    <div className="natural-slots">
      <div><small>[0]</small><b>Student A</b></div>
      <div className={inserted ? 'filled' : ''}><small>[1]</small><b>{inserted ? 'Student B' : 'empty'}</b></div>
      <div><small>[2]</small><b>empty</b></div>
      <div className="natural-array-token" style={{
        opacity: time >= 1.65 && !inserted ? 1 : 0,
        transform: reduced ? undefined : `translateY(-${(1 - motion) * 66}px)`,
      }}>Student B</div>
    </div>
  </div>;
}

const kinds = ['TechnicalRequest', 'AcademicRequest', 'CompanionRequest'];

function Hierarchy({time, dispatch}: {time: number; dispatch: boolean}) {
  return <div className="natural-hierarchy">
    <Card title="HelpRequest" detail={dispatch ? 'Shared call' : 'Abstract parent'} />
    <div className="natural-branches">
      {kinds.map((name, index) => <div key={name} style={{visibility: dispatch || time >= 1.5 + index * 0.95 ? 'visible' : 'hidden'}}>
        <span aria-hidden>↓</span>
        <Card title={name} active={dispatch && time >= 1.45 && index === 1} />
      </div>)}
    </div>
    {dispatch && time >= 1.45 && <div className="natural-outcome">Academic rule runs</div>}
  </div>;
}

const people = [
  {id: 'A', score: 84, tag: 'Java', recent: 0}, {id: 'B', score: 87, tag: 'Java', recent: 0},
  {id: 'C', score: 83, tag: 'Java', recent: 2}, {id: 'D', score: 75, tag: 'Java', recent: 0},
  {id: 'E', score: 90, tag: 'Requester', recent: 0}, {id: 'F', score: 85, tag: 'Unavailable', recent: 0},
  {id: 'G', score: 82, tag: 'Python', recent: 0},
];

function Roster({phase, time, reduced}: {phase: number; time: number; reduced: boolean}) {
  if (phase === 4) return <div className="natural-roster">
    <div className="natural-visual-label">Illustrative outcome</div>
    <div className="natural-people natural-final-picks">{['B', 'A', 'C'].map((id, index) =>
      <div className="natural-person chosen" key={id} style={{opacity: Math.max(.2, ramp(time, 1.70 + index * 0.30, 2.00 + index * 0.30))}}>
        <b>{id}</b><span>Primary</span>
      </div>)}</div>
  </div>;

  const swappable = phase === 3;
  const swap = ramp(time, 1.8, 2.53, easeMove);
  const visible = phase < 2 ? people : people.slice(0, swappable ? 2 : 4);
  return <div className="natural-roster">
    <div className="natural-visual-label">Illustrative roster{phase === 2 ? ' · Selections in the past 7 days' : swappable ? ' · Equal-history group' : ''}</div>
    <div className={`natural-people${swappable ? ' natural-swap' : ''}`}>{visible.map(({id, score, tag, recent}, index) => {
      const excluded = (phase >= 1 || time >= 1.45) && (id === 'E' || id === 'F')
        || phase >= 1 && time >= 2.55 && id === 'G';
      const qualifies = (phase > 1 || phase === 1 && time >= 2.55) && index < 4;
      const select = phase === 2 && time >= 1.45 && qualifies && recent === 0 && id !== 'D';
      const offset = (index === 0 ? 1 : -1) * 174 * swap;
      return <div key={id} className={`natural-person${excluded ? ' excluded' : ''}${select || swappable ? ' chosen' : ''}`}
        style={swappable && !reduced ? {transform: `translateX(${offset}px) translateY(${Math.sin(swap * Math.PI) * (index === 0 ? -18 : 18)}px)`} :
          swappable && swap >= 1 ? {order: 1 - index} : undefined}>
        <b>{id}</b>
        <span>{phase < 2 ? tag : `${recent} recent`}</span>
        <small>{phase < 2 ? (qualifies ? `${score} · ${id === 'D' ? 'Fallback' : 'Primary'}` : score) : id === 'D' ? 'Fallback' : 'Primary'}</small>
      </div>;
    })}</div>
    {phase === 1 && time >= 2.55 && <div className="natural-outcome">Essential skill Java · Academic score at least 40</div>}
    {swappable && time >= 2.53 && <div className="natural-outcome">B moves before A</div>}
  </div>;
}

const plans: Record<string, Beat[]> = {
  T02: [
    {title: 'Store records in arrays', action: 1.15, sources: [
      source('featureStudentArray', line(.10, [12, 13])),
      source('studentInsert', line(1.35, [33], 'students[count]'), line(2.94, [34], 'count++')),
    ], visual: (time, reduced) => <ArrayMove time={time} reduced={reduced} />},
    {title: 'Keep profile edits valid', action: 1.45, sources: [
      source('featureStudent', line(.10, [9, 12]), line(.82, [67, 68], 'new Student')),
      source('featureProfile', line(3.05, [45], 'validateScore')),
    ], visual: (time) => <Path>{[
      <Card title="Name · Year · Skills" detail="Profile fields" />,
      <Card title="Student" detail="New validated record" active={time < 4.05} />,
      time >= 4.05 && <Card title="CapabilityProfile" detail="Scores checked" active />,
    ]}</Path>},
    {title: 'Count what we store', action: 1.35, sources: [
      source('studentIterate', line(.10, [82], 'index < count')),
      source('studentInsert', line(2.70, [30, 31], 'count == students.length')),
    ], visual: (time) => <Path>{[
      <Card title="Search occupied slots" detail="Indexes below count" active={time < 3.75} />,
      time >= 3.75 && <Card title="Array full" detail="Reject the insert before writing" active />,
    ]}</Path>},
  ],
  T03: [
    {title: 'Share the structure', action: 1.35, sources: [source('parent', line(.10, [9], 'abstract class HelpRequest'), line(.85, [11, 13]))],
      visual: () => <Card title="HelpRequest" detail="Requester · Form · Essential skills" active />},
    {title: 'Build three request types', action: 1.5, sources: [source('factory',
      line(.12, [34, 35]), line(1.65, [36], 'new AcademicRequest'), line(2.62, [37], 'new CompanionRequest'))],
      visual: (time) => <Hierarchy time={time} dispatch={false} />},
    {title: 'Dispatch the rule at runtime', action: 1.45, sources: [
      source('featureCategoryDispatch', line(.13, [72], 'request.meetsCategoryCriteria')),
      source('featureAcademicRule', line(2.62, [19], 'getAcademicScore')),
    ], visual: (time) => <Hierarchy time={time} dispatch />},
  ],
  T04: [
    {title: 'Filter the roster', action: 1.10, sources: [source('dispatch', line(.10, [70], 'student.isAvailable'), line(.84, [71]))],
      visual: (time, reduced) => <Roster phase={0} time={time} reduced={reduced} />},
    {title: 'Apply skill and score rules', action: 1.35, sources: [
      source('relevantSkills', line(.10, [94, 95])),
      source('policy', line(1.74, [8, 9, 12])),
    ], visual: (time, reduced) => <Roster phase={1} time={time} reduced={reduced} />},
    {title: 'Prioritise within each tier', action: 1.45, sources: [source('ties', line(.10, [87, 88]), line(.85, [93], 'recent[i] == next'))],
      visual: (time, reduced) => <Roster phase={2} time={time} reduced={reduced} />},
    {title: 'Shuffle only the tie', action: 1.80, sources: [source('shuffle', line(.10, [127], 'random.nextInt'), line(.95, [128, 129, 130]))],
      visual: (time, reduced) => <Roster phase={3} time={time} reduced={reduced} />},
    {title: 'Pick at most three', action: 1.70, sources: [source('tiers', line(.10, [63, 64], 'select'))],
      visual: (time, reduced) => <Roster phase={4} time={time} reduced={reduced} />},
  ],
  T05: [
    {title: 'Three jobs for OpenRouter', action: 1.20, sources: [source('prompts',
      line(.10, [45], 'ProfilePrompt.requestBody'), line(1.76, [50], 'RequestPrompt.requestBody'), line(3.11, [55], 'SummaryPrompt.requestBody'))],
    visual: (time) => <div className="natural-ai-lanes">{[
      ['Student experience', 'Profile skill suggestions', 1.2],
      ['Question in plain English', 'Request classification', 2.75],
      ['Helper replies', 'Collective Wisdom', 4.1],
    ].map(([input, output, at]) => time >= Number(at) && <Path key={input}>{[
      <Card title={String(input)} />, <Card title={String(output)} active />,
    ]}</Path>)}</div>},
    {title: 'Validate AI output', action: 1.45, sources: [
      source('aiValidate', line(.10, [73], 'AiProfileOutput.parse')),
      source('naturalSummaryValidation', line(2.8, [104, 109])),
    ], visual: (time) => <Path>{[
      <Card title="Review the suggestions" detail="Student confirmation" />,
      <Card title="Java checks fields" detail={time >= 3.8 ? 'Checks summary sources too' : 'Structured output'} active />,
    ]}</Path>},
    {title: 'Java makes the decision', action: 1.45, sources: [
      source('dispatch', line(.10, [72], 'meetsCategoryCriteria')), source('featureCommit', line(2.10, [76], 'store.save')),
    ], visual: (time) => <Path>{[
      <Card title="Apply matching rules" active={time < 3.05} />,
      time >= 3.05 && <Card title="Save through Java" active />,
    ]}</Path>},
  ],
  T06: [
    {title: 'Send the reviewed request', action: 1.45, sources: [
      source('featureClient', line(.10, [91], "'POST'")),
      source('featureApi', line(1.95, [73, 74], 'requests.submit'), line(3.05, [75])),
    ], visual: (time) => <Path>{[
      <Card title="POST /api/requests" detail="Reviewed request form" active={time < 2.80} />,
      time >= 2.80 && <Card title="RequestService" detail="Process and commit" active={time < 3.95} />,
      time >= 3.95 && <Card title="Saved request ID" detail="HTTP 201 for a new request" active />,
    ]}</Path>},
    {title: 'Handle invalid input', action: 1.4, sources: [source('tailCatchInvalid', line(.10, [62], 'InvalidInputException'), line(.85, [63]))],
      visual: () => <Path>{[<Card title="InvalidInputException" />, <Card title="HTTP 400" detail="Return a safe error" active />]}</Path>},
    {title: 'Commit the text snapshot', action: 1.25, sources: [source('featureSnapshot',
      line(.10, [53, 54], 'newBufferedWriter'), line(1.45, [56], 'Files.move'))],
      visual: (time) => <Path>{[
        <Card title="Temporary UTF-8 file" detail="Write the proposed snapshot" active={time < 2.05} />,
        time >= 2.05 && <Card title="requests.txt" detail="Atomic replacement completed" active />,
      ]}</Path>},
    {title: 'Reload committed requests', action: 1.45, sources: [source('naturalRestart', line(.10, [47], 'store.load'))],
      visual: () => <Path>{[<Card title="requests.txt" />, <Card title="Request repository" detail="Restore on Java startup" active />]}</Path>},
  ],
};

export function NaturalFeature({id, beat, time, visualCues, duration}: {
  id: string; beat: number; time: number; visualCues: number[]; duration: number;
}) {
  const reduced = useReducedMotion();
  if (id === 'T01') {
    const anchors = [0, 4.55, 9.25, 10.82, 12.52, 15];
    const length = (visualCues[beat + 1] ?? duration) - visualCues[beat];
    const proofTime = anchors[beat] + (anchors[beat + 1] - anchors[beat]) * (time / length);
    return <T01VisualProof time={proofTime} flowStarts={9.25} />;
  }
  const plan = plans[id][beat - 1];
  const activeSource = plan.sources.findLast(({steps}) => steps[0].at <= time);
  const latestStep = activeSource?.steps.findLast(({at}) => time >= at)?.at ?? 0;
  const reading = time >= plan.action && time - latestStep >= .83;
  const showAt = Math.min(plan.action, .5);
  const entered = ramp(time, showAt, showAt + .34);
  return <div className={`natural-stage natural-${id.toLowerCase()}`}>
    <h1 className="lively-title" style={{opacity: ramp(time, 0, .22), transform: reduced ? undefined
      : `rotate(-1.2deg) scale(${.86 + .14 * ramp(time, 0, .34)})`}}>{plan.title}</h1>
    <div className={`natural-code${reading ? '' : ' is-active'}`}>
      {activeSource && <ProgressiveCodeReveal id={activeSource.id} steps={activeSource.steps} time={time} />}
    </div>
    <div className={`natural-visual${reading ? ' is-active' : ''}`} style={{
      opacity: entered,
      transform: reduced ? undefined : `translateY(${(1 - entered) * 13}px)`,
    }}>
      {time >= showAt && plan.visual(time, reduced)}
    </div>
  </div>;
}
