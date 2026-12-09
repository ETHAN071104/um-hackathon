import { useEffect, useRef, useState } from 'react';
import { Umi } from './mascot/Mascot';
import { ChatPanel } from './Chat';
import { DeliveryStage, HighFive, JourneyStrip, MatiArrival, useNewResponses } from './RequestMoments';
import { SummaryView, useRequestLifecycle } from '../pages/RequestLifecyclePanel';
import { categoryLabel, outcomeLabels, useSavedRequest } from '../pages/SavedRequestsPage';
import { errorMessage } from '../services/api';
import { useAuth } from '../services/auth';
import { closed, lifecycleApi, requestStatusLabels, type Connection, type RequestLifecycle } from '../services/lifecycle';
import type { SavedRequest } from '../services/matching';
import { Back, initials } from './ui';

type Activity = ReturnType<typeof useRequestLifecycle>;

export function RequestView({ id }: { id: string }) {
  const { item, error, areaNames, load, onStatus } = useSavedRequest(id);
  return <>
    <Back />
    {error && <div className="actions"><p className="err" role="alert">{error}</p>
      <button className="btn-sec" onClick={() => void load()}>Retry request</button></div>}
    {!error && (item ? <OwnedRequest item={item} areas={areaNames} onStatus={onStatus} />
      : <p role="status">Loading your request…</p>)}
  </>;
}

function OwnedRequest({ item, areas, onStatus }: {
  item: SavedRequest; areas: Record<string, string>; onStatus: (status: SavedRequest['status']) => void;
}) {
  const activity = useRequestLifecycle(item.id, onStatus);
  const { state, busy, act } = activity;
  const { details } = item;
  const companion = item.category === 'COMPANION';
  const team = item.companionType === 'HACKATHON_TEAM';
  const status = state?.status ?? item.status;
  const resolved = status === 'RESOLVED';
  const open = !closed(status);
  const [delivering, setDelivering] = useState(() => {
    try { return sessionStorage.getItem(`umate.delivery.${item.id}`) === '1'; } catch { return false; }
  });
  const { fresh, clear } = useNewResponses(item.id, delivering ? undefined : state?.responseCount);
  const wasOpen = useRef<boolean | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!state) return;
    if (wasOpen.current === true && resolved) setCelebrating(true);
    wasOpen.current = open;
  }, [state, open, resolved]);

  return <div className={team ? 'stack team-view' : 'req-layout'}>
    <div className="stack">
      <section className="request-intro">
        <div className="small muted">{categoryLabel(item)} · <strong className={resolved ? 'resolved-text' : ''}>{requestStatusLabels[status]}</strong></div>
        <h1 className="display">{item.title}</h1>
        <p className="request-description">{details.description}</p>
        <dl className="request-metadata">
          {details.essentialSkills && <div><dt>Essential skills</dt><dd>{details.essentialSkills.replaceAll('\n', ', ')}</dd></div>}
          {details.preferredSkills && <div><dt>Preferred skills</dt><dd>{details.preferredSkills.replaceAll('\n', ', ')}</dd></div>}
          {details.academicTopic && <div><dt>Academic topic</dt><dd>{details.academicTopic}</dd></div>}
          {details.eventName && <div><dt>Event</dt><dd>{details.eventName} · {details.date}</dd></div>}
          {details.role && <div><dt>Required role</dt><dd>{details.role}</dd></div>}
          {details.pickup && <div><dt>Public route</dt><dd>{areas[details.pickup] ?? details.pickup} to {areas[details.destination] ?? details.destination}</dd></div>}
          {details.startTime && <div><dt>Ride window</dt><dd>{details.date} · {details.startTime}–{details.endTime}</dd></div>}
        </dl>
      </section>
      {delivering && state && <DeliveryStage item={item} state={state} onDone={() => setDelivering(false)} />}
      {state && !delivering && <JourneyStrip state={state} companion={companion} />}
      {fresh > 0 && <MatiArrival count={fresh} onDone={clear} />}
      {celebrating && <HighFive onDone={() => setCelebrating(false)} />}
      {team && state && <TeamRoster id={item.id} count={state.connectionCount} />}
      {!companion && state && open && state.responseCount === 0 && state.invitationCount > 0 && <div className="waiting">
        <Umi width={56} gaze="off" />
        <p>{state.invitationCount} {state.invitationCount === 1 ? 'invitation sent' : 'invitations sent'}</p>
      </div>}
      {resolved && !team && <section className="resolved">
        <Umi width={72} expression="joy" gaze="off" />
        <h2 className="display">Resolved</h2>
      </section>}
      {!companion && state && <Answers state={state} fresh={fresh} requestId={item.id} />}
      {companion && state && <Interests activity={activity} state={state} />}
    </div>
    <aside className="stack request-aside">
      {!companion && state && (state.summary || state.responseCount > 0 && open) && <section className="summary-card" aria-label="Collective Wisdom summary">
        <h2 className="section-title">Collective Wisdom</h2>
        {state.summary && <SummaryView summary={state.summary} />}
        {open && state.responseCount > 0 && <button className="btn-sec" disabled={!!busy} onClick={() => void act('summary')}>
          {state.summary ? 'Regenerate summary' : 'Generate AI summary'}
        </button>}
      </section>}
      <RequestActivity item={item} activity={activity} />
      {state && open && <div className="req-actions">
        <button className="btn-txt" disabled={!!busy} onClick={() => void act('cancel')}>Close without resolution</button>
        {state.responseCount + state.connectionCount > 0 && <button className="btn" disabled={!!busy}
          onClick={() => void act('resolve')}>{companion ? 'Close recruitment' : 'Mark as resolved'}</button>}
      </div>}
    </aside>
  </div>;
}

function Answers({ state, fresh, requestId }: { state: RequestLifecycle; fresh: number; requestId: string }) {
  return <section aria-labelledby="answers-title">
    <h2 id="answers-title" className="section-title">Original student responses</h2>
    {state.responseCount === 0 && <p className="small muted">No responses yet.</p>}
    {state.responses.map((response, index) => <article className={index >= state.responses.length - fresh ? 'answer answer-new' : 'answer'} key={response.id}>
      <span className="avatar answer-avatar" aria-hidden="true">?</span>
      <div>
        <div className="section-line"><b>Response {response.reference}</b>
          <time dateTime={response.createdAt} className="xs muted">{new Date(response.createdAt).toLocaleDateString('en')}</time></div>
        <p className="request-description">{response.content}</p>
        <ChatPanel thread={`${requestId}:${response.reference}`} name={response.reference} anonymous />
      </div>
    </article>)}
  </section>;
}

function RequestActivity({ item, activity }: { item: SavedRequest; activity: Activity }) {
  const { state, error, loadError, notice, act, busy, refresh } = activity;
  return <section aria-labelledby="activity-heading" className="activity">
    <h2 id="activity-heading" className="section-title">Request activity</h2>
    {loadError && <p className="err" role="alert">{loadError}</p>}
    {!state && !loadError && <p role="status">Loading request activity…</p>}
    <section aria-label="Matching result">
      <p className="small"><strong>{outcomeLabels[item.match.outcome]}</strong> · {item.match.selectedCount} selected</p>
      <details className="small"><summary className="link">Why these students?</summary>
        <p>{item.match.explanation}</p>
        {item.match.fallbackUsed && <p>Fallback thresholds contributed to this result.</p>}
        <p className="muted">{item.match.eligibleCount} eligible · {item.match.policyVersion}</p>
      </details>
    </section>
    {state && <>
      <dl className="account-details">
        <div><dt>Invitations created</dt><dd>{state.invitationCount}</dd></div>
        <div><dt>Pending</dt><dd>{state.pendingCount}</dd></div>
        <div><dt>Accepted</dt><dd>{state.acceptedCount}</dd></div>
        <div><dt>Declined</dt><dd>{state.declinedCount}</dd></div>
        <div><dt>Expired</dt><dd>{state.expiredCount}</dd></div>
        {state.inactiveCount > 0 && <div><dt>Closed or withdrawn</dt><dd>{state.inactiveCount}</dd></div>}
        {item.category === 'COMPANION'
          ? <div><dt>Confirmed connections</dt><dd>{state.connectionCount}</dd></div>
          : <div><dt>Responses received</dt><dd>{state.responseCount}</dd></div>}
        {!closed(state.status) && <div><dt>Available replacement slots</dt><dd>{state.replacementSlots}</dd></div>}
      </dl>
      {!closed(state.status) && <div className="actions">
        {!state.activated && <button className="btn-sec" disabled={!!busy} onClick={() => void act('invite')}>Activate invitations</button>}
        {state.replacementSlots > 0 && <button className="btn-sec" disabled={!!busy} onClick={() => void act('rematch')}>Need more help</button>}
      </div>}
    </>}
    <button className="btn-txt" disabled={!!busy} onClick={() => void refresh()}>Refresh activity</button>
    {busy && <p role="status">{busy === 'summary' ? 'Generating AI summary…' : 'Saving request activity…'}</p>}
    {notice && !busy && <p className="notice" role="status">{notice}</p>}
    {error && <p className="err" role="alert">{error}</p>}
  </section>;
}

function Interests({ activity, state }: { activity: Activity; state: RequestLifecycle }) {
  return <section aria-labelledby="interested-heading">
    <div className="section-line"><h2 className="section-title" id="interested-heading">Interested</h2>
      {!closed(state.status) && <span className="xs muted">They said yes. You decide.</span>}</div>
    {state.interests.length === 0 && <p className="small muted">No students awaiting confirmation.</p>}
    {state.interests.map((interest) => <article className="row interest" key={interest.invitationId}>
      <span className="avatar answer-avatar" aria-hidden="true">?</span>
      <div className="grow"><b>{interest.label}</b><p className="xs muted">Name shows after confirmation</p></div>
      {!closed(state.status) && <button className="btn" disabled={!!activity.busy}
        onClick={() => void activity.act('connect', interest.invitationId)}>Confirm collaboration</button>}
    </article>)}
    {state.connectionCount > 0 && <a className="link small" href="#/connections">View confirmed collaborations</a>}
  </section>;
}

function TeamRoster({ id, count }: { id: string; count: number }) {
  const { authorized, state } = useAuth();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (count === 0) return;
    let active = true;
    void authorized(lifecycleApi.connections).then((items) => {
      if (active) {
        setConnections(items.filter((item) => item.requestId === id));
        setError('');
      }
    }, (failure) => {
      if (active) setError(errorMessage(failure));
    });
    return () => { active = false; };
  }, [id, count, authorized]);

  if (state.status !== 'signedIn') return null;
  const { fullName } = state.account;
  const members = [{ id: 'owner', name: fullName, role: 'Requester' },
    ...connections.map((connection) => ({ id: connection.id, name: connection.peerName, role: connection.role }))];
  return <section className="hero team-roster">
    <div className="section-line"><h2 className="section-title">Your team</h2>
      <strong>{count} confirmed</strong></div>
    <div className="seats">{members.map((member) => <div className="seat" key={member.id}>
      <span className="avatar">{initials(member.name)}</span>
      <b className="xs">{member.name}</b>
      {member.role && <span className="xs muted">{member.role}</span>}
    </div>)}</div>
    {error && <p className="err" role="alert">{error}</p>}
  </section>;
}
