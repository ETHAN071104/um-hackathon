import type {CSSProperties, ReactNode} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Code, type EvidenceId} from '../../components/Code';
import {easeMove, ramp} from '../../components/Motion';

/* Code explanation chapter. The spoken script is the team's original wording and is shown word for word.
 * Every code excerpt is a real excerpt of the Java or React source (evidence.json), never retyped.
 * Timing is estimated from word count until the final voice recording exists. */

type CodeRef = {id: EvidenceId; lines?: number[]; swapAt?: {at: number; id: EvidenceId; lines?: number[]}};
type Line = {text: string; code?: CodeRef};
type SceneDef = {id: string; label: string; question: string[]; lines: Line[]; visual: (step: number, t: number) => ReactNode};

/* ---- small visual parts ---- */
const ink = 'var(--ink)';
const chipStyle = (on: number): CSSProperties => ({
  border: `3.5px solid ${ink}`, borderRadius: 18, padding: '14px 20px', background: on > 0.5 ? 'var(--mint)' : 'rgba(255,255,255,.55)',
  boxShadow: on > 0.5 ? `6px 6px 0 ${ink}` : `2px 2px 0 ${ink}`, opacity: 0.3 + 0.7 * on, minWidth: 150, textAlign: 'center',
  transform: `translateY(${(1 - on) * 8}px)`,
});
function Chip({title, sub, on = 1, tone}: {title: string; sub?: string; on?: number; tone?: 'brand'}) {
  return <div style={{...chipStyle(on), background: tone === 'brand' && on > 0.5 ? 'var(--brand)' : chipStyle(on).background,
    color: tone === 'brand' && on > 0.5 ? '#fff' : ink}}>
    <div style={{font: '820 30px/1.05 var(--display)', letterSpacing: '-.02em'}}>{title}</div>
    {sub && <div style={{font: '640 20px/1.2 var(--font)', marginTop: 6, opacity: 0.8}}>{sub}</div>}
  </div>;
}
const Arrow = ({on = 1}: {on?: number}) => <div style={{font: '820 38px/1 var(--display)', opacity: 0.25 + 0.75 * on, color: 'var(--brand-dark)', padding: '0 6px'}}>→</div>;
const Row = ({children, gap = 6}: {children: ReactNode; gap?: number}) =>
  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap, flexWrap: 'nowrap'}}>{children}</div>;
const lit = (t: number, at: number) => ramp(t, at, at + 0.35);
const Note = ({children, on = 1}: {children: ReactNode; on?: number}) =>
  <div style={{marginTop: 22, font: '700 26px/1.25 var(--font)', textAlign: 'center', color: 'var(--brand-dark)', opacity: on}}>{children}</div>;

/* ---- T01 request flow ---- */
const flow = (step: number, t: number) => {
  const on = [
    step >= 1 ? 1 : 0, step >= 1 ? lit(t, 1.6) : 0, step >= 2 ? 1 : 0,
    step >= 3 ? 1 : 0, step >= 3 ? lit(t, 2.6) : 0,
  ];
  return <div>
    <Row gap={2}>
      <Chip title="React" sub="sends details" on={on[0]} />
      <Arrow on={on[1]} /><Chip title="Java" sub="validates input" on={on[1]} />
      <Arrow on={on[2]} /><Chip title="HelpRequest" sub="object created" on={on[2]} />
    </Row>
    <div style={{height: 26}} />
    <Row gap={2}>
      <Chip title="MatchingEngine" sub="finds eligible helpers" on={on[3]} />
      <Arrow on={on[4]} /><Chip title="Saved together" sub="request + invitations" on={on[4]} tone="brand" />
    </Row>
  </div>;
};

/* ---- T02 arrays ---- */
const slotNames = ['Student A', 'Student B', 'Student C', ''];
function arrays(step: number, t: number) {
  const count = step < 3 ? 3 : t >= 2.6 ? 4 : 3;
  const flash = step === 3 ? ramp(t, 1.4, 1.9) * (1 - ramp(t, 2.6, 3.0)) : 0;
  return <div>
    <div style={{font: '820 30px/1 var(--display)', marginBottom: 14, opacity: step >= 1 ? 1 : 0.3}}>Student[ ]</div>
    <Row gap={12}>
      {slotNames.map((name, index) => {
        const filled = index < count;
        const fresh = index === 3 && step === 3 && t >= 1.4;
        return <div key={index} style={{width: 190, height: 108, border: `3.5px solid ${ink}`, borderRadius: 16, padding: '10px 12px', boxSizing: 'border-box',
          background: fresh ? 'var(--brand)' : filled ? 'var(--mint)' : 'rgba(255,255,255,.55)', color: fresh ? '#fff' : ink,
          boxShadow: filled ? `5px 5px 0 ${ink}` : `2px 2px 0 ${ink}`, opacity: step >= 1 ? 1 : 0.3}}>
          <div style={{font: '700 20px/1 var(--font)', opacity: 0.7}}>[{index}]</div>
          <div style={{font: '820 25px/1.1 var(--display)', marginTop: 10}}>{filled ? (index === 3 ? 'Student D' : name) : 'empty'}</div>
        </div>;
      })}
    </Row>
    <div style={{height: 24}} />
    <Row gap={16}>
      {step >= 2 && <Chip title="private fields" sub="only the class changes them" on={lit(t, 0.1)} />}
      {step >= 2 && <Chip title="validate changes" sub="bad input is rejected" on={lit(t, 1.5)} />}
      {step >= 3 && <div style={{border: `3.5px solid ${ink}`, borderRadius: 18, padding: '12px 22px', background: flash > 0.4 ? 'var(--brand)' : '#fff', color: flash > 0.4 ? '#fff' : ink,
        boxShadow: `5px 5px 0 ${ink}`, font: '820 34px/1 var(--display)'}}>count = {count}</div>}
    </Row>
    {step >= 3 && <Note on={lit(t, 2.9)}>count tells us how many records to search</Note>}
  </div>;
}

/* ---- T03 hierarchy ---- */
function hierarchy(step: number, t: number) {
  const kids = ['TechnicalRequest', 'AcademicRequest', 'CompanionRequest'];
  return <div>
    <Row><Chip title="HelpRequest" sub={step >= 1 ? 'abstract class · shared fields' : undefined} on={step >= 1 ? 1 : 0.3} tone="brand" /></Row>
    <div style={{font: '820 34px/1 var(--display)', textAlign: 'center', color: 'var(--brand-dark)', margin: '10px 0', opacity: step >= 2 ? 1 : 0.2}}>↓ ↓ ↓</div>
    <Row gap={16}>
      {kids.map((name, index) => <Chip key={name} title={name} sub={step >= 2 ? 'own matching rule' : undefined}
        on={step >= 3 ? (index === 1 ? 1 : 0.5) : step >= 2 ? lit(t, 0.2 + index * 0.55) : 0.2} />)}
    </Row>
    {step >= 3 && <Note on={lit(t, 0.6)}>MatchingEngine calls the same method for every type</Note>}
  </div>;
}

/* ---- T04 matching funnel ---- */
function matching(step: number, t: number) {
  const items = [
    {title: 'Filter', sub: 'availability · skills · scores', at: 1},
    {title: 'Fair share', sub: 'not the same people every time', at: 2},
    {title: 'Recent history', sub: 'picked less in 7 days goes first', at: 3},
    {title: 'Fisher–Yates', sub: 'breaks ties at random', at: 4},
    {title: 'Pick up to 3', sub: 'primary candidates first', at: 5},
  ];
  return <div style={{display: 'grid', gap: 10, justifyItems: 'center'}}>
    {items.map((item, index) => <div key={item.title} style={{display: 'flex', alignItems: 'center', gap: 16}}>
      <div style={{font: '820 26px/1 var(--display)', width: 40, height: 40, borderRadius: 99, border: `3.5px solid ${ink}`, display: 'grid', placeItems: 'center',
        background: step >= item.at ? 'var(--brand)' : '#fff', color: step >= item.at ? '#fff' : ink, opacity: step >= item.at ? 1 : 0.3}}>{index + 1}</div>
      <div style={{width: 560}}><Chip title={item.title} sub={item.sub} on={step === item.at ? lit(t, 0.1) : step > item.at ? 1 : 0.15} /></div>
    </div>)}
  </div>;
}

/* ---- T05 AI ---- */
function ai(step: number, t: number) {
  const jobs = ['Student profiles', 'Request classification', 'Reply summaries'];
  return <div>
    <Row gap={14}>{jobs.map((job, index) => <Chip key={job} title={job} sub="via OpenRouter"
      on={step === 1 ? lit(t, 0.4 + index * 0.9) : step > 1 ? 1 : 0.2} />)}</Row>
    <div style={{height: 22}} />
    <Row gap={2}>
      <Chip title="Student reviews" sub="accept, edit or discard" on={step >= 2 ? lit(t, 0.1) : 0.2} />
      <Arrow on={step >= 2 ? lit(t, 1.4) : 0.2} />
      <Chip title="Java validates" sub="checks every result" on={step >= 2 ? lit(t, 1.4) : 0.2} tone="brand" />
    </Row>
    {step >= 3 && <Note on={lit(t, 0.4)}>Matching and data storage stay in our Java backend</Note>}
  </div>;
}

/* ---- T06 connected and reliable ---- */
function reliable(step: number, t: number) {
  const a = step === 1 ? lit(t, 0.2) : step > 1 ? 1 : 0.2;
  return <div>
    <Row gap={2}>
      <Chip title="React" sub="HTTP request" on={a} /><Arrow on={step === 1 ? lit(t, 1.2) : a} />
      <Chip title="Java" sub="processes it" on={step === 1 ? lit(t, 1.2) : a} /><Arrow on={step === 1 ? lit(t, 2.4) : a} />
      <Chip title="Request ID" sub="saved request returned" on={step === 1 ? lit(t, 2.4) : a} tone="brand" />
    </Row>
    <div style={{height: 20}} />
    <Row gap={2}>
      <Chip title="Custom exception" sub="something goes wrong" on={step >= 2 ? lit(t, 0.1) : 0.2} /><Arrow on={step >= 2 ? lit(t, 1.2) : 0.2} />
      <Chip title="Error response" sub="the right status" on={step >= 2 ? lit(t, 1.2) : 0.2} />
    </Row>
    <div style={{height: 20}} />
    <Row gap={2}>
      <Chip title="temporary file" sub="written first" on={step >= 3 ? lit(t, 0.1) : 0.2} /><Arrow on={step >= 3 ? lit(t, 1.5) : 0.2} />
      <Chip title="replace text file" sub="swapped in at once" on={step >= 3 ? lit(t, 1.5) : 0.2} />
      <Arrow on={step >= 4 ? lit(t, 0.1) : 0.2} /><Chip title="restart: load" sub="records come back" on={step >= 4 ? lit(t, 0.1) : 0.2} tone="brand" />
    </Row>
  </div>;
}

/* ---- the six questions: original script, unchanged ---- */
const scenes: SceneDef[] = [
  {id: 'T01', label: 'Request processing', question: ['How does UMate process', "a student's request?"], visual: flow, lines: [
    {text: "How does UMate process a student's request?"},
    {text: 'Once a student confirms a request, React sends the details to Java.', code: {id: 'endpoint'}},
    {text: 'We validate the input and create a HelpRequest object.', code: {id: 'factory'}},
    {text: 'Our MatchingEngine then finds eligible helpers, prepares their invitations, and saves everything together.', code: {id: 'commit', lines: [75, 76, 77]}},
  ]},
  {id: 'T02', label: 'Student data', question: ['How do we manage student data', 'without ArrayList?'], visual: arrays, lines: [
    {text: 'How do we manage student data without ArrayList?'},
    {text: 'We store student records in plain Java arrays.', code: {id: 'studentArray'}},
    {text: 'To protect their data, we keep the fields private and validate any changes.', code: {id: 'studentState', swapAt: {at: 2.6, id: 'studentValidate'}}},
    {text: 'Every time we add a student, we update the counter, so we know how many records to search through.', code: {id: 'studentInsert', lines: [33, 34]}},
  ]},
  {id: 'T03', label: 'One system, many requests', question: ['How do we support different', 'requests using one system?'], visual: hierarchy, lines: [
    {text: 'How do we support different requests using one system?'},
    {text: 'Instead of repeating the same code, we put the common fields in an abstract HelpRequest class.', code: {id: 'parent'}},
    {text: 'Each of its three subclasses defines its own matching rules.', code: {id: 'academic'}},
    {text: 'With polymorphism, our MatchingEngine can call the same method for different request types.', code: {id: 'dispatch', lines: [72]}},
  ]},
  {id: 'T04', label: 'Finding the right people', question: ['How does UMate find', 'the right people?'], visual: matching, lines: [
    {text: 'How does UMate find the right people?'},
    {text: 'We first filter students based on availability, skills, and scores.', code: {id: 'dispatch'}},
    {text: "But we don't want the same people to receive every request.", code: {id: 'policy'}},
    {text: 'Within each matching tier, students selected less often over the past seven days get higher priority.', code: {id: 'tiers', lines: [62, 63, 64]}},
    {text: 'We use Fisher–Yates when candidates are tied.', code: {id: 'shuffle'}},
    {text: 'Then we select up to three different helpers, primary candidates first.', code: {id: 'pick', lines: [95, 96, 97]}},
  ]},
  {id: 'T05', label: 'AI in UMate', question: ['How do we integrate', 'AI into UMate?'], visual: ai, lines: [
    {text: 'How do we integrate AI into UMate?'},
    {text: 'Through OpenRouter, AI helps us with three things: student profiles, request classification, and summarising replies.', code: {id: 'prompts'}},
    {text: 'Students can review the suggestions, and Java validates the results.', code: {id: 'aiValidate'}},
    {text: 'The AI assists the user, but our Java backend still controls matching and data storage.', code: {id: 'commit'}},
  ]},
  {id: 'T06', label: 'Connected and reliable', question: ['How do we keep UMate', 'connected and reliable?'], visual: reliable, lines: [
    {text: 'How do we keep UMate connected and reliable?'},
    {text: 'Our React frontend sends an HTTP request, and Java handles the processing before returning the saved request ID.', code: {id: 'frontend'}},
    {text: 'If something goes wrong, our custom exceptions help us return the appropriate error response.', code: {id: 'catchInput'}},
    {text: 'For storage, we write to a temporary text file before replacing the existing one.', code: {id: 'snapshot', lines: [52, 56]}},
    {text: 'When the server restarts, Java loads the saved records again.', code: {id: 'load'}},
  ]},
];

/* ---- timing: about 140 words a minute, replaced by the real voice later ---- */
const WORDS_PER_SECOND = 2.35;
const seconds = (text: string) => text.trim().split(/\s+/).length / WORDS_PER_SECOND + 0.7;
const timed = scenes.map((scene) => {
  let at = 0;
  const lines = scene.lines.map((line) => { const length = seconds(line.text); const entry = {...line, at, length}; at += length; return entry; });
  return {...scene, lines, length: at + 0.6};
});
export const codeExplanationSeconds = timed.reduce((sum, scene) => sum + scene.length, 0);

export function CodeExplanation() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  let time = frame / fps;
  let index = 0;
  while (index < timed.length - 1 && time >= timed[index].length) { time -= timed[index].length; index += 1; }
  const scene = timed[index];
  let step = scene.lines.length - 1;
  for (let i = 0; i < scene.lines.length; i += 1) { if (time < scene.lines[i].at + scene.lines[i].length) { step = i; break; } }
  const line = scene.lines[step];
  const local = Math.max(0, time - line.at);
  const enter = ramp(time, 0, 0.45, easeMove);
  const code = line.code;
  const swapped = Boolean(code?.swapAt && local >= code.swapAt.at);
  const codeId = swapped ? code?.swapAt?.id : code?.id;
  const codeLines = swapped ? code?.swapAt?.lines : code?.lines;
  return <AbsoluteFill style={{background: 'var(--bg)', color: ink, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: 96, top: 64, display: 'flex', gap: 14, alignItems: 'center'}}>
      <div style={{font: '820 24px/1 var(--display)', padding: '8px 16px', borderRadius: 99, border: `3px solid ${ink}`, background: 'var(--mint)'}}>{index + 1} / {timed.length}</div>
      <div style={{font: '700 26px/1 var(--font)', color: 'var(--brand-dark)'}}>{scene.label}</div>
    </div>
    <div style={{position: 'absolute', left: 96, top: 170, width: 700, opacity: enter, transform: `translateY(${(1 - enter) * 16}px)`}}>
      {scene.question.map((part) => <div key={part} style={{font: '860 66px/1.04 var(--display)', letterSpacing: '-.03em'}}>{part}</div>)}
      <div style={{marginTop: 18, height: 7, width: 110, borderRadius: 99, background: 'var(--brand)'}} />
    </div>
    <div style={{position: 'absolute', left: 96, top: 560, width: 700}}>
      <div key={step} style={{font: '700 38px/1.3 var(--font)', opacity: ramp(local, 0, 0.3)}}>{step === 0 ? '' : line.text}</div>
    </div>
    <div style={{position: 'absolute', left: 96, bottom: 70, display: 'flex', gap: 10}}>
      {scene.lines.slice(1).map((entry, i) => <div key={entry.text} style={{width: 46, height: 8, borderRadius: 99, background: i + 1 <= step ? 'var(--brand)' : 'rgba(0,0,0,.15)'}} />)}
    </div>
    <div style={{position: 'absolute', left: 860, top: 70, width: 1000, height: 400, display: 'grid', alignContent: 'center',
      border: `3.5px solid ${ink}`, borderRadius: 26, background: 'rgba(255,255,255,.5)', boxShadow: `8px 8px 0 ${ink}`, padding: '24px 20px', boxSizing: 'border-box'}}>
      {scene.visual(step, local)}
    </div>
    <div style={{position: 'absolute', left: 860, top: 520, width: 1000, height: 480, overflow: 'hidden'}}>
      {codeId && <div key={`${index}-${step}-${codeId}`}><Code excerpt={{id: codeId, lines: codeLines, compact: true}} elapsed={local} /></div>}
    </div>
  </AbsoluteFill>;
}
