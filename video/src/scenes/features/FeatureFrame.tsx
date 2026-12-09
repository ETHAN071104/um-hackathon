import type {ReactNode} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from '../../components/Captions';
import {Code, type Excerpt} from '../../components/Code';
import {ArrayCells, Diagram, Flow, Node, TxtFiles} from '../../components/Diagrams';
import {ramp, useReducedMotion} from '../../components/Motion';
import {FPS, type TimedScene, type VideoProps} from '../../timeline/timing';
import {codeScenes, type SceneContent} from '../code/CodeScenes';
import {implementationScenes} from '../implementation/ImplementationScenes';
import {T01VisualProof} from './T01VisualProof';
import {NaturalFeature} from './NaturalFeatures';
import {FullscreenQuestionTransition} from '../../components/FullscreenQuestionTransition';
import {QuestionExtras} from './QuestionExtras';
import questionDesign from '../../timeline/questions-design.json';

type Shot = {
  file: string;
  label: string;
  crop: [left: number, top: number, width: number];
  highlight?: [left: number, top: number, width: number, height: number];
};

const shots: Record<string, Shot> = {
  T01: {file: 'live-home.png', label: 'UMate · Home', crop: [230, 10, 860], highlight: [315, 215, 532, 225]},
  T02: {file: 'live-profile.png', label: 'Me · Review your proposed profile', crop: [330, 20, 780], highlight: [440, 85, 560, 225]},
  T03: {file: 'live-composer.png', label: 'Home · Request composer', crop: [240, 40, 720], highlight: [330, 262, 510, 60]},
  T04: {file: 'live-match.png', label: 'Request detail · Why these students?', crop: [280, 60, 880], highlight: [888, 143, 270, 68]},
  T05: {file: 'live-wisdom.png', label: 'Collective Wisdom · AI summary', crop: [250, 70, 1120], highlight: [890, 95, 270, 540]},
  T06: {file: 'live-review.png', label: 'Review your request · Ready to confirm', crop: [250, 400, 700], highlight: [315, 645, 534, 35]},
};

const openers: Record<string, {lines: string[]; accent: 'rust' | 'mint'; note: string}> = {
  T01: {lines: ['HOW UMATE', 'WORKS.'], accent: 'rust', note: 'A question in React becomes a request Java can act on.'},
  T02: {lines: ['MANAGING', 'STUDENT DATA.'], accent: 'mint', note: 'Profile edits and skill data feed into matching.'},
  T03: {lines: ['DIFFERENT', 'STUDENT NEEDS.'], accent: 'rust', note: 'Technical · Academic · Campus Companion'},
  T04: {lines: ['FINDING THE', 'RIGHT PEOPLE.'], accent: 'mint', note: 'This request needs a helper who knows Java.'},
  T05: {lines: ['MAKING UMATE', 'INTELLIGENT.'], accent: 'rust', note: 'Three student-facing features use AI to interpret text.'},
  T06: {lines: ['A REQUEST', 'WE CAN TRUST.'], accent: 'mint', note: 'One confirmation triggers validation, matching, and a durable save.'},
};

function Screenshot({shot, time}: {shot: Shot; time: number}) {
  const [left, top, crop] = shot.crop;
  const zoom = 1050 / crop;
  const box = shot.highlight;
  return <section className="feature-shot">
    <header>{shot.label}<span>UMATE · LIVE DEMO</span></header>
    <div className="feature-viewport">
      <Img src={staticFile(`assets/${shot.file}`)} style={{position: 'absolute', width: 1440 * zoom, left: -left * zoom, top: -top * zoom}} />
      {box && <div className="feature-highlight" aria-hidden style={{
        left: (box[0] - left) * zoom, top: (box[1] - top) * zoom,
        width: box[2] * zoom, height: box[3] * zoom, opacity: ramp(time, 0.36, 0.69),
      }} />}
    </div>
  </section>;
}

function Opening({id, time}: {id: string; time: number}) {
  const reduced = useReducedMotion();
  const {lines, accent, note} = openers[id];
  const enter = ramp(time, 0, 0.33);
  return <div className={`feature-opening feature-${accent}`}>
    <div className="feature-opening-copy">
      <span className="feature-kicker">{id} / UMATE TECHNICAL EXPLANATION</span>
      <h1>
        {lines.map((line, index) => <span key={line} className={index === lines.length - 1 ? 'feature-emphasis' : undefined}
          style={{opacity: enter, transform: reduced ? undefined : `translateX(${(1 - enter) * -27}px)`}}>{line}</span>)}
      </h1>
      <p>{note}</p>
    </div>
    <Screenshot shot={shots[id]} time={time} />
  </div>;
}

const excerpt = (id: Excerpt['id'], lines: number[], compact = false): Excerpt => ({id, lines, compact});
const moment = (beat: number, since: number, time = since) => ({beat, since, time});
const wide = (code: Excerpt[], diagram: ReactNode): SceneContent => ({code, diagram, layout: 'wide-diagram'});

function systemOverview(beat: number, since: number): SceneContent {
  if (beat === 1) {
    return wide([excerpt('wiring', [47, 48, 49, 50])], <Diagram title="React handles the interface" result="Java owns identity checks, validation, and the records the GUI displays.">
      <Flow vertical active={Math.min(2, Math.floor(since / 1.05))} steps={[
        {title: 'React', detail: 'Home, requests, inbox, and profile screens'},
        {title: 'ApiController', detail: 'Routes same-origin HTTP requests'},
        {title: 'AccountController · RequestController', detail: 'Hand requests to the services', tone: 'good'},
      ]} />
    </Diagram>);
  }
  return codeScenes.C01(moment(1, since));
}

function studentData(beat: number, since: number): SceneContent {
  if (beat === 1) return wide([excerpt('featureStudent', [9, 12, 39, 40, 65, 67], true)], codeScenes.C02(moment(2, since)).diagram);
  if (beat === 2) return wide([excerpt('featureProfile', [45, 46, 47, 48, 49, 95, 96], true)], <Diagram title="Profiles that matching can trust" kind="Source-based rules"
    result="Only confirmed profiles enter matching. Validation keeps scores and skills consistent.">
    <Flow vertical active={Math.min(2, Math.floor(since / 1.22))} steps={[
      {title: 'CapabilityProfile', detail: 'Technical, academic, and companion scores'},
      {title: 'Check the scores and skill tags', detail: '0–100 scores · At most 20 tags'},
      {title: 'Confirmed student profile', detail: 'Java stores skills and scores with the account', tone: 'good'},
    ]} />
  </Diagram>);
  const storage = codeScenes.C05(moment(beat === 3 ? 1 : 2, since, beat === 3 ? since + 4.8 : since + 9.4));
  return {...storage, code: [
    beat === 3 ? excerpt('featureStudentArray', [12, 13]) : excerpt('featureRequestArray', [18, 19, 20]),
    ...storage.code,
  ]};
}

function requestTypes(beat: number, since: number): SceneContent {
  if (beat <= 2) return codeScenes.C03(moment(beat - 1, since));
  if (beat === 3) {
    return wide([excerpt('featureCategoryDispatch', [72]), excerpt('featureAcademicRule', [18, 19, 20], true)],
      codeScenes.C04(moment(1, Math.min(since, 2.49))).diagram);
  }
  return wide([excerpt('companion', [29, 31, 33, 34, 35])], <Diagram title="One engine supports three kinds of help" kind="Category policies"
    result="Each request owns its policy. The engine keeps the same filtering and selection flow.">
    <Node title="Technical" detail="Technical score, a secondary academic score, and relevant skills." />
    <Node title="Academic" detail="Academic score and relevant skills. Computing requests also check technical score." />
    <Node title="Campus Companion" detail="Hackathon preferences or overlapping rides on the same route." tone="good" />
  </Diagram>);
}

function matching(beat: number, since: number): SceneContent {
  if (beat <= 2) return implementationScenes.C07(moment(beat - 1, since));
  if (beat <= 4) return implementationScenes.C08(moment(beat - 2, since));
  const picks = implementationScenes.C08(moment(3, since));
  return wide([excerpt('policy', [7], true), ...picks.code],
    <Diagram title="Fill up to three slots" result="A confirmed request shows the actual match result.">
      <span className="label">Illustrative selection · Primary tier</span>
      <ArrayCells values={['B', 'C', 'A'].map((value, index) => since >= 0.15 + index * 0.53 ? value : null)} />
      <span className="label">Archived UMate GUI · Separate Phase 7 run</span>
      <div className="feature-match-result"><Img src={staticFile('assets/archived-match.png')} /></div>
    </Diagram>);
}

function intelligence(beat: number, since: number): SceneContent {
  return implementationScenes.C09(moment(beat - 1, since));
}

function reliable(beat: number, since: number): SceneContent {
  if (beat === 1) return wide([excerpt('featureClient', [90, 91]), excerpt('featureApi', [72, 73, 75], true)],
    implementationScenes.C10(moment(1, since)).diagram);
  if (beat === 2) return implementationScenes.C10(moment(2, since));
  if (beat === 3) return wide([excerpt('featureRequestValidation', [12, 13]), excerpt('tailCatchInvalid', [62, 63])],
    <Diagram title="Protect the request workflow" result="The API returns a meaningful error. The GUI can keep the draft available for correction.">
      <Flow vertical active={Math.min(2, Math.floor(since))} steps={[
        {title: 'Invalid request category'}, {title: 'InvalidInputException', detail: 'Java validation rejects the request'},
        {title: 'HTTP 400', detail: 'ApiController sends a safe JSON error', tone: 'warn'},
      ]} />
      <span className="line-note">The Error Handling chapter shows all eleven exception classes in use.</span>
    </Diagram>);
  return wide([excerpt('featureCommit', [74, 75, 76, 77], true), excerpt('featureSnapshot', [25, 53, 54, 56], true)],
    <Diagram title="Make saved requests recoverable" result="Java reads the same files at startup. The Results chapter shows the actual restart.">
      <Flow steps={[{title: 'Write a UTF-8 snapshot'}, {title: 'Replace the file atomically', tone: 'good'}]} active={since > 1.5 ? 1 : 0} />
      <TxtFiles />
    </Diagram>);
}

const chapters: Record<string, (beat: number, since: number) => SceneContent> = {
  T01: systemOverview, T02: studentData, T03: requestTypes, T04: matching, T05: intelligence, T06: reliable,
};

export function FeatureFrame({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const {scene, scale} = entry;
  const seconds = useCurrentFrame() / FPS;
  const time = props.naturalPace && props.audio.narrationSource !== 'human'
    ? Math.min(seconds, scene.duration - 1 / FPS)
    : seconds / scale;
  const beat = scene.visualCues.findLastIndex((cue) => cue <= time);
  const since = time - scene.visualCues[beat];
  const question = scene.question;
  const questionFrame = Math.round(time * FPS);
  if (question && questionFrame < question.endFrame) {
    return <><FullscreenQuestionTransition design={questionDesign[scene.id as keyof typeof questionDesign]}
      timing={question} frame={questionFrame} />{props.naturalPace && <QuestionExtras id={scene.id} frame={questionFrame} />}</>;
  }
  const proof = props.t01VisualProof && scene.id === 'T01' && beat > 0;
  const natural = props.naturalPace && beat > 0;
  const content = beat > 0 && !proof && !natural ? chapters[scene.id](beat, since) : undefined;

  return <AbsoluteFill className={`frame ${props.naturalPace ? 'lively' : 'dark-video-bars'} feature-frame`}>
    <header className="brand-row">
      <div className="wordmark"><Img src={staticFile('assets/mascot.jpg')} alt="" />UMate</div>
      <span className="chapter">{scene.id} / {scene.chapter}</span>
    </header>
    <div style={{position: 'absolute', inset: 0, opacity: props.naturalPace ? ramp(beat === 0 && question ? time - question.endFrame / FPS : since, 0, 0.24) : 1}}>
    {natural ? <NaturalFeature id={scene.id} beat={beat} time={since} visualCues={scene.visualCues} duration={scene.duration} />
      : proof ? <T01VisualProof time={time} flowStarts={scene.visualCues[2]} /> : content ? <>
      <div className="frame-title"><h1>{scene.title}</h1><p>{scene.deck}</p></div>
      <div className={`stage feature-stage ${content.layout ?? ''}`}>
        <div className="code-stack">{content.code.map((code) => <Code key={code.id} excerpt={code} elapsed={since} />)}</div>
        {content.diagram}
      </div>
    </> : question ? <div className="feature-question-evidence">
      <Screenshot shot={shots[scene.id]} time={time - question.endFrame / FPS} />
    </div> : <Opening id={scene.id} time={time} />}
    </div>
    <Captions scene={scene} time={seconds} scale={scale} props={props} />
  </AbsoluteFill>;
}
