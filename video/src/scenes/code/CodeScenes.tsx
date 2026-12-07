import type {ReactNode} from 'react';
import {ArrayCells, Counter, Diagram, Flow, Hierarchy, Node, Terminal, TxtFiles} from '../../components/Diagrams';
import {Reveal, ramp, useReducedMotion} from '../../components/Motion';
import type {Excerpt} from '../../components/Code';

export type SceneMoment = {beat: number; time: number; since: number};
export type SceneContent = {code: Excerpt[]; diagram: ReactNode; layout?: 'wide-diagram' | 'narrow-diagram'};
const single = (id: Excerpt['id'], lines: number[], focus = false) => [{id, lines, focus}];
const requestTypes = [
  {title: 'TechnicalRequest', detail: 'Technical + skills'},
  {title: 'AcademicRequest', detail: 'Academic + skills'},
  {title: 'CompanionRequest', detail: 'Event or ride'},
];

function backend({beat, since}: SceneMoment): SceneContent {
  const choices = [
    [{title: 'ApiController', detail: 'Dispatches HTTP routes'}, {title: 'RequestController', detail: 'Identifies the student and reads JSON'}, {title: 'RequestService', detail: 'Coordinates the submission'}],
    [{title: 'HelpRequest', detail: 'Category-specific request'}, {title: 'MatchingEngine', detail: 'Checks Student candidates'}, {title: 'MatchResult', detail: 'Selected IDs and matching tiers', tone: 'good' as const}],
    [{title: 'RequestRepository', detail: 'Stages the committed record'}, {title: 'RequestFileStore', detail: 'Saves the proposed snapshot'}, {title: 'RequestService', detail: 'Publishes the saved repository', tone: 'good' as const}],
  ];
  return {
    code: beat === 0 ? single('wiring', [47, 49, 50], true)
      : beat === 1 ? single('matchCommit', [67, 69, 71, 72], true) : single('commit', [74, 75, 76, 77], true),
    diagram: <Diagram title={['Controllers → service', 'Models → matching', 'Repository → file store'][beat]} result={[
      'Controllers receive requests. Services coordinate the work.',
      'A committed record combines the request, match, and lifecycle.',
      'The file save succeeds before the new state becomes visible.',
    ][beat]}>
      <Reveal time={since}><Flow steps={choices[beat]} vertical active={Math.min(2, Math.floor(since / 1.2))} /></Reveal>
      <p className="mini">{['AccountController and OnboardingController handle their own routes.', 'Invitation state is created alongside the initial match.', 'StudentRepository holds accounts. SessionRepository holds live sessions.'][beat]}</p>
    </Diagram>,
  };
}

function encapsulation({beat, since}: SceneMoment): SceneContent {
  const invalid = since < 1.6;
  return {
    code: [
      single('studentState', [7, 9, 10, 12], true),
      single('studentValidate', [39, 40, 42, 43, 45, 46], true),
      single('studentAccess', [56, 57, 59, 65, 67], true),
    ][beat],
    diagram: <Diagram title={['Fields belong to Student', 'Constructor is the gate', 'Controlled access'][beat]} kind="Illustrative object"
      result={['Callers interact through the Student API.', invalid ? 'An exception prevents a partially valid Student.' : 'Valid inputs can become a Student object.', 'withDetails returns a new Student through the constructor.'][beat]}>
      {beat === 0 && <>
        <Node title="Student" detail="Example student object" tone="primary" />
        <div className="split">
          <Node title="yearOfStudy" detail="2 · private final" />
          <Node title="programme" detail="Computing · private final" />
        </div>
        <div className="line-note">The stored fields cannot be reassigned.</div>
      </>}
      {beat === 1 && <Flow vertical active={1} steps={[
        {title: invalid ? 'yearOfStudy = 0' : 'yearOfStudy = 2', detail: 'Example constructor input'},
        {title: 'Student(…)', detail: 'Validate year and required profile'},
        {title: invalid ? 'InvalidInputException' : 'Student created', tone: invalid ? 'warn' : 'good'},
      ]} />}
      {beat === 2 && <>
        <Flow vertical active={Math.min(2, Math.floor(since / 1))} steps={[
          {title: 'Student', detail: 'getYearOfStudy() reads year 2'},
          {title: 'withDetails(…)', detail: 'Request an update to year 3'},
          {title: 'New Student', detail: 'Original Student still has year 2', tone: 'good'},
        ]} />
      </>}
    </Diagram>,
  };
}

function inheritance({beat, since}: SceneMoment): SceneContent {
  return {
    code: [
      [{id: 'parent', lines: [9, 10, 11, 13, 17, 21, 23, 24], compact: true}],
      [{id: 'factory', lines: [34, 35, 36, 37]}, {id: 'technicalCtor', lines: [6, 9], compact: true}],
      [{id: 'abstractContract', lines: [90, 91]}, {id: 'overrides', lines: [12, 13, 15, 16], compact: true}],
    ][beat] as Excerpt[],
    layout: 'wide-diagram',
    diagram: <Diagram title="Request hierarchy" result={[
      'Every request carries its requester, form, skills, and status.',
      'The chosen category determines which subclass is created.',
      'The subclasses supply their own category and eligibility behavior.',
    ][beat]}>
      <Hierarchy children={requestTypes} active={beat === 1 ? Math.min(2, Math.floor(since / 1.6)) : undefined} />
      <div className="line-note">{[
        'The parent constructor sets up shared request data.',
        'Each subclass calls super(…) for shared initialization.',
        'getCategory() and meetsCategoryCriteria(…) are abstract.',
      ][beat]}</div>
    </Diagram>,
  };
}

function polymorphism({beat, since}: SceneMoment): SceneContent {
  const technical = beat === 1 && since >= 2.55;
  return {
    code: [
      single('dispatch', [68, 72], true),
      technical ? single('technical', [16, 18, 19, 20]) : single('academic', [16, 18, 19, 20, 21]),
      [{id: 'dispatch', lines: [72]}, {id: 'abstractMethods', lines: [90, 91]}],
    ][beat] as Excerpt[],
    diagram: <Diagram title="One call, different behavior" result={[
      'MatchingEngine programs against the HelpRequest type.',
      'Java chooses the override using the object’s runtime class.',
      'The matching engine can apply all three policies through one call.',
    ][beat]}>
      <Flow steps={[
        {title: 'HelpRequest', detail: 'Declared reference type'},
        {title: 'Actual object', detail: technical ? 'TechnicalRequest' : 'AcademicRequest', tone: 'good'},
      ]} active={beat === 0 ? 0 : 1} />
      <div className="arrow">↓</div>
      <Node title={beat === 0 ? 'meetsCategoryCriteria(…)' : technical ? 'TechnicalRequest override' : 'AcademicRequest override'}
        detail={beat === 0 ? 'Call made by MatchingEngine.eligible' : technical ? 'Technical and academic scores, then relevant skills' : 'Academic score, computing flag, and relevant skills'} tone="primary" />
      {beat === 2 && <p className="mini">Inheritance shares the contract. Polymorphism dispatches the call.</p>}
    </Diagram>,
  };
}

function ArrayDiagram({beat, time, since}: SceneMoment) {
  const reduced = useReducedMotion();
  const isFull = beat === 2 && since >= 3.2;
  const occupied = beat === 0 ? 0 : beat === 1 ? (time >= 8.55 ? 2 : time >= 6 ? 1 : 0) : 2;
  const example = ['Ada', 'Ben', 'Chen', 'Devi'];
  const insertingAt = time >= 8 ? 8 : 5.25;
  const insertion = beat === 1 && ((time >= 5.25 && time < 6) || (time >= 8 && time < 8.55));
  const arrayIndex = beat === 2 ? (isFull ? -1 : Math.min(1, Math.floor(since / 1.35))) : insertion ? occupied : -1;
  const lift = ramp(time, insertingAt, insertingAt + 0.46);
  const shown = isFull ? 4 : occupied + Number(insertion);
  if (beat === 3) {
    const records = since >= 1.45 ? 2 : 1;
    return <Diagram title="Parallel request arrays" kind="Illustrative capacity · 4" result="Both arrays use the same index for a request and its committed record.">
      <span className="label mono">HelpRequest[] requests</span>
      <ArrayCells values={['R01', records === 2 ? 'R02' : null, null, null]} focus={records === 2 ? [1] : []} />
      <span className="label mono">CommittedRequest[] committed</span>
      <ArrayCells values={['#01', records === 2 ? '#02' : null, null, null]} focus={records === 2 ? [1] : []} />
      <Counter name="count" value={records} time={since} bumpAt={1.45} />
    </Diagram>;
  }
  if (beat === 4) {
    const removed = since >= 1.6;
    return <Diagram title="Session removal" kind="Illustrative capacity · 4" result="Moving the last live session preserves the active prefix.">
      <p className="mini">{removed ? 'S3 takes the vacated slot. The old end is cleared.' : 'Remove S2 at index 1.'}</p>
      <ArrayCells values={removed ? ['S1', 'S3', null, null] : ['S1', 'S2', 'S3', null]} focus={[1]} />
      <Counter name="sessionCount" value={removed ? 2 : 3} time={since} bumpAt={1.6} />
      <div className="line-note">Arrays hold the storage. Counters track the number of active entries.</div>
    </Diagram>;
  }
  return <Diagram title={['Start empty', 'Insert, then increment', 'Search and capacity'][beat]} kind="Illustrative capacity · 4" result={[
    'The number of active entries can be smaller than capacity.',
    'Active entries occupy indices zero through count minus one.',
    isFull ? 'A new add fails before it writes outside the array.' : 'Search stops at count and skips empty slots.',
  ][beat]}>
    <span className="label mono">Student[] students</span>
    <ArrayCells values={example.map((value, index) => index < shown ? value : null)}
      focus={arrayIndex >= 0 ? [arrayIndex] : []}
      moving={!reduced && insertion ? {[example[occupied]]: {x: 0, y: -36 * (1 - lift)}} : {}} />
    <Counter name="count" value={isFull ? 4 : occupied} time={time} bumpAt={time < 8 ? 6 : 8.55} />
    <div className="line-note">{beat === 0 ? 'Initial reference values are null.' : isFull ? 'count == students.length → RepositoryFullException' : beat === 2 ? 'index < count' : insertion ? 'Write into students[count].' : 'Increment count after the write.'}</div>
  </Diagram>;
}

function arrays(moment: SceneMoment): SceneContent {
  const {beat, since, time} = moment;
  return {
    code: [
      single('studentArray', [12, 13, 19]),
      single('studentInsert', time < 6 ? [33] : [33, 34, 54], true),
      since >= 3.2 ? single('studentInsert', [30, 31], true) : single('studentIterate', [82, 83], true),
      single('requestArray', [18, 19, 20, 67, 68]),
      single('sessionArray', [14, 15, 72, 73, 74], true),
    ][beat],
    diagram: <ArrayDiagram {...moment} />,
  };
}

function persistence({beat, since}: SceneMoment): SceneContent {
  return {
    code: [
      [{id: 'throwInput', lines: [39, 40]}, {id: 'catchInput', lines: [62, 63], compact: true}],
      [{id: 'snapshot', lines: [52, 53, 54, 56]}],
      [{id: 'load', lines: [46, 48, 52, 54, 56], compact: true}],
    ][beat] as Excerpt[],
    diagram: <Diagram title={['Throw → catch → response', 'Save a complete snapshot', 'Load on startup'][beat]} result={[
      'Known Java exceptions become deliberate HTTP error responses.',
      'The UTF-8 snapshot becomes visible as a complete replacement.',
      'Committed data survives a restart. Browser sessions expire.',
    ][beat]}>
      {beat === 0 && <>
        <Flow vertical active={Math.min(2, Math.floor(since / 1.15))} steps={[
          {title: 'Invalid study year', detail: 'Student constructor'},
          {title: 'InvalidInputException', detail: 'ApiController catches it'},
          {title: 'HTTP 400', detail: 'JSON error message', tone: 'warn'},
        ]} />
        <p className="mini">Other domain errors cover authentication, duplicates, lifecycle, missing records, capacity, AI, proposals, and persistence.</p>
      </>}
      {beat === 1 && <>
        <Flow vertical active={Math.min(2, Math.floor(since / 1.25))} steps={[
          {title: 'Proposed repository', detail: 'Write the full snapshot'},
          {title: 'Temporary file', detail: 'BufferedWriter · UTF-8'},
          {title: 'Atomic replacement', detail: 'Move to the target TXT path', tone: 'good'},
        ]} />
        <TxtFiles />
      </>}
      {beat === 2 && <>
        <TxtFiles />
        <div className="arrow">↓</div>
        <Flow steps={[{title: 'Read with stores'}, {title: 'Rebuild arrays', tone: 'good'}]} active={since < 1.5 ? 0 : 1} />
        <Terminal label="Startup entry point · command reference">bash backend/dev.sh start</Terminal>
      </>}
    </Diagram>,
  };
}

export const codeScenes = {C01: backend, C02: encapsulation, C03: inheritance, C04: polymorphism, C05: arrays, C06: persistence};
