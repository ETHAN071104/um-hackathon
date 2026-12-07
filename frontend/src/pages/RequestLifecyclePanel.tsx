import { useCallback, useState } from 'react';
import { errorMessage } from '../services/api';
import { useAuth } from '../services/auth';
import { closed, lifecycleApi, requestStatusLabels, type RequestLifecycle, type RequestStatus,
  type RequestSummary } from '../services/lifecycle';
import { useVisiblePolling } from '../services/useVisiblePolling';

type OwnerAction = 'invite' | 'rematch' | 'summary' | 'resolve' | 'cancel' | 'connect';

export function useRequestLifecycle(id: string, onStatus?: (status: RequestStatus) => void) {
  const { authorized } = useAuth();
  const [state, setState] = useState<RequestLifecycle | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<OwnerAction | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await authorized((token) => lifecycleApi.owner(token, id));
      setState(result);
      onStatus?.(result.status);
      setLoadError('');
    } catch (failure) {
      setLoadError(errorMessage(failure));
    }
  }, [authorized, id, onStatus]);
  const refresh = useVisiblePolling(load);

  async function act(action: OwnerAction, invitationId = '') {
    setBusy(action);
    setError('');
    setNotice('');
    try {
      if (action === 'invite' || action === 'rematch') {
        const { added } = await authorized((token) => lifecycleApi.matchMore(token, id, action));
        setNotice(added === 0 ? 'No additional eligible students were invited.'
          : `${added} ${added === 1 ? 'invitation created' : 'invitations created'}.`);
      } else if (action === 'summary') {
        await authorized((token) => lifecycleApi.summarize(token, id));
        setNotice('Summary saved.');
      } else if (action === 'resolve' || action === 'cancel') {
        const result = await authorized((token) => lifecycleApi.close(token, id, action));
        setState(result);
        onStatus?.(result.status);
      } else {
        await authorized((token) => lifecycleApi.connect(token, id, invitationId));
        setNotice('Collaboration confirmed. View it in Connections.');
      }
      await refresh(true);
    } catch (failure) {
      setError(errorMessage(failure));
      await refresh(true);
    } finally {
      setBusy(null);
    }
  }

  return { state, loadError, error, notice, busy, refresh, act };
}

export function RequestLifecyclePanel({ id, companion, onStatus }: {
  id: string; companion: boolean; onStatus: (status: RequestStatus) => void;
}) {
  const { state, loadError, error, notice, busy, refresh, act } = useRequestLifecycle(id, onStatus);
  return <>
    <section className="account-panel" aria-labelledby="activity-heading">
      <h2 id="activity-heading">Request activity</h2>
      {loadError && <p className="error" role="alert">{loadError}</p>}
      {!state && !loadError && <p role="status">Loading request activity…</p>}
      {state && <>
        <p>{requestStatusLabels[state.status]}</p>
        <dl className="account-details">
          <div><dt>Invitations created</dt><dd>{state.invitationCount}</dd></div>
          <div><dt>Pending</dt><dd>{state.pendingCount}</dd></div>
          <div><dt>Accepted</dt><dd>{state.acceptedCount}</dd></div>
          <div><dt>Declined</dt><dd>{state.declinedCount}</dd></div>
          <div><dt>Expired</dt><dd>{state.expiredCount}</dd></div>
          {state.inactiveCount > 0 && <div><dt>Closed or withdrawn</dt><dd>{state.inactiveCount}</dd></div>}
          {companion
            ? <div><dt>Confirmed connections</dt><dd>{state.connectionCount}</dd></div>
            : <div><dt>Responses received</dt><dd>{state.responseCount}</dd></div>}
          {!closed(state.status) && <div><dt>Available replacement slots</dt><dd>{state.replacementSlots}</dd></div>}
        </dl>
        {!closed(state.status) && <div className="actions">
          {!state.activated && <button disabled={!!busy} onClick={() => void act('invite')}>Activate invitations</button>}
          {state.replacementSlots > 0 && <button disabled={!!busy} onClick={() => void act('rematch')}>Need more help</button>}
          {state.responseCount + state.connectionCount > 0 && <button className="secondary" disabled={!!busy}
            onClick={() => void act('resolve')}>{companion ? 'Close recruitment' : 'Mark as resolved'}</button>}
          <button className="secondary" disabled={!!busy} onClick={() => void act('cancel')}>Close without resolution</button>
        </div>}
      </>}
      <button className="secondary" disabled={!!busy} onClick={() => void refresh()}>Refresh activity</button>
      {busy && <p role="status">{busy === 'summary' ? 'Generating AI summary…' : 'Saving request activity…'}</p>}
      {notice && !busy && <p role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>

    {state && companion && <section className="account-panel" aria-labelledby="interest-heading">
      <h2 id="interest-heading">Collaboration</h2>
      <p>An interested student becomes a collaborator after you confirm the connection.</p>
      {state.interests.length === 0 && <p>No students awaiting confirmation.</p>}
      {state.interests.length > 0 && <ul>{state.interests.map((interest) => <li key={interest.invitationId}>
        <p>{interest.label}</p>
        {!closed(state.status) && <button disabled={!!busy}
          onClick={() => void act('connect', interest.invitationId)}>Confirm collaboration</button>}
      </li>)}</ul>}
      {state.connectionCount > 0 && <a href="#connections">View confirmed collaborations</a>}
    </section>}

    {state && !companion && <>
      <section className="account-panel" aria-labelledby="original-responses-heading">
        <h2 id="original-responses-heading">Original student responses</h2>
        {state.responses.length === 0 && <p>No responses yet.</p>}
        {state.responses.length > 0 && <ul>{state.responses.map((response) => <li key={response.id}>
          <h3>Response {response.reference}</h3>
          <p className="request-description">{response.content}</p>
        </li>)}</ul>}
      </section>
      <section className="account-panel" aria-labelledby="summary-heading">
        <h2 id="summary-heading">Collective wisdom summary</h2>
        {state.responseCount === 3 && !state.summary && <p>Three responses received. Ready to summarize.</p>}
        {state.summary && <SummaryView summary={state.summary} />}
        {!state.summary && <p>Generate a summary after receiving a response. The original responses remain available.</p>}
        {!closed(state.status) && state.responseCount > 0 && <button disabled={!!busy} onClick={() => void act('summary')}>
          {state.summary ? 'Regenerate summary' : 'Generate AI summary'}
        </button>}
      </section>
    </>}
  </>;
}

export function SummaryView({ summary }: { summary: RequestSummary }) {
  const { content } = summary;
  const groups = [
    { label: 'Key insights', entries: content.keyPoints },
    { label: 'Recommended next steps', entries: content.actionSteps },
    { label: 'Different approaches and disagreements', entries: content.differences },
    { label: 'Remaining uncertainties', entries: content.limitations },
  ];
  return <>
    <p className="profile-source">AI-generated synthesis</p>
    <p>Based on {summary.sourceResponseCount} of 3 responses · {summary.sourceResponseIds.join(', ')}</p>
    {summary.outdated && <p className="error">New responses arrived. This summary is out of date.</p>}
    <h3>{content.title}</h3>
    <p>{content.overview}</p>
    {groups.map((group) => <div className="summary-group" key={group.label}>
      <h4>{group.label}</h4>
      {group.entries.length > 0 ? <ul>{group.entries.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
        : <p>None identified in the supplied responses.</p>}
    </div>)}
  </>;
}
