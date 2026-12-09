import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { errorMessage } from '../services/api';
import { useAuth } from '../services/auth';
import { lifecycleApi, type Connection } from '../services/lifecycle';

export function ConnectionsPage({ renderExtra }: { renderExtra?: (item: Connection) => ReactNode } = {}) {
  const { authorized } = useAuth();
  const [items, setItems] = useState<Connection[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      setItems(await authorized(lifecycleApi.connections));
      setError('');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [authorized]);
  useEffect(() => { void load(); }, [load]);

  return <>
    <section className="account-panel" aria-labelledby="connections-heading">
      <h2 id="connections-heading">Connections</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {!items && !error && <p role="status">Loading connections…</p>}
      {items?.length === 0 && <p>No confirmed collaborations yet.</p>}
      <button className="secondary" onClick={() => void load()}>Refresh connections</button>
    </section>
    {items?.map((item) => <section className="account-panel" key={item.id} aria-labelledby={`connection-${item.id}`}>
      <h3 id={`connection-${item.id}`}>{item.title}</h3>
      <p>{item.companionType === 'RIDE_SHARING' ? 'Ride Sharing' : 'Hackathon Team'} · Confirmed</p>
      <dl className="account-details">
        <div><dt>Collaborator</dt><dd>{item.peerName}</dd></div>
        <div><dt>Date</dt><dd>{item.date}</dd></div>
        {item.eventName && <div><dt>Event</dt><dd>{item.eventName}</dd></div>}
        {item.role && <div><dt>Agreed role</dt><dd>{item.role}</dd></div>}
        {item.sharedSkills.length > 0 && <div><dt>Relevant skills</dt><dd>{item.sharedSkills.join(', ')}</dd></div>}
        {item.pickup && <>
          <div><dt>Public pickup</dt><dd>{item.pickup}</dd></div>
          <div><dt>Public destination</dt><dd>{item.destination}</dd></div>
          <div><dt>Agreed window</dt><dd>{item.startTime}–{item.endTime}</dd></div>
        </>}
      </dl>
      {item.companionType === 'RIDE_SHARING' && <p>Arrange your own transportation after connecting.</p>}
      {renderExtra?.(item)}
    </section>)}
  </>;
}
