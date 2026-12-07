import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ModeField, RideFields } from '../components/CollaborationFields';
import { errorMessage, onboardingApi } from '../services/api';
import { useAuth } from '../services/auth';
import { categoryLabels, defaultRequest, matchingApi, type CompanionType, type MeetingArea,
  type RequestCategory, type RequestDetails } from '../services/matching';

const categoryOptions = Object.entries(categoryLabels) as [RequestCategory, string][];

export interface RequestComposer {
  description: string;
  setDescription: (description: string) => void;
  maxDescription?: number;
  analyzing: boolean;
  busy: boolean;
  aiReady: boolean | null;
  /** True while the confirmed request is being matched by the backend. */
  matching?: boolean;
  error?: string;
  analyze: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  manual: (category: RequestCategory, fields?: Partial<RequestDetails>) => void;
}

export function FindHelpPage({ onSaved, composer }: {
  onSaved: (requestId: string, companionType: CompanionType) => void;
  composer?: (model: RequestComposer) => ReactNode;
}) {
  const { authorized } = useAuth();
  const [description, setDescription] = useState('');
  const [details, setDetails] = useState<RequestDetails | null>(null);
  const [draftId, setDraftId] = useState('');
  const [submissionId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [options, setOptions] = useState<{ meetingAreas: MeetingArea[]; maxDescription: number } | null>(null);
  const customComposer = composer !== undefined;
  const focusReview = useCallback((heading: HTMLHeadingElement | null) => {
    if (customComposer) heading?.focus();
  }, [customComposer]);

  const loadOptions = useCallback(async () => {
    setError('');
    try {
      const available = await matchingApi.options();
      setOptions(available);
      setAiReady((await onboardingApi.status()).configured);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, []);
  useEffect(() => { void loadOptions(); }, [loadOptions]);

  function startManual(category: RequestCategory, fields?: Partial<RequestDetails>) {
    setDetails({ ...(fields ? defaultRequest : details ?? defaultRequest), category, description, summary: '', ...fields });
    setDraftId('');
    setError('');
  }

  async function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('Interpreting your request…');
    setError('');
    try {
      const draft = await authorized((token) => matchingApi.classify(token, description));
      setDraftId(draft.draftId);
      setDetails(draft.details);
      setDescription(draft.details.description);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!details) return;
    setBusy('Finding eligible students…');
    setError('');
    try {
      const result = await authorized((token) => matchingApi.submit(token, submissionId, draftId, details));
      onSaved(result.id, result.companionType);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy('');
    }
  }

  function change<K extends keyof RequestDetails>(key: K, value: RequestDetails[K]) {
    setDetails((previous) => previous ? { ...previous, [key]: value } : previous);
  }

  function updateDescription(value: string) {
    setDescription(value);
    change('description', value);
  }

  return <>
    {composer ? composer({
      description, setDescription: updateDescription, maxDescription: options?.maxDescription,
      analyzing: busy === 'Interpreting your request…', busy: !!busy, aiReady, matching: busy === 'Finding eligible students…', error, analyze, manual: startManual,
    }) : <section className="account-panel" aria-labelledby="help-heading">
      <h2 id="help-heading">Who can Retriever find for you today?</h2>
      <form className="account-form" onSubmit={analyze}>
        <label htmlFor="help-description">What do you need help with?</label>
        <textarea id="help-description" rows={5} required maxLength={options?.maxDescription}
          placeholder="Describe what you need help with…" value={description} disabled={!!busy}
          onChange={(event) => updateDescription(event.target.value)} />
        <p className="privacy-note">AI analysis sends this text to an external provider. Leave out contact details and private addresses.</p>
        {aiReady === false && <p>AI analysis is unavailable. Choose a category to enter your request manually.</p>}
        <div className="actions">
          <button disabled={!!busy || aiReady !== true} type="submit">Analyze request</button>
          {!options && error && <button type="button" className="secondary" onClick={() => void loadOptions()}>Retry connection</button>}
        </div>
      </form>
      <div className="actions request-categories" aria-label="Choose a category manually">
        {categoryOptions.map(([category, label]) => <button key={category} className="secondary"
          disabled={!!busy} onClick={() => startManual(category)}>{label}</button>)}
      </div>
    </section>}

    {busy && <p role="status">{busy}</p>}
    {error && <p className="error" role="alert">{error}</p>}

    {details && <section className="account-panel" aria-labelledby="request-review-heading">
      <h2 id="request-review-heading" tabIndex={customComposer ? -1 : undefined} ref={focusReview}>Review your request</h2>
      <p>{draftId ? 'AI-assisted interpretation. Review and correct the details before matching.' : 'Manual request details'}</p>
      {details.summary && <p>{details.summary}</p>}
      <form className="account-form" onSubmit={submit}>
        <label htmlFor="request-title">Title</label>
        <input id="request-title" required maxLength={100} value={details.title} onChange={(event) => change('title', event.target.value)} />
        <label htmlFor="request-category">Category</label>
        <select id="request-category" value={details.category} onChange={(event) => {
          const category = event.target.value as RequestCategory;
          setDetails((previous) => previous ? { ...previous, category, summary: '' } : previous);
          setDraftId('');
        }}>
          {categoryOptions.map(([category, label]) => <option value={category} key={category}>{label}</option>)}
        </select>
        <label htmlFor="request-review-description">Request description</label>
        <textarea id="request-review-description" required rows={4} maxLength={options?.maxDescription} value={details.description}
          onChange={(event) => {
            setDescription(event.target.value);
            change('description', event.target.value);
          }} />
        {details.category === 'ACADEMIC' && <>
          <label htmlFor="academic-topic">Academic topic</label>
          <input id="academic-topic" required value={details.academicTopic} onChange={(event) => change('academicTopic', event.target.value)} />
          <label className="check-label"><input type="checkbox" checked={details.computingRelated}
            onChange={(event) => change('computingRelated', event.target.checked)} /> Computing-related topic</label>
        </>}
        {details.category === 'COMPANION' && <>
          <label htmlFor="companion-type">Companion type</label>
          <select id="companion-type" value={details.companionType} required
            onChange={(event) => change('companionType', event.target.value as CompanionType)}>
            <option value="">Choose a type</option>
            <option value="HACKATHON_TEAM">Hackathon Team</option>
            <option value="RIDE_SHARING">Ride Sharing</option>
          </select>
          {details.companionType === 'HACKATHON_TEAM' && <>
            <label htmlFor="event-name">Event name</label>
            <input id="event-name" required value={details.eventName} onChange={(event) => change('eventName', event.target.value)} />
            <div className="request-fields-grid">
              <div className="request-field">
                <label htmlFor="event-date">Event date</label>
                <input id="event-date" type="date" required value={details.date} onChange={(event) => change('date', event.target.value)} />
              </div>
              <ModeField id="request-mode" value={details.mode} onChange={(mode) => change('mode', mode)} />
            </div>
            <label htmlFor="event-role">Required role (optional)</label>
            <input id="event-role" value={details.role} onChange={(event) => change('role', event.target.value)} />
          </>}
          {details.companionType === 'RIDE_SHARING' && <RideFields value={details} areas={options?.meetingAreas ?? []}
            prefix="request-ride" onChange={(ride) => setDetails((previous) => previous ? { ...previous, ...ride } : previous)} />}
        </>}
        {(details.category !== 'COMPANION' || details.companionType !== 'RIDE_SHARING') && <>
          <label htmlFor="essential-skills">Essential skills (one per line)</label>
          <textarea id="essential-skills" rows={2} value={details.essentialSkills} onChange={(event) => change('essentialSkills', event.target.value)} />
          <label htmlFor="preferred-skills">Preferred skills (one per line)</label>
          <textarea id="preferred-skills" rows={2} value={details.preferredSkills} onChange={(event) => change('preferredSkills', event.target.value)} />
        </>}
        <button type="submit" disabled={!!busy}>Confirm and find matches</button>
      </form>
    </section>}
  </>;
}
