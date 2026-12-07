import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CapabilityDetails } from '../components/CapabilityDetails';
import { ApiError, errorMessage, onboardingApi, type AiStatus, type ProfileProposal } from '../services/api';
import { useAuth } from '../services/auth';

const levels = [
  'Little or no evidence to share', 'Limited exposure', 'Basic or developing experience',
  'Practical experience', 'Substantial experience',
];

function LevelInput({ name, label }: { name: string; label: string }) {
  return <>
    <label htmlFor={name}>{label}</label>
    <select id={name} name={name} defaultValue="" required>
      <option value="" disabled>Choose a level</option>
      {levels.map((level, index) => <option key={level} value={index}>{level}</option>)}
    </select>
  </>;
}

export function OnboardingPage({ onConfirmed }: { onConfirmed: () => void }) {
  const { analyzeProfile, proposeManualProfile, confirmProfile, discardProfile } = useAuth();
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [statusError, setStatusError] = useState('');
  const [description, setDescription] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [proposal, setProposal] = useState<ProfileProposal | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [analysisFailed, setAnalysisFailed] = useState(false);
  const descriptionBox = useRef<HTMLTextAreaElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  async function checkProvider() {
    setStatusError('');
    try {
      setStatus(await onboardingApi.status());
    } catch (failure) {
      setStatusError(errorMessage(failure));
    }
  }

  useEffect(() => { void checkProvider(); }, []);
  useEffect(() => { if (proposal) reviewHeading.current?.focus(); }, [proposal]);

  async function perform(label: string, action: () => Promise<void>, onFailure?: (failure: unknown) => void) {
    setBusy(label);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
      onFailure?.(failure);
    } finally {
      setBusy('');
    }
  }

  function analyze() {
    if (busy || !status?.configured) return;
    setAnalysisFailed(false);
    void perform('Analyzing your description…', async () => {
      setProposal(await analyzeProfile(description));
    }, () => setAnalysisFailed(true));
  }

  function manual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void perform('Preparing your assessment…', async () => {
      setProposal(await proposeManualProfile({ technicalLevel: Number(data.get('technicalLevel')),
        academicLevel: Number(data.get('academicLevel')), companionLevel: Number(data.get('companionLevel')),
        skills: String(data.get('skills')) }));
    });
  }

  function clearUnavailable(failure: unknown) {
    if (failure instanceof ApiError && (failure.status === 404 || failure.status === 410)) setProposal(null);
  }

  function confirm() {
    if (!proposal) return;
    void perform('Saving your profile…', async () => {
      await confirmProfile(proposal.proposalId);
      onConfirmed();
    }, clearUnavailable);
  }

  function discard() {
    if (!proposal) return;
    void perform('Discarding the proposal…', async () => {
      await discardProfile(proposal.proposalId);
      setProposal(null);
      descriptionBox.current?.focus();
    }, clearUnavailable);
  }

  return <>
    <section className="account-panel" aria-labelledby="onboarding-heading">
      <h2 id="onboarding-heading">Let’s get to know you</h2>
      <p>Describe your courses, projects, teamwork, and what you can help other students with.</p>
      <form className="account-form" onSubmit={(event) => { event.preventDefault(); analyze(); }}>
        <label htmlFor="description">Your experience</label>
        <textarea id="description" ref={descriptionBox} rows={8} value={description} required
          aria-describedby="description-note privacy-note"
          onChange={(event) => setDescription(event.target.value)} />
        <p id="description-note" className="field-note">You can paste resume text. {status && `Include at least ${status.minMeaningfulCharacters} letters or digits. `}For example, “I built a Java study planner and helped classmates debug their FOP assignments.”</p>
        <p className="field-note">{Array.from(description).length.toLocaleString('en')}{status && ` / ${status.maxCharacters.toLocaleString('en')}`} characters</p>
        <p id="privacy-note" className="privacy-note">When you request analysis, an external AI provider processes this text. Leave out contact details, ID numbers, and other sensitive information.</p>
        {!status && !statusError && <p role="status">Checking AI availability…</p>}
        {status && !status.configured && <p className="notice">AI analysis is unavailable. You can still complete a manual assessment.</p>}
        {statusError && <p className="error" role="alert">{statusError}</p>}
        <div className="actions">
          {statusError ? <button type="button" onClick={() => void checkProvider()}>Retry connection</button>
            : <button type="submit" disabled={!!busy || !status?.configured}>{analysisFailed ? 'Retry AI analysis' : 'Analyze profile'}</button>}
          <button className="secondary" type="button" disabled={!!busy} aria-expanded={showManual}
            onClick={() => setShowManual(!showManual)}>{showManual ? 'Hide manual assessment' : 'Use manual assessment'}</button>
        </div>
      </form>
    </section>

    {showManual && <section className="account-panel" aria-labelledby="manual-heading">
      <h2 id="manual-heading">Manual self-assessment</h2>
      <p>Choose levels based on your own experience. Your selections become provisional scores.</p>
      <form className="account-form" onSubmit={manual}>
        <LevelInput name="technicalLevel" label="Technical experience" />
        <LevelInput name="academicLevel" label="Academic experience" />
        <LevelInput name="companionLevel" label="Collaboration experience" />
        <label htmlFor="manual-skills">Your skills (one per line, optional)</label>
        <textarea name="skills" id="manual-skills" rows={4} />
        <button type="submit" disabled={!!busy}>Review manual profile</button>
      </form>
    </section>}

    {busy && <p className="onboarding-status" role="status">{busy}</p>}
    {error && <p className="error onboarding-status" role="alert">{error}</p>}

    {proposal && <section className="account-panel" aria-labelledby="proposal-heading">
      <h2 id="proposal-heading" tabIndex={-1} ref={reviewHeading}>Review your proposed profile</h2>
      <p>These provisional scores reflect self-reported experience. They are unverified matching signals.</p>
      <CapabilityDetails profile={proposal.profile} chart />
      <p className="field-note">Confirm to save this profile to your account.</p>
      <div className="actions">
        <button disabled={!!busy} onClick={confirm}>Confirm profile</button>
        {proposal.profile.source === 'AI_ESTIMATED' && <>
          <button className="secondary" disabled={!!busy} onClick={() => descriptionBox.current?.focus()}>Refine description</button>
          <button className="secondary" disabled={!!busy} onClick={analyze}>Regenerate profile</button>
        </>}
        <button className="secondary" disabled={!!busy} onClick={discard}>Discard proposal</button>
      </div>
    </section>}
  </>;
}
