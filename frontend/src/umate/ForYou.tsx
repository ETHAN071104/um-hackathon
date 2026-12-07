import { useState } from 'react';
import { invitationStatus, useInvitationActions } from '../pages/InvitationsPage';
import { categoryLabel } from '../pages/SavedRequestsPage';
import type { Inbox, Invitation } from '../services/lifecycle';
import { Mati } from './mascot/Mascot';
import { useDesktop } from './ui';

export function ForYou({ inbox, error, refresh, initialSelection }: {
  inbox: Inbox | null; error: string; refresh: () => Promise<void>; initialSelection?: string;
}) {
  const [selection, select] = useState<string | null>(initialSelection ?? null);
  const desktop = useDesktop();
  const items = inbox?.invitations ?? [];
  const active = items.find((item) => item.id === selection) ?? (desktop ? items[0] : undefined);

  return <>
    <div className="fy-heading">
      <div><h1 className="display">For you</h1>{inbox && <span className="small muted">{inbox.unreadCount} unread</span>}</div>
      {!!inbox && inbox.unreadCount > 0 && <Mati width={44} arms="raise" />}
      <button className="btn-txt" onClick={() => void refresh()}>Refresh invitations</button>
    </div>
    {!inbox && !error && <p role="status">Loading invitations…</p>}
    {error && <p className="err" role="alert">{error}</p>}
    {!!inbox && items.length === 0 && <section className="empty-inbox">
      <Mati width={96} expression="idle" />
      <h2 className="section-title">You're all caught up</h2>
      <a href="#/me" className="link small">Update your availability</a>
    </section>}
    {items.length > 0 && <div className="fy-layout">
      <div>{items.map((item) => <div className="fy-row" key={item.id}>
        <button type="button" className="fy-select" aria-expanded={active?.id === item.id}
          onClick={() => select(!desktop && active?.id === item.id ? null : item.id)}>
          <span className="xs muted">{categoryLabel(item)} · <time dateTime={item.createdAt}>{date(item.createdAt)}</time></span>
          <strong>{item.title}</strong>
          <span className="small">{invitationStatus(item)}{item.readAt ? '' : ' · Unread'}</span>
        </button>
        {!desktop && active?.id === item.id && <InvitationDetail key={item.id} invitation={item} refresh={refresh} inline />}
      </div>)}</div>
      {desktop && active && <div className="fy-pane"><InvitationDetail key={active.id} invitation={active} refresh={refresh} /></div>}
    </div>}
  </>;
}

function date(issued: string) {
  return new Date(issued).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
}

function InvitationDetail({ invitation, refresh, inline }: { invitation: Invitation; refresh: () => Promise<void>; inline?: boolean }) {
  const { busy, error, notice, draft, setDraft, pending, accepted, companion, act, respond } = useInvitationActions(invitation, refresh);
  const { requirements } = invitation;
  return <section className={`invitation-detail${inline ? ' fy-inline' : ''}`} aria-label={invitation.title}>
    {!inline && <>
      <span className="small muted">{categoryLabel(invitation)} · {invitationStatus(invitation)}</span>
      <h2 className="display">{invitation.title}</h2>
    </>}
    <p className="request-description">{invitation.description}</p>
    {requirements.essentialSkills && <p className="small">Essential skills · {requirements.essentialSkills.replaceAll('\n', ', ')}</p>}
    {requirements.preferredSkills && <p className="small">Preferred skills · {requirements.preferredSkills.replaceAll('\n', ', ')}</p>}
    {requirements.academicTopic && <p className="small">Academic topic · {requirements.academicTopic}</p>}
    {requirements.eventName && <p className="small">{requirements.eventName} · {requirements.date}{requirements.role && ` · ${requirements.role}`}</p>}
    {requirements.pickup && <p className="small">{requirements.pickup} to {requirements.destination} · {requirements.date} · {requirements.startTime}–{requirements.endTime}</p>}
    {pending && <p className="small muted">Respond by <time dateTime={invitation.expiresAt}>{date(invitation.expiresAt)}</time></p>}
    <div className="invite-actions">
      {!invitation.readAt && <button className="btn-txt" disabled={busy} onClick={() => act('read', 'Marked as read.')}>Mark as read</button>}
      {pending && <>
        <button className="btn-txt" disabled={busy} onClick={() => act('decline', 'Invitation declined.')}>Pass</button>
        <button className="btn" disabled={busy} onClick={() => act('accept', companion ? 'Interest sent.' : 'Invitation accepted.')}>
          {companion ? 'Interested' : 'Accept'}
        </button>
      </>}
      {accepted && <button className="btn-txt" disabled={busy} onClick={() => act('withdraw', 'Invitation withdrawn.')}>Withdraw</button>}
    </div>
    {accepted && !companion && <form className="invite-answer" onSubmit={respond}>
      <div className="field-group">
        <label className="lbl" htmlFor={`answer-${invitation.id}`}>Your answer</label>
        <textarea id={`answer-${invitation.id}`} className="field" rows={inline ? 4 : 6} maxLength={8000} required value={draft}
          placeholder="Explain what to check and why…" onChange={(event) => setDraft(event.target.value)} />
      </div>
      <p className="xs muted">Your answer is anonymous. It may be used in an AI summary.</p>
      <div className="invite-actions"><button className="btn" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send answer'}</button></div>
    </form>}
    {accepted && companion && <p className="small muted">Your name is shared after the requester confirms the connection.</p>}
    {invitation.response && <div><Mati width={48} arms="raise" /><h3 className="small">Your submitted response</h3>
      <p className="request-description">{invitation.response.content}</p></div>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {error && <p className="err" role="alert">{error}</p>}
  </section>;
}
