import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../services/api';
import { useAuth } from '../services/auth';
import { categoryLabels, matchingApi, type MatchResult, type RequestBrief, type SavedRequest } from '../services/matching';
import { requestStatusLabels, type RequestStatus } from '../services/lifecycle';
import { RequestLifecyclePanel } from './RequestLifecyclePanel';

export const outcomeLabels: Record<MatchResult['outcome'], string> = {
  FULL: 'Full match', PARTIAL: 'Partial match', NO_MATCH: 'No match',
};

export function categoryLabel(request: Pick<RequestBrief, 'category' | 'companionType'>) {
  if (request.companionType === 'HACKATHON_TEAM') return 'Campus Companion · Hackathon Team';
  if (request.companionType === 'RIDE_SHARING') return 'Campus Companion · Ride Sharing';
  return categoryLabels[request.category];
}

function shortDate(issued: string) {
  return new Date(issued).toLocaleDateString('en', { dateStyle: 'medium' });
}

export function SavedRequestsPage() {
  const { authorized } = useAuth();
  const [items, setItems] = useState<RequestBrief[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setItems(await authorized(matchingApi.list));
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [authorized]);

  useEffect(() => { void load(); }, [load]);

  return <section className="account-panel" aria-labelledby="requests-heading">
    <h2 id="requests-heading">My requests</h2>
    {error && <><p className="error" role="alert">{error}</p><button onClick={() => void load()}>Retry</button></>}
    {!items && !error && <p role="status">Loading your requests…</p>}
    {items?.length === 0 && <p>Your saved requests will appear here.</p>}
    {items && <ul>
      {items.map((item) => <li key={item.id}>
        <h3><a href={`#request/${item.id}`}>{item.title}</a></h3>
        <p>{categoryLabel(item)} · <time dateTime={item.createdAt}>{shortDate(item.createdAt)}</time></p>
        <p>{requestStatusLabels[item.status]} · {outcomeLabels[item.match.outcome]} · {item.match.selectedCount} selected
          {item.match.fallbackUsed ? ' · Fallback used' : ''}</p>
      </li>)}
    </ul>}
    <a className="button-link" href="#find-help">Create a request</a>
  </section>;
}

export function useSavedRequest(id: string) {
  const { authorized } = useAuth();
  const [item, setItem] = useState<SavedRequest | null>(null);
  const [error, setError] = useState('');
  const [areaNames, setAreaNames] = useState<Record<string, string>>({});
  const onStatus = useCallback((status: RequestStatus) => {
    setItem((current) => current && current.status !== status ? { ...current, status } : current);
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      setItem(await authorized((token) => matchingApi.detail(token, id)));
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [authorized, id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    matchingApi.options().then((result) => setAreaNames(Object.fromEntries(
      result.meetingAreas.map((area) => [area.id, area.label]),
    ))).catch(() => setAreaNames({}));
  }, []);

  return { item, error, areaNames, onStatus, load };
}

export function RequestDetailPage({ id }: { id: string }) {
  const { item, error, areaNames, onStatus, load } = useSavedRequest(id);
  if (error) return <section><p className="error" role="alert">{error}</p>
    <div className="actions"><button onClick={() => void load()}>Retry</button><a href="#requests">My requests</a></div></section>;
  if (!item) return <p role="status">Loading your request…</p>;

  const { match, details } = item;
  return <>
    <section className="account-panel" aria-labelledby="request-heading">
      <h2 id="request-heading">{item.title}</h2>
      <p>{categoryLabel(item)} · {item.source === 'AI_ASSISTED' ? 'AI-assisted interpretation' : 'Manual request'}</p>
      <p><time dateTime={item.createdAt}>{shortDate(item.createdAt)}</time> · {requestStatusLabels[item.status]}</p>
      <p className="request-description">{details.description}</p>
      <dl className="account-details">
        {details.essentialSkills && <div><dt>Essential skills</dt><dd>{details.essentialSkills.split('\n').join(', ')}</dd></div>}
        {details.preferredSkills && <div><dt>Preferred skills</dt><dd>{details.preferredSkills.split('\n').join(', ')}</dd></div>}
        {details.academicTopic && <div><dt>Academic topic</dt><dd>{details.academicTopic}</dd></div>}
        {details.eventName && <div><dt>Event</dt><dd>{details.eventName} · {details.date}</dd></div>}
        {details.role && <div><dt>Required role</dt><dd>{details.role}</dd></div>}
        {details.pickup && <div><dt>Public route</dt><dd>{areaNames[details.pickup] ?? details.pickup} to {areaNames[details.destination] ?? details.destination}</dd></div>}
        {details.startTime && <div><dt>Ride window</dt><dd>{details.date} · {details.startTime}–{details.endTime}</dd></div>}
      </dl>
    </section>

    <section className="account-panel" aria-labelledby="matching-heading">
      <h2 id="matching-heading">Matching result</h2>
      <p className="profile-source">{outcomeLabels[match.outcome]}</p>
      <p>{match.selectedCount === 0 ? 'No suitable students found.' :
        match.selectedCount === 1 ? '1 suitable student found.' : `${match.selectedCount} suitable students found.`}</p>
      <p>{match.explanation}</p>
      {match.fallbackUsed && <p>Fallback thresholds contributed to this result.</p>}
      <dl className="account-details">
        <div><dt>Eligible pool</dt><dd>{match.eligibleCount}</dd></div>
        <div><dt>Matching policy</dt><dd>{match.policyVersion}</dd></div>
        <div><dt>Result saved</dt><dd><time dateTime={match.matchedAt}>{new Date(match.matchedAt).toLocaleString('en')}</time></dd></div>
      </dl>
      <a href="#requests">Back to My requests</a>
    </section>
    <RequestLifecyclePanel id={id} companion={item.category === 'COMPANION'} onStatus={onStatus} />
  </>;
}
