import type {CSSProperties, ReactNode} from 'react';
import {ramp, easeMove} from '../../components/Motion';
import {FrameMati, FrameUmi} from '../../components/FrameMascot';
import persistence from '../../../public/recordings/chapters/persistence.json';

/* Full-screen, big-type versions of the Error handling, Results and Future chapters (1920x1080). Same visual language as the opening and the
 * REDnote cut: cream ground, saturated colour blocks, one idea per screen, nothing small enough to need squinting. */
const C = {cream: '#FEFDF9', ink: '#26201C', brand: '#D9532B', deep: '#B5441F', yellow: '#FFD25A', green: '#1F5C47', mint: '#BFE8D3', navy: '#1c2230', peach: '#FFC9A8'};
const display = (size: number, color = C.ink): CSSProperties => ({font: `900 ${size}px/1 var(--display)`, letterSpacing: '-0.045em', color});
const body = (size: number, color = C.ink, weight = 700): CSSProperties => ({font: `${weight} ${size}px/1.2 var(--font)`, color});
const mono = (size: number, color = '#F3EFE7'): CSSProperties => ({font: `600 ${size}px/1.35 ui-monospace, Menlo, 'SF Mono', Consolas, monospace`, color, whiteSpace: 'pre-wrap', wordBreak: 'break-word'});
const SOFT = '0 24px 60px rgba(38,32,28,.16), 0 3px 12px rgba(38,32,28,.08)';
const fill: CSSProperties = {position: 'absolute', left: 0, top: 0, width: 1920, height: 1080};
const pop = (t: number, at: number, len = 0.34) => ramp(t, at, at + len, easeMove);

function Title({lines, accent = C.deep}: {lines: [string, string]; accent?: string}) {
  return <div style={{position: 'absolute', left: 90, top: 150}}>
    <span style={display(86)}>{lines[0]} </span><span style={display(86, accent)}>{lines[1]}</span>
  </div>;
}

/* ---------------- Error handling: eleven exceptions on one wall, three deep dives ---------------- */
type Group = 'input' | 'access' | 'system' | 'ai';
const groupStyle: Record<Group, {bg: string; fg: string; label: string}> = {
  input: {bg: C.brand, fg: '#fff', label: 'Bad input'},
  access: {bg: C.navy, fg: '#fff', label: 'Not yours'},
  system: {bg: C.green, fg: '#fff', label: 'System limits'},
  ai: {bg: C.yellow, fg: C.ink, label: 'AI and API'},
};
const wall: [string, number, Group][] = [
  ['InvalidInputException', 400, 'input'], ['AuthenticationException', 401, 'input'], ['DuplicateRecordException', 409, 'input'],
  ['RecordNotFoundException', 404, 'access'], ['ProfileProposalException', 404, 'access'],
  ['RepositoryFullException', 503, 'system'], ['DataPersistenceException', 500, 'system'], ['LifecycleException', 410, 'system'],
  ['AiException', 502, 'ai'], ['RequestBodyException', 413, 'ai'], ['ResponseTooLargeException', 502, 'ai'],
];
const breakName = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1​$2');

function Wall({beat, since}: {beat: number; since: number}) {
  const stamp = beat >= 1 ? pop(since, 0.25, 0.3) : 0;
  return <div style={fill}>
    <div style={{position: 'absolute', left: 90, top: 140, ...display(72)}}>Every failure has <span style={{color: C.deep}}>an answer.</span></div>
    {wall.map(([name, status, group], i) => {
      const col = i % 4, row = Math.floor(i / 4); const g = groupStyle[group];
      const on = beat === 0 ? pop(since, 0.15 + i * 0.22) : 1;
      return <div key={name} style={{position: 'absolute', left: 90 + col * 440, top: 262 + row * 212, width: 410, height: 188, borderRadius: 30, background: g.bg, boxShadow: SOFT,
        padding: '18px 26px', boxSizing: 'border-box', opacity: on, transform: `scale(${0.8 + 0.2 * on}) rotate(${(1 - on) * (i % 2 ? 4 : -4)}deg)`}}>
        <div style={display(88, g.fg)}>{status}</div>
        <div style={{...body(26, g.fg, 750), marginTop: 10}}>{breakName(name)}</div>
        {beat >= 1 && <div style={{position: 'absolute', right: 20, top: 18, width: 52, height: 52, borderRadius: 26, background: '#fff', color: g.bg === C.yellow ? C.green : g.bg,
          ...display(34, g.bg === C.yellow ? C.green : g.bg), display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: pop(since, 0.1 + i * 0.05)}}>✓</div>}
      </div>;
    })}
    <div style={{position: 'absolute', left: 90 + 3 * 440, top: 262 + 2 * 212, width: 410, height: 188, borderRadius: 30, border: `5px dashed ${C.ink}`, boxSizing: 'border-box',
      padding: '22px 28px', opacity: pop(since, 0.05)}}>
      <div style={display(96)}>11</div><div style={{...body(30), marginTop: 8}}>custom exceptions</div>
    </div>
    <div style={{position: 'absolute', left: 900, right: 90, top: 196, justifyContent: 'flex-end', display: 'flex', gap: 26, whiteSpace: 'nowrap', opacity: pop(since, 0.5)}}>
      {(Object.keys(groupStyle) as Group[]).map((k) => <div key={k} style={{display: 'flex', alignItems: 'center', gap: 12, ...body(28, C.ink, 700)}}>
        <span style={{width: 24, height: 24, borderRadius: 12, background: groupStyle[k].bg, display: 'inline-block'}} />{groupStyle[k].label}</div>)}
    </div>
    {beat >= 1 && <div style={{position: 'absolute', left: 340, top: 380, transform: `scale(${Math.max(0.01, stamp)}) rotate(-6deg)`}}>
      <div style={{background: C.ink, border: '8px solid #fff', borderRadius: 40, padding: '18px 60px 30px', boxShadow: '0 30px 70px rgba(0,0,0,.4)', textAlign: 'center'}}>
        <div style={display(150, C.yellow)}>HANDLED.</div><div style={display(110, '#fff')}>NOT CRASHED.</div>
      </div>
    </div>}
  </div>;
}

type Dive = {trigger: string; mock: ReactNode; throwText: string; catchText: string; status: number; message: string; extra?: string; color: string; fg: string};
const field = (label: string, danger = false) => <div style={{marginTop: 14, borderRadius: 14, border: `4px solid ${danger ? C.deep : '#d6d1c8'}`, background: '#fff', padding: '12px 20px', ...body(30, danger ? C.deep : '#8a8478', 650)}}>{label}</div>;
const dives: Dive[] = [
  {trigger: 'A wrong password', mock: <>{field('Matric number')}{field('••••••••', true)}</>, status: 401, message: 'Invalid matric number or password.',
    throwText: 'if (!passwords.verify(password, credential))\n    throw invalidCredentials();', catchText: '} catch (AuthenticationException exception) {\n    response = error(401, exception.getMessage());', color: C.brand, fg: '#fff'},
  {trigger: 'An expired invitation', mock: <>{field('Internship Preparation')}{field('Expired', true)}</>, status: 410, message: 'This invitation has expired.',
    throwText: 'throw new LifecycleException(\n    Kind.EXPIRED, "This invitation has expired.");', catchText: '} catch (LifecycleException exception) {\n    response = error(EXPIRED ? 410 : 409, ...);', color: C.yellow, fg: C.ink},
  {trigger: 'Malformed AI output', mock: <>{field('{ "skills": [ …')}{field('invalid profile', true)}</>, status: 502, message: 'AI returned an invalid profile. Try again or use manual onboarding.',
    extra: 'The confirmed profile stays saved.', throwText: 'throw AiProfileOutput.invalid();', catchText: '} catch (AiException exception) {\n    case INVALID_RESPONSE -> 502;', color: C.green, fg: '#fff'},
];

function Dive({index, since}: {index: number; since: number}) {
  const d = dives[index];
  const a = pop(since, 0), b = pop(since, 0.45), c = pop(since, 1.5, 0.3);
  const slide = (p: number, from: number): CSSProperties => ({opacity: p, transform: `translateX(${(1 - p) * from}px)`});
  return <div style={fill}>
    <div style={{position: 'absolute', left: 90, top: 140, ...display(72)}}>{d.trigger}<span style={{color: C.deep}}> →</span></div>
    <div style={{position: 'absolute', left: 90, top: 270, width: 480, height: 520, borderRadius: 40, background: '#fff', boxShadow: SOFT, padding: 38, boxSizing: 'border-box', ...slide(a, -300)}}>
      <div style={body(30, '#8a8478', 800)}>WHAT THE USER DOES</div>
      <div style={{...display(60), marginTop: 18}}>{d.trigger}</div>
      <div style={{marginTop: 32}}>{d.mock}</div>
    </div>
    <div style={{position: 'absolute', left: 610, top: 270, width: 700, height: 520, borderRadius: 40, background: C.navy, boxShadow: SOFT, padding: '34px 40px', boxSizing: 'border-box', ...slide(b, 120)}}>
      <div style={body(28, C.yellow, 800)}>JAVA THROWS</div>
      <div style={{...mono(32), marginTop: 12}}>{d.throwText}</div>
      <div style={{...body(28, C.mint, 800), marginTop: 44}}>AND CATCHES</div>
      <div style={{...mono(32), marginTop: 12}}>{d.catchText}</div>
    </div>
    <div style={{position: 'absolute', left: 1350, top: 270, width: 480, height: 520, borderRadius: 40, background: d.color, boxShadow: SOFT, padding: 38, boxSizing: 'border-box',
      opacity: c, transform: `scale(${0.85 + 0.15 * c}) rotate(${(1 - c) * 5}deg)`}}>
      <div style={body(30, d.fg, 800)}>WHAT THE USER SEES</div>
      <div style={{...display(150, d.fg), marginTop: 8}}>{d.status}</div>
      <div style={{...body(32, d.fg, 750), marginTop: 14}}>{d.message}</div>
      {d.extra && <div style={{marginTop: 18, borderRadius: 20, background: 'rgba(255,255,255,.92)', padding: '10px 20px', ...body(28, C.green, 800)}}>✓ {d.extra}</div>}
    </div>
  </div>;
}

export function ErrorBoard({beat, since}: {beat: number; since: number}) {
  return beat <= 1 ? <Wall beat={beat} since={since} /> : <Dive key={beat} index={Math.min(2, beat - 2)} since={since} />;
}

/* ---------------- Results: three real actions leave real files ---------------- */
const seeded = persistence.files.seeded['students.txt'], registered = persistence.files.registered['students.txt'];
const created = persistence.files.requestCreated['requests.txt'], resolved = persistence.files.resolved['requests.txt'];
const countUp = (t: number, from: number, to: number) => Math.round(from + (to - from) * ramp(t, 0.35, 1.3));

export function FilesBold({beat, since}: {beat: number; since: number}) {
  const steps = [
    {n: '1', action: 'Register', file: 'students.txt', header: registered.header, bytes: countUp(since, seeded.bytes, registered.bytes), records: countUp(since, seeded.records, registered.records), note: 'a new student record'},
    {n: '2', action: 'Ask', file: 'requests.txt', header: created.header, bytes: countUp(since, 0, created.bytes), records: countUp(since, 0, created.records), note: 'a new request file'},
    {n: '3', action: 'Reply', file: 'requests.txt', header: resolved.header, bytes: countUp(since, created.bytes, resolved.bytes), records: resolved.records, note: 'the original replies, kept'},
  ][Math.min(2, beat)];
  const p = pop(since, 0.05), q = pop(since, 0.3);
  return <div style={fill}>
    <Title lines={['REAL ACTIONS.', 'REAL RECORDS.']} />
    <div style={{position: 'absolute', left: 90, top: 330, opacity: p, transform: `translateX(${(1 - p) * -120}px)`}}>
      <div style={{...display(70), display: 'flex', alignItems: 'center', gap: 24}}>
        <span style={{width: 110, height: 110, borderRadius: 55, background: C.brand, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', ...display(70, '#fff')}}>{steps.n}</span>
        <span>on screen</span></div>
      <div style={{...display(150), marginTop: 30}}>{steps.action}</div>
      <div style={{...display(100, C.deep), marginTop: 6}}>↓</div>
    </div>
    <div style={{position: 'absolute', left: 900, top: 290, width: 930, height: 520, borderRadius: 48, background: C.green, boxShadow: SOFT, padding: '36px 50px', boxSizing: 'border-box',
      opacity: q, transform: `scale(${0.9 + 0.1 * q})`}}>
      <div style={body(34, C.mint, 800)}>SAVED TO A TEXT FILE ON DISK</div>
      <div style={{...mono(78, '#fff'), marginTop: 10}}>{steps.file}</div>
      <div style={{...mono(30, C.mint), marginTop: 4}}>{steps.header}</div>
      <div style={{display: 'flex', gap: 24, marginTop: 26}}>
        <div style={{borderRadius: 26, background: '#fff', padding: '14px 30px 18px'}}><div style={display(84)}>{steps.records}</div><div style={body(30, '#8a8478', 800)}>{steps.records === 1 ? 'record' : 'records'}</div></div>
        <div style={{borderRadius: 26, background: C.yellow, padding: '14px 30px 18px'}}><div style={display(84)}>{steps.bytes.toLocaleString('en-US')}</div><div style={body(30, C.ink, 800)}>bytes</div></div>
      </div>
      <div style={{...body(34, '#fff', 750), marginTop: 20}}>{steps.note}</div>
    </div>
  </div>;
}

/* ---------------- Results: stop Java, start it again, nothing is lost ---------------- */
function RequestCard({tag, tone}: {tag: string; tone: 'before' | 'after'}) {
  return <div style={{width: 760, borderRadius: 44, background: '#fff', boxShadow: SOFT, padding: '34px 44px 40px', boxSizing: 'border-box', position: 'relative'}}>
    <div style={{display: 'inline-block', borderRadius: 999, background: tone === 'before' ? C.peach : C.mint, padding: '8px 26px 12px', ...body(32, tone === 'before' ? C.deep : C.green, 800)}}>{tag}</div>
    <div style={{...display(70), marginTop: 18}}>Internship Preparation</div>
    <div style={{display: 'flex', gap: 18, marginTop: 26, flexWrap: 'wrap'}}>
      {['Resolved', '3 replies', 'AI summary saved'].map((t, i) => <div key={t} style={{borderRadius: 20, background: [C.mint, C.yellow, C.peach][i], padding: '10px 24px 14px', ...body(38, C.ink, 800)}}>{t}</div>)}
    </div>
  </div>;
}

export function RestartBold({beat, since}: {beat: number; since: number}) {
  const p = pop(since, 0.05), q = pop(since, 0.5, 0.4);
  const startup = persistence.restart.startupOutput.replace(/:\d+/, ':8080');
  return <div style={fill}>
    <Title lines={['RESTART.', 'NOT RESET.']} accent={C.green} />
    {beat === 0 && <div style={{position: 'absolute', left: 580, top: 330, opacity: p, transform: `scale(${0.9 + 0.1 * p})`}}><RequestCard tag="BEFORE RESTART" tone="before" /></div>}
    {beat === 1 && <div style={{position: 'absolute', left: 190, top: 300, width: 1540, height: 480, borderRadius: 44, background: C.navy, boxShadow: SOFT, padding: '40px 56px', boxSizing: 'border-box', opacity: p}}>
      <div style={body(30, C.yellow, 800)}>JAVA, STOPPED AND STARTED AGAIN</div>
      <div style={{...mono(44), marginTop: 22, opacity: pop(since, 0.2)}}>$ kill -INT {persistence.restart.stoppedPid}</div>
      <div style={{...mono(44, C.mint), opacity: pop(since, 0.6)}}>JVM exit status: {persistence.restart.exitStatus}</div>
      <div style={{...mono(44), marginTop: 26, opacity: pop(since, 1.3)}}>$ java … Main</div>
      <div style={{...mono(44, C.yellow), opacity: pop(since, 1.8)}}>{startup}</div>
    </div>}
    {beat === 2 && <div style={{position: 'absolute', left: 580, top: 330, width: 760, borderRadius: 44, background: '#fff', boxShadow: SOFT, padding: '40px 50px', boxSizing: 'border-box', opacity: p, transform: `scale(${0.9 + 0.1 * p})`}}>
      <div style={{display: 'inline-block', borderRadius: 999, background: C.brand, padding: '8px 26px 12px', ...body(32, '#fff', 800)}}>The old session is gone</div>
      <div style={{...display(76), marginTop: 20}}>Sign in again</div>
      <div style={{marginTop: 22, borderRadius: 16, border: '4px solid #d6d1c8', padding: '16px 24px', ...body(36, '#8a8478', 650)}}>Matric number</div>
      <div style={{marginTop: 16, borderRadius: 16, border: '4px solid #d6d1c8', padding: '16px 24px', ...body(36, '#8a8478', 650)}}>••••••••</div>
    </div>}
    {beat >= 3 && <>
      <div style={{position: 'absolute', left: 90, top: 250, opacity: p}}><RequestCard tag="BEFORE" tone="before" /></div>
      <div style={{position: 'absolute', left: 870, top: 370, ...display(150, C.deep), opacity: q}}>=</div>
      <div style={{position: 'absolute', left: 1070, top: 250, opacity: q, transform: `scale(${0.9 + 0.1 * q})`}}><RequestCard tag="AFTER" tone="after" /></div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 738, textAlign: 'center', opacity: pop(since, 1.1), ...display(64, C.green)}}>Same request. Same replies. Same summary.</div>
    </>}
  </div>;
}

/* ---------------- Future: one campus, then every faculty ---------------- */
const faculties = ['Engineering', 'Business', 'Arts', 'Science', 'Medicine', 'Law'];

export function FutureMap({time}: {time: number}) {
  const items: [string, string, number][] = [['Knowledge library', 'Every answer becomes reusable', 0.4], ['Smarter matching', 'Better people, found faster', 2.9], ['More faculties', 'Beyond FCSIT', 4.4]];
  const grow = pop(time, 4.3, 0.9);
  return <div style={fill}>
    <div style={{position: 'absolute', left: 90, top: 150, borderRadius: 999, background: C.ink, padding: '8px 30px 14px', ...body(34, C.yellow, 800)}}>WHAT'S NEXT · PROPOSED</div>
    <div style={{position: 'absolute', left: 90, top: 250, ...display(88)}}>One campus.</div>
    <div style={{position: 'absolute', left: 90, top: 350, ...display(88, C.deep)}}>Endless connections.</div>
    {items.map(([label, sub, at], i) => {
      const p = pop(time, at, 0.4);
      return <div key={label} style={{position: 'absolute', left: 90, top: 524 + i * 96, width: 830, height: 84, borderRadius: 28, background: [C.green, C.navy, C.brand][i], boxShadow: SOFT,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 36px', opacity: p, transform: `translateX(${(1 - p) * -260}px)`}}>
        <span style={{...display(40, '#fff'), whiteSpace: 'nowrap'}}>{label}</span><span style={{...body(25, 'rgba(255,255,255,.88)', 650), whiteSpace: 'nowrap'}}>{sub}</span>
      </div>;
    })}
    <div style={{position: 'absolute', left: 1040, top: 240, ...body(34, '#8a8478', 800), opacity: pop(time, 0.1, 0.4)}}>Live in this prototype</div>
    <div style={{position: 'absolute', left: 1040, top: 290, width: 790, height: 120, borderRadius: 32, background: C.yellow, boxShadow: SOFT, display: 'flex', alignItems: 'center', padding: '0 44px', boxSizing: 'border-box',
      transform: `scale(${pop(time, 0.1, 0.45)})`, transformOrigin: 'left center', ...display(76)}}>FCSIT</div>
    <div style={{position: 'absolute', left: 1040, top: 440, ...body(34, C.deep, 800), opacity: grow}}>Next: more faculties</div>
    {faculties.map((name, i) => {
      const p = pop(time, 4.45 + i * 0.15, 0.3); const col = i % 2, row = Math.floor(i / 2);
      return <div key={name} style={{position: 'absolute', left: 1040 + col * 420, top: 490 + row * 92, width: 390, height: 84, boxSizing: 'border-box', border: `5px dashed ${C.deep}`, borderRadius: 26, background: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: p, transform: `scale(${0.7 + 0.3 * p})`, ...body(40, C.ink, 850)}}>{name}</div>;
    })}
  </div>;
}

export function EndTagline({visible}: {visible: number}) {
  return <div style={{...body(42, 'rgba(38,32,28,.78)', 700), marginTop: 34, opacity: visible}}>AI knows answers. UMate finds who lived it.</div>;
}

export const _mascots = {FrameUmi, FrameMati};
