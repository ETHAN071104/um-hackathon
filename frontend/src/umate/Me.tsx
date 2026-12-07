import { Blanket, Umi } from './mascot/Mascot';
import { useEffect, useState } from 'react';
import { CapabilityDetails } from '../components/CapabilityDetails';
import { errorMessage, type Account } from '../services/api';
import { useAuth } from '../services/auth';
import { lifecycleApi } from '../services/lifecycle';
import { initials } from './ui';

export function Me({ account, onLogout, signingOut }: { account: Account; onLogout: () => void; signingOut: boolean }) {
  const { authorized, updateAvailability } = useAuth();
  const [sent, setSent] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [contributionError, setContributionError] = useState('');
  const profile = account.capabilityProfile;

  useEffect(() => {
    let active = true;
    void authorized(lifecycleApi.contributions).then((result) => {
      if (active) setSent(result.invitations.filter((entry) => entry.response !== null).length);
    }, (failure) => {
      if (active) setContributionError(errorMessage(failure));
    });
    return () => { active = false; };
  }, [authorized]);

  async function toggleAvailability() {
    setSending(true);
    setError('');
    try {
      await updateAvailability(!account.available);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSending(false);
    }
  }

  return <div className="me-layout">
    <div className="stack">
      <section className="hero me-intro">
        <div className="me-identity">
          <span className="avatar">{initials(account.fullName)}</span>
          <div>
            <h1>{account.fullName}</h1>
            <div className="small muted">Year {account.yearOfStudy} · {account.programme}</div>
            <div className="xs muted">{account.matricNumber}</div>
          </div>
        </div>
        {sent !== null && <p><a href="#/contributions"><b>{sent}</b> responses sent</a></p>}
        {contributionError && <p className="err" role="alert">{contributionError}</p>}
      </section>
      <section aria-labelledby="skills-title">
        <div className="section-line">
          <h2 className="section-title" id="skills-title">Skills and experience</h2>
          <a href="#/onboarding" className="btn-txt link">Edit</a>
        </div>
        {profile.skillTags.map((tag) => <div className="row skill-row" key={tag}>{tag}</div>)}
        {profile.confirmed ? <details className="capability-review">
          <summary>Capability profile</summary>
          <CapabilityDetails profile={profile} />
        </details> : <p className="small muted"><a className="link" href="#/onboarding">Set up your capability profile</a></p>}
      </section>
    </div>
    <section className="preferences" aria-labelledby="preferences-title">
      <h2 className="section-title" id="preferences-title">Preferences</h2>
      <div className="pref">
        <div className="dnd-umi"><Umi width={64} gaze="off" expression={account.available ? 'idle' : 'sleep'}>{!account.available && <Blanket />}</Umi></div>
        <div><b>Do not disturb</b><div className="small muted">{account.available ? 'Available to help' : 'New invitations paused'}</div></div>
        <button className={`sw${account.available ? '' : ' on'}`} type="button" role="switch" aria-label="Do not disturb"
          aria-checked={!account.available} disabled={sending} onClick={() => void toggleAvailability()} />
      </div>
      {sending && <p className="small muted" role="status">Saving availability…</p>}
      {error && <p className="err" role="alert">{error}</p>}
      <div className="pref">
        <div><b>Open to hackathon teams</b><div className="small muted">Choose your dates, role, and mode</div></div>
        <a href="#/collaboration" className="link small" aria-label="Edit hackathon preferences">Edit</a>
      </div>
      <div className="pref">
        <div><b>Ride Sharing</b><div className="small muted">Set a public route and time</div></div>
        <a href="#/collaboration" className="link small" aria-label="Edit ride preferences">Edit</a>
      </div>
      <div className="pref">
        <div><b>Connections</b><div className="small muted">Your confirmed collaborations</div></div>
        <a href="#/connections" className="link small">View connections</a>
      </div>
      <div className="pref">
        <div><b>My contributions</b><div className="small muted">Your answers and participation</div></div>
        <a href="#/contributions" className="link small">View contributions</a>
      </div>
      <div className="pref">
        <div><b>Student details</b><div className="small muted">Name, programme, and study year</div></div>
        <a href="#/profile" className="link small">Edit profile</a>
      </div>
      <button className="btn-txt logout" onClick={onLogout} disabled={signingOut}>{signingOut ? 'Logging out…' : 'Log out'}</button>
    </section>
  </div>;
}
