import { useState, useSyncExternalStore, type FormEvent } from 'react';

/* PREVIEW ONLY. The backend has no messaging yet, so nothing here is saved, sent or shown to another account.
 * Messages live in memory for this page visit and disappear on refresh. The other person's replies are never
 * invented: the "what they would see" controls only change the invitation card, and are labelled as a preview. */

const PLACES = ['Campus cafe', 'Faculty library', 'Main library', 'Faculty lobby'];
const SLOTS = ['Morning', 'Afternoon', 'Evening'];
const LENGTHS = ['15 minutes', '30 minutes'];
const today = () => new Date().toISOString().slice(0, 10);

type Mode = 'online' | 'meetup';
type Status = 'waiting' | 'accepted' | 'declined' | 'suggested';
interface Plan { mode: Mode; length: string; date: string; slot: string; place: string; note: string }
interface Invite { id: number; kind: 'invite'; plan: Plan; status: Status; alt?: Plan }
type Message = { id: number; kind: 'text'; text: string } | Invite;

const threads = new Map<string, Message[]>();
const listeners = new Set<() => void>();
const EMPTY: Message[] = [];
let nextId = 1;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function update(thread: string, change: (messages: Message[]) => Message[]) {
  threads.set(thread, change(threads.get(thread) ?? EMPTY));
  listeners.forEach((listener) => listener());
}
const useThread = (thread: string) => useSyncExternalStore(subscribe, () => threads.get(thread) ?? EMPTY);
const patchInvite = (thread: string, id: number, patch: Partial<Invite>) =>
  update(thread, (messages) => messages.map((message) => message.kind === 'invite' && message.id === id ? { ...message, ...patch } : message));

const describe = (plan: Plan) => plan.mode === 'online'
  ? `Online meeting, ${plan.length}, ${plan.date}, ${plan.slot.toLowerCase()}`
  : `Meetup, ${plan.date}, ${plan.slot.toLowerCase()}, ${plan.place}`;

function InviteForm({ mode, base, submitLabel, onSubmit, onCancel }: {
  mode: Mode; base?: Plan; submitLabel: string; onSubmit: (plan: Plan) => void; onCancel: () => void;
}) {
  const [plan, setPlan] = useState<Plan>(base ?? { mode, length: LENGTHS[0], date: '', slot: 'Afternoon', place: PLACES[0], note: '' });
  const set = <K extends keyof Plan>(key: K, value: Plan[K]) => setPlan({ ...plan, [key]: value });
  return <form className="meet-form" onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(plan); }}>
    <div className="grid2">
      <label className="lbl">Date
        <input className="field" type="date" min={today()} required value={plan.date} onChange={(event) => set('date', event.target.value)} /></label>
      <label className="lbl">Time
        <select className="field" value={plan.slot} onChange={(event) => set('slot', event.target.value)}>
          {SLOTS.map((slot) => <option key={slot}>{slot}</option>)}</select></label>
    </div>
    {plan.mode === 'online' && <label className="lbl">How long
      <select className="field" value={plan.length} onChange={(event) => set('length', event.target.value)}>
        {LENGTHS.map((length) => <option key={length}>{length}</option>)}</select></label>}
    {plan.mode === 'meetup' && <label className="lbl">Place
      <select className="field" value={plan.place} onChange={(event) => set('place', event.target.value)}>
        {PLACES.map((place) => <option key={place}>{place}</option>)}</select></label>}
    <div className="meet-actions">
      <button type="button" className="btn-txt" onClick={onCancel}>Cancel</button>
      <button type="submit" className="btn">{submitLabel}</button>
    </div>
  </form>;
}

function InviteCard({ thread, invite, name }: { thread: string; invite: Invite; name: string }) {
  const [theirSide, setTheirSide] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const { plan, status, alt } = invite;
  return <div className="chat-msg chat-mine chat-invite">
    <b className="small">{plan.mode === 'online' ? 'Online meeting' : 'Meetup'} invitation</b>
    <span className="small">{describe(plan)}</span>
    <span className="xs muted">{status === 'waiting' && `Waiting for ${name}`}
      {status === 'accepted' && 'Confirmed'}
      {status === 'declined' && `${name} can't this time`}
      {status === 'suggested' && alt && `${name} suggested: ${describe(alt)}`}</span>
    {status === 'suggested' && alt && <div className="meet-actions">
      <button type="button" className="btn-txt" onClick={() => patchInvite(thread, invite.id, { status: 'declined' })}>Not this time</button>
      <button type="button" className="btn" onClick={() => patchInvite(thread, invite.id, { plan: alt, status: 'accepted' })}>Accept this</button>
    </div>}
    {status !== 'accepted' && <button type="button" className="btn-txt link chat-peek" aria-expanded={theirSide} onClick={() => setTheirSide(!theirSide)}>
      {theirSide ? 'Hide' : 'See'} what {name} would see</button>}
    {theirSide && status !== 'accepted' && <div className="meet-senior">
      <p className="xs muted">Preview of the other side. These buttons only change this card.</p>
      {!suggesting && <div className="meet-actions">
        <button type="button" className="btn-txt" onClick={() => patchInvite(thread, invite.id, { status: 'declined' })}>Not this time</button>
        <button type="button" className="btn-sec" onClick={() => setSuggesting(true)}>Suggest another</button>
        <button type="button" className="btn" onClick={() => patchInvite(thread, invite.id, { status: 'accepted' })}>Accept</button>
      </div>}
      {suggesting && <InviteForm mode={plan.mode} base={{ ...plan, place: PLACES[1] }} submitLabel="Send suggestion" onCancel={() => setSuggesting(false)}
        onSubmit={(next) => { patchInvite(thread, invite.id, { status: 'suggested', alt: next }); setSuggesting(false); }} />}
    </div>}
  </div>;
}

export function ChatPanel({ thread, name, anonymous = false }: { thread: string; name: string; anonymous?: boolean }) {
  const messages = useThread(thread);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [inviting, setInviting] = useState<Mode | null>(null);

  if (!open) return <button type="button" className="btn-txt meet-open" onClick={() => setOpen(true)}>
    Message {name}{messages.length > 0 && ` (${messages.length})`}</button>;

  function sendText(event: FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    update(thread, (list) => [...list, { id: nextId++, kind: 'text', text: value }]);
    setText('');
  }

  return <section className="meet chat" aria-label={`Chat with ${name}`}>
    <p className="meet-preview small" role="status"><strong>Preview.</strong> Messages stay on this screen only. Nothing is sent and no one is notified.</p>
    {anonymous && <p className="xs muted">Your names stay hidden until both of you agree.</p>}
    <div className="chat-list" role="log" aria-label="Messages">
      {messages.length === 0 && <p className="small muted">Say hi to {name}. One line about what you'd like to ask is enough.</p>}
      {messages.map((message) => message.kind === 'text'
        ? <p className="chat-msg chat-mine small" key={message.id}>{message.text}</p>
        : <InviteCard key={message.id} thread={thread} invite={message} name={name} />)}
    </div>
    {inviting
      ? <InviteForm mode={inviting} submitLabel="Send invitation" onCancel={() => setInviting(null)}
        onSubmit={(plan) => { update(thread, (list) => [...list, { id: nextId++, kind: 'invite', plan, status: 'waiting' }]); setInviting(null); }} />
      : <>
        <div className="chat-quick">
          <button type="button" className="chip" onClick={() => setInviting('online')}>Online meeting</button>
          <button type="button" className="chip" onClick={() => setInviting('meetup')}>Meetup</button>
        </div>
        <form className="chat-compose" onSubmit={sendText}>
          <input className="field" maxLength={300} aria-label={`Message ${name}`} placeholder={`Message ${name}`} value={text} onChange={(event) => setText(event.target.value)} />
          <button type="submit" className="btn" disabled={!text.trim()}>Send</button>
        </form>
      </>}
    <div className="meet-actions"><button type="button" className="btn-txt" onClick={() => { setOpen(false); setInviting(null); }}>Close chat</button></div>
  </section>;
}
