import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { errorMessage } from '../services/api';
import { useAuth } from '../services/auth';
import { categoryLabels } from '../services/matching';
import { closed, lifecycleApi, type Invitation, type InvitationAction, type Inbox } from '../services/lifecycle';

const statusLabels: Record<Invitation['status'], string> = {
  PENDING: 'Pending', ACCEPTED: 'Accepted', DECLINED: 'Declined', RESPONDED: 'Response submitted',
  EXPIRED: 'Expired', CANCELLED: 'Closed', WITHDRAWN: 'Withdrawn', CONNECTED: 'Collaboration confirmed',
};

export function invitationStatus(invitation: Invitation) {
  return invitation.category === 'COMPANION' && invitation.status === 'ACCEPTED'
    ? 'Interest sent' : statusLabels[invitation.status];
}

export function InvitationsPage({ inbox, error, refresh }: {
  inbox: Inbox | null; error: string; refresh: () => Promise<void>;
}) {
  return <>
    <section className="account-panel" aria-labelledby="invitations-heading">
      <h2 id="invitations-heading">Invitations</h2>
      {inbox && <p>{inbox.unreadCount} unread</p>}
      {!inbox && !error && <p role="status">Loading invitations…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {inbox?.invitations.length === 0 && <p>No invitations yet.</p>}
      <button className="secondary" onClick={() => void refresh()}>Refresh invitations</button>
    </section>
    {inbox?.invitations.map((invitation) => <InvitationCard key={invitation.id} invitation={invitation} refresh={refresh} />)}
  </>;
}

export function useInvitationActions(invitation: Invitation, refresh: () => Promise<void>) {
  const { authorized } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState('');
  const pending = invitation.status === 'PENDING' && !closed(invitation.requestStatus);
  const accepted = invitation.status === 'ACCEPTED' && !closed(invitation.requestStatus);
  const companion = invitation.category === 'COMPANION';

  async function update(operation: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await operation();
      await refresh();
      setNotice(success);
    } catch (failure) {
      setError(errorMessage(failure));
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function act(action: InvitationAction, message: string) {
    void update(() => authorized((token) => lifecycleApi.invitationAction(token, invitation.id, action)), message);
  }

  function respond(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void update(() => authorized((token) => lifecycleApi.respond(token, invitation.id, draft)), 'Response submitted.');
  }

  return { busy, error, notice, draft, setDraft, pending, accepted, companion, act, respond };
}

function InvitationCard({ invitation, refresh }: { invitation: Invitation; refresh: () => Promise<void> }) {
  const { busy, error, notice, draft, setDraft, pending, accepted, companion, act, respond } = useInvitationActions(invitation, refresh);
  const requirements = invitation.requirements;
  return <section className="account-panel" aria-labelledby={`invite-${invitation.id}`}>
    <h3 id={`invite-${invitation.id}`}>{invitation.title}</h3>
    <p>{categoryLabels[invitation.category]} · {invitationStatus(invitation)}</p>
    <p>Received <time dateTime={invitation.createdAt}>{new Date(invitation.createdAt).toLocaleString('en')}</time></p>
    {pending && <p>Respond by <time dateTime={invitation.expiresAt}>{new Date(invitation.expiresAt).toLocaleString('en')}</time>.</p>}
    <p className="request-description">{invitation.description}</p>
    {requirements.essentialSkills && <p>Essential skills · {requirements.essentialSkills.replaceAll('\n', ', ')}</p>}
    {requirements.preferredSkills && <p>Preferred skills · {requirements.preferredSkills.replaceAll('\n', ', ')}</p>}
    {requirements.academicTopic && <p>Academic topic · {requirements.academicTopic}</p>}
    {requirements.eventName && <p>{requirements.eventName} · {requirements.date} {requirements.role && `· ${requirements.role}`}</p>}
    {requirements.pickup && <p>{requirements.pickup} to {requirements.destination} · {requirements.date} · {requirements.startTime}–{requirements.endTime}</p>}
    <div className="actions">
      {!invitation.readAt && <button className="secondary" disabled={busy} onClick={() => act('read', 'Marked as read.')}>Mark as read</button>}
      {pending && <>
        <button disabled={busy} onClick={() => act('accept', companion ? 'Interest sent.' : 'Invitation accepted.')}>{companion ? 'Interested' : 'Accept'}</button>
        <button className="secondary" disabled={busy} onClick={() => act('decline', 'Invitation declined.')}>Decline</button>
      </>}
      {accepted && <button className="secondary" disabled={busy} onClick={() => act('withdraw', 'Invitation withdrawn.')}>Withdraw</button>}
    </div>
    {accepted && !companion && <form className="account-form" onSubmit={respond}>
      <label htmlFor={`response-${invitation.id}`}>Your response</label>
      <textarea id={`response-${invitation.id}`} rows={5} required maxLength={8000} value={draft}
        onChange={(event) => setDraft(event.target.value)} />
      <p className="field-note">{Array.from(draft).length.toLocaleString('en')} / 8,000 characters</p>
      <p className="privacy-note">The requester can read your response. If they request a summary, the external AI provider may process it. Omit sensitive details.</p>
      <button type="submit" disabled={busy}>{busy ? 'Working…' : 'Submit response'}</button>
    </form>}
    {accepted && companion && <p>The requester can confirm a connection after reviewing interested students.</p>}
    {invitation.response && <>
      <h4>Your submitted response</h4>
      <p className="request-description">{invitation.response.content}</p>
    </>}
    {notice && <p role="status">{notice}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}

export function ContributionsPage() {
  const { authorized } = useAuth();
  const [items, setItems] = useState<Invitation[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const result = await authorized(lifecycleApi.contributions);
      setItems(result.invitations);
      setError('');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [authorized]);

  useEffect(() => { void load(); }, [load]);
  return <section className="account-panel" aria-labelledby="contributions-heading">
    <h2 id="contributions-heading">My contributions</h2>
    {error && <p className="error" role="alert">{error}</p>}
    {!items && !error && <p role="status">Loading contributions…</p>}
    {items?.length === 0 && <p>Your submitted responses and confirmed collaborations will appear here.</p>}
    {items && <ul>{items.map((item) => <li key={item.id}>
      <h3>{item.title}</h3>
      {item.response ? <p className="request-description">{item.response.content}</p> : <a href="#connections">Confirmed collaboration</a>}
    </li>)}</ul>}
    <button className="secondary" onClick={() => void load()}>Refresh contributions</button>
  </section>;
}
