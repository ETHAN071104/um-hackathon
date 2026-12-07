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
  const { description, setDescription, maxDescription, analyzing, busy, aiReady, analyze, manual, matching } = model;
  const [focused, setFocused] = useState(false);
  const typing = focused && description.length > 0;
  const sending = analyzing || !!matching;

  function openManual() {
    const category: RequestCategory = selected === 'team' ? 'COMPANION'
      : selected === 'academic' || selected === 'career' ? 'ACADEMIC' : 'TECHNICAL';
    manual(category, {
      essentialSkills: selected === 'tech' ? skill : '',
      academicTopic: selected === 'academic' ? topic : selected === 'career' ? career : '',
      companionType: selected === 'team' ? companion : '',
      eventName: selected === 'team' && companion === 'HACKATHON_TEAM' ? eventName : '',
      role: selected === 'team' && companion === 'HACKATHON_TEAM' ? role : '',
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
      {selected === 'academic' && <input className="field" aria-label="Course or topic" placeholder="Course, exam, or FYP topic"
        value={topic} onChange={(event) => setTopic(event.target.value)} disabled={busy} />}
      {selected === 'career' && <select className="field" aria-label="Type of question" value={career}
        onChange={(event) => setCareer(event.target.value)} disabled={busy}>
        {['Internship preparation', 'Interview preparation', 'Resume or portfolio'].map((type) => <option key={type}>{type}</option>)}
      </select>}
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
