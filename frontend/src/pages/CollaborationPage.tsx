import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ModeField, RideFields } from '../components/CollaborationFields';
import { errorMessage } from '../services/api';
import { useAuth } from '../services/auth';
import { emptyRide, matchingApi, type Collaboration, type MeetingArea } from '../services/matching';

export function CollaborationPage({ hideRide = false }: { hideRide?: boolean } = {}) {
  const { authorized } = useAuth();
  const [preferences, setPreferences] = useState<Collaboration | null>(null);
  const [areas, setAreas] = useState<MeetingArea[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [existing, options] = await Promise.all([authorized(matchingApi.collaboration), matchingApi.options()]);
      setPreferences(existing);
      setAreas(options.meetingAreas);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [authorized]);
  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preferences) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setPreferences(await authorized((token) => matchingApi.saveCollaboration(token, preferences)));
      setMessage('Collaboration preferences saved.');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <section className="account-panel" aria-labelledby="collaboration-heading">
    <h2 id="collaboration-heading">Collaboration preferences</h2>
    <p>Choose what you’re willing to join. Matching also checks the availability setting in your profile.</p>
    {error && <p className="error" role="alert">{error}</p>}
    {!preferences && !error && <p role="status">Loading preferences…</p>}
    {!preferences && error && <button onClick={() => void load()}>Retry</button>}
    {preferences && <form className="account-form" onSubmit={submit}>
      <label className="check-label"><input type="checkbox" checked={!!preferences.hackathon}
        onChange={(event) => setPreferences({ ...preferences, hackathon: event.target.checked
          ? { date: '', role: '', mode: 'ANY' } : null })} /> Opt in to hackathon matching</label>
      {preferences.hackathon && <div className="request-fields-grid">
        <div className="request-field"><label htmlFor="offer-hackathon-date">Available event date</label>
          <input id="offer-hackathon-date" type="date" required value={preferences.hackathon.date}
            onChange={(event) => setPreferences({ ...preferences, hackathon: { ...preferences.hackathon!, date: event.target.value } })} />
        </div>
        <div className="request-field"><label htmlFor="offer-hackathon-role">Role you can offer (optional)</label>
          <input id="offer-hackathon-role" value={preferences.hackathon.role}
            onChange={(event) => setPreferences({ ...preferences, hackathon: { ...preferences.hackathon!, role: event.target.value } })} />
        </div>
        <ModeField id="offer-mode" value={preferences.hackathon.mode}
          onChange={(mode) => setPreferences({ ...preferences, hackathon: { ...preferences.hackathon!, mode } })} />
      </div>}
      {!hideRide && <label className="check-label"><input type="checkbox" checked={!!preferences.ride}
        onChange={(event) => setPreferences({ ...preferences, ride: event.target.checked ? emptyRide : null })} /> Opt in to ride sharing</label>}
      {!hideRide && preferences.ride && <RideFields value={preferences.ride} areas={areas} prefix="offer-ride"
        onChange={(ride) => setPreferences({ ...preferences, ride })} />}
      {message && <p role="status">{message}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save preferences'}</button>
    </form>}
  </section>;
}
