import type {ReactNode} from 'react';
import {AbsoluteFill, Freeze, Img, OffthreadVideo, staticFile, useCurrentFrame} from 'remotion';
import {Captions} from '../../components/Captions';
import {Code} from '../../components/Code';
import {ramp, useReducedMotion} from '../../components/Motion';
import {FPS, type TimedScene, type VideoProps} from '../../timeline/timing';
import testEvidence from '../../../public/recordings/chapters/exceptions.json';
import persistence from '../../../public/recordings/chapters/persistence.json';
import chapterClips from '../../timeline/chapter-clips.json';
import {cases, storyCases} from './exceptions';
import {FullscreenQuestionTransition} from '../../components/FullscreenQuestionTransition';
import {QuestionExtras} from '../features/QuestionExtras';
import {FrameMati, FrameUmi, armPose, armRest, mixArm} from '../../components/FrameMascot';
import {EndTagline, ErrorBoard, FilesBold, FutureMap, RestartBold} from './ChapterBold';

const base = 'recordings/chapters/';
const durations: Record<string, number> = chapterClips;
const chapterNames: Record<string, string> = {'07': 'Error handling', '08': 'Results & persistence', '09': 'Future development'};
const tests: Record<string, (typeof testEvidence.cases)[keyof typeof testEvidence.cases]> = testEvidence.cases;
const files = persistence.files;

function Clip({name, time, speed = 1, inset}: {name: string; time: number; speed?: number; inset?: string}) {
  const last = Math.floor((durations[name] - 2) / speed);
  return <div className={`ed-footage ${inset ?? ''}`}>
    <Freeze frame={Math.min(last, Math.max(0, Math.floor(time * FPS)))}>
      <OffthreadVideo src={staticFile(`${base}${name}.mp4`)} playbackRate={speed} muted />
    </Freeze>
  </div>;
}

function PosterTitle({lines, time, accent = 'rust'}: {lines: string[]; time: number; accent?: 'rust' | 'mint'}) {
  const reduced = useReducedMotion();
  return <h1 className="ed-poster-title">
    {lines.map((line, index) => {
      const visible = ramp(time, index * 0.08, index * 0.08 + 0.29);
      const highlighted = index === lines.length - 1;
      return <span key={line} className={highlighted ? `ed-highlight ed-${accent}` : ''} style={{
        opacity: visible,
        transform: `translateX(${reduced ? 0 : (1 - visible) * -46}px) rotate(${highlighted ? -1.35 : 0}deg)`,
      }}>{line}</span>;
    })}
  </h1>;
}

function Block({labels, time, green = false, numbered = true}: {labels: string[]; time: number; green?: boolean; numbered?: boolean}) {
  const reduced = useReducedMotion();
  return <div className={`ed-block-list ${green ? 'ed-block-green' : ''}`}>{labels.map((label, index) => {
    const enter = ramp(time, 0.26 + index * 0.18, 0.63 + index * 0.18);
    const settle = ramp(time, 0.63 + index * 0.18, 0.84 + index * 0.18);
    const offset = reduced ? 0 : (1 - enter) * 180 - (enter - settle) * 8;
    return <div className="ed-strip" key={label} style={{transform: `translateX(${offset}px) rotate(${[1.2, -1.1, 0.8][index]}deg)`, opacity: enter}}>
      {numbered && <small>{String(index + 1).padStart(2, '0')}</small>}{label}
    </div>;
  })}</div>;
}

function ErrorIntro({time}: {time: number}) {
  return <>
    <div className="ed-back ed-back-rust" style={{transform: `translateX(${(1 - ramp(time, 0, 0.55)) * 340}px)`}} />
    <div className="ed-number">07</div>
    <PosterTitle time={time} lines={['WRONG', 'INPUT.', 'RIGHT', 'RESPONSE.']} />
    <Block time={time} labels={['INVALID INPUT', 'THROW EXCEPTION', 'CATCH & HANDLE']} />
  </>;
}

function ExceptionDemo({index, time, story}: {index: number; time: number; story: boolean}) {
  const grouped = story ? storyCases[index] : undefined;
  const item = grouped ?? cases[index];
  const observed = persistence.exceptions[item.name as keyof typeof persistence.exceptions];
  const run = tests[item.name];
  const reduced = useReducedMotion();
  const inView = ramp(time, 0, 0.22);
  const out = story ? 0 : ramp(time, 2.92, 3.1);
  const authority = item.name === 'ResponseTooLargeException'
    ? story ? 'ExecutionException → AiException' : 'Async conversion'
    : story ? 'ApiController catch' : 'Java catch';
  const site = item.name === 'AiException'
    ? run.observedSites.find((location) => location.startsWith('service.ai.AiProfileOutput.invalid'))
    : run.observedSites.at(-1);
  const status = observed?.status ?? run.assertedStatus;
  const name = item.name.replace(/([a-z])([A-Z])/g, '$1\u200b$2');
  return <>
    <div className="ed-back ed-back-rust ed-case-back" />
    <div className={`ed-case-top${story ? ' ed-case-group' : ''}`}><b>{grouped?.group ?? 'ERRORS IN ACTION'}</b><span>11 CUSTOM EXCEPTIONS</span></div>
    <div className="ed-case-layout" style={{transform: reduced ? undefined : `translateX(${(1 - inView) * 68 - out * 24}px)`, opacity: 1 - out * 0.12}}>
      <section className="ed-evidence">
        <div className="ed-evidence-head"><span>{item.clip ? 'RECORDED UMATE GUI' : 'CONTROLLED JAVA TEST'}</span><b>{status ? `HTTP ${status}` : 'ASYNC CAUSE'}</b></div>
        {item.clip ? <Clip name={item.clip} time={time} speed={item.clip === 'login-error' ? 1.55 : 1} inset={item.clip === 'missing' ? undefined : 'ed-form-crop'} />
          : <div className="ed-log">
            <div className="ed-eyebrow">Fixture input</div><h2>{item.trigger}</h2>
            <div className="ed-eyebrow ed-trace-label">{story ? 'JVM trace' : `JVM trace · ${run.testClass.split('.').at(-1)}`}</div>
            <code>{site}</code>
            <pre>{run.output}</pre>
          </div>}
        <div className="ed-evidence-foot"><span>{item.clip ? 'INPUT' : 'RESULT'}</span><strong>{item.clip ? item.trigger : item.result}</strong></div>
      </section>
      <aside className="ed-code-side">
        <div className="ed-case-index"><span>{String(index + 1).padStart(2, '0')}</span><small>/ 11</small></div>
        <h1>{grouped?.owner && <small className="ed-nested-owner">{grouped.owner}.</small>}{name}</h1>
        <div className="ed-eyebrow">{item.name === 'ResponseTooLargeException' ? 'Complete exceptionally'
          : story && item.name === 'AiException' ? 'Convert invalid provider output' : 'Throw'}</div>
        <Code excerpt={{id: item.source, compact: true}} elapsed={time} />
        <div className="ed-eyebrow">{authority}</div>
        <Code excerpt={{id: item.caught, compact: true}} elapsed={time} />
        <div className="ed-safe"><span>HANDLED</span><strong>{observed ? `HTTP ${observed.status} · ${observed.message}` : item.result}</strong></div>
      </aside>
    </div>
  </>;
}

function ErrorClose({time, story}: {time: number; story: boolean}) {
  return <>
    <div className="ed-back ed-back-mint" />
    <div className="ed-close-copy"><span className="ed-eyebrow">Custom Java exceptions</span>
      <PosterTitle time={time} lines={story ? ['FAILURE', 'HANDLED.'] : ['HANDLED.', 'NOT CRASHED.']} accent="mint" />
    </div>
    <div className="ed-close-picture ed-comparison">
      <b>RECORDED SUCCESS STATE</b><Img src={staticFile(`${base}after.png`)} />
    </div>
  </>;
}

function PersistenceFiles({beat, since}: {beat: number; since: number}) {
  const snapshots = [files.registered, files.requestCreated, files.resolved][beat];
  const stage = ['Registration saved', 'Request confirmed', 'Helper reply submitted'][beat];
  const names = ['register', 'request', 'respond'];
  return <>
    <div className="ed-back ed-back-mint ed-file-back" />
    <h1 className="ed-scene-title">REAL ACTIONS. <span>REAL RECORDS.</span></h1>
    <div className="ed-file-grid">
      <section className="ed-evidence ed-file-gui">
        <div className="ed-evidence-head"><span>RECORDED UMATE GUI</span><b>{stage}</b></div>
        <Clip name={names[beat]} time={since} speed={beat === 0 ? 1.65 : 1} inset={beat === 0 ? 'ed-form-crop' : undefined} />
      </section>
      <div className="ed-file-stack">
        <div className="ed-eyebrow">Observed files · Fresh synthetic directory</div>
        <div className="ed-file-start"><span>BEFORE SEED</span><code>0 TXT files</code><span>→</span><code>{Object.keys(snapshots).length} TXT</code></div>
        {Object.entries(snapshots).filter(([name]) => beat !== 2 || name === 'requests.txt').map(([name, row]) => <div key={name} className={`ed-file-record ${(beat === 0) === (name === 'students.txt') ? 'ed-active-file' : ''}`}>
          <strong>{name}</strong><code>{row.header}</code><small>{row.bytes.toLocaleString('en-US')} bytes · {row.records} {row.records === 1 ? 'record' : 'records'}</small>
        </div>)}
        {beat === 0 && <div className="ed-file-record"><strong>requests.txt</strong><small>Created on first request confirmation</small></div>}
        {beat === 2 ? <div className="ed-file-terminal"><Clip name="terminal-files" time={since} /></div>
          : <div className="ed-eyebrow">Safe capture · Version header and file metadata</div>}
      </div>
    </div>
  </>;
}

function Comparison({side, children}: {side: 'before' | 'after'; children: ReactNode}) {
  return <div className={`ed-comparison ed-${side}`}><b>{side.toUpperCase()} RESTART</b>{children}</div>;
}

function Restart({beat, since, story}: {beat: number; since: number; story: boolean}) {
  const reduced = useReducedMotion();
  return <>
    <div className="ed-back ed-back-mint ed-restore-back" />
    <h1 className="ed-scene-title">{story ? <>PERSISTENCE <span>IN PRACTICE.</span></> : <>RESTART. <span>NOT RESET.</span></>}</h1>
    <div className="ed-restart-panels">
      {beat === 0 && <Comparison side="before"><Clip name="before" time={since} /></Comparison>}
      {beat === 1 && <div className="ed-restart-middle">
        <Comparison side="before"><Img src={staticFile(`${base}before.png`)} /></Comparison>
        <div className="ed-restart-log" style={{transform: reduced ? undefined : `translateX(${(1 - ramp(since, 0, 0.4)) * 65}px)`}}>
          <div className="ed-eyebrow">Recorded terminal · JVM stop and restart</div>
          <Clip name="terminal-restart" time={since} speed={0.83} />
        </div>
      </div>}
      {beat === 2 && <Comparison side="after"><Clip name="after" time={since} speed={1.05} /></Comparison>}
      {beat === 3 && <div className="ed-pair">
        <Comparison side="before"><Img src={staticFile(`${base}before.png`)} /></Comparison>
        <div className="ed-arrow" aria-hidden>→</div>
        <Comparison side="after"><Img src={staticFile(`${base}after.png`)} /></Comparison>
      </div>}
    </div>
    <div className="ed-restart-note">
      <strong>{['RESOLVED REQUEST', 'SAME DATASET', 'SIGN IN AGAIN', 'DATA RESTORED.'][beat]}</strong>
      <span>{['3 original responses · Saved summary', 'Private recording instance', 'The new JVM requires a fresh session', 'Same request · Same replies · Same summary'][beat]}</span>
      <small>SUMMARY SOURCE · {persistence.provider.toUpperCase()}</small>
    </div>
  </>;
}

function Results({time, story}: {time: number; story: boolean}) {
  return <>
    <div className="ed-back ed-back-mint" />
    <PosterTitle time={time} lines={['BUILT.', 'TESTED.', 'VERIFIED.']} accent="mint" />
    <div className="ed-metrics">
      {!story && <div className="ed-eyebrow">Verified in testing</div>}
      {[['53/53', 'JAVA TEST GROUPS'], ['4/4', 'HTTP TEST SUITES'], ['3/3', 'LIVE AI OPERATIONS']].map(([value, label], index) =>
        <div className="ed-metric" key={label} style={{opacity: ramp(time, 0.2 + 0.23 * index, 0.6 + 0.23 * index)}}>
          <strong>{value}</strong><span>{label}</span>
        </div>)}
    </div>
  </>;
}

function Roadmap({time, story, proposalsAt}: {time: number; story: boolean; proposalsAt: number}) {
  return <>
    <div className="ed-back ed-back-mint" /><div className="ed-number">09</div>
    {(!story || time >= proposalsAt) && <span className="ed-roadmap-label">WHAT’S NEXT · PROPOSED</span>}
    <PosterTitle time={time} lines={story ? ['ONE ANSWER.', 'MORE', 'POSSIBILITIES.'] : ['ONE', 'CAMPUS.', 'ENDLESS', 'CONNECTIONS.']} />
    {(!story || time >= proposalsAt) && <Block time={story ? time - proposalsAt + 0.22 : time} green numbered={!story}
      labels={['KNOWLEDGE LIBRARY', 'SMARTER MATCHING', story ? 'CROSS-FACULTY EXPANSION' : 'MORE FACULTIES']} />}
    {!story && <svg className="ed-roadmap-network" viewBox="0 0 440 88" aria-hidden="true" style={{opacity: ramp(time, 1.25, 2.15)}}>
      <path d="M16 45 H175 C220 45 220 16 255 16 H418 M175 45 C220 45 220 72 255 72 H418" fill="none" stroke="currentColor" strokeWidth="5" />
      <circle cx="16" cy="45" r="12" fill="currentColor" />
      <circle cx="418" cy="16" r="12" fill="currentColor" />
      <circle cx="418" cy="72" r="12" fill="currentColor" />
    </svg>}
  </>;
}

function EndMark({time}: {time: number}) {
  const visible = ramp(time, 0.05, 0.53);
  const reduced = useReducedMotion();
  return <>
    <div className="ed-back ed-back-rust ed-end-back" />
    <div className="ed-end-text" style={{opacity: visible, transform: reduced ? undefined : `translateX(${(1 - visible) * -50}px)`}}>
      <div className="ed-end-brand">UMate</div>
      <h1>FIND THE<br /><span>RIGHT PEOPLE.</span></h1>
      <EndTagline visible={ramp(time, 0.4, 0.9)} />
    </div>
    <div style={{position: 'absolute', left: 1250, top: 250 + (reduced ? 0 : Math.sin(time * 3) * 10), width: 340, opacity: visible}}>
      <FrameUmi width={340} pose={{joy: 0.9, armR: mixArm(armRest, armPose.raiseUmiR, reduced ? 0.2 : 0.5 + 0.5 * Math.sin(time * 6)), sprout: reduced ? 0 : Math.sin(time * 4) * 5}} />
    </div>
    <div style={{position: 'absolute', left: 1580, top: 300 - (reduced ? 0 : Math.sin(time * 3) * 10), width: 310, opacity: visible}}>
      <FrameMati width={310} pose={{armL: mixArm(armRest, armPose.raiseMatiL, reduced ? 0.2 : 0.5 + 0.5 * Math.sin(time * 6 + 1.5))}} />
    </div>
  </>;
}

const chapterQuestions = {
  E01: {question: 'But what if something goes wrong?', background: 'brand-dark', foreground: 'bg', lines: [
    {text: 'BUT WHAT IF', x: 124, y: 154, size: 158, weight: 770, enter: 'up'},
    {text: 'SOMETHING', x: 124, y: 323, size: 158, weight: 770, enter: 'up'},
    {text: 'GOES WRONG?', x: 124, y: 503, size: 206, weight: 805, enter: 'up'},
  ]},
  R00: {question: 'Restart. Not reset.', background: 'mint', foreground: 'mint-deep', lines: [
    {text: 'RESTART.', x: 124, y: 164, size: 274, weight: 805, enter: 'up'},
    {text: 'NOT RESET.', x: 124, y: 476, size: 237, weight: 805, enter: 'up'},
  ]},
};

export function ChapterFrame({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const {scene, scale} = entry;
  const seconds = useCurrentFrame() / FPS;
  const time = seconds / scale;
  const beat = scene.visualCues.findLastIndex((mark) => time >= mark);
  const since = time - scene.visualCues[beat];
  const story = Boolean(props.chapterStory);
  if (story && scene.question) {
    const questionFrame = Math.round(time * FPS);
    return <><FullscreenQuestionTransition design={chapterQuestions[scene.id as keyof typeof chapterQuestions]}
      timing={scene.question} frame={questionFrame} />
      <QuestionExtras id={scene.id} frame={questionFrame} compact badge={scene.id === 'E01' ? 'Error handling' : 'Results'} /></>;
  }
  const contents: Record<string, ReactNode> = {
    E01: <ErrorIntro time={time} />, E02: story ? <ExceptionDemo key={beat} index={beat} time={since} story={story} /> : <ErrorBoard beat={beat} since={since} />,
    E03: <ErrorClose time={time} story={story} />, R01: story ? <PersistenceFiles beat={beat} since={since} /> : <FilesBold beat={beat} since={since} />,
    R02: story ? <Restart beat={beat} since={since} story={story} /> : <RestartBold beat={beat} since={since} />, R03: <Results time={time} story={story} />,
    F01: story ? <Roadmap time={time} story={story} proposalsAt={scene.visualCues[1] ?? 0} /> : <FutureMap time={time} />, F02: <EndMark time={time} />,
  };
  return <AbsoluteFill className={`frame lively ed-frame ed-scene-${scene.id}${story ? ' ed-story' : ''}`}>
    <div className="ed-art">{contents[scene.id]}</div>
    <header className="brand-row">
      <div className="wordmark"><Img src={staticFile('assets/mascot.jpg')} alt="" />UMate</div>
      <span className="chapter">{scene.chapter} / {chapterNames[scene.chapter]}</span>
    </header>
    <Captions scene={scene} time={seconds} scale={scale} props={props}  />
  </AbsoluteFill>;
}
