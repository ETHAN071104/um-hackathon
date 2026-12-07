import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Envelope, Umi } from './mascot/Mascot';
import { FindHelpPage, type RequestComposer } from '../pages/FindHelpPage';
import { invitationStatus } from '../pages/InvitationsPage';
import { categoryLabel } from '../pages/SavedRequestsPage';
import { errorMessage, type Account } from '../services/api';
import { useAuth } from '../services/auth';
import { requestStatusLabels, type Inbox } from '../services/lifecycle';
import { matchingApi, type CompanionType, type RequestBrief, type RequestCategory } from '../services/matching';
import { go } from './ui';

type CategoryChoice = 'tech' | 'academic' | 'career' | 'team';
const categories: [CategoryChoice, string][] = [['tech', 'Tech'], ['academic', 'Academic'], ['career', 'Career'], ['team', 'Team']];
const placeholders: Record<CategoryChoice, string> = {
  tech: 'My nested loop prints one row short. Why?',
  academic: 'Which WIX1002 topics should I revise?',
  career: 'How should I prepare for a software engineering interview?',
  team: 'Describe the teammates or ride you need.',
};

export function Home({ account, inbox, inboxError }: { account: Account; inbox: Inbox | null; inboxError: string }) {
  return <div className="home-grid">
    <div className="stack">
      <FindHelpPage onSaved={(id, type) => {
        // Real, saved request: ask the request page to play the delivery moment once.
        try { sessionStorage.setItem(`umate.delivery.${id}`, '1'); } catch { /* private mode: skip the moment */ }
        go(`${type === 'HACKATHON_TEAM' ? 'team' : 'request'}/${id}`);
      }} composer={(model) =>
        <Composer model={model} firstName={account.fullName.trim().split(/\s+/u)[0]} />} />
      <YourRequests />
    </div>
    <aside className="home-aside">
      <a href="#/foryou" className="helpstrip">
        <span className="grow">
          <strong>Can you help?</strong>
          <span className="small">{inboxError ? 'Invitations could not refresh' : inbox ? `${inbox.unreadCount} unread invitations` : 'Loading invitations…'}</span>
        </span>
        <span aria-hidden="true">›</span>
      </a>
      <div className="list">
        {inbox?.invitations.filter((item) => item.status === 'PENDING' || item.status === 'ACCEPTED').slice(0, 3).map((item) =>
          <a key={item.id} href={`#/foryou/${item.id}`} className="help-item">
            <span className="xs muted">{categoryLabel(item)}</span>
            <strong>{item.title}</strong>
            <span className="small">{invitationStatus(item)}</span>
          </a>)}
      </div>
    </aside>
  </div>;
}

function Composer({ model, firstName }: { model: RequestComposer; firstName: string }) {
  const [selected, setSelected] = useState<CategoryChoice | null>(null);
  const [skill, setSkill] = useState('');
  const [topic, setTopic] = useState('');
  const [career, setCareer] = useState('Internship preparation');
  const [companion, setCompanion] = useState<CompanionType>('HACKATHON_TEAM');
  const [eventName, setEventName] = useState('');
  const [role, setRole] = useState('');
  const [help, setHelp] = useState('Debug');
  const [acadKind, setAcadKind] = useState<'course' | 'fyp'>('course');
  const [company, setCompany] = useState('');
  const [careerRole, setCareerRole] = useState('');
  const [teamSize, setTeamSize] = useState('4');
  const [members, setMembers] = useState('2');
  const [roles, setRoles] = useState<string[]>([]);
  const { description, setDescription, maxDescription, analyzing, busy, aiReady, analyze, manual, matching } = model;
  const [focused, setFocused] = useState(false);
  const typing = focused && description.length > 0;
  const sending = analyzing || !!matching;

  function openManual() {
    const category: RequestCategory = selected === 'team' ? 'COMPANION'
      : selected === 'academic' || selected === 'career' ? 'ACADEMIC' : 'TECHNICAL';
    // The backend has no fields for these extras, so they travel as plain text the student can edit in review.
    const extra: string[] = [];
    if (selected === 'tech' && help) extra.push(`Type of help: ${help}.`);
    if (selected === 'career' && careerRole.trim()) extra.push(`Role: ${careerRole.trim()}.`);
    if (selected === 'team' && companion === 'HACKATHON_TEAM') {
      extra.push(`Team: ${members} of ${teamSize} so far.`);
      if (roles.length) extra.push(`Roles needed: ${roles.join(', ')}.`);
    }
    const base = description.trim();
    manual(category, {
      description: extra.length ? `${base}${base ? '\n\n' : ''}${extra.join(' ')}` : base,
      essentialSkills: selected === 'tech' ? skill : '',
      preferredSkills: selected === 'career' ? company.trim() : '',
      academicTopic: selected === 'academic' ? (acadKind === 'fyp' && !topic ? 'FYP' : topic) : selected === 'career' ? career : '',
      companionType: selected === 'team' ? companion : '',
      eventName: selected === 'team' && companion === 'HACKATHON_TEAM' ? eventName : '',
      role: selected === 'team' && companion === 'HACKATHON_TEAM' ? (roles[0] ?? role) : '',
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (!selected && aiReady) {
      void analyze(event);
      return;
    }
    event.preventDefault();
    openManual();
  }

  return <section className="hero">
    <div className="hero-head"><p className="greeting">Hi {firstName}</p><h1>Find someone who's been there.</h1></div>
    <div className="composer-wrap">
      <div className="peek" aria-hidden="true">
        <Umi width="100%" part="back" gaze={sending ? 'down' : 'pointer'} expression={typing ? 'attentive' : 'idle'} />
      </div>
      <form className="composer" onSubmit={submit} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      <div className="seg" role="group" aria-label="Category">
        {categories.map(([choice, label]) => <button key={choice} type="button" className={selected === choice ? 'on' : undefined}
          aria-pressed={selected === choice} disabled={busy}
          onClick={() => setSelected(selected === choice ? null : choice)}>{label}</button>)}
      </div>
      <label><span className="sr">Your question</span>
        <textarea rows={3} required maxLength={maxDescription} disabled={busy} value={description}
          placeholder={selected ? placeholders[selected] : 'Ask anything. We find the right students.'}
          onChange={(event) => setDescription(event.target.value)} />
      </label>
      {selected === 'tech' && <select className="field" aria-label="Technology" value={skill}
        onChange={(event) => setSkill(event.target.value)} disabled={busy}>
        <option value="">Any technology</option>
        {['Java', 'Python', 'Git', 'React'].map((name) => <option key={name}>{name}</option>)}
      </select>}
      {selected === 'tech' && <select className="field" aria-label="Type of help" value={help}
        onChange={(event) => setHelp(event.target.value)} disabled={busy}>
        {['Debug', 'Concept', 'Setup', 'Code review'].map((name) => <option key={name}>{name}</option>)}
      </select>}
      {selected === 'academic' && <div className="field-stack">
        <div className="seg" role="group" aria-label="Academic type">
          <button type="button" className={acadKind === 'course' ? 'on' : undefined} aria-pressed={acadKind === 'course'}
            onClick={() => setAcadKind('course')}>Course or exam</button>
          <button type="button" className={acadKind === 'fyp' ? 'on' : undefined} aria-pressed={acadKind === 'fyp'}
            onClick={() => setAcadKind('fyp')}>FYP</button>
        </div>
        {acadKind === 'course' && <select className="field" aria-label="Common courses" value=""
          onChange={(event) => { if (event.target.value) setTopic(event.target.value); }} disabled={busy}>
          <option value="">Pick a course, or type below</option>
          {['WIX1002 Fundamentals of Programming', 'WIA1002 Data Structure'].map((name) => <option key={name}>{name}</option>)}
        </select>}
        <input className="field" aria-label="Course or topic" placeholder={acadKind === 'fyp' ? 'FYP topic' : 'Course, exam, or FYP topic'}
          value={topic} onChange={(event) => setTopic(event.target.value)} disabled={busy} />
      </div>}
      {selected === 'career' && <select className="field" aria-label="Type of question" value={career}
        onChange={(event) => setCareer(event.target.value)} disabled={busy}>
        {['Internship preparation', 'Interview preparation', 'Interview experience', 'Company experience', 'Resume or portfolio']
          .map((type) => <option key={type}>{type}</option>)}
      </select>}
      {selected === 'career' && <div className="grid2">
        <input className="field" aria-label="Company (optional)" placeholder="Company (optional)" value={company}
          onChange={(event) => setCompany(event.target.value)} disabled={busy} />
        <input className="field" aria-label="Role" placeholder="Role" value={careerRole}
          onChange={(event) => setCareerRole(event.target.value)} disabled={busy} />
      </div>}
      {selected === 'team' && <>
        <div className="seg" role="group" aria-label="Campus Companion type">
          <button type="button" className={companion === 'HACKATHON_TEAM' ? 'on' : undefined}
            aria-pressed={companion === 'HACKATHON_TEAM'} onClick={() => setCompanion('HACKATHON_TEAM')}>Hackathon Team</button>
          <button type="button" className={companion === 'RIDE_SHARING' ? 'on' : undefined}
            aria-pressed={companion === 'RIDE_SHARING'} onClick={() => setCompanion('RIDE_SHARING')}>Ride Sharing</button>
        </div>
        {companion === 'HACKATHON_TEAM' && <div className="grid2">
          <input className="field" aria-label="Hackathon name" placeholder="Hackathon name" value={eventName}
            onChange={(event) => setEventName(event.target.value)} />
          <input className="field" aria-label="Role needed" placeholder="Role needed" value={role}
            onChange={(event) => setRole(event.target.value)} />
        </div>}
        {companion === 'HACKATHON_TEAM' && <>
          <div className="grid2">
            <label className="lbl">Team size required
              <select className="field" value={teamSize} onChange={(event) => setTeamSize(event.target.value)}>
                {['2', '3', '4', '5'].map((n) => <option key={n}>{n}</option>)}</select></label>
            <label className="lbl">Current members
              <select className="field" value={members} onChange={(event) => setMembers(event.target.value)}>
                {['1', '2', '3'].map((n) => <option key={n}>{n}</option>)}</select></label>
          </div>
          <div className="field-stack"><span className="small muted">Roles needed</span>
            <div className="tags" role="group" aria-label="Roles needed">
              {['Developer', 'Designer', 'Pitcher', 'Researcher', 'PM', 'Others'].map((name) =>
                <button key={name} type="button" className={`tag${roles.includes(name) ? ' on' : ''}`} aria-pressed={roles.includes(name)}
                  onClick={() => setRoles((current) => current.includes(name) ? current.filter((x) => x !== name) : [...current, name])}>{name}</button>)}
            </div>
            <span className="xs muted">Matching uses the first role you pick. All roles and team size are added to your request text.</span>
          </div>
        </>}
      </>}
      <label className="composer-privacy small muted"><input type="checkbox" checked disabled /> Ask anonymously</label>
      <button className="btn block" type="submit" disabled={busy}>
        {analyzing ? 'Interpreting your request…' : selected === 'team' && companion === 'HACKATHON_TEAM' ? 'Find teammates' : 'Find people'}
      </button>
      {!selected && aiReady === true && <div className="composer-fallback">
        <span className="xs muted">AI interprets your text. Leave out private details.</span>
        <button type="button" className="btn-txt" disabled={busy} onClick={openManual}>Enter manually</button>
      </div>}
      {!selected && aiReady === false && <p className="xs muted">AI is unavailable. Review your request manually.</p>}
      </form>
      <div className="peek peek-front" aria-hidden="true">
        <Umi width="100%" part="front" arms={sending ? 'hold' : focused ? 'edge' : 'rest'}>
          {sending && <Envelope style={{ left: '38%', top: '34%' }} />}
        </Umi>
      </div>
    </div>
  </section>;
}

function YourRequests() {
  const { authorized } = useAuth();
  const [items, setItems] = useState<RequestBrief[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      setItems(await authorized(matchingApi.list));
      setError('');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [authorized]);
  useEffect(() => { void load(); }, [load]);

  return <section aria-labelledby="history-heading">
    <div className="section-line">
      <h2 id="history-heading" className="section-title">Your requests</h2>
      {items && <span className="small muted">{items.length}</span>}
    </div>
    {error && <><p className="err" role="alert">{error}</p><button className="btn-sec" onClick={() => void load()}>Retry requests</button></>}
    {!items && !error && <p className="small muted" role="status">Loading your requests…</p>}
    {items?.length === 0 && <p className="small muted">Your saved requests will appear here.</p>}
    {items?.map((item) => <a key={item.id} className="row" href={`#/${item.companionType === 'HACKATHON_TEAM' ? 'team' : 'request'}/${item.id}`}>
      <span className={`dot state-${item.status.toLowerCase()}`} />
      <span className="grow request-row"><strong>{item.title}</strong>
        <span className="small muted">{categoryLabel(item)} · {requestStatusLabels[item.status]}</span></span>
      <span className="muted" aria-hidden="true">›</span>
    </a>)}
  </section>;
}
