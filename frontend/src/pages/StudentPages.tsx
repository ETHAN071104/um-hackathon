import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { errorMessage, type Account, type ProfileDetails } from '../services/api';
import { useAuth } from '../services/auth';
import { CapabilityDetails } from '../components/CapabilityDetails';

function profileStatus(account: Account) {
  if (account.capabilityProfile.source === 'DEMO') return 'Demonstration profile';
  return account.capabilityProfile.confirmed ? 'Confirmed' : 'Onboarding pending';
}

export function StudentHome({ account }: { account: Account }) {
  return <>
    <section className="account-panel" aria-labelledby="home-heading">
      <h2 id="home-heading">{account.fullName}</h2>
      <dl className="account-details">
        <div><dt>Matric number</dt><dd>{account.matricNumber}</dd></div>
        <div><dt>Year of study</dt><dd>{account.yearOfStudy}</dd></div>
        <div><dt>Profile status</dt><dd>{profileStatus(account)}</dd></div>
        <div><dt>Availability</dt><dd>{account.available ? 'Available to help' : 'Unavailable'}</dd></div>
      </dl>
      {!account.capabilityProfile.confirmed && <>
        <p>A capability profile helps Retriever identify where you may be able to support other students when matching becomes available.</p>
        <a className="button-link" href="#onboarding">Set up your capability profile</a>
      </>}
    </section>
    {account.capabilityProfile.confirmed && <section className="account-panel" aria-labelledby="saved-heading">
      <h2 id="saved-heading">Capability profile</h2>
      <CapabilityDetails profile={account.capabilityProfile} />
      <a className="button-link" href="#onboarding">Start a new analysis</a>
    </section>}
  </>;
}

export function StudentProfile() {
  const { loadProfile, updateProfile, updateAvailability, state } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loadedDetails, setLoadedDetails] = useState<ProfileDetails | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setLoadedDetails(await loadProfile());
    } catch (failure) {
      setLoadError(errorMessage(failure));
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const previous = loadedDetails;
    if (!previous) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const patch: Partial<ProfileDetails> = {};
    const fullName = String(data.get('fullName'));
    const programme = String(data.get('programme'));
    const year = Number(data.get('yearOfStudy'));
    if (fullName !== previous.fullName) patch.fullName = fullName;
    if (programme !== previous.programme) patch.programme = programme;
    if (year !== previous.yearOfStudy) patch.yearOfStudy = year;
    if (Object.keys(patch).length === 0) {
      setError('');
      setMessage('Your profile is up to date.');
      return;
    }
    await save(async () => {
      const result = await updateProfile(patch);
      setLoadedDetails(result);
      (form.elements.namedItem('fullName') as HTMLInputElement).value = result.fullName;
      (form.elements.namedItem('programme') as HTMLInputElement).value = result.programme;
      (form.elements.namedItem('yearOfStudy') as HTMLInputElement).value = String(result.yearOfStudy);
    }, 'Profile saved.');
  }

  async function save(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setMessage(success);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p role="status">Loading profile…</p>;
  if (loadError) return <section><p role="alert" className="error">{loadError}</p>
    <button onClick={() => void refresh()}>Retry profile</button></section>;
  if (state.status !== 'signedIn' || !loadedDetails) return null;

  const { account } = state;
  const details = loadedDetails;
  const { confirmed } = account.capabilityProfile;
  return (
    <>
      <section className="account-panel" aria-labelledby="profile-heading">
        <h2 id="profile-heading">Your profile</h2>
        <dl className="account-details">
          <div><dt>Matric number</dt><dd>{account.matricNumber}</dd></div>
          <div><dt>Profile status</dt><dd>{profileStatus(account)}</dd></div>
        </dl>
        <form className="account-form" onSubmit={saveDetails}>
          <label htmlFor="profile-name">Full name</label>
          <input id="profile-name" name="fullName" defaultValue={details.fullName} autoComplete="name" required />
          <label htmlFor="profile-programme">Programme</label>
          <input id="profile-programme" name="programme" defaultValue={details.programme} required />
          <label htmlFor="profile-year">Year of study</label>
          <input id="profile-year" name="yearOfStudy" type="number" min="1" max="7" step="1"
            defaultValue={details.yearOfStudy} required />
          <button type="submit" disabled={busy}>Save profile</button>
        </form>
        <label className="check-label">
          <input type="checkbox" checked={account.available} disabled={busy}
            onChange={(event) => {
              const available = event.currentTarget.checked;
              void save(() => updateAvailability(available), 'Availability saved.');
            }} />
          Available to help
        </label>
        <p role="status">{busy ? 'Saving…' : message}</p>
        {error && <p role="alert" className="error">{error}</p>}
      </section>
      <section className="account-panel" aria-labelledby="capability-heading">
        <h2 id="capability-heading">Capability profile</h2>
        {confirmed ? <CapabilityDetails profile={account.capabilityProfile} chart />
          : <p>Set up your profile to share the areas where you are able to help.</p>}
        <a href="#onboarding" className="button-link">{confirmed ? 'Start a new analysis' : 'Set up your capability profile'}</a>
      </section>
    </>
  );
}
